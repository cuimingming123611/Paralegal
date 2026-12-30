import { Body, Controller, Ip, Logger, Post, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { RateLimiter } from './rate-limit';

class LoginDto {
  @IsString() @MinLength(1) @MaxLength(128)
  code: string;
}

const loginLimiter = new RateLimiter(20, 60_000);

@Controller('mp/auth')
export class MpAuthController {
  private readonly logger = new Logger(MpAuthController.name);

  constructor(
    private readonly config: ConfigService,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  /** 小程序 wx.login 拿到 code 后调用，换取 openid 并签发小程序凭证 */
  @Post('login')
  async login(@Body() dto: LoginDto, @Ip() ip: string) {
    loginLimiter.check(ip);
    const openid = await this.codeToOpenid(dto.code);
    const token = await this.jwt.signAsync({ sub: openid, typ: 'mp' }, { expiresIn: '7d' });
    const lawyer = await this.prisma.lawyer.findUnique({ where: { openid }, select: { id: true, status: true } });
    return { token, lawyer };
  }

  /** 本地联调开关。生产环境即使配了也无效 */
  private devLogin() {
    return this.config.get<string>('MP_DEV_LOGIN') === 'true' && process.env.NODE_ENV !== 'production';
  }

  private devOpenid(raw: string) {
    const id = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
    if (!id) throw new UnauthorizedException('测试登录 code 无效');
    return 'dev_' + id;
  }

  private async codeToOpenid(code: string): Promise<string> {
    // 已配置 AppSecret 后，只有 dev: 开头的 code 走测试登录，避免联调被微信校验拦住
    if (this.devLogin() && code.startsWith('dev:')) return this.devOpenid(code.slice(4));

    const appid = this.config.get<string>('WX_APPID');
    const secret = this.config.get<string>('WX_APPSECRET');
    if (secret && appid) {
      const url = `https://api.weixin.qq.com/sns/jscode2session?appid=${appid}&secret=${secret}&js_code=${encodeURIComponent(code)}&grant_type=authorization_code`;
      const res: any = await fetch(url).then((r) => r.json()).catch((e) => {
        this.logger.error('调用 jscode2session 失败：' + e.message);
        throw new ServiceUnavailableException('微信登录服务暂时不可用');
      });
      if (!res.openid) throw new UnauthorizedException(`微信登录失败（${res.errcode ?? ''} ${res.errmsg ?? ''}）`);
      return res.openid;
    }
    if (this.devLogin()) return this.devOpenid(code);
    throw new ServiceUnavailableException('未配置 WX_APPSECRET，无法完成微信登录');
  }
}
