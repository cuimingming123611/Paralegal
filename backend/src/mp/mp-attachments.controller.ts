import { BadRequestException, Body, Controller, Get, NotFoundException, Param, Post, Query, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { IsInt, IsString, MaxLength, Min, MinLength } from 'class-validator';
import { Readable } from 'stream';
import { AttachmentsService } from '../storage/attachments.service';
import { CurrentMpUser, MpAuthGuard, MpPrincipal } from './mp-auth.guard';
import { RateLimiter } from './rate-limit';

class TicketDto {
  @IsString() @MinLength(1) @MaxLength(64)
  caseTypeId: string;

  @IsString() @MinLength(1) @MaxLength(64)
  fieldId: string;

  @IsString() @MinLength(1) @MaxLength(200)
  name: string;

  @IsInt() @Min(1)
  size: number;
}

const ticketLimiter = new RateLimiter(60, 10 * 60_000);

@UseGuards(MpAuthGuard)
@Controller('mp/attachments')
export class MpAttachmentsController {
  constructor(private readonly attachments: AttachmentsService) {}

  /** 申请七牛直传凭证。校验字段、格式与大小后返回 uploadFile 需要的 token / host / key */
  @Post('ticket')
  ticket(@Body() dto: TicketDto, @CurrentMpUser() user: MpPrincipal) {
    ticketLimiter.check(user.openid);
    return this.attachments.createTicket(user.openid, dto);
  }

  /** 小程序 wx.uploadFile 完成后调用，服务端向七牛确认文件存在 */
  @Post(':id/complete')
  complete(@Param('id') id: string, @CurrentMpUser() user: MpPrincipal) {
    return this.attachments.completeUpload(user.openid, id);
  }

  /** 删除尚未提交的附件 */
  @Post(':id/discard')
  discard(@Param('id') id: string, @CurrentMpUser() user: MpPrincipal) {
    return this.attachments.discard(user.openid, id);
  }
}

@Controller('mp/attachments')
export class MpAttachmentViewController {
  constructor(private readonly attachments: AttachmentsService) {}

  /** 下载/预览代理。签名链接本身即凭证，不在小程序 downloadFile 合法域名内也能走 API 域名 */
  @Get(':id/content')
  async content(
    @Param('id') id: string,
    @Query('token') token: string | undefined,
    @Query('dl') dl: string | undefined,
    @Res() res: Response,
  ) {
    const att = await this.attachments.openContent(id, token, 'mp');
    const upstream = await fetch(att.url);
    if (!upstream.ok || !upstream.body) throw new NotFoundException('附件文件不存在');
    res.setHeader('Content-Type', att.type);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.setHeader(
      'Content-Disposition',
      `${dl === '1' ? 'attachment' : 'inline'}; filename*=UTF-8''${encodeURIComponent(att.name)}`,
    );
    const length = upstream.headers.get('content-length');
    if (length) res.setHeader('Content-Length', length);
    const node = Readable.fromWeb(upstream.body as any);
    node.on('error', () => res.destroy());
    node.pipe(res);
  }
}
