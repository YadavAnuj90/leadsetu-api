import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectModel, Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { HydratedDocument, Model, Types } from 'mongoose';
import { CompleteAndNextTaskDto, CreateTaskDto } from './dto/tasks.dto';
import { resolveOwnerScopeFilter } from '../auth/identity.util';

export type TaskDocument = HydratedDocument<TaskItem>;

@Schema({ timestamps: true, collection: 'tasks' })
export class TaskItem {
  @Prop({ type: Types.ObjectId, ref: 'Tenant', required: true, index: true })
  tenantId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  ownerId!: Types.ObjectId;

  @Prop({ required: true, trim: true })
  title!: string;

  @Prop({ trim: true, default: '' })
  description!: string;

  @Prop({
    default: 'high',
    enum: ['high', 'medium', 'low'],
  })
  priority!: 'high' | 'medium' | 'low';

  @Prop({
    default: 'pending',
    enum: ['pending', 'in_progress', 'done'],
    index: true,
  })
  status!: 'pending' | 'in_progress' | 'done';

  @Prop({
    default: 'whatsapp',
    enum: ['call', 'whatsapp', 'meeting', 'quote', 'followup'],
  })
  category!: 'call' | 'whatsapp' | 'meeting' | 'quote' | 'followup';

  @Prop({ default: '' })
  dueDate!: string;

  @Prop({ default: '' })
  relatedName!: string;

  @Prop({ default: '' })
  relatedCompany!: string;

  @Prop({ default: '' })
  relatedPhone!: string;

  @Prop({ type: Types.ObjectId, ref: 'Lead', index: true, default: null })
  leadId?: Types.ObjectId | null;

  @Prop({ type: Types.ObjectId, ref: 'Deal', index: true, default: null })
  dealId?: Types.ObjectId | null;

  @Prop({
    default: 'none',
    enum: ['none', 'daily', 'weekly', 'monthly'],
  })
  recurrence?: 'none' | 'daily' | 'weekly' | 'monthly';
}

export const TaskItemSchema = SchemaFactory.createForClass(TaskItem);

@Injectable()
export class TasksService {
  constructor(
    @InjectModel(TaskItem.name) private readonly taskModel: Model<TaskDocument>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async verifyAuth(authHeader?: string) {
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Authorization token is required.');
    }
    const token = authHeader.slice(7).trim();
    const secret =
      this.configService.get<string>('JWT_SECRET') ||
      'leadsetu_super_secret_access_key_2026';
    try {
      const payload = await this.jwtService.verifyAsync<{
        sub: string;
        tenantId: string;
        email: string;
      }>(token, { secret });
      return {
        userId: payload.sub,
        tenantId: payload.tenantId,
        email: payload.email,
      };
    } catch {
      throw new UnauthorizedException('Invalid or expired session.');
    }
  }

  private todayIstYmd(): string {
    return new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
  }

  private last10Digits(phone?: string): string {
    const digits = String(phone || '').replace(/\D/g, '');
    return digits.length >= 10 ? digits.slice(-10) : '';
  }

  private toDto(
    doc: TaskDocument,
    resolvedLinks?: { leadId?: string; dealId?: string },
  ) {
    const raw = doc.toObject() as unknown as Record<string, unknown> & {
      createdAt?: Date;
      updatedAt?: Date;
    };
    const todayYmd = this.todayIstYmd();
    const due = (doc.dueDate || '').slice(0, 10);
    const isDone = doc.status === 'done';
    const isOverdue = Boolean(!isDone && due && due < todayYmd);
    const isDueToday = Boolean(!isDone && due && due === todayYmd);
    const daysOverdue =
      isOverdue && due
        ? Math.max(
            1,
            Math.round(
              (new Date(todayYmd).getTime() - new Date(due).getTime()) /
                86400_000,
            ),
          )
        : 0;

    return {
      id: doc._id.toString(),
      tenantId: doc.tenantId.toString(),
      title: doc.title,
      description: doc.description || '',
      priority: doc.priority || 'high',
      status: doc.status || 'pending',
      category: doc.category || 'whatsapp',
      dueDate: doc.dueDate || '',
      relatedName: doc.relatedName || '',
      relatedCompany: doc.relatedCompany || '',
      relatedPhone: doc.relatedPhone || '',
      leadId:
        (doc.leadId ? doc.leadId.toString() : '') ||
        resolvedLinks?.leadId ||
        '',
      dealId:
        (doc.dealId ? doc.dealId.toString() : '') ||
        resolvedLinks?.dealId ||
        '',
      recurrence: doc.recurrence || 'none',
      isOverdue,
      isDueToday,
      daysOverdue,
      createdAt: raw.createdAt
        ? new Date(raw.createdAt).toISOString()
        : new Date().toISOString(),
      updatedAt: raw.updatedAt
        ? new Date(raw.updatedAt).toISOString()
        : new Date().toISOString(),
    };
  }

