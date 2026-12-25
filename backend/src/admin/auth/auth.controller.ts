import { AdminController } from './admin-controller.decorator';
import { Body, Get, Post, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { IsString, MinLength } from 'class-validator';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../../prisma/prisma.service';
import { AdminPrincipal, CurrentAdmin, Public } from './auth.decorators';
import { toAccountView } from '../accounts/accounts.controller';

class LoginDto {
  @IsString()
  username: string;

  @IsString()
  @MinLength(1)
  password: string;
}

@AdminController('auth')
export class AuthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  @Public()
  @Post('login')
  async login(@Body() dto: LoginDto) {
    const account = await this.prisma.adminAccount.findUnique({ where: { username: dto.username.trim() } });
    const ok = account && (await bcrypt.compare(dto.password, account.passwordHash));
    if (!account || !ok) throw new UnauthorizedException('用户名或密码错误');
    if (account.status !== 'active') throw new UnauthorizedException('账号已停用，请联系超级管理员');

    const updated = await this.prisma.adminAccount.update({
      where: { id: account.id },
      data: { lastLoginAt: new Date() },
    });
    const token = await this.jwt.signAsync({ sub: account.id, typ: 'admin' });
    return { token, account: toAccountView(updated) };
  }

  @Get('me')
  async me(@CurrentAdmin() admin: AdminPrincipal) {
    const account = await this.prisma.adminAccount.findUniqueOrThrow({ where: { id: admin.id } });
    return toAccountView(account);
  }
}
