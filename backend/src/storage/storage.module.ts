import { Global, Module } from '@nestjs/common';
import { AttachmentsService } from './attachments.service';
import { QiniuService } from './qiniu.service';

/** 附件与对象存储模块，全局注入给小程序端和后台共用 */
@Global()
@Module({
  providers: [QiniuService, AttachmentsService],
  exports: [QiniuService, AttachmentsService],
})
export class StorageModule {}
