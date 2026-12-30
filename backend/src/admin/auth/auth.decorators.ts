import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { AdminRole } from '@prisma/client';

export const ROLES_KEY = 'admin_roles';
export const PUBLIC_KEY = 'admin_public';

/** 未标注时任何已登录账号都可访问 */
export const Roles = (...roles: AdminRole[]) => SetMetadata(ROLES_KEY, roles);

export const Public = () => SetMetadata(PUBLIC_KEY, true);

export interface AdminPrincipal {
  id: string;
  username: string;
  role: AdminRole;
}

export const CurrentAdmin = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): AdminPrincipal => ctx.switchToHttp().getRequest().admin,
);
