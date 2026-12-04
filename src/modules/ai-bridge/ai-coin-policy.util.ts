/**
 * DialMint Two-Bucket AI Coin Wallet & Consent-First Automation Policy
 * -------------------------------------------------------------------
 * Bucket A (Plan Monthly Coins): Included in subscription; resets each billing cycle.
 * Bucket B (Top-Up Wallet Coins): Prepaid packs bought on-platform; never resets on renewal.
 *
 * Consent-First Rule: All automatic background AI actions (auto-transcribe,
 * auto-summarize, auto-autopilot) default to OFF until Workspace Admin opts in.
 */

export type PlanTierKey = 'starter' | 'growth' | 'enterprise';

export const PLAN_MONTHLY_AI_COINS: Record<PlanTierKey, number> = {
  starter: 300,
  growth: 1500,
  enterprise: 4000,
};

export type AiCoinActionKey =
  | 'text_draft'
  | 'summary'
  | 'scoring'
  | 'copilot'
  | 'autopilot_reply'
  | 'voice_quote'
  | 'voice_transcript'
  | 'call_audit';

export const AI_COIN_WEIGHTS: Record<AiCoinActionKey, number> = {
  text_draft: 1,
  summary: 1,
  scoring: 1,
  copilot: 1,
  autopilot_reply: 2,
  voice_quote: 3,
  voice_transcript: 4,
  call_audit: 6,
};

export interface AiControlPolicy {
  /** Allow reps to manually click Smart Draft, Summary & Transcribe buttons. */
  manualAiButtonsEnabled: boolean;
  /** Consent-first opt-in: auto-transcribe inbound WhatsApp voice notes (>3s). Default OFF. */
  autoTranscribeVoiceNotes: boolean;
  /** Consent-first opt-in: auto-summarize & draft on inbound messages (>=4 words). Default OFF. */
  autoSummarizeInbound: boolean;
  /** Consent-first opt-in: 24x7 AI Autopilot auto-reply on inbound messages. Default OFF. */
  autoAiAutopilot: boolean;
  /** Safety valve: pause background Auto-AI once total remaining coins drop to or below this reserve. */
  autoPauseReserveCoins: number;
  /** Default daily AI Coin ceiling per manager/agent user. */
  perRepDailyCoinLimit: number;
}

export const DEFAULT_AI_CONTROL_POLICY: AiControlPolicy = {
  manualAiButtonsEnabled: true,
  autoTranscribeVoiceNotes: false,
  autoSummarizeInbound: false,
  autoAiAutopilot: false,
  autoPauseReserveCoins: 25,
  perRepDailyCoinLimit: 50,
};

export function normalizeAiControlPolicy(raw?: unknown): AiControlPolicy {
  const obj =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const reserveNum = Number(obj.autoPauseReserveCoins);
  const dailyNum = Number(obj.perRepDailyCoinLimit);

  return {
    manualAiButtonsEnabled:
      typeof obj.manualAiButtonsEnabled === 'boolean'
        ? obj.manualAiButtonsEnabled
        : DEFAULT_AI_CONTROL_POLICY.manualAiButtonsEnabled,
    autoTranscribeVoiceNotes:
      typeof obj.autoTranscribeVoiceNotes === 'boolean'
        ? obj.autoTranscribeVoiceNotes
        : DEFAULT_AI_CONTROL_POLICY.autoTranscribeVoiceNotes,
    autoSummarizeInbound:
      typeof obj.autoSummarizeInbound === 'boolean'
        ? obj.autoSummarizeInbound
        : DEFAULT_AI_CONTROL_POLICY.autoSummarizeInbound,
    autoAiAutopilot:
      typeof obj.autoAiAutopilot === 'boolean'
        ? obj.autoAiAutopilot
        : DEFAULT_AI_CONTROL_POLICY.autoAiAutopilot,
    autoPauseReserveCoins:
      Number.isFinite(reserveNum) && reserveNum >= 0
        ? Math.min(5000, Math.round(reserveNum))
        : DEFAULT_AI_CONTROL_POLICY.autoPauseReserveCoins,
    perRepDailyCoinLimit:
      Number.isFinite(dailyNum) && dailyNum >= 0
        ? Math.min(5000, Math.round(dailyNum))
        : DEFAULT_AI_CONTROL_POLICY.perRepDailyCoinLimit,
  };
}

export interface TwoBucketAiBalance {
  planCoinsLimit: number;
  planCoinsUsed: number;
  planCoinsRemaining: number;
  walletCoinsRemaining: number;
  totalCoinsRemaining: number;
}

