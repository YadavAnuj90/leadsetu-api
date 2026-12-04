export type CloudTelephonyProvider = 'exotel' | 'tata_tele' | 'twilio';

export type DialTransportChannel =
  | 'sim_mobile'
  | 'whatsapp_voice'
  | 'cloud_telephony';

export type NormalizedBridgeStatus =
  | 'queued'
  | 'ringing'
  | 'answered'
  | 'completed'
  | 'busy'
  | 'no_answer'
  | 'failed';

export interface CloudTelephonyCredentials {
  provider: CloudTelephonyProvider;
  enabled: boolean;
  accountSid?: string;
  subdomain?: string;
  callerId?: string;
  defaultAgentPhone?: string;
  apiKey?: string;
  apiToken?: string;
}

export interface OutboundBridgeDialRequest {
  tenantId: string;
  userId: string;
  leadId: string;
  leadName: string;
  customerPhone: string;
  agentPhone: string;
  callerId: string;
  callLogId: string;
  callbackWebhookUrl: string;
  credentials: CloudTelephonyCredentials;
}

export interface OutboundBridgeDialResult {
  accepted: boolean;
  provider: CloudTelephonyProvider;
  providerCallSid: string;
  status: 'queued' | 'ringing' | 'failed';
  error?: string;
}

export interface NormalizedTelephonyWebhookEvent {
  provider: CloudTelephonyProvider;
  providerCallSid: string;
  customCallLogId?: string;
  status: NormalizedBridgeStatus;
  durationSeconds: number;
  recordingUrl?: string;
  disconnectReason?: string;
}

export interface CloudTelephonyAdapter {
  readonly provider: CloudTelephonyProvider;
  readonly displayName: string;
  initiateAgentBridgeDial(
    req: OutboundBridgeDialRequest,
  ): Promise<OutboundBridgeDialResult>;
  normalizeWebhookEvent(
    payload: Record<string, unknown>,
  ): NormalizedTelephonyWebhookEvent | null;
}

export function normalizeProviderBridgeStatus(
  rawStatus: unknown,
): NormalizedBridgeStatus {
  const s = String(rawStatus || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  if (['queued', 'initiated', 'created'].includes(s)) return 'queued';
  if (['ringing', 'agent_ringing', 'customer_ringing'].includes(s)) {
    return 'ringing';
  }
  if (['in_progress', 'answered', 'connected', 'live'].includes(s)) {
    return 'answered';
  }
  if (['completed', 'done', 'ended'].includes(s)) return 'completed';
  if (['busy', 'user_busy'].includes(s)) return 'busy';
  if (['no_answer', 'noanswer', 'missed', 'rnr', 'timeout', 'canceled', 'cancelled'].includes(s)) {
    return 'no_answer';
  }
  return 'failed';
}
