import { PrismaClient } from '@prisma/client';
import { CloudBasePgAdapterFactory } from './cloudbase-pg';

export function prismaClientOptions(): ConstructorParameters<typeof PrismaClient>[0] {
  if (process.env.DB_CHANNEL !== 'cloudbase') return undefined;
  return { adapter: new CloudBasePgAdapterFactory() };
}

export function createPrismaClient(): PrismaClient {
  return new PrismaClient(prismaClientOptions());
}
