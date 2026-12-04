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
export class TataTeleTelephonyAdapter implements CloudTelephonyAdapter {
  readonly provider = 'tata_tele' as const;
  readonly displayName = 'Tata Tele Smartflo';

  async initiateAgentBridgeDial(
    req: OutboundBridgeDialRequest,
  ): Promise<OutboundBridgeDialResult> {
    const { apiToken } = req.credentials;
    if (!apiToken) {
      return {
        accepted: false,
        provider: this.provider,
        providerCallSid: '',
        status: 'failed',
        error:
          'Tata Tele Smartflo Bearer Token is required in Calling Settings.',
      };
    }

    try {
      const { data } = await axios.post<{ call_id?: string; ref_id?: string; message?: string }>(
        'https://api-smartflo.tatateleservices.com/v1/click_to_call',
        {
          agent_number: req.agentPhone,
          destination_number: req.customerPhone,
          caller_id: req.callerId,
          custom_identifier: req.callLogId,
        },
        {
          headers: {
            Authorization: `Bearer ${apiToken}`,
            'Content-Type': 'application/json',
          },
          timeout: 10_000,
        },
      );
      const sid = String(data?.call_id || data?.ref_id || '').trim();
      return {
        accepted: Boolean(sid),
        provider: this.provider,
        providerCallSid: sid,
        status: sid ? 'ringing' : 'failed',
        error: sid ? undefined : data?.message || 'Tata Smartflo did not return a call_id.',
      };
    } catch (err) {
      return {
        accepted: false,
        provider: this.provider,
        providerCallSid: '',
        status: 'failed',
        error:
          err instanceof Error ? err.message : 'Tata Smartflo API call failed.',
      };
    }
  }

  normalizeWebhookEvent(
    payload: Record<string, unknown>,
  ): NormalizedTelephonyWebhookEvent | null {
    const sid = String(payload?.call_id || payload?.uuid || '').trim();
    const customCallLogId = String(payload?.custom_identifier || '').trim();
    if (!sid && !customCallLogId) return null;

    return {
      provider: this.provider,
      providerCallSid: sid,
      customCallLogId: customCallLogId || undefined,
      status: normalizeProviderBridgeStatus(
        payload?.call_status || payload?.status,
      ),
      durationSeconds: Math.max(
        0,
        Math.round(Number(payload?.duration ?? payload?.billsec ?? 0) || 0),
      ),
      recordingUrl: payload?.recording_url
        ? String(payload.recording_url).trim()
        : undefined,
      disconnectReason: payload?.hangup_cause
        ? String(payload.hangup_cause).trim()
        : undefined,
    };
  }
}
