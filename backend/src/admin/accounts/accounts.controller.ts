import { AdminController } from '../auth/admin-controller.decorator';
import { BadRequestException, Body, Get, Param, Patch, Post, Put } from '@nestjs/common';
import { AccountStatus, AdminAccount, AdminRole } from '@prisma/client';
import { IsEmail, IsEnum, IsOptional, IsString, Matches, MinLength, ValidateIf } from 'class-validator';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { AdminPrincipal, CurrentAdmin, Roles } from '../auth/auth.decorators';

export function toAccountView(a: AdminAccount) {
  const { passwordHash: _, ...rest } = a;
  return rest;
}

class AccountBaseDto {
  @IsString()
  @MinLength(1)
  nickname: string;

  @IsEnum(AdminRole)
  role: AdminRole;

  @IsOptional()
  @ValidateIf((o) => !!o.phone)
  @Matches(/^1\d{10}$/, { message: '手机号格式不正确' })
  phone?: string;

  @IsOptional()
  @ValidateIf((o) => !!o.email)
  @IsEmail({}, { message: '邮箱格式不正确' })
  email?: string;
}

class CreateAccountDto extends AccountBaseDto {
  @Matches(/^[a-zA-Z0-9_]{3,32}$/, { message: '用户名为 3-32 位字母、数字或下划线' })
  username: string;

  @IsString()
  @MinLength(6, { message: '密码至少 6 位' })
  password: string;
}

class StatusDto {
  @IsEnum(AccountStatus)
  status: AccountStatus;
}

@Roles('superadmin')
@AdminController('accounts')
export class AccountsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list() {
    const rows = await this.prisma.adminAccount.findMany({ orderBy: { createdAt: 'asc' } });
    return rows.map(toAccountView);
  }

  @Post()
  async create(@Body() dto: CreateAccountDto) {
    const exists = await this.prisma.adminAccount.findUnique({ where: { username: dto.username } });
    if (exists) throw new BadRequestException('用户名已存在');
    const { password, ...data } = dto;
    const row = await this.prisma.adminAccount.create({
      data: { ...data, passwordHash: await bcrypt.hash(password, 10) },
    });
    return toAccountView(row);
  }

  @Put(':id')
  async update(@Param('id') id: string, @Body() dto: AccountBaseDto, @CurrentAdmin() me: AdminPrincipal) {
    if (id === me.id && dto.role !== 'superadmin') throw new BadRequestException('不能修改自己的超级管理员角色');
    const row = await this.prisma.adminAccount.update({ where: { id }, data: dto });
    return toAccountView(row);
  }

  @Patch(':id/status')
  async setStatus(@Param('id') id: string, @Body() dto: StatusDto, @CurrentAdmin() me: AdminPrincipal) {
    if (id === me.id && dto.status === 'disabled') throw new BadRequestException('不能停用当前登录的账号');
    const row = await this.prisma.adminAccount.update({ where: { id }, data: { status: dto.status } });
    return toAccountView(row);
  }

  /** 生成临时密码并只返回这一次，由超级管理员线下告知本人 */
  @Post(':id/reset-password')
  async resetPassword(@Param('id') id: string) {
    const tempPassword = 'Lst@' + randomBytes(4).toString('hex');
    await this.prisma.adminAccount.update({
      where: { id },
      data: { passwordHash: await bcrypt.hash(tempPassword, 10) },
    });
    return { tempPassword };
  }
}
