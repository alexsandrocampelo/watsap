import type { Timestamp } from 'firebase/firestore';

export type CardStatus = 'SIM' | 'NÃO' | 'SEM CARTÃO' | 'PENDENTE';
export type ReminderLogType = 'self_reminder' | 'greeting' | 'monthly_summary';
export type ReminderChannel = 'wa_me' | 'server_api' | 'copy' | 'gmail';
export type ReminderStatus = 'enviado' | 'aberto' | 'falha';

// Blueprint-synced limits & patterns
export const FIELD_LIMITS = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  ownerIdMax: 128,
  nameMax: 140,
  phoneMax: 40,
  addressMax: 240,
  cardNumberMax: 40,
  notesMax: 500,
  sourceRefMax: 64,
  rolesMax: 10,
  departmentsMax: 10,
  orgTitleMax: 120,
  reminderTimePattern: /^([01]\d|2[0-3]):[0-5]\d$/,
  leadDaysMax: 6,
  templateMax: 1000,
  countryCodeMax: 5,
  areaCodeMax: 4,
  messagePreviewMax: 1200,
} as const;

export interface ContactRecord {
  id: string;
  ownerId: string;
  name: string;
  birthDay: number; // 0 if missing, 1-31
  birthMonth: number; // 0 if missing, 1-12
  birthYear: number; // 0 if missing
  phone: string;
  roles: string[];
  departments: string[];
  address: string;
  cardNumber: string;
  cardUpdated: CardStatus;
  notes: string;
  sourceRef: string;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export type ContactDraft = Omit<ContactRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>;

export interface ReminderSettings {
  ownerId: string;
  myWhatsapp: string;
  organizationTitle: string;
  reminderTime: string;
  leadDays: number[];
  reminderTemplate: string;
  greetingTemplate: string;
  monthlyTemplate: string;
  defaultCountryCode: string;
  defaultAreaCode: string;
  pdfSeeded: boolean;
  autoDispatchEnabled: boolean;
  autoGreetContacts: boolean;
  timezone: string;
  updatedAt?: Timestamp | Date | null;
}

export interface ReminderLog {
  id: string;
  ownerId: string;
  contactId: string;
  contactName: string;
  targetPhone: string;
  logType: ReminderLogType;
  channel: ReminderChannel;
  messagePreview: string;
  eventYear: number;
  status: ReminderStatus;
  createdAt?: Timestamp | Date | null;
}

export interface ServerWhatsappStatus {
  configured: boolean;
  provider: 'meta_cloud' | 'twilio' | 'callmebot' | 'none';
  providerLabel: string;
  supportsGreetingContacts: boolean;
  cronConfigured: boolean;
  schedulerSynced: boolean;
  lastRunDate: string | null;
  lastRunStatus: string | null;
  lastRunMessage: string | null;
  lastRunCount: number;
  nextScheduledLabel: string | null;
  emailConfigured?: boolean;
  emailProvider?: 'none' | 'gmail_smtp' | 'resend';
  emailProviderLabel?: string;
  recipientEmail?: string | null;
  lastEmailStatus?: string | null;
  lastEmailMessage?: string | null;
  webhookConfigured?: boolean;
  lastWebhookStatus?: string | null;
  lastWebhookMessage?: string | null;
  defaultScheduleArmed?: boolean;
}

export type ActiveView = 'overview' | 'sheet' | 'calendar' | 'reminders' | 'extension' | 'history';
