import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type TenantDocument = HydratedDocument<Tenant>;

@Schema({ _id: false })
export class TenantQuotas {
  @Prop({ type: Number, default: 2500 })
  maxMonthlyAiCalls!: number;

  @Prop({ type: Number, default: 5000 })
  maxMonthlyWhatsapp!: number;

  @Prop({ type: Number, default: 0 })
  aiCallsUsed!: number;

  @Prop({ type: Number, default: 0 })
  whatsappUsed!: number;

  @Prop({ type: Number, default: 2048 })
  maxStorageMb!: number;

  @Prop({ type: Number, default: 0 })
  aiCostInr?: number;

  @Prop({ type: Number, default: 0 })
  whatsappCostInr?: number;

  @Prop({ type: Number, default: 0 })
  addonAiCalls?: number;

  /** Bucket B: Prepaid rollover Top-Up AI Coins (persists across monthly plan renewals). */
  @Prop({ type: Number, default: 0 })
  aiWalletCoins?: number;

  @Prop({ type: Number, default: 0 })
  addonWhatsapp?: number;

  @Prop({ type: Array, default: [] })
  aiCoinLedger?: Array<{
    id: string;
    action: string;
    coins: number;
    source: 'plan' | 'wallet' | 'topup' | 'grant';
    detail?: string;
    userId?: string;
    createdAt: string;
  }>;

  @Prop({ trim: true, default: '' })
  lastMeterResetAt?: string;
}

export const TenantQuotasSchema = SchemaFactory.createForClass(TenantQuotas);

@Schema({ _id: false })
export class TenantSecurityPolicy {
  @Prop({ type: Boolean, default: false })
  enforcePhoneMasking!: boolean;

  @Prop({ type: Boolean, default: true })
  lockAgentExport!: boolean;

  @Prop({ type: Boolean, default: true })
  requireStrongPassword!: boolean;

  @Prop({ type: Number, default: 24 })
  sessionTtlHours!: number;

  @Prop({ type: Boolean, default: true })
  allowImpersonation!: boolean;

  @Prop({ type: [String], default: [] })
  ipAllowlist!: string[];

  @Prop({ trim: true, default: '' })
  suspensionReason!: string;

  @Prop({ trim: true, default: '' })
  suspendedAt!: string;
}

export const TenantSecurityPolicySchema = SchemaFactory.createForClass(
  TenantSecurityPolicy,
);

@Schema({ _id: false })
export class SubscriptionInvoiceRecord {
  @Prop({ required: true, trim: true })
  id!: string;

  @Prop({ required: true, trim: true })
  invoiceNumber!: string;

  @Prop({ required: true, enum: ['starter', 'growth', 'enterprise'] })
  plan!: 'starter' | 'growth' | 'enterprise';

  @Prop({ required: true, trim: true })
  planName!: string;

  @Prop({ default: 'monthly', enum: ['monthly', 'annual'] })
  billingCycle!: 'monthly' | 'annual';

  @Prop({ type: Number, default: 12 })
  seatsIncluded!: number;

  @Prop({ type: Number, required: true })
  baseAmount!: number;

  @Prop({ type: Number, default: 18 })
  gstRate!: number;

  @Prop({ type: Number, default: 0 })
  cgstAmount!: number;

  @Prop({ type: Number, default: 0 })
  sgstAmount!: number;

  @Prop({ type: Number, default: 0 })
  igstAmount!: number;

  @Prop({ type: Number, required: true })
  totalAmount!: number;

  @Prop({
    default: 'paid',
    enum: ['paid', 'trial_complimentary', 'complimentary_grant', 'refunded', 'voided'],
  })
  status!: 'paid' | 'trial_complimentary' | 'complimentary_grant' | 'refunded' | 'voided';

  @Prop({ type: Number, default: 0 })
  discountAmount?: number;

  @Prop({ type: Number, default: 0 })
  proratedCreditAmount?: number;

  @Prop({ trim: true, uppercase: true, default: '' })
  couponCode?: string;

  @Prop({ trim: true, uppercase: true, default: '' })
  partnerCode?: string;

  @Prop({ type: Number, default: 0 })
  tdsDeducted?: number;

  @Prop({ trim: true, default: '' })
  refundReason?: string;

  @Prop({ trim: true, default: '' })
  refundedAt?: string;

  @Prop({ trim: true, default: '' })
  issuedByEmail?: string;

  @Prop({ default: 'Razorpay / UPI-NEFT', trim: true })
  paymentMode!: string;

