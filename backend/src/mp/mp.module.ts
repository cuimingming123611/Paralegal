import { Module } from '@nestjs/common';
import { AsrCredentialService } from './asr-credential.service';
import { MpAiController } from './mp-ai.controller';
import { MpAsrController } from './mp-asr.controller';
import { MpAttachmentsController, MpAttachmentViewController } from './mp-attachments.controller';
import { MpAuthController } from './mp-auth.controller';
import { MpAuthGuard } from './mp-auth.guard';
import { MpCatalogController } from './mp-catalog.controller';
import { MpClientController } from './mp-client.controller';
import { MpDevController } from './mp-dev.controller';
import { MpLawyerController } from './mp-lawyer.controller';
import { InternalAnalysisController } from './internal-analysis.controller';
import { MpService } from './mp.service';

@Module({
  controllers: [MpAuthController, MpCatalogController, MpDevController, MpClientController, MpLawyerController, MpAttachmentsController, MpAttachmentViewController, MpAiController, MpAsrController, InternalAnalysisController],
  providers: [MpAuthGuard, MpService, AsrCredentialService],
})
export class MpModule {}
