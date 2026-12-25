import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { AdminRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { PUBLIC_KEY, ROLES_KEY } from './auth.decorators';

@Injectable()
export class AdminAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY, targets)) return true;

    const req = ctx.switchToHttp().getRequest();
    const header: string = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) throw new UnauthorizedException('请先登录');

    let payload: { sub: string; typ?: string };
    try {
      payload = await this.jwt.verifyAsync(token);
    } catch {
      throw new UnauthorizedException('登录已过期，请重新登录');
    }
    if (payload.typ !== 'admin') throw new UnauthorizedException('请先登录');

    // 每次请求都查库，停用账号或改角色立即生效
    const account = await this.prisma.adminAccount.findUnique({ where: { id: payload.sub } });
    if (!account || account.status !== 'active') throw new UnauthorizedException('账号不存在或已停用');

    const roles = this.reflector.getAllAndOverride<AdminRole[]>(ROLES_KEY, targets);
    if (roles?.length && !roles.includes(account.role)) throw new ForbiddenException('没有权限执行该操作');

    req.admin = { id: account.id, username: account.username, role: account.role };
    return true;
  }
}