  @Prop({ trim: true, default: '' })
  paymentReference!: string;

  @Prop({ required: true, trim: true })
  issuedAt!: string;

  @Prop({ required: true, trim: true })
  periodStart!: string;

  @Prop({ required: true, trim: true })
  periodEnd!: string;

  @Prop({ default: '998314', trim: true })
  sacCode!: string;

  @Prop({ trim: true, default: '' })
  greetingNote!: string;

  @Prop({ trim: true, default: '' })
  buyerCompany!: string;

  @Prop({ trim: true, default: '' })
  buyerGstin!: string;

  @Prop({ trim: true, default: '' })
  buyerState!: string;

  @Prop({ trim: true, default: '' })
  buyerAddress!: string;

  @Prop({ trim: true, default: '' })
  buyerEmail!: string;

  @Prop({ trim: true, default: 'DialMint Technologies (Anujalite Tech Pvt. Ltd.)' })
  sellerCompany!: string;

  @Prop({ trim: true, default: '07AABCL4821K1Z5' })
  sellerGstin!: string;

  @Prop({
    trim: true,
    default:
      'Tower B, 7th Floor, Sector 62, Noida Electronic City, UP – 201309, India',
  })
  sellerAddress!: string;

  @Prop({ trim: true, default: 'billing@dialmint.in' })
  sellerEmail!: string;
}

export const SubscriptionInvoiceRecordSchema = SchemaFactory.createForClass(
  SubscriptionInvoiceRecord,
);

/** Company Admin request for an AI / WhatsApp quota top-up, resolved by Super Admin. */
@Schema({ _id: false })
export class TopupRequestRecord {
  @Prop({ required: true, trim: true })
  id!: string;

  @Prop({ required: true, enum: ['ai', 'whatsapp'] })
  resource!: 'ai' | 'whatsapp';

  @Prop({ type: Number, required: true })
  quantity!: number;

  @Prop({ trim: true, default: '' })
  note!: string;

  @Prop({ default: 'pending', enum: ['pending', 'approved', 'rejected'] })
  status!: 'pending' | 'approved' | 'rejected';

  @Prop({ trim: true, default: '' })
  requestedByUserId!: string;

  @Prop({ trim: true, default: '' })
  requestedByName!: string;

  @Prop({ trim: true, default: '' })
  requestedByEmail!: string;

  @Prop({ trim: true, default: '' })
  createdAt!: string;

  @Prop({ trim: true, default: '' })
  resolvedAt!: string;

  @Prop({ trim: true, default: '' })
  resolvedByEmail!: string;

  @Prop({ trim: true, default: '' })
  resolutionNote!: string;

  @Prop({ type: Number, default: 0 })
  grantedQuantity!: number;
}

export const TopupRequestRecordSchema = SchemaFactory.createForClass(TopupRequestRecord);

/** Customer owner-initiated GST Credit Note / Refund request resolved by Super Admin. */
@Schema({ _id: false })
export class SubscriptionRefundRequestRecord {
  @Prop({ required: true, trim: true })
  id!: string;

  @Prop({ required: true, trim: true })
  invoiceId!: string;

  @Prop({ required: true, trim: true })
  invoiceNumber!: string;

  @Prop({ type: Number, required: true })
  amountInr!: number;

  @Prop({ required: true, trim: true })
  reason!: string;

  @Prop({ default: 'pending', enum: ['pending', 'approved', 'rejected'] })
  status!: 'pending' | 'approved' | 'rejected';

  @Prop({ trim: true, default: '' })
  requestedByUserId!: string;

  @Prop({ trim: true, default: '' })
  requestedByName!: string;

  @Prop({ trim: true, default: '' })
  requestedByEmail!: string;

  @Prop({ required: true, trim: true })
  createdAt!: string;

  @Prop({ trim: true, default: '' })
  resolvedAt!: string;

  @Prop({ trim: true, default: '' })
  resolvedByEmail!: string;

  @Prop({ trim: true, default: '' })
  resolutionNote!: string;
}

export const SubscriptionRefundRequestRecordSchema =
  SchemaFactory.createForClass(SubscriptionRefundRequestRecord);

@Schema({ _id: false })
export class SubscriptionLifecycleState {
  @Prop({ type: Boolean, default: true })
  autoRenew!: boolean;

  @Prop({ type: Boolean, default: false })
  cancelAtPeriodEnd!: boolean;

