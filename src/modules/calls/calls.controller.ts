import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Optional,
  Param,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CallsGateway } from './calls.gateway';
import { CallsService } from './calls.service';
import {
  CallTelemetrySnapshotDto,
  ClaimPowerQueueLeadDto,
  CreateCallShareLinkDto,
  InitiateBridgeDialDto,
  LogSimCallDto,
  PowerDialOutcomeDto,
  PublicCallCallbackDto,
  ReleasePowerQueueLeadDto,
  SaveCallDispositionDto,
  UpdateCloudTelephonyConfigDto,
  UploadCallRecordingDto,
} from './dto/calls.dto';

@ApiTags('16. Native CRM Voice Calling')
@ApiBearerAuth('access-token')
@Controller('calls')
export class CallsController {
  constructor(
    private readonly callsService: CallsService,
    @Optional() private readonly callsGateway?: CallsGateway,
  ) {}

  @Get('ice-servers')
  @ApiOperation({
    summary:
      'Get STUN & short-lived TURN ICE server configuration for WebRTC audio sessions',
  })
  @ApiResponse({ status: 200 })
  async getIceServers(@Headers('authorization') authorization?: string) {
    const auth = await this.callsService.verifyAuthHeader(authorization);
    return this.callsService.getIceServers(auth);
  }

  @Get('presence')
  @ApiOperation({
    summary:
      'List same-workspace active agents with live Online / Busy / Offline availability',
  })
  async getPresence(@Headers('authorization') authorization?: string) {
    const auth = await this.callsService.verifyAuthHeader(authorization);
    const snapshot = await this.callsService.getTenantPresenceSnapshot(
      auth.tenantId,
    );
    const scoped = this.callsService.filterPresenceForViewer(snapshot, auth);
    return {
      data: scoped.filter((item) => item.userId !== auth.userId),
      selfStatus:
        scoped.find((item) => item.userId === auth.userId)?.status ||
        'online',
    };
  }

  @Get('history')
  @ApiOperation({
    summary:
      'Get participant-scoped CRM call history (or workspace scope for Owners/Admins)',
  })
  @ApiQuery({
    name: 'filter',
    required: false,
    enum: ['all', 'outgoing', 'incoming', 'missed', 'callbacks'],
  })
  @ApiQuery({ name: 'limit', required: false, example: 40 })
  @ApiQuery({ name: 'scope', required: false, enum: ['self', 'workspace'] })
  async getHistory(
    @Headers('authorization') authorization: string | undefined,
    @Query() query: { filter?: string; limit?: string; scope?: string },
  ) {
    const auth = await this.callsService.verifyAuthHeader(authorization);
    return this.callsService.getHistory(auth, query);
  }

  @Get('user-analytics')
  @ApiOperation({
    summary:
      'Get per-user Total, Answered, Missed & Talk Time call analytics (scoped to self for reps, full workspace for Owners/Admins/Managers)',
  })
  async getUserAnalytics(
    @Headers('authorization') authorization: string | undefined,
  ) {
    const auth = await this.callsService.verifyAuthHeader(authorization);
    return this.callsService.getUserAnalytics(auth);
  }

  @Get('analytics')
  @ApiOperation({
    summary:
      'Get call connection success rate, average setup time, TURN relay usage %, RTT & bandwidth telemetry',
  })
  @ApiQuery({ name: 'scope', required: false, enum: ['workspace', 'platform'] })
  async getAnalytics(
    @Headers('authorization') authorization: string | undefined,
    @Query('scope') scope?: string,
  ) {
    const auth = await this.callsService.verifyAuthHeader(authorization);
    return this.callsService.getAnalytics(auth, scope);
  }

  @Get('crm-entities')
  @ApiOperation({
    summary:
      'Search linkable Leads, Deals, and Tickets for call disposition or Click-to-Call links',
  })
  @ApiQuery({ name: 'q', required: false })
  async getCrmEntities(
    @Headers('authorization') authorization: string | undefined,
    @Query('q') q?: string,
  ) {
    const auth = await this.callsService.verifyAuthHeader(authorization);
    return this.callsService.listLinkableCrmEntities(auth, q);
  }

  @Get('context')
  @ApiOperation({
    summary:
      'Fetch pre-call CRM context screen-pop (AI Next Action, last WhatsApp reply, open quote & pending GST balance)',
  })
  async getPreCallContext(
    @Headers('authorization') authorization: string | undefined,
    @Query('entityType') entityType?: string,
    @Query('entityId') entityId?: string,
    @Query('phone') phone?: string,
  ) {
    const auth = await this.callsService.verifyAuthHeader(authorization);
    return this.callsService.getPreCallContext(auth, {
      entityType,
      entityId,
      phone,
    });
  }

