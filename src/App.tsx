import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { AuthGate } from './components/AuthGate';
import { BossWorkspace } from './components/BossWorkspace';
import { DeskLockOverlay } from './components/DeskLockOverlay';
import { WorkerLineup } from './components/WorkerLineup';
import { WorkerModal } from './components/WorkerModal';
import {
  createWorkerWithSecret,
  deleteWorkerAndSecret,
  ensureWorkspace,
  saveWeeklyPayrollEntry,
  seedSampleCrew,
  setAttendanceStatus,
  setWeeklyPayrollPaid,
  toggleWorkerActive,
  updateDeskPasscode,
  updateWorkerDetails,
  updateWorkspaceSettings,
  verifyWorkerPasswordAndCheckIn,
} from './lib/dataService';
import { getTodayDayKey, getWeekKey, shiftWeekKey } from './lib/dates';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from './lib/firebase';
import type {
  AttendanceRecord,
  AttendanceStatus,
  BossTab,
  CurrencyCode,
  DayKey,
  WeeklyPayrollEntry,
  Worker,
  Workspace,
} from './types';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  const [workers, setWorkers] = useState<Worker[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [payrollEntries, setPayrollEntries] = useState<WeeklyPayrollEntry[]>([]);

  const [weekKey, setWeekKey] = useState<string>(() => getWeekKey());
  const [selectedDay, setSelectedDay] = useState<DayKey>(() => getTodayDayKey());
  const [activeTab, setActiveTab] = useState<BossTab>('attendance');
  const [selectedWorkerId, setSelectedWorkerId] = useState<string | null>(null);
  const [mobilePane, setMobilePane] = useState<'lineup' | 'boss'>('lineup');

  const [isDeskLocked, setIsDeskLocked] = useState(false);
  const [workerModalOpen, setWorkerModalOpen] = useState(false);
  const [editingWorker, setEditingWorker] = useState<Worker | null>(null);
  const [loadingSample, setLoadingSample] = useState(false);

  // Startup connectivity probe
  useEffect(() => {
    void testConnection();
  }, []);

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setWorkspace(null);
        setWorkers([]);
        setAttendanceRecords([]);
        setPayrollEntries([]);
        setIsDeskLocked(false);
      }
    });
    return unsubscribe;
  }, []);

  const uid = user?.uid;

  // Ensure boss workspace exists once authenticated
  useEffect(() => {
    if (!authReady || !uid) return;
    let cancelled = false;
    setWorkspaceError(null);
    ensureWorkspace(uid, user?.displayName || 'Site Boss')
      .then((ws) => {
        if (!cancelled) setWorkspace(ws);
      })
      .catch(() => {
        if (!cancelled) setWorkspaceError('Could not load your workspace. Please refresh and try again.');
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, uid, user?.displayName]);

  // Real-time workers roster listener
  useEffect(() => {
    if (!authReady || !uid) return;
    const path = `workspaces/${uid}/workers`;
    const q = query(
      collection(db, 'workspaces', uid, 'workers'),
      where('ownerId', '==', uid),
      limit(150)
    );
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: Worker[] = snapshot.docs.map((d) => ({
          ...(d.data() as Omit<Worker, 'id'>),
          id: d.id,
        }));
        setWorkers(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
    return unsubscribe;
  }, [authReady, uid]);

  // Real-time attendance listener scoped to the active Mon–Sat week
  useEffect(() => {
    if (!authReady || !uid) return;
    const path = `workspaces/${uid}/attendance`;
    const q = query(
      collection(db, 'workspaces', uid, 'attendance'),
      where('ownerId', '==', uid),
      where('weekKey', '==', weekKey),
      limit(600)
    );
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: AttendanceRecord[] = snapshot.docs.map((d) => ({
          ...(d.data() as Omit<AttendanceRecord, 'id'>),
          id: d.id,
        }));
        setAttendanceRecords(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
    return unsubscribe;
  }, [authReady, uid, weekKey]);

  // Real-time weekly payroll entries listener scoped to active week
  useEffect(() => {
    if (!authReady || !uid) return;
    const path = `workspaces/${uid}/weeklyPayrollEntries`;
    const q = query(
      collection(db, 'workspaces', uid, 'weeklyPayrollEntries'),
      where('ownerId', '==', uid),
      where('weekKey', '==', weekKey),
      limit(150)
    );
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: WeeklyPayrollEntry[] = snapshot.docs.map((d) => ({
          ...(d.data() as Omit<WeeklyPayrollEntry, 'id'>),
          id: d.id,
        }));
        setPayrollEntries(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
    return unsubscribe;
  }, [authReady, uid, weekKey]);

  const attendanceMap = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const rec of attendanceRecords) {
      map.set(`${rec.workerId}_${rec.dayKey}`, rec);
    }
    return map;
  }, [attendanceRecords]);

  const payrollMap = useMemo(() => {
    const map = new Map<string, WeeklyPayrollEntry>();
    for (const entry of payrollEntries) {
      map.set(entry.workerId, entry);
    }
    return map;
  }, [payrollEntries]);

  const handleOpenAddWorker = () => {
    setEditingWorker(null);
    setWorkerModalOpen(true);
  };

  const handleOpenEditWorker = (worker: Worker) => {
    setEditingWorker(worker);
    setWorkerModalOpen(true);
  };

  const handleSaveWorker = async (payload: {
    name: string;
    workingNumber: string;
    role: string;
    dailyRate: number;
    password: string;
    active: boolean;
  }) => {
    if (!uid) return;
    if (editingWorker) {
      await updateWorkerDetails(uid, editingWorker.id, {
        name: payload.name,
        workingNumber: payload.workingNumber,
        role: payload.role,
        dailyRate: payload.dailyRate,
        active: payload.active,
        newPassword: payload.password || undefined,
      });
    } else {
      await createWorkerWithSecret(uid, {
        name: payload.name,
        workingNumber: payload.workingNumber,
        role: payload.role,
        dailyRate: payload.dailyRate,
        password: payload.password,
      });
    }
  };

  const handleToggleWorkerActive = async (worker: Worker) => {
    if (!uid) return;
    await toggleWorkerActive(uid, worker.id, !worker.active);
  };

  const handleDeleteWorker = async (worker: Worker) => {
    if (!uid) return;
    await deleteWorkerAndSecret(uid, worker.id);
    if (selectedWorkerId === worker.id) setSelectedWorkerId(null);
  };

  const handleCheckIn = async (worker: Worker, password: string, dayKey: DayKey) => {
    if (!uid) return { ok: false, reason: 'wrong_password' as const };
    return verifyWorkerPasswordAndCheckIn(uid, worker, password, weekKey, dayKey);
  };

  const handleSetAttendance = async (
    workerId: string,
    dayKey: DayKey,
    status: AttendanceStatus | null,
    note = ''
  ) => {
    if (!uid) return;
    await setAttendanceStatus(uid, workerId, weekKey, dayKey, status, note, 'boss_manual');
  };

  const handleSavePayroll = async (
    worker: Worker,
    daysWorked: number,
    bonus: number,
    deductions: number,
    note: string,
    existing?: WeeklyPayrollEntry
  ) => {
    if (!uid) return;
    await saveWeeklyPayrollEntry(uid, worker, weekKey, daysWorked, bonus, deductions, note, existing);
  };

  const handleTogglePaid = async (
    worker: Worker,
    daysWorked: number,
    bonus: number,
    deductions: number,
    note: string,
    paid: boolean,
    existing?: WeeklyPayrollEntry
  ) => {
    if (!uid) return;
    await setWeeklyPayrollPaid(
      uid,
      worker,
      weekKey,
      daysWorked,
      bonus,
      deductions,
      note,
      paid,
      existing
    );
  };

  const handleSaveSettings = async (data: {
    businessName: string;
    bossName: string;
    currency: CurrencyCode;
  }) => {
    if (!uid) return;
    await updateWorkspaceSettings(uid, data);
    setWorkspace((prev) => (prev ? { ...prev, ...data } : prev));
  };

  const handleSavePasscode = async (passcode: string) => {
    if (!uid) return;
    const { hash, salt } = await updateDeskPasscode(uid, passcode);
    setWorkspace((prev) =>
      prev ? { ...prev, deskPasscodeHash: hash, deskPasscodeSalt: salt } : prev
    );
  };

  const handleUnlockWithGoogle = async () => {
    const result = await signInWithPopup(auth, googleProvider);
    if (result.user.uid === uid) {
      setIsDeskLocked(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleLoadSample = async () => {
    if (!uid) return;
    setLoadingSample(true);
    try {
      await seedSampleCrew(uid, weekKey);
    } finally {
      setLoadingSample(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#f6f7f9] flex items-center justify-center p-6">
        <p className="text-sm text-slate-500">Loading Company Flow...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthGate />;
  }

  if (workspaceError) {
    return (
      <div className="min-h-screen bg-[#f6f7f9] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 text-center">
          <h1 className="font-display text-xl font-semibold text-slate-900">Unable to load desk</h1>
          <p className="mt-2 text-sm text-slate-600">{workspaceError}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 px-5 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (!workspace) {
    return (
      <div className="min-h-screen bg-[#f6f7f9] flex items-center justify-center p-6">
        <p className="text-sm text-slate-500">Preparing your workspace...</p>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-[#f6f7f9] overflow-hidden">
      {/* Slim Top Bar (Strict 3-Zone Contract) */}
      <header className="no-print h-14 px-5 bg-white border-b border-slate-200 flex items-center justify-between gap-8 shrink-0">
        <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          Company Flow
        </span>

        {/* Mobile pane switcher */}
        <div className="flex lg:hidden items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setMobilePane('lineup')}
            className={`px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
              mobilePane === 'lineup' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Worker Lineup
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('boss')}
            className={`px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
              mobilePane === 'boss' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Boss Desk
          </button>
        </div>

        <nav className="hidden lg:flex items-center gap-6 text-sm text-slate-500">
          <span className="whitespace-nowrap shrink-0">Workers on the left</span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span className="whitespace-nowrap shrink-0">Boss desk on the right</span>
        </nav>

        <button
          type="button"
          onClick={() => {
            if (isDeskLocked) {
              setMobilePane('boss');
            } else {
              handleOpenAddWorker();
            }
          }}
          className="px-4 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isDeskLocked ? 'Unlock Desk' : 'Add Worker'}
        </button>
      </header>

      {/* Main Split View: Worker Lineup (Left) | Boss Workspace (Right) */}
      <main className="print-full flex-1 flex min-h-0 overflow-hidden">
        <div
          className={`no-print w-full lg:w-[360px] xl:w-[390px] lg:shrink-0 h-full min-h-0 ${
            mobilePane === 'lineup' ? 'block' : 'hidden lg:block'
          }`}
        >
          <WorkerLineup
            workers={workers}
            attendanceMap={attendanceMap}
            weekKey={weekKey}
            selectedDay={selectedDay}
            onSelectDay={setSelectedDay}
            selectedWorkerId={selectedWorkerId}
            onSelectWorker={setSelectedWorkerId}
            onCheckIn={handleCheckIn}
            onOpenAddWorker={handleOpenAddWorker}
            isDeskLocked={isDeskLocked}
          />
        </div>

        <div
          className={`print-full flex-1 min-w-0 h-full min-h-0 ${
            mobilePane === 'boss' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {isDeskLocked ? (
            <DeskLockOverlay
              workspace={workspace}
              onUnlock={() => setIsDeskLocked(false)}
              onUnlockWithGoogle={handleUnlockWithGoogle}
            />
          ) : (
            <BossWorkspace
              workspace={workspace}
              userEmail={user.email || ''}
              activeTab={activeTab}
              onChangeTab={setActiveTab}
              weekKey={weekKey}
              onShiftWeek={(delta) => setWeekKey((prev) => shiftWeekKey(prev, delta))}
              onResetWeek={() => {
                setWeekKey(getWeekKey());
                setSelectedDay(getTodayDayKey());
              }}
              selectedDay={selectedDay}
              workers={workers}
              attendanceMap={attendanceMap}
              payrollMap={payrollMap}
              selectedWorkerId={selectedWorkerId}
              onSelectWorker={setSelectedWorkerId}
              onLockDesk={() => setIsDeskLocked(true)}
              onOpenAddWorker={handleOpenAddWorker}
              onEditWorker={handleOpenEditWorker}
              onToggleWorkerActive={handleToggleWorkerActive}
              onDeleteWorker={handleDeleteWorker}
              onSetAttendance={handleSetAttendance}
              onSavePayroll={handleSavePayroll}
              onTogglePaid={handleTogglePaid}
              onSaveSettings={handleSaveSettings}
              onSavePasscode={handleSavePasscode}
              onSignOut={handleSignOut}
              onLoadSample={handleLoadSample}
              loadingSample={loadingSample}
            />
          )}
        </div>
      </main>

      <WorkerModal
        open={workerModalOpen}
        editingWorker={editingWorker}
        currency={workspace.currency}
        existingWorkers={workers}
        onClose={() => setWorkerModalOpen(false)}
        onSave={handleSaveWorker}
      />
    </div>
  );
}