  @Prop({ trim: true, default: '' })
  cancellationReason!: string;

  @Prop({ trim: true, default: '' })
  cancelledAt!: string;

  @Prop({ trim: true, default: '' })
  scheduledDowngradePlan!: '' | 'starter' | 'growth' | 'enterprise';

  @Prop({ trim: true, default: '' })
  scheduledDowngradeCycle!: '' | 'monthly' | 'annual';

  @Prop({ trim: true, default: '' })
  scheduledForDate!: string;
}

export const SubscriptionLifecycleStateSchema = SchemaFactory.createForClass(
  SubscriptionLifecycleState,
);

/** Per-tenant Official Meta WhatsApp Cloud API credentials & connection state. */
@Schema({ _id: false })
export class WhatsAppCloudConfig {
  @Prop({ type: Boolean, default: false })
  enabled!: boolean;

  @Prop({
    default: 'not_connected',
    enum: ['not_connected', 'own_embedded', 'leadsetu_managed', 'manual'],
  })
  connectionMode?: 'not_connected' | 'own_embedded' | 'leadsetu_managed' | 'manual';

  @Prop({ trim: true, default: '' })
  phoneNumberId!: string;

  @Prop({ trim: true, default: '' })
  wabaId!: string;

  @Prop({ trim: true, default: '' })
  businessDisplayName!: string;

  @Prop({ trim: true, default: '' })
  verifiedPhoneNumber!: string;

  @Prop({ trim: true, default: '' })
  accessTokenEncrypted!: string;

  @Prop({ trim: true, default: '' })
  accessTokenMask!: string;

  @Prop({ trim: true, default: '' })
  appSecretEncrypted!: string;

  @Prop({ trim: true, default: '' })
  appSecretMask!: string;

  @Prop({ trim: true, default: '' })
  verifyToken!: string;

  @Prop({ trim: true, default: '' })
  lastTestedAt!: string;

  @Prop({ trim: true, default: '' })
  qualityRating?: string;

  @Prop({ trim: true, default: '' })
  messagingLimitTier?: string;

  @Prop({
    default: 'untested',
    enum: ['untested', 'connected', 'error'],
  })
  lastTestStatus!: 'untested' | 'connected' | 'error';

  @Prop({ trim: true, default: '' })
  lastError!: string;

  @Prop({ trim: true, default: '' })
  updatedAt!: string;
}

export const WhatsAppCloudConfigSchema =
  SchemaFactory.createForClass(WhatsAppCloudConfig);

/** Per-tenant Meta Ads Click-to-WhatsApp & Conversions API (CAPI) settings. */
@Schema({ _id: false })
export class MetaCapiConfig {
  @Prop({ type: Boolean, default: false })
  enabled!: boolean;

  @Prop({ trim: true, default: '' })
  pixelId!: string;

  @Prop({ trim: true, default: '' })
  accessTokenEncrypted!: string;

  @Prop({ trim: true, default: '' })
  accessTokenMask!: string;

  @Prop({ trim: true, default: '' })
  testEventCode!: string;

  @Prop({ type: Boolean, default: true })
  autoFireOnCtwaInbound!: boolean;

  @Prop({ type: Boolean, default: true })
  autoFireOnLeadQualified!: boolean;

  @Prop({ type: Boolean, default: true })
  autoFireOnDealWon!: boolean;

  @Prop({ type: Boolean, default: true })
  autoFireOnInvoicePaid!: boolean;

  @Prop({ type: Number, default: 0 })
  monthlyAdSpendInr?: number;

  @Prop({ trim: true, default: '' })
  lastFiredAt!: string;

  @Prop({ trim: true, default: '' })
  lastStatus!: string;

  @Prop({ trim: true, default: '' })
  lastError!: string;
}

export const MetaCapiConfigSchema = SchemaFactory.createForClass(MetaCapiConfig);

/** Per-tenant IndiaMART Pull API (CRM Key v2) + <10s Auto-WhatsApp Speed-to-Lead config. */
@Schema({ _id: false })
export class IndiaMartPullConfig {
  @Prop({ type: Boolean, default: false })
  enabled!: boolean;

  @Prop({ trim: true, default: '' })
  glusrCrmKeyEncrypted!: string;

  @Prop({ trim: true, default: '' })
  glusrCrmKeyMask!: string;

  @Prop({ trim: true, default: '' })
  registeredMobile!: string;

  @Prop({ type: Number, default: 5 })
  pollIntervalMinutes!: number;