  async findAll(
    auth: { userId: string; tenantId: string },
    query: { status?: string; priority?: string; search?: string; queue?: string },
  ) {
    const tenantObjectId = new Types.ObjectId(auth.tenantId);
    const ownerScope = await resolveOwnerScopeFilter(this.taskModel.db, auth);
    const baseScope: Record<string, unknown> = {
      tenantId: tenantObjectId,
      ...ownerScope,
    };
    const filter: Record<string, unknown> = { ...baseScope };
    const todayYmd = this.todayIstYmd();

    if (query.queue === 'overdue') {
      filter.status = { $ne: 'done' };
      filter.dueDate = { $ne: '', $lt: todayYmd };
    } else if (query.queue === 'today') {
      filter.status = { $ne: 'done' };
      filter.dueDate = todayYmd;
    } else if (query.status && query.status !== 'all') {
      filter.status = query.status;
    }

    if (query.priority && query.priority !== 'all')
      filter.priority = query.priority;
    if (query.search?.trim()) {
      const escaped = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [
        { title: regex },
        { relatedName: regex },
        { relatedCompany: regex },
        { relatedPhone: regex },
      ];
    }

    const [docs, all] = await Promise.all([
      this.taskModel.find(filter).sort({ status: 1, dueDate: 1, createdAt: -1 }).exec(),
      this.taskModel.find(baseScope).exec(),
    ]);

    // Auto-resolve leadId / dealId by phone/name for legacy tasks missing explicit refs
    const phoneDigits = Array.from(
      new Set(
        docs
          .filter((d) => !d.leadId || !d.dealId)
          .map((d) => this.last10Digits(d.relatedPhone))
          .filter(Boolean),
      ),
    );
    const relatedNames = Array.from(
      new Set(
        docs
          .filter((d) => !d.leadId || !d.dealId)
          .map((d) => d.relatedName?.trim())
          .filter(Boolean),
      ),
    );

    const leadByPhone = new Map<string, string>();
    const leadByName = new Map<string, string>();
    const dealByPhone = new Map<string, string>();
    const dealByName = new Map<string, string>();

    if ((phoneDigits.length > 0 || relatedNames.length > 0) && this.taskModel.db) {
      const orClauses: Record<string, unknown>[] = [];
      for (const p of phoneDigits) {
        orClauses.push({ phone: { $regex: `${p}$` } });
      }
      if (relatedNames.length > 0) {
        orClauses.push({ name: { $in: relatedNames } });
      }

      const dealOr: Record<string, unknown>[] = [];
      for (const p of phoneDigits) {
        dealOr.push({ contactPhone: { $regex: `${p}$` } });
      }
      if (relatedNames.length > 0) {
        dealOr.push({ contactName: { $in: relatedNames } });
      }

      const [matchedLeads, matchedDeals] = await Promise.all([
        orClauses.length > 0
          ? this.taskModel.db
              .collection('leads')
              .find(
                { tenantId: tenantObjectId, $or: orClauses },
                { projection: { _id: 1, phone: 1, name: 1 } },
              )
              .limit(200)
              .toArray()
              .catch(() => [])
          : Promise.resolve([]),
        dealOr.length > 0
          ? this.taskModel.db
              .collection('deals')
              .find(
                { tenantId: tenantObjectId, $or: dealOr },
                { projection: { _id: 1, contactPhone: 1, contactName: 1 } },
              )
              .limit(200)
              .toArray()
              .catch(() => [])
          : Promise.resolve([]),
      ]);

      for (const l of matchedLeads) {
        const lid = String(l._id);
        const lp = this.last10Digits(String(l.phone || ''));
        if (lp && !leadByPhone.has(lp)) leadByPhone.set(lp, lid);
        const ln = String(l.name || '').trim().toLowerCase();
        if (ln && !leadByName.has(ln)) leadByName.set(ln, lid);
      }
      for (const dl of matchedDeals) {
        const did = String(dl._id);
        const dp = this.last10Digits(String(dl.contactPhone || ''));
        if (dp && !dealByPhone.has(dp)) dealByPhone.set(dp, did);
        const dn = String(dl.contactName || '').trim().toLowerCase();
        if (dn && !dealByName.has(dn)) dealByName.set(dn, did);
      }
    }

    const mapped = docs.map((d) => {
      const p10 = this.last10Digits(d.relatedPhone);
      const nm = (d.relatedName || '').trim().toLowerCase();
      return this.toDto(d, {
        leadId:
          (p10 ? leadByPhone.get(p10) : undefined) ||
          (nm ? leadByName.get(nm) : undefined),
        dealId:
          (p10 ? dealByPhone.get(p10) : undefined) ||
          (nm ? dealByName.get(nm) : undefined),
      });
    });

    // Prioritize overdue -> due today -> pending -> done cleanly
    mapped.sort((a, b) => {
      const rank = (t: (typeof mapped)[number]) =>
        t.status === 'done' ? 3 : t.isOverdue ? 0 : t.isDueToday ? 1 : 2;
      const diff = rank(a) - rank(b);
      if (diff !== 0) return diff;
      if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
        return a.dueDate.localeCompare(b.dueDate);
      }
      return b.createdAt.localeCompare(a.createdAt);
    });

