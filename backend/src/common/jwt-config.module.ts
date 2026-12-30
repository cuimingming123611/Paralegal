import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';

/** 后台与小程序共用签名密钥，靠 payload.typ（admin / mp）区分，两边守卫各自校验 */
@Global()
@Module({
  imports: [
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const secret = config.get<string>('JWT_SECRET');
        if (!secret || secret.length < 32) throw new Error('JWT_SECRET 未配置或长度不足 32 位');
        return { secret, signOptions: { expiresIn: config.get<string>('JWT_EXPIRES_IN') || '12h' } };
      },
    }),
  ],
})
export class JwtConfigModule {}
