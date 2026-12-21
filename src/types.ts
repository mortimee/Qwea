import type { Timestamp } from 'firebase/firestore';

export type CurrencyCode = '$' | 'KSh' | '£' | '€' | '₦' | 'R' | 'UGX' | 'TSh';
export const CURRENCY_OPTIONS: CurrencyCode[] = ['$', 'KSh', '£', '€', '₦', 'R', 'UGX', 'TSh'];

export type DayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';
export const DAY_KEYS: DayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

export type AttendanceStatus = 'present' | 'half_day' | 'absent';
export type AttendanceMethod = 'password' | 'boss_manual';

export const SCHEMA_LIMITS = {
  businessNameMin: 1,
  businessNameMax: 80,
  bossNameMin: 1,
  bossNameMax: 80,
  workerNameMin: 1,
  workerNameMax: 80,
  workingNumberMin: 1,
  workingNumberMax: 20,
  workingNumberPattern: /^[a-zA-Z0-9\-_]+$/,
  roleMax: 40,
  noteMax: 160,
  payrollNoteMax: 200,
  maxDailyRate: 10000000,
  maxBonus: 10000000,
  maxDeductions: 10000000,
  idPattern: /^[a-zA-Z0-9_-]+$/,
  weekKeyPattern: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
} as const;

export interface Workspace {
  ownerId: string;
  businessName: string;
  bossName: string;
  currency: CurrencyCode;
  deskPasscodeHash?: string;
  deskPasscodeSalt?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Worker {
  id: string;
  ownerId: string;
  workspaceId: string;
  name: string;
  workingNumber: string;
  role: string;
  dailyRate: number;
  active: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface WorkerSecret {
  ownerId: string;
  workspaceId: string;
  workerId: string;
  passwordHash: string;
  passwordSalt: string;
  updatedAt?: Timestamp | null;
}

export interface AttendanceRecord {
  id: string;
  ownerId: string;
  workspaceId: string;
  workerId: string;
  weekKey: string;
  dayKey: DayKey;
  status: AttendanceStatus;
  method: AttendanceMethod;
  note: string;
  checkedInAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface WeeklyPayrollEntry {
  id: string;
  ownerId: string;
  workspaceId: string;
  workerId: string;
  weekKey: string;
  daysWorked: number;
  dailyRateSnapshot: number;
  basePay: number;
  bonus: number;
  deductions: number;
  netPay: number;
  paid: boolean;
  note: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type BossTab = 'attendance' | 'payroll' | 'workers' | 'settings';