  @Get('active')
  @ApiOperation({
    summary:
      'Manager Live Call Monitor: list currently ringing, connecting, or active calls across the workspace',
  })
  async getActiveCallsMonitor(
    @Headers('authorization') authorization: string | undefined,
  ) {
    const auth = await this.callsService.verifyAuthHeader(authorization);
    return this.callsService.getActiveCallsMonitor(auth);
  }

  @Post('share-link')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Generate a signed Customer Click-to-Call share link optionally linked to a Lead, Deal, or Ticket',
  })
  @ApiBody({ type: CreateCallShareLinkDto })
  async createShareLink(
    @Headers('authorization') authorization: string | undefined,
    @Body() dto: CreateCallShareLinkDto,
  ) {
    const auth = await this.callsService.verifyAuthHeader(authorization);
    return this.callsService.createShareLink(auth, dto);
  }

  @Post('sim-log')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Log an outbound Mobile SIM (tel:) call with disposition, CRM timeline activity, and optional follow-up task',
  })
  @ApiBody({ type: LogSimCallDto })
  async logSimCall(
    @Headers('authorization') authorization: string | undefined,
    @Body() dto: LogSimCallDto,
  ) {
    const auth = await this.callsService.verifyAuthHeader(authorization);
    return this.callsService.logSimCall(auth, dto);
  }

  @Get('power-queue')
  @ApiOperation({
    summary:
      'Fetch prioritized Progressive / Power Dialer queue (respects multi-rep claim locks, filters, and WhatsApp call permissions)',
  })
  @ApiQuery({ name: 'onlyDue', required: false, enum: ['true', 'false'] })
  @ApiQuery({ name: 'limit', required: false, example: 50 })
  @ApiQuery({ name: 'source', required: false, example: 'indiamart' })
  @ApiQuery({ name: 'city', required: false, example: 'Noida' })
  @ApiQuery({ name: 'minAiScore', required: false, example: 70 })
  @ApiQuery({ name: 'bucket', required: false, enum: ['all', 'due_retry', 'fresh'] })
  async getPowerQueue(
    @Headers('authorization') authorization: string | undefined,
    @Query()
    query: {
      onlyDue?: string;
      limit?: string;
      source?: string;
      city?: string;
      minAiScore?: string;
      bucket?: string;
    },
  ) {
    const auth = await this.callsService.verifyAuthHeader(authorization);
    return this.callsService.getPowerQueue(auth, query);
  }

  @Post('power-queue/claim')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Atomically claim a lead in the Progressive Dialer queue (5-min TTL lock to prevent multi-rep collisions)',
  })
  @ApiBody({ type: ClaimPowerQueueLeadDto })
  async claimPowerQueueLead(
    @Headers('authorization') authorization: string | undefined,
    @Body() dto: ClaimPowerQueueLeadDto,
  ) {
    const auth = await this.callsService.verifyAuthHeader(authorization);
    return this.callsService.claimPowerQueueLead(auth, dto);
  }

  @Post('power-queue/release')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Release Progressive Dialer lead claim lock(s) held by the current agent',
  })
  @ApiBody({ type: ReleasePowerQueueLeadDto })
  async releasePowerQueueLock(
    @Headers('authorization') authorization: string | undefined,
    @Body() dto: ReleasePowerQueueLeadDto,
  ) {
    const auth = await this.callsService.verifyAuthHeader(authorization);
    return this.callsService.releasePowerQueueLock(auth, dto);
  }

  @Post('power-dial-outcome')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      '1-Tap Power Dialer disposition (RNR / Busy / Callback / Interested / Not Interested / DND) with smart retry cadence & RNR #2 auto-WhatsApp',
  })
  @ApiBody({ type: PowerDialOutcomeDto })
  async recordPowerDialOutcome(
    @Headers('authorization') authorization: string | undefined,
    @Body() dto: PowerDialOutcomeDto,
  ) {
    const auth = await this.callsService.verifyAuthHeader(authorization);
    return this.callsService.recordPowerDialOutcome(auth, dto);
  }

  @Get('guardrails/blacklist')
  @ApiOperation({ summary: 'List workspace Blacklist / DND protected phone numbers' })
  async getBlacklist(
    @Headers('authorization') authorization: string | undefined,
    @Query('search') search?: string,
    @Query('limit') limit?: string,
  ) {
    const auth = await this.callsService.verifyAuthHeader(authorization);
    return this.callsService.getBlacklistEntries(auth, { search, limit });
  }

  @Post('guardrails/blacklist')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Add single or bulk phone numbers to Blacklist / DND Vault' })
  async addBlacklist(
    @Headers('authorization') authorization: string | undefined,
    @Body()
    body: {
      phone?: string;
      name?: string;
      reason?: string;
      entries?: Array<{ phone: string; name?: string; reason?: string }>;
    },
  ) {
    const auth = await this.callsService.verifyAuthHeader(authorization);
    return this.callsService.addBlacklistEntries(auth, body);
  }

  @Delete('guardrails/blacklist/:id')
  @ApiOperation({ summary: 'Remove a number from Blacklist / DND Vault' })
  async removeBlacklist(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
    @Query('unblockLead') unblockLead?: string,
  ) {
    const auth = await this.callsService.verifyAuthHeader(authorization);
    return this.callsService.removeBlacklistEntry(
      auth,
      id,
      unblockLead === 'true',
    );
  }

  @Get('guardrails/schedule')
  @ApiOperation({ summary: 'Get Calling Hours, Working Days & Holidays guardrail status (IST)' })
  async getCallingSchedule(
    @Headers('authorization') authorization: string | undefined,
  ) {
    const auth = await this.callsService.verifyAuthHeader(authorization);
    return this.callsService.getCallingSchedule(auth);
  }

  @Post('guardrails/schedule')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update Calling Hours, Working Days & Holidays guardrail settings' })
  async updateCallingSchedule(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: Record<string, unknown>,
  ) {
    const auth = await this.callsService.verifyAuthHeader(authorization);
    return this.callsService.updateCallingSchedule(auth, body);
  }

  @Get('telephony/config')
  @ApiOperation({
    summary:
      'Get workspace Cloud Telephony Bridge config (Exotel / Tata Tele / Twilio) with masked secrets',
  })
  async getTelephonyConfig(
    @Headers('authorization') authorization: string | undefined,
  ) {
    const auth = await this.callsService.verifyAuthHeader(authorization);
    return this.callsService.getCloudTelephonyConfig(auth);
  }

  @Post('telephony/config')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Configure workspace Cloud Telephony provider credentials (Exotel / Tata Tele / Twilio)',
  })
  @ApiBody({ type: UpdateCloudTelephonyConfigDto })
  async updateTelephonyConfig(
    @Headers('authorization') authorization: string | undefined,
    @Body() dto: UpdateCloudTelephonyConfigDto,
  ) {
    const auth = await this.callsService.verifyAuthHeader(authorization);
    return this.callsService.updateCloudTelephonyConfig(auth, dto);
  }

  @Post('dial-bridge')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Path 2 Cloud-Telephony Progressive Bridge: invoke configured Exotel/Tata Tele/Twilio adapter to connect Agent -> Buyer',
  })
  @ApiBody({ type: InitiateBridgeDialDto })
  async initiateBridgeDial(
    @Headers('authorization') authorization: string | undefined,
    @Body() dto: InitiateBridgeDialDto,
    @Req() req?: Request,
  ) {
    const auth = await this.callsService.verifyAuthHeader(authorization);
    const proto = String(req?.headers?.['x-forwarded-proto'] || req?.protocol || 'http');
    const host = String(req?.headers?.host || '');
    const baseUrl = host ? `${proto}://${host}` : undefined;
    return this.callsService.initiateBridgeDial(auth, dto, baseUrl);
  }

  @Post('telephony/webhook/:provider')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Unified Cloud-Telephony webhook endpoint normalizing Exotel, Tata Tele & Twilio call events and emitting WebSocket updates',
  })
  async receiveTelephonyWebhook(
    @Param('provider') provider: string,
    @Body() body: Record<string, unknown>,
  ) {
    const res = await this.callsService.handleTelephonyWebhook(provider, body || {});
    if (res.matched && res.tenantId && res.callId) {
      this.callsGateway?.emitTelephonyStatus(res.tenantId, res.callerId, {
        callId: res.callId,
        provider: res.provider || provider,
        providerCallSid: res.providerCallSid || '',
        status: res.status || 'completed',
        durationSeconds: res.durationSeconds || 0,
        recordingUrl: res.recordingUrl,
      });
    }
    return res;
  }

  @Get('public/link/:token')
  @ApiOperation({
    summary:
      'Public endpoint: verify Customer Click-to-Call token and inspect assigned agent availability',
    description: 'Validates a customer callback share token without workspace login.',
  })
  @ApiParam({ name: 'token', description: 'Unique public click-to-call token' })
  async getPublicCallLink(@Param('token') token: string) {
    return this.callsService.getPublicCallLinkInfo(token);
  }

  @Post('public/link/:token/callback')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Public endpoint: log a customer callback request & high-priority task when agent is offline/busy',
    description: 'Submits a customer callback request on a public click-to-call share link.',
  })
  @ApiParam({ name: 'token', description: 'Unique public click-to-call token' })
  @ApiBody({ type: PublicCallCallbackDto })
  async submitPublicCallback(
    @Param('token') token: string,
    @Body() dto: PublicCallCallbackDto,
  ) {
    return this.callsService.submitPublicCallbackRequest(token, dto);
  }

  @Get(':id/telemetry')
  @ApiOperation({
    summary:
      'Get aggregated connection summary and ordered WebRTC telemetry snapshots for a call (Super Admin requires ?supportReason=)',
  })
  @ApiParam({ name: 'id', description: 'Call log record ID' })
  @ApiQuery({ name: 'supportReason', required: false })
  async getCallTelemetry(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
    @Query('supportReason') supportReason?: string,
    @Req() req?: Request,
  ) {
    const auth = await this.callsService.verifyAuthHeader(authorization);
    return this.callsService.getCallTelemetry(auth, id, supportReason, {
      ip: req?.ip || '',
      userAgent: String(req?.headers?.['user-agent'] || ''),
      requestId: String(req?.headers?.['x-request-id'] || ''),
    });
  }

  @Post(':id/support-access')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Audited Super Admin Support Access: reveal participant identities & telemetry samples for a call given a mandatory ticket/reason (writes immutable audit log)',
    description: 'Requires super_admin role and a reason (min 5 chars); writes audit logs to both tenant and platform trails.',
  })
  @ApiParam({ name: 'id', description: 'Call log record ID' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['reason'],
      properties: {
        reason: { type: 'string', example: 'Ticket #412 TURN packet loss diagnostics' },
      },
    },
  })
  async requestSupportReveal(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
    @Body() body: { reason?: string },
    @Req() req?: Request,
  ) {
    const auth = await this.callsService.verifyAuthHeader(authorization);
    return this.callsService.requestCallSupportReveal(
      auth,
      id,
      body?.reason || '',
      {
        ip: req?.ip || '',
        userAgent: String(req?.headers?.['user-agent'] || ''),
        requestId: String(req?.headers?.['x-request-id'] || ''),
      },
    );
  }

  @Post(':id/disposition')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Save call notes, outcome tag, CRM record link + timeline activity, and optional follow-up task',
  })
  @ApiParam({ name: 'id', description: 'Call log record ID' })
  @ApiBody({ type: SaveCallDispositionDto })
  async saveDisposition(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
    @Body() dto: SaveCallDispositionDto,
  ) {
    const auth = await this.callsService.verifyAuthHeader(authorization);
    return this.callsService.saveCallDisposition(auth, id, dto);
  }

  @Post(':id/resolve-callback')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Mark a missed call or customer callback request as Called Back / Resolved (or reopen it)',
    description: 'Updates resolved state on a missed-call or callback log entry.',
  })
  @ApiParam({ name: 'id', description: 'Call log record ID' })
  @ApiBody({
    required: false,
    schema: {
      type: 'object',
      properties: {
        resolved: { type: 'boolean', example: true },
      },
    },
  })
  async resolveCallback(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
    @Body() body: { resolved?: boolean },
  ) {
    const auth = await this.callsService.verifyAuthHeader(authorization);
    return this.callsService.toggleCallbackResolved(auth, id, body?.resolved);
  }

  @Post(':id/recording')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Upload or attach a Web Audio / MediaRecorder call recording (Cloudinary + history playback)',
  })
  @ApiParam({ name: 'id', description: 'Call log record ID' })
  @ApiBody({ type: UploadCallRecordingDto })
  async uploadRecording(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
    @Body() dto: UploadCallRecordingDto,
  ) {
    const auth = await this.callsService.verifyAuthHeader(authorization);
    return this.callsService.saveCallRecording(auth, id, dto);
  }

  @Post(':id/ai-transcribe')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      '1-Click AI transcription, buyer objection extraction, sentiment analysis & follow-up task suggestion',
  })
  async aiTranscribeCall(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
    @Body() body?: { customTranscript?: string; forceRefresh?: boolean },
  ) {
    const auth = await this.callsService.verifyAuthHeader(authorization);
    return this.callsService.transcribeAndAnalyzeCall(auth, id, body);
  }

  @Post(':id/ai-create-task')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Create a follow-up task directly from AI call summary suggestion',
  })
  async aiCreateSuggestedTask(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
    @Body() body?: { title?: string },
  ) {
    const auth = await this.callsService.verifyAuthHeader(authorization);
    return this.callsService.createSuggestedTaskFromCall(
      auth,
      id,
      body?.title,
    );
  }

  @Post(':id/telemetry')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Record a periodic or final WebRTC candidate-pair telemetry snapshot for a call',
  })
  @ApiParam({ name: 'id', description: 'Call log record ID' })
  @ApiBody({ type: CallTelemetrySnapshotDto })
  async recordTelemetry(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
    @Body() dto: CallTelemetrySnapshotDto,
  ) {
    const auth = await this.callsService.verifyAuthHeader(authorization);
    return this.callsService.recordTelemetrySample(auth, id, dto);
  }
}
