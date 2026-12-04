import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export type CampaignSegment =
  | 'all_leads'
  | 'hot_leads'
  | 'noida_delhi_ncr'
  | 'indiamart_buyers'
  | 'gst_customers'
  | 'b2b_accounts'
  | 'b2c_consumers'
  | 'delivered_customers'
  | 'csv_upload';

export type CampaignStatus = 'completed' | 'running' | 'scheduled' | 'draft';

export class CampaignSegmentFiltersDto {
  @ApiPropertyOptional({
    enum: ['all', 'business', 'consumer'],
    default: 'all',
    description: 'Filter audience by B2B business vs B2C consumer classification',
  })
  accountKind?: 'all' | 'business' | 'consumer';

  @ApiPropertyOptional({
    description: 'Filter audience by City / Hub substring (e.g. Mumbai, Noida)',
    example: 'Noida',
  })
  city?: string;

  @ApiPropertyOptional({
    enum: ['all', 'new', 'contacted', 'qualified', 'proposal', 'converted', 'lost'],
    default: 'all',
    description: 'Filter Leads by current pipeline status',
  })
  leadStatus?: string;

  @ApiPropertyOptional({
    description: 'Minimum SetuAI score filter (0-100)',
    example: 75,
  })
  minAiScore?: number;

  @ApiPropertyOptional({
    description: 'Automatically exclude DND / Opt-out contacts & leads (doNotCall / whatsappOptOut)',
    default: true,
  })
  excludeDnd?: boolean;

  @ApiPropertyOptional({
    description: 'Skip buyers already messaged by a broadcast in the last N hours (default 24, 0 disables)',
    default: 24,
  })
  frequencyCapHours?: number;
}

export class CampaignAttachmentDto {
  @ApiProperty({ enum: ['image', 'document'] })
  type!: 'image' | 'document';

  @ApiProperty({ description: 'Public HTTPS URL or base64 data URL for media header' })
  url!: string;

  @ApiPropertyOptional()
  filename?: string;

  @ApiPropertyOptional()
  mimeType?: string;
}

export class SendTestBroadcastDto {
  @ApiProperty({ example: '+91 98112 34567' })
  phone!: string;

  @ApiProperty({ example: 'Namaste {{name}} ji, sharing Q4 price list!' })
  messageBody!: string;

  @ApiPropertyOptional({ enum: ['text', 'meta_template'], default: 'text' })
  sendMode?: 'text' | 'meta_template';

  @ApiPropertyOptional()
  templateName?: string;

  @ApiPropertyOptional({ example: 'en' })
  languageCode?: string;

  @ApiPropertyOptional({ type: [String] })
  templateBodyParams?: string[];

  @ApiPropertyOptional({ type: CampaignAttachmentDto })
  attachment?: CampaignAttachmentDto;
}

export class CsvBroadcastRecipientDto {
  @ApiPropertyOptional({ example: 'Rajesh Sharma' })
  name?: string;

  @ApiProperty({ example: '+91 98112 34567' })
  phone!: string;

  @ApiPropertyOptional({ example: 'Apex Steel Pvt Ltd' })
  company?: string;

  @ApiPropertyOptional({ example: 'Noida' })
  city?: string;
}

export class PreviewAudienceDto {
  @ApiPropertyOptional({
    enum: [
      'all_leads',
      'hot_leads',
      'noida_delhi_ncr',
      'indiamart_buyers',
      'gst_customers',
      'b2b_accounts',
      'b2c_consumers',
      'delivered_customers',
      'csv_upload',
    ],
    default: 'all_leads',
  })
  targetSegment?: CampaignSegment;

  @ApiPropertyOptional({ type: CampaignSegmentFiltersDto })
  segmentFilters?: CampaignSegmentFiltersDto;

  @ApiPropertyOptional({
    description: 'Parsed CSV/Excel rows when targetSegment is csv_upload',
    type: [CsvBroadcastRecipientDto],
  })
  csvRecipients?: CsvBroadcastRecipientDto[];
}

export class RetargetCampaignDto {
  @ApiPropertyOptional({
    description: 'Custom campaign name for this follow-up drip blast',
  })
  name?: string;

  @ApiPropertyOptional({
    description: 'Follow-up WhatsApp message body for non-responders',
  })
  messageBody?: string;

  @ApiPropertyOptional({
    description: 'CTA label for the follow-up message',
  })
  ctaLabel?: string;

  @ApiPropertyOptional({
    description: 'Dispatch immediately (true) or save as draft (false)',
    default: true,
  })
  sendNow?: boolean;
}

export class CreateCampaignDto {
  @ApiProperty({
    description: 'Campaign title for internal tracking',
    example: 'Q4 Industrial Catalogue Blast',
  })
  name!: string;

