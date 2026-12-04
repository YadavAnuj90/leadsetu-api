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
export class TwilioTelephonyAdapter implements CloudTelephonyAdapter {
  readonly provider = 'twilio' as const;
  readonly displayName = 'Twilio Programmable Voice';

  async initiateAgentBridgeDial(
    req: OutboundBridgeDialRequest,
  ): Promise<OutboundBridgeDialResult> {
    const { accountSid, apiToken } = req.credentials;
    if (!accountSid || !apiToken) {
      return {
        accepted: false,
        provider: this.provider,
        providerCallSid: '',
        status: 'failed',
        error:
          'Twilio Account SID & Auth Token are required in Calling Settings.',
      };
    }

    const url = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Calls.json`;
    const authHeader = `Basic ${Buffer.from(`${accountSid}:${apiToken}`).toString('base64')}`;

    const twiml = `<Response><Dial callerId="${req.callerId.replace(/[<>&"']/g, '')}" record="record-from-answer">${req.customerPhone.replace(/[<>&"']/g, '')}</Dial></Response>`;
    const body = new URLSearchParams({
      To: req.agentPhone,
      From: req.callerId,
      Twiml: twiml,
      StatusCallback: req.callbackWebhookUrl,
      StatusCallbackEvent: 'ringing answered completed',
    });

    try {
      const { data } = await axios.post<{ sid?: string }>(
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
      const sid = String(data?.sid || '').trim();
      return {
        accepted: Boolean(sid),
        provider: this.provider,
        providerCallSid: sid,
        status: sid ? 'ringing' : 'failed',
        error: sid ? undefined : 'Twilio did not return a Call SID.',
      };
    } catch (err) {
      return {
        accepted: false,
        provider: this.provider,
        providerCallSid: '',
        status: 'failed',
        error: err instanceof Error ? err.message : 'Twilio API call failed.',
      };
    }
  }

  normalizeWebhookEvent(
    payload: Record<string, unknown>,
  ): NormalizedTelephonyWebhookEvent | null {
    const sid = String(payload?.CallSid || '').trim();
    if (!sid) return null;

    return {
      provider: this.provider,
      providerCallSid: sid,
      status: normalizeProviderBridgeStatus(payload?.CallStatus),
      durationSeconds: Math.max(
        0,
        Math.round(Number(payload?.CallDuration ?? payload?.Duration ?? 0) || 0),
      ),
      recordingUrl: payload?.RecordingUrl
        ? String(payload.RecordingUrl).trim()
        : undefined,
    };
  }
}
