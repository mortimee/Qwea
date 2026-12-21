import { SCHEMA_LIMITS } from '../types';

export function sanitizeText(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export function validateWorkerInput(input: {
  name: string;
  workingNumber: string;
  role: string;
  dailyRate: string;
  password?: string;
  requirePassword: boolean;
  existingNumbers: string[];
}): string | null {
  const name = input.name.trim();
  const workingNumber = input.workingNumber.trim();
  const role = input.role.trim();
  const rateNum = Number(input.dailyRate);

  if (name.length < SCHEMA_LIMITS.workerNameMin || name.length > SCHEMA_LIMITS.workerNameMax) {
    return `Enter a worker name between 1 and ${SCHEMA_LIMITS.workerNameMax} characters.`;
  }
  if (
    workingNumber.length < SCHEMA_LIMITS.workingNumberMin ||
    workingNumber.length > SCHEMA_LIMITS.workingNumberMax
  ) {
    return `Working number must be between 1 and ${SCHEMA_LIMITS.workingNumberMax} characters.`;
  }
  if (!SCHEMA_LIMITS.workingNumberPattern.test(workingNumber)) {
    return 'Working number may only use letters, numbers, hyphens, or underscores.';
  }
  const lowerExisting = input.existingNumbers.map((n) => n.toLowerCase());
  if (lowerExisting.includes(workingNumber.toLowerCase())) {
    return `Working number "${workingNumber}" is already assigned to another worker.`;
  }
  if (role.length > SCHEMA_LIMITS.roleMax) {
    return `Role must be ${SCHEMA_LIMITS.roleMax} characters or fewer.`;
  }
  if (!Number.isFinite(rateNum) || rateNum < 0 || rateNum > SCHEMA_LIMITS.maxDailyRate) {
    return 'Enter a valid daily wage rate (0 or higher).';
  }
  if (input.requirePassword) {
    const pw = input.password || '';
    if (pw.length < 4) {
      return 'Set a password of at least 4 characters for daily check-in.';
    }
    if (pw.length > 64) {
      return 'Password must be 64 characters or fewer.';
    }
  } else if (input.password && input.password.length > 0) {
    if (input.password.length < 4) {
      return 'New password must be at least 4 characters.';
    }
    if (input.password.length > 64) {
      return 'Password must be 64 characters or fewer.';
    }
  }
  return null;
}

export function clampMoney(value: number, maxVal: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.min(Math.round(value * 100) / 100, maxVal);
}

export function computeNetPay(
  daysWorked: number,
  dailyRate: number,
  bonus: number,
  deductions: number
): { basePay: number; netPay: number } {
  const safeDays = Math.max(0, Math.min(6, Math.round(daysWorked * 2) / 2));
  const safeRate = clampMoney(dailyRate, SCHEMA_LIMITS.maxDailyRate);
  const safeBonus = clampMoney(bonus, SCHEMA_LIMITS.maxBonus);
  const safeDeductions = clampMoney(deductions, SCHEMA_LIMITS.maxDeductions);
  const basePay = Math.round(safeDays * safeRate * 100) / 100;
  const netPay = Math.max(0, Math.round((basePay + safeBonus - safeDeductions) * 100) / 100);
  return { basePay, netPay };
}

export function makeWorkerDocId(): string {
  const rand = crypto.getRandomValues(new Uint8Array(6));
  const hex = Array.from(rand)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `wk_${Date.now().toString(36)}_${hex}`;
}

export function makeAttendanceDocId(weekKey: string, workerId: string, dayKey: string): string {
  return `${weekKey}_${workerId}_${dayKey}`;
}

export function makePayrollDocId(weekKey: string, workerId: string): string {
  return `${weekKey}_${workerId}`;
}