  @ApiPropertyOptional({
    description: 'Delivery mode: free-form personalized text or official Meta template',
    enum: ['text', 'meta_template'],
    default: 'text',
  })
  sendMode?: 'text' | 'meta_template';

  @ApiPropertyOptional({
    description: 'Meta WhatsApp Cloud API approved template name',
    example: 'b2b_catalogue_hinglish_v2',
    default: 'b2b_catalogue_hinglish_v2',
  })
  templateName?: string;

  @ApiPropertyOptional({
    description: 'Template language',
    enum: ['hinglish', 'english', 'hindi'],
    default: 'hinglish',
  })
  language?: 'hinglish' | 'english' | 'hindi';

  @ApiPropertyOptional({
    description: 'Delivery channel',
    enum: ['whatsapp_cloud', 'whatsapp_ai_drip'],
    default: 'whatsapp_cloud',
  })
  channel?: 'whatsapp_cloud' | 'whatsapp_ai_drip';

  @ApiPropertyOptional({
    description: 'Target audience segment from CRM Leads & Contacts',
    enum: [
      'all_leads',
      'hot_leads',
      'noida_delhi_ncr',
      'indiamart_buyers',
      'gst_customers',
      'b2b_accounts',
      'b2c_consumers',
      'delivered_customers',
      'csv_upload',
    ],
    default: 'all_leads',
  })
  targetSegment?: CampaignSegment;

  @ApiPropertyOptional({
    description: 'Uploaded CSV/Excel recipient rows when targetSegment is csv_upload',
    type: [CsvBroadcastRecipientDto],
  })
  csvRecipients?: CsvBroadcastRecipientDto[];

  @ApiPropertyOptional({
    description: 'Save valid CSV/Excel rows as CRM Leads with source csv_broadcast',
    default: true,
  })
  saveCsvToLeads?: boolean;

  @ApiPropertyOptional({
    description: 'Granular B2B/B2C, City, Lead Status, AI Score & DND exclusion filters',
    type: CampaignSegmentFiltersDto,
  })
  segmentFilters?: CampaignSegmentFiltersDto;

  @ApiPropertyOptional({
    description: 'Parent campaign ID when created as a non-responder retarget drip',
  })
  parentCampaignId?: string;

  @ApiProperty({
    description:
      'WhatsApp message body supporting {{name}} and {{company}} variables',
    example:
      'Namaste {{name}} ji 👋, {{company}} ke liye humara 2026 Factory Price List & 18% GST Catalogue ready hai from Noida Electronic City. Reply QUOTE for instant proforma!',
  })
  messageBody!: string;

  @ApiPropertyOptional({
    description: 'Interactive quick-reply button label',
    example: 'Get Instant Quote',
    default: 'Get Instant Quote',
  })
  ctaLabel?: string;

  @ApiPropertyOptional({
    description: 'Custom recipient count override (auto-calculated if omitted)',
    example: 185,
  })
  audienceCount?: number;

  @ApiPropertyOptional({
    description:
      'Campaign status: completed (immediate blast), running, scheduled, or draft',
    enum: ['completed', 'running', 'scheduled', 'draft'],
    default: 'completed',
  })
  status?: CampaignStatus;

  @ApiPropertyOptional({
    description: 'Scheduled display label if status is scheduled',
    example: '2026-11-15 10:30 AM IST',
  })
  scheduledFor?: string;

  @ApiPropertyOptional({
    description: 'ISO-8601 timestamp when scheduled broadcast should auto-launch',
    example: '2026-12-05T05:00:00.000Z',
  })
  scheduledAtIso?: string;

  @ApiPropertyOptional({
    description: 'Exact Meta approved template language code (e.g. en, en_US, hi)',
    example: 'en',
  })
  metaLanguageCode?: string;

  @ApiPropertyOptional({
    description: 'Ordered variable expressions for Meta template {{1}}, {{2}}, ...',
    type: [String],
    example: ['{{name}}', '{{company}}'],
  })
  templateBodyParams?: string[];

  @ApiPropertyOptional({
    description: 'Optional PDF catalogue or product image media header attachment',
    type: CampaignAttachmentDto,
  })
  attachment?: CampaignAttachmentDto;

  @ApiPropertyOptional({
    description: 'Block/defer marketing blasts outside 09:00-21:00 IST quiet hours',
    default: true,
  })
  enforceQuietHours?: boolean;

  @ApiPropertyOptional({
    description: 'Auto-skip recipients already broadcast within last N hours (default 24, 0 disables)',
    default: 24,
  })
  frequencyCapHours?: number;

  @ApiPropertyOptional({
    description: 'Pipeline / revenue attributed to this campaign in INR (₹)',
    example: 420000,
  })
  attributedRevenue?: number;
}

export class UpdateCampaignDto extends CreateCampaignDto {}