  @Prop({ type: Boolean, default: true })
  autoWhatsAppSpeedToLead!: boolean;

  @Prop({
    trim: true,
    default:
      'Namaste {{buyer_name}} ji! Thanks for your inquiry regarding {{product}}. Our specialist {{rep_name}} from {{company}} is sharing quotation & availability right away.',
  })
  greetingTemplate!: string;

  @Prop({ type: Number, default: 10 })
  slaThresholdMinutes!: number;

  @Prop({ type: Boolean, default: true })
  autoAttachProductBrochure?: boolean;

  @Prop({ type: [String], default: ['Share GST Quote', 'Download Catalog', 'Book Callback'] })
  autoQuickReplyButtons?: string[];

  @Prop({ type: Boolean, default: true })
  brokerFilterEnabled?: boolean;

  @Prop({ type: Boolean, default: false })
  skipWhatsAppOnJunk?: boolean;

  @Prop({ trim: true, default: 'test, fake, sample free, job, vacancy, resume, student' })
  junkKeywords?: string;

  @Prop({ trim: true, default: '' })
  lastSyncedAt!: string;

  @Prop({ trim: true, default: '' })
  lastSyncStatus!: string;

  @Prop({ trim: true, default: '' })
  lastSyncSummary!: string;
}

export const IndiaMartPullConfigSchema =
  SchemaFactory.createForClass(IndiaMartPullConfig);

@Schema({ timestamps: true, collection: 'tenants' })
export class Tenant {
  @Prop({ required: true, trim: true })
  name!: string;

  /** Optional legal/display company name entered by Owner or Admin. */
  @Prop({ trim: true, default: '' })
  companyName?: string;

  /** Optional company/organization logo (data URL or HTTPS URL). */
  @Prop({ type: String, default: '' })
  logoUrl?: string;

  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  slug!: string;

  /**
   * Unique 5-digit workspace / admin account ID (e.g. "48213").
   * Sparse so pre-existing tenants without one don't clash; they are
   * back-filled on next login or team page load.
   */
  @Prop({ type: String, unique: true, sparse: true, trim: true })
  accountId?: string;

  @Prop({ default: 'starter', enum: ['starter', 'growth', 'enterprise'] })
  plan!: 'starter' | 'growth' | 'enterprise';

  @Prop({ default: 'trial', enum: ['trial', 'active', 'suspended'] })
  status!: 'trial' | 'active' | 'suspended';

  /** False right after fresh signup until Owner activates a paid plan (no free Growth trial by default). */
  @Prop({ type: Boolean, default: true })
  hasPaidPlan?: boolean;

  /** Distinguishes DialMint HQ internal system tenant from customer workspaces. */
  @Prop({ type: Boolean, default: false })
  isPlatformHq?: boolean;

  @Prop({ trim: true })
  city?: string;

  @Prop({ trim: true, uppercase: true, default: '' })
  gstin?: string;

  @Prop({ trim: true, default: '' })
  state?: string;

  @Prop({ trim: true, default: '' })
  phone?: string;

  @Prop({ trim: true, lowercase: true, default: '' })
  email?: string;

  @Prop({ trim: true, default: '' })
  address?: string;

  /** Anti-data-leak shield: mask client mobile numbers for agent role. */
  @Prop({ type: Boolean, default: false })
  maskPhoneForAgents?: boolean;

  /** Anti-data-leak shield: prevent bulk CSV exports by non-admin agents. */
  @Prop({ type: Boolean, default: true })
  blockAgentExport?: boolean;

  /** Unique secret key for inbound webhooks (IndiaMART / Justdial / Website forms). */
  @Prop({ type: String, unique: true, sparse: true, trim: true })
  webhookKey?: string;

  /** Counter for round-robin auto-assignment across active sales reps. */
  @Prop({ type: Number, default: 0 })
  roundRobinIndex?: number;

  /** Workspace commission slabs & quota accelerator settings. */
  @Prop({ type: Object, default: () => ({}) })
  commissionPolicy?: Record<string, unknown>;

  /** Autonomous 24x7 AI WhatsApp Sales Concierge & Discount Guardrails. */
  @Prop({ type: Object, default: () => ({}) })
  aiSalesAgentPolicy?: Record<string, unknown>;

  /** Consent-First AI Coin Controls & Background Automation Toggles (Default OFF). */
  @Prop({ type: Object, default: () => ({}) })
  aiControlPolicy?: Record<string, unknown>;

