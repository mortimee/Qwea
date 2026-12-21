import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { hashSecret, verifySecret } from './crypto';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  clampMoney,
  computeNetPay,
  makeAttendanceDocId,
  makePayrollDocId,
  makeWorkerDocId,
  sanitizeText,
} from './validation';
import {
  SCHEMA_LIMITS,
  type AttendanceMethod,
  type AttendanceRecord,
  type AttendanceStatus,
  type CurrencyCode,
  type DayKey,
  type WeeklyPayrollEntry,
  type Worker,
  type Workspace,
} from '../types';

export async function ensureWorkspace(
  ownerId: string,
  bossDisplayName: string
): Promise<Workspace> {
  const path = `workspaces/${ownerId}`;
  const ref = doc(db, 'workspaces', ownerId);
  let snap;
  try {
    snap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
  if (snap.exists()) {
    return snap.data() as Workspace;
  }
  const initial: Workspace = {
    ownerId,
    businessName: 'Main Site Crew',
    bossName: sanitizeText(bossDisplayName, SCHEMA_LIMITS.bossNameMax) || 'Site Boss',
    currency: '$',
  };
  try {
    await setDoc(ref, {
      ownerId: initial.ownerId,
      businessName: initial.businessName,
      bossName: initial.bossName,
      currency: initial.currency,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return initial;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateWorkspaceSettings(
  workspaceId: string,
  data: { businessName: string; bossName: string; currency: CurrencyCode }
): Promise<void> {
  const path = `workspaces/${workspaceId}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId), {
      businessName: sanitizeText(data.businessName, SCHEMA_LIMITS.businessNameMax) || 'Main Site Crew',
      bossName: sanitizeText(data.bossName, SCHEMA_LIMITS.bossNameMax) || 'Site Boss',
      currency: data.currency,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateDeskPasscode(
  workspaceId: string,
  newPasscode: string
): Promise<{ hash: string; salt: string }> {
  const path = `workspaces/${workspaceId}`;
  try {
    if (!newPasscode) {
      await updateDoc(doc(db, 'workspaces', workspaceId), {
        deskPasscodeHash: '',
        deskPasscodeSalt: '',
        updatedAt: serverTimestamp(),
      });
      return { hash: '', salt: '' };
    }
    const { hash, salt } = await hashSecret(newPasscode);
    await updateDoc(doc(db, 'workspaces', workspaceId), {
      deskPasscodeHash: hash,
      deskPasscodeSalt: salt,
      updatedAt: serverTimestamp(),
    });
    return { hash, salt };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createWorkerWithSecret(
  workspaceId: string,
  input: {
    name: string;
    workingNumber: string;
    role: string;
    dailyRate: number;
    password: string;
  }
): Promise<string> {
  const workerId = makeWorkerDocId();
  const path = `workspaces/${workspaceId}/workers/${workerId}`;
  try {
    const { hash, salt } = await hashSecret(input.password);
    const batch = writeBatch(db);
    const workerRef = doc(db, 'workspaces', workspaceId, 'workers', workerId);
    const secretRef = doc(db, 'workspaces', workspaceId, 'workerSecrets', workerId);

    batch.set(workerRef, {
      ownerId: workspaceId,
      workspaceId,
      name: sanitizeText(input.name, SCHEMA_LIMITS.workerNameMax),
      workingNumber: sanitizeText(input.workingNumber, SCHEMA_LIMITS.workingNumberMax),
      role: sanitizeText(input.role, SCHEMA_LIMITS.roleMax),
      dailyRate: clampMoney(input.dailyRate, SCHEMA_LIMITS.maxDailyRate),
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(secretRef, {
      ownerId: workspaceId,
      workspaceId,
      workerId,
      passwordHash: hash,
      passwordSalt: salt,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return workerId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateWorkerDetails(
  workspaceId: string,
  workerId: string,
  input: {
    name: string;
    workingNumber: string;
    role: string;
    dailyRate: number;
    active: boolean;
    newPassword?: string;
  }
): Promise<void> {
  const path = `workspaces/${workspaceId}/workers/${workerId}`;
  try {
    const batch = writeBatch(db);
    const workerRef = doc(db, 'workspaces', workspaceId, 'workers', workerId);
    batch.update(workerRef, {
      name: sanitizeText(input.name, SCHEMA_LIMITS.workerNameMax),
      workingNumber: sanitizeText(input.workingNumber, SCHEMA_LIMITS.workingNumberMax),
      role: sanitizeText(input.role, SCHEMA_LIMITS.roleMax),
      dailyRate: clampMoney(input.dailyRate, SCHEMA_LIMITS.maxDailyRate),
      active: input.active,
      updatedAt: serverTimestamp(),
    });

    if (input.newPassword && input.newPassword.length > 0) {
      const { hash, salt } = await hashSecret(input.newPassword);
      const secretRef = doc(db, 'workspaces', workspaceId, 'workerSecrets', workerId);
      batch.update(secretRef, {
        passwordHash: hash,
        passwordSalt: salt,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleWorkerActive(
  workspaceId: string,
  workerId: string,
  active: boolean
): Promise<void> {
  const path = `workspaces/${workspaceId}/workers/${workerId}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'workers', workerId), {
      active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteWorkerAndSecret(
  workspaceId: string,
  workerId: string
): Promise<void> {
  const path = `workspaces/${workspaceId}/workers/${workerId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'workspaces', workspaceId, 'workerSecrets', workerId));
    batch.delete(doc(db, 'workspaces', workspaceId, 'workers', workerId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function verifyWorkerPasswordAndCheckIn(
  workspaceId: string,
  worker: Worker,
  password: string,
  weekKey: string,
  dayKey: DayKey
): Promise<{ ok: boolean; reason?: 'wrong_password' | 'already_checked_in' | 'inactive' }> {
  if (!worker.active) {
    return { ok: false, reason: 'inactive' };
  }

  const secretPath = `workspaces/${workspaceId}/workerSecrets/${worker.id}`;
  let secretSnap;
  try {
    secretSnap = await getDoc(doc(db, 'workspaces', workspaceId, 'workerSecrets', worker.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, secretPath);
  }

  if (!secretSnap.exists()) {
    return { ok: false, reason: 'wrong_password' };
  }

  const secretData = secretSnap.data() as { passwordHash: string; passwordSalt: string };
  const matches = await verifySecret(password, secretData.passwordHash, secretData.passwordSalt);
  if (!matches) {
    return { ok: false, reason: 'wrong_password' };
  }

  const attendanceId = makeAttendanceDocId(weekKey, worker.id, dayKey);
  const attPath = `workspaces/${workspaceId}/attendance/${attendanceId}`;
  const attRef = doc(db, 'workspaces', workspaceId, 'attendance', attendanceId);

  try {
    const existingSnap = await getDoc(attRef);
    if (existingSnap.exists()) {
      const existingData = existingSnap.data() as AttendanceRecord;
      if (existingData.status === 'present' || existingData.status === 'half_day') {
        return { ok: false, reason: 'already_checked_in' };
      }
      await updateDoc(attRef, {
        status: 'present',
        method: 'password',
        note: existingData.note || '',
        updatedAt: serverTimestamp(),
      });
      return { ok: true };
    }

    await setDoc(attRef, {
      ownerId: workspaceId,
      workspaceId,
      workerId: worker.id,
      weekKey,
      dayKey,
      status: 'present',
      method: 'password',
      note: '',
      checkedInAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ok: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, attPath);
  }
}

export async function setAttendanceStatus(
  workspaceId: string,
  workerId: string,
  weekKey: string,
  dayKey: DayKey,
  status: AttendanceStatus | null,
  note = '',
  method: AttendanceMethod = 'boss_manual'
): Promise<void> {
  const attendanceId = makeAttendanceDocId(weekKey, workerId, dayKey);
  const attPath = `workspaces/${workspaceId}/attendance/${attendanceId}`;
  const attRef = doc(db, 'workspaces', workspaceId, 'attendance', attendanceId);

  try {
    if (status === null) {
      await deleteDoc(attRef);
      return;
    }

    const existingSnap = await getDoc(attRef);
    const safeNote = sanitizeText(note, SCHEMA_LIMITS.noteMax);
    if (existingSnap.exists()) {
      await updateDoc(attRef, {
        status,
        method,
        note: safeNote,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(attRef, {
        ownerId: workspaceId,
        workspaceId,
        workerId,
        weekKey,
        dayKey,
        status,
        method,
        note: safeNote,
        checkedInAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, attPath);
  }
}

export async function saveWeeklyPayrollEntry(
  workspaceId: string,
  worker: Worker,
  weekKey: string,
  daysWorked: number,
  bonus: number,
  deductions: number,
  note: string,
  existing?: WeeklyPayrollEntry
): Promise<void> {
  const entryId = makePayrollDocId(weekKey, worker.id);
  const path = `workspaces/${workspaceId}/weeklyPayrollEntries/${entryId}`;
  const ref = doc(db, 'workspaces', workspaceId, 'weeklyPayrollEntries', entryId);

  const safeBonus = clampMoney(bonus, SCHEMA_LIMITS.maxBonus);
  const safeDeductions = clampMoney(deductions, SCHEMA_LIMITS.maxDeductions);
  const safeDays = Math.max(0, Math.min(6, Math.round(daysWorked * 2) / 2));
  const safeRate = clampMoney(worker.dailyRate, SCHEMA_LIMITS.maxDailyRate);
  const { basePay, netPay } = computeNetPay(safeDays, safeRate, safeBonus, safeDeductions);
  const safeNote = sanitizeText(note, SCHEMA_LIMITS.payrollNoteMax);

  try {
    if (existing) {
      await updateDoc(ref, {
        daysWorked: safeDays,
        dailyRateSnapshot: safeRate,
        basePay,
        bonus: safeBonus,
        deductions: safeDeductions,
        netPay,
        note: safeNote,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: workspaceId,
        workspaceId,
        workerId: worker.id,
        weekKey,
        daysWorked: safeDays,
        dailyRateSnapshot: safeRate,
        basePay,
        bonus: safeBonus,
        deductions: safeDeductions,
        netPay,
        paid: false,
        note: safeNote,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function setWeeklyPayrollPaid(
  workspaceId: string,
  worker: Worker,
  weekKey: string,
  daysWorked: number,
  bonus: number,
  deductions: number,
  note: string,
  paid: boolean,
  existing?: WeeklyPayrollEntry
): Promise<void> {
  const entryId = makePayrollDocId(weekKey, worker.id);
  const path = `workspaces/${workspaceId}/weeklyPayrollEntries/${entryId}`;
  const ref = doc(db, 'workspaces', workspaceId, 'weeklyPayrollEntries', entryId);

  try {
    if (existing) {
      await updateDoc(ref, {
        paid,
        updatedAt: serverTimestamp(),
      });
    } else {
      const safeBonus = clampMoney(bonus, SCHEMA_LIMITS.maxBonus);
      const safeDeductions = clampMoney(deductions, SCHEMA_LIMITS.maxDeductions);
      const safeDays = Math.max(0, Math.min(6, Math.round(daysWorked * 2) / 2));
      const safeRate = clampMoney(worker.dailyRate, SCHEMA_LIMITS.maxDailyRate);
      const { basePay, netPay } = computeNetPay(safeDays, safeRate, safeBonus, safeDeductions);
      await setDoc(ref, {
        ownerId: workspaceId,
        workspaceId,
        workerId: worker.id,
        weekKey,
        daysWorked: safeDays,
        dailyRateSnapshot: safeRate,
        basePay,
        bonus: safeBonus,
        deductions: safeDeductions,
        netPay,
        paid,
        note: sanitizeText(note, SCHEMA_LIMITS.payrollNoteMax),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Explicit opt-in sample crew loader triggered only by a boss button click.
 * Never runs automatically on mount or empty snapshots.
 */
export async function seedSampleCrew(
  workspaceId: string,
  weekKey: string
): Promise<void> {
  const path = `workspaces/${workspaceId}/workers`;
  const samples = [
    { name: 'Samuel Ochieng', workingNumber: '101', role: 'Lead Mason', dailyRate: 85, pass: '1011', days: ['mon', 'tue', 'wed'] as DayKey[] },
    { name: 'Grace Wanjiku', workingNumber: '102', role: 'Electrician', dailyRate: 95, pass: '1022', days: ['mon', 'tue'] as DayKey[] },
    { name: 'David Kamau', workingNumber: '103', role: 'Carpenter', dailyRate: 78, pass: '1033', days: ['mon', 'tue', 'wed'] as DayKey[] },
    { name: 'Mercy Njeri', workingNumber: '104', role: 'Welder', dailyRate: 90, pass: '1044', days: ['mon'] as DayKey[] },
    { name: 'Peter Mutua', workingNumber: '105', role: 'Site Helper', dailyRate: 60, pass: '1055', days: ['mon', 'tue'] as DayKey[] },
  ];

  try {
    const existingSnap = await getDocs(
      query(
        collection(db, 'workspaces', workspaceId, 'workers'),
        where('ownerId', '==', workspaceId),
        limit(1)
      )
    );
    if (!existingSnap.empty) return;

    const workerBatch = writeBatch(db);
    const pendingAttendance: { attId: string; workerId: string; dk: DayKey }[] = [];

    for (const s of samples) {
      const workerId = makeWorkerDocId();
      const { hash, salt } = await hashSecret(s.pass);
      workerBatch.set(doc(db, 'workspaces', workspaceId, 'workers', workerId), {
        ownerId: workspaceId,
        workspaceId,
        name: s.name,
        workingNumber: s.workingNumber,
        role: s.role,
        dailyRate: s.dailyRate,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      workerBatch.set(doc(db, 'workspaces', workspaceId, 'workerSecrets', workerId), {
        ownerId: workspaceId,
        workspaceId,
        workerId,
        passwordHash: hash,
        passwordSalt: salt,
        updatedAt: serverTimestamp(),
      });
      for (const dk of s.days) {
        pendingAttendance.push({
          attId: makeAttendanceDocId(weekKey, workerId, dk),
          workerId,
          dk,
        });
      }
    }
    await workerBatch.commit();

    if (pendingAttendance.length > 0) {
      const attBatch = writeBatch(db);
      for (const item of pendingAttendance) {
        attBatch.set(doc(db, 'workspaces', workspaceId, 'attendance', item.attId), {
          ownerId: workspaceId,
          workspaceId,
          workerId: item.workerId,
          weekKey,
          dayKey: item.dk,
          status: 'present',
          method: 'password',
          note: '',
          checkedInAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await attBatch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
