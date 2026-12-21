import { useMemo, useState, type FormEvent } from 'react';
import { Check, Eye, EyeOff, KeyRound, Search, UserPlus } from 'lucide-react';
import { DAY_FULL_LABELS, DAY_INITIAL_LABELS, DAY_SHORT_LABELS, formatTime } from '../lib/dates';
import { DAY_KEYS, type AttendanceRecord, type DayKey, type Worker } from '../types';

interface WorkerLineupProps {
  workers: Worker[];
  attendanceMap: Map<string, AttendanceRecord>; // key: `${workerId}_${dayKey}`
  weekKey: string;
  selectedDay: DayKey;
  onSelectDay: (day: DayKey) => void;
  selectedWorkerId: string | null;
  onSelectWorker: (workerId: string) => void;
  onCheckIn: (worker: Worker, password: string, dayKey: DayKey) => Promise<{
    ok: boolean;
    reason?: 'wrong_password' | 'already_checked_in' | 'inactive';
  }>;
  onOpenAddWorker?: () => void;
  isDeskLocked: boolean;
}

type LineupFilter = 'all' | 'in' | 'pending';

export function WorkerLineup({
  workers,
  attendanceMap,
  selectedDay,
  onSelectDay,
  selectedWorkerId,
  onSelectWorker,
  onCheckIn,
  onOpenAddWorker,
  isDeskLocked,
}: WorkerLineupProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<LineupFilter>('all');
  const [workingNumberInput, setWorkingNumberInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const activeWorkers = useMemo(
    () =>
      workers
        .filter((w) => w.active)
        .sort((a, b) => a.workingNumber.localeCompare(b.workingNumber, undefined, { numeric: true })),
    [workers]
  );

  const stats = useMemo(() => {
    let checkedIn = 0;
    for (const w of activeWorkers) {
      const rec = attendanceMap.get(`${w.id}_${selectedDay}`);
      if (rec && (rec.status === 'present' || rec.status === 'half_day')) {
        checkedIn += 1;
      }
    }
    return { total: activeWorkers.length, checkedIn, pending: activeWorkers.length - checkedIn };
  }, [activeWorkers, attendanceMap, selectedDay]);

  const filteredWorkers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeWorkers.filter((w) => {
      const rec = attendanceMap.get(`${w.id}_${selectedDay}`);
      const isIn = rec && (rec.status === 'present' || rec.status === 'half_day');
      if (filter === 'in' && !isIn) return false;
      if (filter === 'pending' && isIn) return false;
      if (!q) return true;
      return (
        w.name.toLowerCase().includes(q) ||
        w.workingNumber.toLowerCase().includes(q) ||
        w.role.toLowerCase().includes(q)
      );
    });
  }, [activeWorkers, attendanceMap, filter, search, selectedDay]);

  const matchedWorker = useMemo(() => {
    const clean = workingNumberInput.trim().toLowerCase();
    if (!clean) return null;
    return activeWorkers.find((w) => w.workingNumber.toLowerCase() === clean) || null;
  }, [activeWorkers, workingNumberInput]);

  const handleRowClick = (worker: Worker) => {
    onSelectWorker(worker.id);
    setWorkingNumberInput(worker.workingNumber);
    setFeedback(null);
  };

  const handleSubmitCheckIn = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const num = workingNumberInput.trim();
    if (!num) {
      setFeedback({ type: 'error', message: 'Enter your working number or select your name below.' });
      return;
    }
    const target = activeWorkers.find((w) => w.workingNumber.toLowerCase() === num.toLowerCase());
    if (!target) {
      setFeedback({ type: 'error', message: `No active worker found with number "${num}".` });
      return;
    }
    if (!passwordInput) {
      setFeedback({ type: 'error', message: 'Enter your password to check in.' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await onCheckIn(target, passwordInput, selectedDay);
      if (res.ok) {
        setFeedback({
          type: 'success',
          message: `${target.name} (#${target.workingNumber}) checked in for ${DAY_FULL_LABELS[selectedDay]}.`,
        });
        setPasswordInput('');
      } else if (res.reason === 'already_checked_in') {
        setFeedback({
          type: 'error',
          message: `${target.name} is already checked in for ${DAY_FULL_LABELS[selectedDay]}.`,
        });
      } else if (res.reason === 'inactive') {
        setFeedback({
          type: 'error',
          message: 'This worker is currently inactive. Please speak with the boss.',
        });
      } else {
        setFeedback({
          type: 'error',
          message: 'Wrong password. Please try again or ask the boss to reset it.',
        });
      }
    } catch {
      setFeedback({
        type: 'error',
        message: 'Could not save check-in. Please try again.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <aside className="no-print flex flex-col bg-white border-r border-slate-200 h-full min-h-0">
      {/* Check-In Header */}
      <div className="px-5 pt-5 pb-4 border-b border-slate-200">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-slate-900">Worker Lineup</h2>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {stats.checkedIn}/{stats.total} in
          </span>
        </div>

        {/* Day Selector (Mon–Sat) */}
        <div className="mt-3 grid grid-cols-6 gap-1 p-1 bg-slate-100 rounded-lg" role="tablist" aria-label="Select check-in day">
          {DAY_KEYS.map((dk) => {
            const active = dk === selectedDay;
            return (
              <button
                key={dk}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  onSelectDay(dk);
                  setFeedback(null);
                }}
                className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {DAY_SHORT_LABELS[dk]}
              </button>
            );
          })}
        </div>

        {/* Daily Password Check-In Form */}
        <form onSubmit={handleSubmitCheckIn} className="mt-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Daily check-in · {DAY_FULL_LABELS[selectedDay]}</span>
            {matchedWorker && (
              <span className="font-medium text-teal-800 truncate max-w-[140px]">
                {matchedWorker.name}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={workingNumberInput}
              onChange={(e) => {
                setWorkingNumberInput(e.target.value);
                setFeedback(null);
              }}
              placeholder="Working #"
              aria-label="Working number"
              autoComplete="off"
              className="w-full h-10 px-3 text-sm font-mono bg-[#f8fafc] border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={passwordInput}
                onChange={(e) => {
                  setPasswordInput(e.target.value);
                  setFeedback(null);
                }}
                placeholder="Password"
                aria-label="Worker password"
                autoComplete="off"
                className="w-full h-10 pl-3 pr-9 text-sm bg-[#f8fafc] border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || activeWorkers.length === 0}
            className="w-full h-10 inline-flex items-center justify-center gap-2 px-4 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <KeyRound className="w-4 h-4 shrink-0" />
            {submitting ? 'Checking in...' : `Log In for ${DAY_SHORT_LABELS[selectedDay]}`}
          </button>

          {feedback && (
            <p
              role={feedback.type === 'error' ? 'alert' : 'status'}
              className={`text-xs leading-snug pt-0.5 ${
                feedback.type === 'success' ? 'text-teal-800 font-medium' : 'text-red-700'
              }`}
            >
              {feedback.message}
            </p>
          )}
        </form>
      </div>

      {/* Search & Filter */}
      <div className="px-5 py-3 border-b border-slate-200 bg-[#fafbfc] space-y-2.5">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or working #..."
            aria-label="Search workers"
            className="w-full h-9 pl-8 pr-3 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
          />
        </div>

        <div className="flex items-center gap-1">
          {([
            { key: 'all', label: `All (${stats.total})` },
            { key: 'in', label: `In (${stats.checkedIn})` },
            { key: 'pending', label: `Not in (${stats.pending})` },
          ] as const).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setFilter(item.key)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === item.key
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Vertical Lineup List */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
        {activeWorkers.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm font-medium text-slate-900">No workers lined up yet</p>
            <p className="mt-1 text-xs text-slate-500">
              Add your workers with their working numbers and daily passwords from the Boss Desk.
            </p>
            {!isDeskLocked && onOpenAddWorker && (
              <button
                type="button"
                onClick={onOpenAddWorker}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Add First Worker
              </button>
            )}
          </div>
        ) : filteredWorkers.length === 0 ? (
          <div className="px-5 py-8 text-center text-xs text-slate-500">
            No workers match your current search or filter.
          </div>
        ) : (
          filteredWorkers.map((worker) => {
            const todayRec = attendanceMap.get(`${worker.id}_${selectedDay}`);
            const isSelected = selectedWorkerId === worker.id || matchedWorker?.id === worker.id;
            const statusLabel =
              todayRec?.status === 'present'
                ? 'In'
                : todayRec?.status === 'half_day'
                ? 'Half'
                : todayRec?.status === 'absent'
                ? 'Absent'
                : 'Waiting';
            const statusTone =
              todayRec?.status === 'present'
                ? 'text-teal-800'
                : todayRec?.status === 'half_day'
                ? 'text-amber-700'
                : todayRec?.status === 'absent'
                ? 'text-red-700'
                : 'text-slate-400';

            return (
              <button
                key={worker.id}
                type="button"
                onClick={() => handleRowClick(worker)}
                className={`w-full text-left px-5 py-3.5 transition-colors cursor-pointer ${
                  isSelected ? 'bg-teal-50/60' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums shrink-0">
                        #{worker.workingNumber}
                      </span>
                      <span className="text-sm font-medium text-slate-900 truncate">
                        {worker.name}
                      </span>
                    </div>
                    {worker.role && (
                      <p className="mt-0.5 text-xs text-slate-500 truncate">{worker.role}</p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <span className={`inline-flex items-center gap-1 text-xs font-medium ${statusTone}`}>
                      {todayRec?.status === 'present' && <Check className="w-3 h-3" />}
                      {statusLabel}
                    </span>
                    {todayRec?.checkedInAt && todayRec.status !== 'absent' && (
                      <p className="font-mono text-[10px] text-slate-400 tabular-nums mt-0.5">
                        {formatTime(todayRec.checkedInAt)}
                      </p>
                    )}
                  </div>
                </div>

                {/* Compact Mon–Sat Weekly Strip */}
                <div className="mt-2.5 grid grid-cols-6 gap-1">
                  {DAY_KEYS.map((dk) => {
                    const rec = attendanceMap.get(`${worker.id}_${dk}`);
                    const isCurrent = dk === selectedDay;
                    let cellClass = 'bg-slate-100 text-slate-400';
                    if (rec?.status === 'present') {
                      cellClass = 'bg-teal-700 text-white';
                    } else if (rec?.status === 'half_day') {
                      cellClass = 'bg-amber-600 text-white';
                    } else if (rec?.status === 'absent') {
                      cellClass = 'bg-red-100 text-red-700';
                    }
                    return (
                      <span
                        key={dk}
                        title={`${DAY_FULL_LABELS[dk]}: ${
                          rec ? rec.status.replace('_', ' ') : 'not logged'
                        }`}
                        className={`h-5 flex items-center justify-center rounded text-[10px] font-mono ${cellClass} ${
                          isCurrent ? 'ring-1 ring-slate-900/50 ring-offset-1' : ''
                        }`}
                      >
                        {DAY_INITIAL_LABELS[dk]}
                      </span>
                    );
                  })}
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
