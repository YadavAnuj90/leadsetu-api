import { Injectable } from '@nestjs/common';
import axios from 'axios';
import {
  normalizeProviderBridgeStatus,
  type CloudTelephonyAdapter,
  type NormalizedTelephonyWebhookEvent,
  type OutboundBridgeDialRequest,
  type OutboundBridgeDialResult,
} from './telephony-adapter.interface';

@Injectable()
export class ExotelTelephonyAdapter implements CloudTelephonyAdapter {
  readonly provider = 'exotel' as const;
  readonly displayName = 'Exotel Cloud Telephony (India)';

  async initiateAgentBridgeDial(
    req: OutboundBridgeDialRequest,
  ): Promise<OutboundBridgeDialResult> {
    const { accountSid, apiKey, apiToken, subdomain } = req.credentials;
    if (!accountSid || !apiKey || !apiToken) {
      return {
        accepted: false,
        provider: this.provider,
        providerCallSid: '',
        status: 'failed',
        error:
          'Exotel credentials incomplete. Configure Account SID, API Key & API Token in Calling Settings.',
      };
    }

    const host = subdomain?.trim() || 'api.exotel.com';
    const url = `https://${host}/v1/Accounts/${encodeURIComponent(accountSid)}/Calls/connect.json`;
    const authHeader = `Basic ${Buffer.from(`${apiKey}:${apiToken}`).toString('base64')}`;

    const body = new URLSearchParams({
      From: req.agentPhone,
      To: req.customerPhone,
      CallerId: req.callerId,
      StatusCallback: req.callbackWebhookUrl,
      CustomField: req.callLogId,
      Record: 'true',
    });

    try {
      const { data } = await axios.post<{ Call?: { Sid?: string } }>(
        url,
        body.toString(),
        {
          headers: {
            Authorization: authHeader,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          timeout: 10_000,
        },
      );
      const sid = String(data?.Call?.Sid || '').trim();
      return {
        accepted: Boolean(sid),
        provider: this.provider,
        providerCallSid: sid,
        status: sid ? 'ringing' : 'failed',
        error: sid ? undefined : 'Exotel did not return a Call SID.',
      };
    } catch (err) {
      return {
        accepted: false,
        provider: this.provider,
        providerCallSid: '',
        status: 'failed',
        error: err instanceof Error ? err.message : 'Exotel API call failed.',
      };
    }
  }

  normalizeWebhookEvent(
    payload: Record<string, unknown>,
  ): NormalizedTelephonyWebhookEvent | null {
    const sid = String(payload?.CallSid || payload?.Sid || '').trim();
    const customCallLogId = String(payload?.CustomField || '').trim();
    if (!sid && !customCallLogId) return null;

    return {
      provider: this.provider,
      providerCallSid: sid,
      customCallLogId: customCallLogId || undefined,
      status: normalizeProviderBridgeStatus(payload?.Status),
      durationSeconds: Math.max(
        0,
        Math.round(
          Number(payload?.ConversationDuration ?? payload?.DialCallDuration ?? payload?.Duration ?? 0) || 0,
        ),
      ),
      recordingUrl: payload?.RecordingUrl
        ? String(payload.RecordingUrl).trim()
        : undefined,
      disconnectReason: payload?.Reason ? String(payload.Reason).trim() : undefined,
    };
  }
}
