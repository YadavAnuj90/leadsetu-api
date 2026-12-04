import type { Connection } from 'mongoose';
import { Types } from 'mongoose';
import { normalizeIndianPhone } from '../auth/identity.util';
import { extractLast10Digits } from '../inbox/inbox.service';

export interface CallingHolidayEntry {
  date: string; // YYYY-MM-DD in IST
  name: string;
}

export interface CallingScheduleConfig {
  enabled: boolean;
  timezone: string;
  startHour: string; // HH:mm 24h
  endHour: string;   // HH:mm 24h
  workingDays: number[]; // 0=Sun .. 6=Sat
  blockHolidays: boolean;
  applyToDialer: boolean;
  applyToCampaigns: boolean;
  holidays: CallingHolidayEntry[];
  updatedAt?: string;
  updatedByEmail?: string;
}

export interface CallingWindowEvaluation {
  allowed: boolean;
  code: 'ALLOWED' | 'OUTSIDE_HOURS' | 'NON_WORKING_DAY' | 'HOLIDAY';
  reason: string;
  holidayName?: string;
  istDate: string;
  istTime: string;
  istDayOfWeek: number;
}

export interface CallingBlacklistRecord {
  id: string;
  phone: string;
  normalizedPhone: string;
  last10: string;
  name: string;
  reason: string;
  source: 'manual' | 'csv_import' | 'dialer_dnd' | 'campaign_opt_out';
  addedByName: string;
  createdAt: string;
}

export const BLACKLIST_COLLECTION = 'calling_blacklist';

export const DEFAULT_INDIA_HOLIDAYS: CallingHolidayEntry[] = [
  { date: '2026-01-26', name: 'Republic Day' },
  { date: '2026-08-15', name: 'Independence Day' },
  { date: '2026-10-02', name: 'Gandhi Jayanti' },
  { date: '2026-12-25', name: 'Christmas Day' },
];

const DEFAULT_SCHEDULE: CallingScheduleConfig = {
  enabled: false,
  timezone: 'Asia/Kolkata',
  startHour: '09:00',
  endHour: '20:00',
  workingDays: [1, 2, 3, 4, 5, 6],
  blockHolidays: true,
  applyToDialer: true,
  applyToCampaigns: true,
  holidays: DEFAULT_INDIA_HOLIDAYS,
};

function parseTimeToMinutes(hhmm: string, fallbackMinutes: number): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '').trim());
  if (!m) return fallbackMinutes;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return fallbackMinutes;
  return h * 60 + min;
}

function formatTime24(hhmm: string, fallback: string): string {
  const mins = parseTimeToMinutes(hhmm, -1);
  if (mins < 0) return fallback;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function normalizeCallingSchedule(
  raw?: Partial<CallingScheduleConfig> | null,
): CallingScheduleConfig {
  const startHour = formatTime24(raw?.startHour || '', DEFAULT_SCHEDULE.startHour);
  const endHour = formatTime24(raw?.endHour || '', DEFAULT_SCHEDULE.endHour);

  const rawDays = Array.isArray(raw?.workingDays)
    ? raw!.workingDays.map((d) => Number(d)).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
    : DEFAULT_SCHEDULE.workingDays;
  const workingDays = Array.from(new Set(rawDays)).sort((a, b) => a - b);

  const rawHolidays = Array.isArray(raw?.holidays)
    ? raw!.holidays
    : DEFAULT_SCHEDULE.holidays;
  const holidaySeen = new Set<string>();
  const holidays: CallingHolidayEntry[] = [];
  for (const h of rawHolidays) {
    const date = String(h?.date || '').trim();
    const name = String(h?.name || '').trim() || 'Holiday';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || holidaySeen.has(date)) continue;
    holidaySeen.add(date);
    holidays.push({ date, name });
  }
  holidays.sort((a, b) => a.date.localeCompare(b.date));

  return {
    enabled: Boolean(raw?.enabled),
    timezone: 'Asia/Kolkata',
    startHour,
    endHour,
    workingDays: workingDays.length > 0 ? workingDays : [1, 2, 3, 4, 5, 6],
    blockHolidays: raw?.blockHolidays !== false,
    applyToDialer: raw?.applyToDialer !== false,
    applyToCampaigns: raw?.applyToCampaigns !== false,
    holidays,
    updatedAt: raw?.updatedAt ? String(raw.updatedAt) : undefined,
    updatedByEmail: raw?.updatedByEmail ? String(raw.updatedByEmail) : undefined,
  };
}

export function getIstClockSnapshot(date = new Date()) {
  const istMs = date.getTime() + 330 * 60 * 1000;
  const ist = new Date(istMs);
  const year = ist.getUTCFullYear();
  const month = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const day = String(ist.getUTCDate()).padStart(2, '0');
  const hours = ist.getUTCHours();
  const mins = ist.getUTCMinutes();
  return {
    istDate: `${year}-${month}-${day}`,
    istTime: `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`,
    istDayOfWeek: ist.getUTCDay(),
    minutesOfDay: hours * 60 + mins,
  };
}

