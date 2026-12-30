import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Response } from 'express';

@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  catch(e: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    if (e.code === 'P2025') {
      res.status(HttpStatus.NOT_FOUND).json({ statusCode: 404, message: '记录不存在或已被删除' });
      return;
    }
    if (e.code === 'P2002') {
      res.status(HttpStatus.BAD_REQUEST).json({ statusCode: 400, message: '数据重复，请检查唯一字段' });
      return;
    }
    console.error(e);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ statusCode: 500, message: '服务器内部错误' });
  }
}
