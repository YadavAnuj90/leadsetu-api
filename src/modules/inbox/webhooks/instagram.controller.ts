import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { InboxService } from '../inbox.service';

@ApiTags('6. Unified WhatsApp & AI Inbox')
@Controller('webhooks/instagram')
export class InstagramWebhookController {
  constructor(private readonly inboxService: InboxService) {}

  @Get(':webhookKey')
  @ApiOperation({
    summary: 'Meta Instagram Messaging & Comment-to-DM webhook verification (GET)',
  })
  async verifyChallenge(
    @Param('webhookKey') webhookKey: string,
    @Query('hub.mode') mode: string | undefined,
    @Query('hub.verify_token') verifyToken: string | undefined,
    @Query('hub.challenge') challenge: string | undefined,
    @Res() res: Response,
  ) {
    const echoed = await this.inboxService.verifyInstagramWebhookChallenge(
      webhookKey,
      mode,
      verifyToken,
      challenge,
    );
    return res.status(HttpStatus.OK).type('text/plain').send(echoed);
  }

  @Post(':webhookKey')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Meta Instagram DM & Comment-to-DM inbound webhook receiver (POST)',
  })
  receiveInstagramWebhook(
    @Param('webhookKey') webhookKey: string,
    @Body() payload: Record<string, unknown>,
  ) {
    return this.inboxService.handleInstagramWebhook(webhookKey, payload || {});
  }
}