    return {
      data: mapped,
      stats: {
        total: all.length,
        pending: all.filter((t) => t.status !== 'done').length,
        highPriority: all.filter(
          (t) => t.priority === 'high' && t.status !== 'done',
        ).length,
        overdue: all.filter(
          (t) =>
            t.status !== 'done' &&
            Boolean(t.dueDate) &&
            t.dueDate.slice(0, 10) < todayYmd,
        ).length,
        dueToday: all.filter(
          (t) =>
            t.status !== 'done' &&
            Boolean(t.dueDate) &&
            t.dueDate.slice(0, 10) === todayYmd,
        ).length,
        completed: all.filter((t) => t.status === 'done').length,
      },
    };
  }

  async create(auth: { userId: string; tenantId: string }, dto: CreateTaskDto) {
    if (!dto.title?.trim())
      throw new BadRequestException('Task title is required.');
    const doc = await this.taskModel.create({
      tenantId: new Types.ObjectId(auth.tenantId),
      ownerId: new Types.ObjectId(auth.userId),
      title: dto.title.trim(),
      description: dto.description?.trim() || '',
      priority: dto.priority || 'high',
      status: dto.status || 'pending',
      category: dto.category || 'whatsapp',
      dueDate:
        dto.dueDate ||
        new Date(Date.now() + 86400000).toISOString().slice(0, 10),
      relatedName: dto.relatedName?.trim() || '',
      relatedCompany: dto.relatedCompany?.trim() || '',
      relatedPhone: dto.relatedPhone?.trim() || '',
      leadId:
        dto.leadId && Types.ObjectId.isValid(dto.leadId)
          ? new Types.ObjectId(dto.leadId)
          : null,
      dealId:
        dto.dealId && Types.ObjectId.isValid(dto.dealId)
          ? new Types.ObjectId(dto.dealId)
          : null,
      recurrence: dto.recurrence || 'none',
    });
    return this.toDto(doc);
  }

  async update(
    auth: { userId: string; tenantId: string },
    id: string,
    dto: Partial<CreateTaskDto>,
  ) {
    if (!Types.ObjectId.isValid(id))
      throw new NotFoundException('Task not found.');
    const ownerScope = await resolveOwnerScopeFilter(this.taskModel.db, auth);
    const doc = await this.taskModel
      .findOne({
        _id: new Types.ObjectId(id),
        tenantId: new Types.ObjectId(auth.tenantId),
        ...ownerScope,
      })
      .exec();
    if (!doc) throw new NotFoundException('Task not found.');

    if (dto.title !== undefined) doc.title = dto.title.trim();
    if (dto.description !== undefined) doc.description = dto.description.trim();
    if (dto.priority !== undefined) doc.priority = dto.priority;
    if (dto.status !== undefined) doc.status = dto.status;
    if (dto.category !== undefined) doc.category = dto.category;
    if (dto.dueDate !== undefined) doc.dueDate = dto.dueDate;
    if (dto.relatedName !== undefined) doc.relatedName = dto.relatedName.trim();
    if (dto.relatedCompany !== undefined)
      doc.relatedCompany = dto.relatedCompany.trim();
    if (dto.relatedPhone !== undefined)
      doc.relatedPhone = dto.relatedPhone.trim();
    if (dto.leadId !== undefined) {
      doc.leadId =
        dto.leadId && Types.ObjectId.isValid(dto.leadId)
          ? new Types.ObjectId(dto.leadId)
          : null;
    }
    if (dto.dealId !== undefined) {
      doc.dealId =
        dto.dealId && Types.ObjectId.isValid(dto.dealId)
          ? new Types.ObjectId(dto.dealId)
          : null;
    }
    if (dto.recurrence !== undefined) doc.recurrence = dto.recurrence;

    await doc.save();
    return this.toDto(doc);
  }

  async completeAndScheduleNext(
    auth: { userId: string; tenantId: string; email?: string },
    id: string,
    body: CompleteAndNextTaskDto,
  ) {
    if (!Types.ObjectId.isValid(id))
      throw new NotFoundException('Task not found.');
    const ownerScope = await resolveOwnerScopeFilter(this.taskModel.db, auth);
    const doc = await this.taskModel
      .findOne({
        _id: new Types.ObjectId(id),
        tenantId: new Types.ObjectId(auth.tenantId),
        ...ownerScope,
      })
      .exec();
    if (!doc) throw new NotFoundException('Task not found.');

    doc.status = 'done';
    if (body.outcomeNote?.trim()) {
      doc.description = [doc.description, `Outcome: ${body.outcomeNote.trim()}`]
        .filter(Boolean)
        .join(' · ');
    }
    await doc.save();

    if (doc.leadId && this.taskModel.db) {
      const noteDesc = body.outcomeNote?.trim()
        ? `Completed task "${doc.title}": ${body.outcomeNote.trim()}`
        : `Completed task "${doc.title}"`;
      await this.taskModel.db
        .collection('leads')
        .updateOne(
          { _id: doc.leadId, tenantId: new Types.ObjectId(auth.tenantId) },
          {
            $push: {
              activities: {
                $each: [
                  {
                    id: `${Date.now().toString(36)}`,
                    type: 'note',
                    description: noteDesc,
                    authorName: auth.email?.split('@')[0] || 'Sales Rep',
                    createdAt: new Date().toISOString(),
                  },
                ],
                $position: 0,
              },
            } as never,
          },
        )
        .catch(() => {});
    }

    const defaultDays =
      doc.recurrence === 'daily'
        ? 1
        : doc.recurrence === 'weekly'
          ? 7
          : doc.recurrence === 'monthly'
            ? 30
            : Number(body.nextDueDays || 2);
    const daysAhead = Math.max(1, Math.min(90, defaultDays));
    const nextDue = new Date(Date.now() + 5.5 * 3600_000 + daysAhead * 86400_000)
      .toISOString()
      .slice(0, 10);

    const nextTitle =
      body.nextTitle?.trim() ||
      (doc.recurrence && doc.recurrence !== 'none'
        ? doc.title
        : `Follow up: ${doc.relatedName || doc.title}`);

    const nextDoc = await this.taskModel.create({
      tenantId: doc.tenantId,
      ownerId: new Types.ObjectId(auth.userId),
      title: nextTitle,
      description: doc.description || '',
      priority: doc.priority || 'high',
      status: 'pending',
      category: body.nextCategory || doc.category || 'whatsapp',
      dueDate: nextDue,
      relatedName: doc.relatedName || '',
      relatedCompany: doc.relatedCompany || '',
      relatedPhone: doc.relatedPhone || '',
      leadId: doc.leadId || null,
      dealId: doc.dealId || null,
      recurrence: doc.recurrence || 'none',
    });

    return {
      completedTask: this.toDto(doc),
      nextTask: this.toDto(nextDoc),
    };
  }

  async remove(auth: { userId: string; tenantId: string }, id: string) {
    if (!Types.ObjectId.isValid(id))
      throw new NotFoundException('Task not found.');
    const ownerScope = await resolveOwnerScopeFilter(this.taskModel.db, auth);
    await this.taskModel
      .deleteOne({
        _id: new Types.ObjectId(id),
        tenantId: new Types.ObjectId(auth.tenantId),
        ...ownerScope,
      })
      .exec();
    return { success: true, id };
  }
}
