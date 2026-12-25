import { Controller, Post, UseGuards } from '@nestjs/common';
import { AsrCredentialService } from './asr-credential.service';
import { CurrentMpUser, MpAuthGuard, MpPrincipal } from './mp-auth.guard';
import { RateLimiter } from './rate-limit';

const credentialLimiter = new RateLimiter(30, 10 * 60_000);

@UseGuards(MpAuthGuard)
@Controller('mp/asr')
export class MpAsrController {
  constructor(private readonly asr: AsrCredentialService) {}

  @Post('socket')
  socket(@CurrentMpUser() user: MpPrincipal) {
    credentialLimiter.check(user.openid);
    return this.asr.signSocket();
  }
}
