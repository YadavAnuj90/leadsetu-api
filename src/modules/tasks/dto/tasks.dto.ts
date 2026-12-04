import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateTaskDto {
  @ApiProperty({
    description: 'Actionable title of the follow-up task',
    example: 'Share revised 18% GST proforma quote for 500 units',
  })
  title!: string;

  @ApiPropertyOptional({
    description: 'Context or agenda for the follow-up',
    example:
      'Include 12% bulk discount + Razorpay advance payment link on WhatsApp.',
  })
  description?: string;

  @ApiPropertyOptional({
    description: 'Urgency priority level',
    enum: ['high', 'medium', 'low'],
    default: 'high',
    example: 'high',
  })
  priority?: 'high' | 'medium' | 'low';

  @ApiPropertyOptional({
    description: 'Task completion status',
    enum: ['pending', 'in_progress', 'done'],
    default: 'pending',
    example: 'pending',
  })
  status?: 'pending' | 'in_progress' | 'done';

  @ApiPropertyOptional({
    description: 'Sales activity category',
    enum: ['call', 'whatsapp', 'meeting', 'quote', 'followup'],
    default: 'whatsapp',
    example: 'quote',
  })
  category?: 'call' | 'whatsapp' | 'meeting' | 'quote' | 'followup';

  @ApiPropertyOptional({
    description: 'Due date (YYYY-MM-DD)',
    example: '2026-11-10',
  })
  dueDate?: string;

  @ApiPropertyOptional({
    description: 'Related buyer / lead name',
    example: 'Rajesh Sharma',
  })
  relatedName?: string;

  @ApiPropertyOptional({
    description: 'Related buyer company name',
    example: 'RS Electricals Pvt. Ltd.',
  })
  relatedCompany?: string;

  @ApiPropertyOptional({
    description: 'Related buyer WhatsApp / mobile phone (+91)',
    example: '+91 98112 45678',
  })
  relatedPhone?: string;

  @ApiPropertyOptional({
    description: 'Optional linked Lead ID for 1-click 360° navigation',
  })
  leadId?: string;

  @ApiPropertyOptional({
    description: 'Optional linked Deal ID for 1-click Kanban navigation',
  })
  dealId?: string;

  @ApiPropertyOptional({
    description: 'Optional auto-recurrence cadence when task is completed',
    enum: ['none', 'daily', 'weekly', 'monthly'],
    default: 'none',
  })
  recurrence?: 'none' | 'daily' | 'weekly' | 'monthly';
}

export class UpdateTaskDto extends CreateTaskDto {}

export class CompleteAndNextTaskDto {
  @ApiPropertyOptional({ description: 'Optional next follow-up task title' })
  nextTitle?: string;

  @ApiPropertyOptional({ description: 'Days from today for the next follow-up', default: 2 })
  nextDueDays?: number;

  @ApiPropertyOptional({ enum: ['call', 'whatsapp', 'meeting', 'quote', 'followup'] })
  nextCategory?: 'call' | 'whatsapp' | 'meeting' | 'quote' | 'followup';

  @ApiPropertyOptional({ description: 'Optional outcome note logged on linked lead' })
  outcomeNote?: string;
}