export function computeTwoBucketAiBalance(params: {
  plan?: string;
  quotas?: {
    maxMonthlyAiCalls?: number;
    aiCallsUsed?: number;
    addonAiCalls?: number;
    aiWalletCoins?: number;
  } | null;
}): TwoBucketAiBalance {
  const planKey: PlanTierKey =
    params.plan === 'starter' ||
    params.plan === 'growth' ||
    params.plan === 'enterprise'
      ? params.plan
      : 'growth';
  const q = params.quotas || {};

  // Bucket B: Prepaid rollover Top-Up Wallet coins (falls back gracefully to legacy addonAiCalls)
  const walletCoinsRemaining = Math.max(
    0,
    Math.round(Number(q.aiWalletCoins ?? q.addonAiCalls ?? 0)),
  );

  // Bucket A: Plan monthly allowance (if legacy maxMonthlyAiCalls was already bumped by addonAiCalls before separation, subtract legacy offset cleanly)
  const defaultPlanLimit = PLAN_MONTHLY_AI_COINS[planKey];
  const rawMax = Number(q.maxMonthlyAiCalls);
  const legacyAddon = Number(q.addonAiCalls ?? 0);
  const hasExplicitWalletField = typeof q.aiWalletCoins === 'number';
  const inferredPlanLimit = Number.isFinite(rawMax)
    ? hasExplicitWalletField
      ? rawMax
      : Math.max(0, rawMax - legacyAddon)
    : defaultPlanLimit;

  const planCoinsLimit = Math.max(0, Math.round(inferredPlanLimit));
  const planCoinsUsed = Math.max(0, Math.round(Number(q.aiCallsUsed ?? 0)));
  const planCoinsRemaining = Math.max(0, planCoinsLimit - planCoinsUsed);

  return {
    planCoinsLimit,
    planCoinsUsed,
    planCoinsRemaining,
    walletCoinsRemaining,
    totalCoinsRemaining: planCoinsRemaining + walletCoinsRemaining,
  };
}

export function resolveCoinWeightForAiPath(
  path: string,
  payload?: Record<string, unknown>,
): { action: AiCoinActionKey; coins: number } {
  const mode = String(payload?.mode || '');
  const context =
    payload?.context && typeof payload.context === 'object'
      ? (payload.context as Record<string, unknown>)
      : {};

  if (path.includes('whatsapp-call-postprocess')) {
    const secs = Number(context.durationSeconds || 0);
    const isCallAudit = secs > 0 || Boolean(context.agentName);
    const mins = Math.max(1, Math.ceil((secs || 60) / 60));
    if (isCallAudit) {
      return {
        action: 'call_audit',
        coins: Math.min(30, mins * AI_COIN_WEIGHTS.call_audit),
      };
    }
    return {
      action: 'voice_transcript',
      coins: Math.min(20, mins * AI_COIN_WEIGHTS.voice_transcript),
    };
  }

  if (path.includes('dealer-desk')) {
    return { action: 'voice_quote', coins: AI_COIN_WEIGHTS.voice_quote };
  }
  if (path.includes('voice-crm')) {
    return {
      action: 'voice_transcript',
      coins: AI_COIN_WEIGHTS.voice_transcript,
    };
  }
  if (mode === 'autopilot') {
    return { action: 'autopilot_reply', coins: AI_COIN_WEIGHTS.autopilot_reply };
  }
  if (path.includes('/chat')) {
    return { action: 'copilot', coins: AI_COIN_WEIGHTS.copilot };
  }
  if (path.includes('summarize')) {
    return { action: 'summary', coins: AI_COIN_WEIGHTS.summary };
  }
  return { action: 'text_draft', coins: AI_COIN_WEIGHTS.text_draft };
}

const NOISE_ONLY_RE =
  /^(hi+|hey+|hello+|namaste|ok+|okay|k+|ji+|haan+|hmm+|yes|no|thanks|thank\s*you|thx|ty|good\s*(morning|afternoon|evening|night)|bye+|done|sure|fine|great|stop|unsubscribe|cancel|dnd|opt\s*out)$/i;

/** Zero-cost gate to skip obvious acks/greetings before running background AI. */
export function isLowSignalNoiseMessage(text?: string): boolean {
  const clean = String(text || '')
    .replace(/[\p{Emoji_Presentation}\p{Extended_Pictographic}]/gu, '')
    .trim();
  if (!clean) return true;
  if (NOISE_ONLY_RE.test(clean)) return true;

  // Keep short commercial queries containing digits/prices/GST/quote keywords
  if (
    /(\d+|₹|rs\b|price|rate|cost|quote|gst|qty|quantity|order|moq|catalog|brochure)/i.test(
      clean,
    )
  ) {
    return false;
  }

  const wordCount = clean.split(/\s+/).filter(Boolean).length;
  return wordCount < 4;
}