  /** Multi-step Interactive WhatsApp Button & List Menu Bot Flow Config. */
  @Prop({ type: Object, default: () => ({}) })
  whatsappBotFlow?: Record<string, unknown>;

  /** Workspace industry segment preset driving labels, default modules & workflows. */
  @Prop({
    default: 'b2b',
    enum: ['b2b', 'msme', 'b2c', 'hybrid', 'bpo', 'education'],
  })
  businessMode?: 'b2b' | 'msme' | 'b2c' | 'hybrid' | 'bpo' | 'education';

  /** Self-reported team headcount bracket during onboarding (e.g. "2-5", "6-15"). */
  @Prop({ trim: true, default: '' })
  teamSize?: string;

  /** False right after fresh signup until user finishes the Step-2 onboarding profile page. */
  @Prop({ type: Boolean, default: true })
  onboardingCompleted?: boolean;

  /** Sidebar module keys hidden for this workspace segment unless re-enabled. */
  @Prop({ type: [String], default: [] })
  hiddenNavModules?: string[];

  /** Per-tenant Super Admin module feature overrides (true=force ON, false=force OFF). */
  @Prop({ type: Object, default: {} })
  featureOverrides?: Record<string, boolean>;

  /** Per-tenant Official Meta WhatsApp Cloud API credentials & webhook config. */
  @Prop({ type: WhatsAppCloudConfigSchema, default: () => ({}) })
  whatsappCloud?: WhatsAppCloudConfig;

  /** Per-tenant Meta Ads Click-to-WhatsApp & Conversions API (CAPI) config. */
  @Prop({ type: MetaCapiConfigSchema, default: () => ({}) })
  metaCapi?: MetaCapiConfig;

  /** Per-tenant IndiaMART Pull API (CRM Key v2) & Speed-to-Lead SLA config. */
  @Prop({ type: IndiaMartPullConfigSchema, default: () => ({}) })
  indiamartPull?: IndiaMartPullConfig;

  /** Pluggable Path-2 Cloud Telephony Bridge config (Exotel / Tata Tele / Twilio). */
  @Prop({ type: Object, default: () => ({}) })
  cloudTelephony?: {
    provider?: 'exotel' | 'tata_tele' | 'twilio';
    enabled?: boolean;
    accountSid?: string;
    subdomain?: string;
    callerId?: string;
    defaultAgentPhone?: string;
    apiKeyEncrypted?: string;
    apiKeyMask?: string;
    apiTokenEncrypted?: string;
    apiTokenMask?: string;
    lastCallAt?: string;
  };

  /** Workspace Calling Hours, Working Days & Holiday Guardrails (IST). */
  @Prop({ type: Object, default: () => ({}) })
  callingSchedule?: {
    enabled?: boolean;
    timezone?: string;
    startHour?: string;
    endHour?: string;
    workingDays?: number[];
    blockHolidays?: boolean;
    applyToDialer?: boolean;
    applyToCampaigns?: boolean;
    holidays?: Array<{ date: string; name: string }>;
    updatedAt?: string;
    updatedByEmail?: string;
  };

  /** Omnichannel Capture Connectors: Meta Lead Ads, Justdial, TradeIndia & Embeddable Booking Scheduler. */
  @Prop({ type: Object, default: () => ({}) })
  leadConnectors?: {
    metaLeadAds?: {
      enabled?: boolean;
      verifyToken?: string;
      appSecretEncrypted?: string;
      appSecretMask?: string;
      pageAccessTokenEncrypted?: string;
      pageAccessTokenMask?: string;
      pageId?: string;
      pageName?: string;
      formId?: string;
      autoWhatsAppWelcome?: boolean;
      lastReceivedAt?: string;
      lastLeadSummary?: string;
    };
    justdialWebhook?: {
      enabled?: boolean;
      secretToken?: string;
      categoryFilter?: string;
      autoWhatsAppWelcome?: boolean;
      pincodeZoneRules?: string;
      autoCreateTicketForService?: boolean;
      serviceCategoryKeywords?: string;
      reviewBoosterEnabled?: boolean;
      reviewLink?: string;
      lastReceivedAt?: string;
      lastLeadSummary?: string;
    };
    tradeindiaWebhook?: {
      enabled?: boolean;
      secretToken?: string;
      apiUserId?: string;
      profileId?: string;
      keyEncrypted?: string;
      keyMask?: string;
      autoWhatsAppWelcome?: boolean;
      pullEnabled?: boolean;
      pollIntervalMinutes?: number;
      lastPullAt?: string;
      lastPullSummary?: string;
      lastReceivedAt?: string;
      lastLeadSummary?: string;
    };
    googleAdsWebhook?: {
      enabled?: boolean;
      secretKey?: string;
      campaignFilter?: string;
      autoWhatsAppWelcome?: boolean;
      lastReceivedAt?: string;
      lastLeadSummary?: string;
    };
    instagramDm?: {
      enabled?: boolean;
      verifyToken?: string;
      igBusinessAccountId?: string;
      igUsername?: string;
      accessTokenEncrypted?: string;
      accessTokenMask?: string;
      autoCommentToDm?: boolean;
      commentKeywords?: string;
      autoReplyDmText?: string;
      lastReceivedAt?: string;
      lastSummary?: string;
    };
    bookingScheduler?: {
      enabled?: boolean;
      slug?: string;
      title?: string;
      subtitle?: string;
      durationMinutes?: number;
      bufferMinutes?: number;
      workingDays?: number[];
      startHour?: string;
      endHour?: string;
      meetingType?: 'video_call' | 'phone_call' | 'in_person';
      confirmationWhatsappEnabled?: boolean;
      reminder1HrEnabled?: boolean;
      totalBookingsCount?: number;
    };
  };