export function evaluateCallingWindow(
  rawSchedule?: Partial<CallingScheduleConfig> | null,
  now = new Date(),
): CallingWindowEvaluation {
  const cfg = normalizeCallingSchedule(rawSchedule);
  const snap = getIstClockSnapshot(now);

  if (!cfg.enabled) {
    return {
      allowed: true,
      code: 'ALLOWED',
      reason: 'Calling window guardrail is not enforcing restrictions.',
      ...snap,
    };
  }

  if (cfg.blockHolidays) {
    const match = cfg.holidays.find((h) => h.date === snap.istDate);
    if (match) {
      return {
        allowed: false,
        code: 'HOLIDAY',
        holidayName: match.name,
        reason: `Paused today for Holiday (${match.name}, ${snap.istDate} IST).`,
        ...snap,
      };
    }
  }

  if (!cfg.workingDays.includes(snap.istDayOfWeek)) {
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return {
      allowed: false,
      code: 'NON_WORKING_DAY',
      reason: `Outbound outreach is paused on ${dayNames[snap.istDayOfWeek]} per Calling Hours policy.`,
      ...snap,
    };
  }

  const startMins = parseTimeToMinutes(cfg.startHour, 9 * 60);
  const endMins = parseTimeToMinutes(cfg.endHour, 20 * 60);
  const inWindow =
    startMins <= endMins
      ? snap.minutesOfDay >= startMins && snap.minutesOfDay < endMins
      : snap.minutesOfDay >= startMins || snap.minutesOfDay < endMins;

  if (!inWindow) {
    return {
      allowed: false,
      code: 'OUTSIDE_HOURS',
      reason: `Outside Calling Hours (${cfg.startHour} – ${cfg.endHour} IST; now ${snap.istTime} IST).`,
      ...snap,
    };
  }

  return {
    allowed: true,
    code: 'ALLOWED',
    reason: `Active calling window (${cfg.startHour} – ${cfg.endHour} IST).`,
    ...snap,
  };
}

export function normalizePhoneKey(rawPhone?: string): {
  normalizedPhone: string;
  last10: string;
} | null {
  const clean = String(rawPhone || '').trim();
  if (!clean) return null;
  const normalizedPhone = normalizeIndianPhone(clean) || clean;
  const last10 = extractLast10Digits(normalizedPhone);
  if (last10.length < 10) return null;
  return { normalizedPhone, last10 };
}

export async function getTenantBlacklistSet(
  db: Connection,
  tenantId: Types.ObjectId | string,
): Promise<Set<string>> {
  const tenantOid =
    typeof tenantId === 'string' ? new Types.ObjectId(tenantId) : tenantId;
  const docs = await db
    .collection(BLACKLIST_COLLECTION)
    .find({ tenantId: tenantOid }, { projection: { last10: 1 } })
    .toArray();
  return new Set(
    docs.map((d) => String(d.last10 || '').trim()).filter((d) => d.length >= 10),
  );
}

export async function findBlacklistedPhoneEntry(
  db: Connection,
  tenantId: Types.ObjectId | string,
  phone: string,
): Promise<CallingBlacklistRecord | null> {
  const key = normalizePhoneKey(phone);
  if (!key) return null;
  const tenantOid =
    typeof tenantId === 'string' ? new Types.ObjectId(tenantId) : tenantId;
  const doc = await db
    .collection(BLACKLIST_COLLECTION)
    .findOne({ tenantId: tenantOid, last10: key.last10 });
  if (!doc) return null;
  return {
    id: String(doc._id),
    phone: String(doc.phone || key.normalizedPhone),
    normalizedPhone: String(doc.normalizedPhone || key.normalizedPhone),
    last10: String(doc.last10 || key.last10),
    name: String(doc.name || ''),
    reason: String(doc.reason || ''),
    source: (doc.source as CallingBlacklistRecord['source']) || 'manual',
    addedByName: String(doc.addedByName || ''),
    createdAt: String(doc.createdAt || ''),
  };
}

export async function upsertBlacklistEntry(
  db: Connection,
  tenantId: Types.ObjectId | string,
  input: {
    phone: string;
    name?: string;
    reason?: string;
    source?: CallingBlacklistRecord['source'];
    addedByUserId?: string;
    addedByName?: string;
  },
): Promise<{ added: boolean; last10: string; normalizedPhone: string } | null> {
  const key = normalizePhoneKey(input.phone);
  if (!key) return null;
  const tenantOid =
    typeof tenantId === 'string' ? new Types.ObjectId(tenantId) : tenantId;
  const nowIso = new Date().toISOString();

  const res = await db.collection(BLACKLIST_COLLECTION).updateOne(
    { tenantId: tenantOid, last10: key.last10 },
    {
      $set: {
        phone: String(input.phone || key.normalizedPhone).trim(),
        normalizedPhone: key.normalizedPhone,
        reason: String(input.reason || 'Do Not Call / DND').trim(),
        source: input.source || 'manual',
        updatedAt: nowIso,
      },
      $setOnInsert: {
        tenantId: tenantOid,
        last10: key.last10,
        name: String(input.name || '').trim(),
        addedByUserId: String(input.addedByUserId || ''),
        addedByName: String(input.addedByName || ''),
        createdAt: nowIso,
      },
    },
    { upsert: true },
  );

  // Sync doNotCall flag on matching CRM leads in same workspace
  const regexTail = new RegExp(`${key.last10}$`);
  await db
    .collection('leads')
    .updateMany(
      {
        tenantId: tenantOid,
        $or: [
          { normalizedPhone: key.normalizedPhone },
          { phone: { $regex: regexTail } },
        ],
      },
      {
        $set: {
          doNotCall: true,
          nextCallRetryAt: '',
          dialerLockedByUserId: '',
          dialerLockedByName: '',
          dialerLockExpiresAt: '',
        },
        $addToSet: { tags: 'DND' },
      },
    )
    .catch(() => {});

  return {
    added: Boolean(res.upsertedCount),
    last10: key.last10,
    normalizedPhone: key.normalizedPhone,
  };
}
