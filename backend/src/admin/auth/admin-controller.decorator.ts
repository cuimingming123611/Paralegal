import { applyDecorators, Controller, UseGuards } from '@nestjs/common';
import { AdminAuthGuard } from './admin-auth.guard';

/** 后台接口统一挂在 /admin 下并要求登录 */
export const AdminController = (path: string) =>
  applyDecorators(Controller(`admin/${path}`), UseGuards(AdminAuthGuard));
