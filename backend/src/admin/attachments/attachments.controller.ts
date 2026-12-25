import { Controller, Get, NotFoundException, Param, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { Readable } from 'stream';
import { AttachmentsService } from '../../storage/attachments.service';

/**
 * 管理后台附件下载代理。
 * 链接带短期签名 token（线索详情返回的 url / downloadUrl），不再要求 Authorization 头，
 * 因此 `<img src>` 与「下载」链接可直接使用。
 */
@Controller('admin/attachments')
export class AdminAttachmentsController {
  constructor(private readonly attachments: AttachmentsService) {}

  @Get(':id/content')
  async content(
    @Param('id') id: string,
    @Query('token') token: string | undefined,
    @Query('dl') dl: string | undefined,
    @Res() res: Response,
  ) {
    const att = await this.attachments.openContent(id, token, 'admin');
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
