import { Controller, Get, NotFoundException, Param, Res } from '@nestjs/common';
import type { Response } from 'express';
import { MpService } from './mp.service';

/** 客户打开律师主页、选择案型时使用，不需要登录 */
@Controller('mp/catalog')
export class MpCatalogController {
  constructor(private readonly mp: MpService) {}

  @Get('case-types')
  caseTypes() {
    return this.mp.enabledCaseTypes();
  }

  @Get('lawyers/:id/photo')
  async photo(@Param('id') id: string, @Res() res: Response) {
    const photo = await this.mp.lawyerPhoto(id);
    if (!photo) {
      res.status(404).end();
      return;
    }
    res.setHeader('Content-Type', photo.type);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.end(photo.body);
  }

  @Get('lawyers/:id')
  lawyer(@Param('id') id: string) {
    return this.mp.publicLawyer(id);
  }

  @Get('lawyers/:id/case-types/:caseTypeId')
  async caseType(@Param('id') id: string, @Param('caseTypeId') caseTypeId: string) {
    const lawyer = await this.mp.publicLawyer(id);
    const found = lawyer.caseTypes.find((c) => c.id === caseTypeId);
    if (!found) throw new NotFoundException('暂不接受这类咨询');
    return found;
  }
}
