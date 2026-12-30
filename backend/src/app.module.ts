import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { HealthController } from './health.controller';
import { JwtConfigModule } from './common/jwt-config.module';
import { AiModule } from './ai/ai.module';
import { AdminModule } from './admin/admin.module';
import { MpModule } from './mp/mp.module';
import { StorageModule } from './storage/storage.module';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), PrismaModule, JwtConfigModule, StorageModule, AiModule, AdminModule, MpModule],
  controllers: [HealthController],
})
export class AppModule {}