  /** Custom seat cap override set by Super Admin (null = use plan default). */
  @Prop({ type: Number, default: null })
  seatLimitOverride?: number | null;

  /** ISO timestamp when 14-day / extended trial or current billing period expires. */
  @Prop({ trim: true, default: '' })
  trialEndsAt?: string;

  /** Calendar date key (YYYY-MM-DD) when daily 7-day expiry reminder was last dispatched. */
  @Prop({ trim: true, default: '' })
  lastExpiryReminderDate?: string;

  /** Internal account note visible only in DialMint Super Admin panel. */
  @Prop({ trim: true, default: '' })
  assignedManagerNote?: string;

  /** AI, WhatsApp & Storage quotas governed by Super Admin. */
  @Prop({ type: TenantQuotasSchema, default: () => ({}) })
  quotas?: TenantQuotas;

  /** Prepaid INR Wallet for outbound WhatsApp Business Calling (6-sec pulse deduction). */
  @Prop({ type: Number })
  callingWalletBalanceInr?: number;

  @Prop({ type: Number, default: 0 })
  callingWalletTotalTopupInr?: number;

  @Prop({ type: Number, default: 0 })
  callingWalletTotalSpentInr?: number;

  @Prop({ type: Boolean, default: false })
  callingWalletStarterGranted?: boolean;

  /** Platform-enforced security & compliance policies for this tenant. */
  @Prop({ type: TenantSecurityPolicySchema, default: () => ({}) })
  securityPolicy?: TenantSecurityPolicy;

  /** Subscription GST invoices attached to this workspace profile. */
  @Prop({ type: [SubscriptionInvoiceRecordSchema], default: [] })
  subscriptionInvoices?: SubscriptionInvoiceRecord[];

  /** Company Admin AI / WhatsApp top-up requests awaiting or resolved by Super Admin. */
  @Prop({ type: [TopupRequestRecordSchema], default: [] })
  topupRequests?: TopupRequestRecord[];

  /** Customer self-serve GST Credit Note / Refund requests linked to Super Admin refund workflow. */
  @Prop({ type: [SubscriptionRefundRequestRecordSchema], default: [] })
  refundRequests?: SubscriptionRefundRequestRecord[];

  /** Self-serve auto-renewal cancellation & period-end downgrade scheduling state. */
  @Prop({ type: SubscriptionLifecycleStateSchema, default: () => ({}) })
  subscriptionLifecycle?: SubscriptionLifecycleState;

  /** Incremented on whole-tenant panic revoke to invalidate all tenant JWTs immediately. */
  @Prop({ type: Number, default: 1 })
  sessionVersion?: number;

  /** DPDP Act Right-to-Erasure lifecycle metadata. */
  @Prop({
    type: Object,
    default: () => ({
      softDeletedAt: '',
      purgeScheduledAt: '',
      purgedAt: '',
      deletionReason: '',
      requestedByEmail: '',
    }),
  })
  dpdpRetention?: {
    softDeletedAt?: string;
    purgeScheduledAt?: string;
    purgedAt?: string;
    deletionReason?: string;
    requestedByEmail?: string;
  };
}

export const TenantSchema = SchemaFactory.createForClass(Tenant);
