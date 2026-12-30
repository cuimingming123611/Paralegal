import { CanActivate, createParamDecorator, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

export interface MpPrincipal {
  openid: string;
}

@Injectable()
export class MpAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest();
    const header: string = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) throw new UnauthorizedException('请先登录');
    let payload: { sub: string; typ?: string };
    try {
      payload = await this.jwt.verifyAsync(token);
    } catch {
      throw new UnauthorizedException('登录已过期，请重新进入小程序');
    }
    if (payload.typ !== 'mp') throw new UnauthorizedException('请先登录');
    req.mpUser = { openid: payload.sub } satisfies MpPrincipal;
    return true;
  }
}

export const CurrentMpUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): MpPrincipal => ctx.switchToHttp().getRequest().mpUser,
);
