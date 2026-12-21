import { useMemo, useState } from 'react';
import { Check, Minus, X } from 'lucide-react';
import {
  DAY_FULL_LABELS,
  DAY_SHORT_LABELS,
  formatDayNumber,
  formatTime,
  getWeekDates,
} from '../lib/dates';
import {
  DAY_KEYS,
  type AttendanceRecord,
  type AttendanceStatus,
  type DayKey,
  type Worker,
} from '../types';

interface AttendanceTabProps {
  workers: Worker[];
  attendanceMap: Map<string, AttendanceRecord>;
  weekKey: string;
  selectedDay: DayKey;
  selectedWorkerId: string | null;
  onSelectWorker: (id: string) => void;
  onSetAttendance: (
    workerId: string,
    dayKey: DayKey,
    status: AttendanceStatus | null,
    note?: string
  ) => Promise<void>;
  onOpenAddWorker: () => void;
  onLoadSample: () => Promise<void>;
  loadingSample: boolean;
}

export function AttendanceTab({
  workers,
  attendanceMap,
  weekKey,
  selectedDay,
  selectedWorkerId,
  onSelectWorker,
  onSetAttendance,
  onOpenAddWorker,
  onLoadSample,
  loadingSample,
}: AttendanceTabProps) {
  const [editingCell, setEditingCell] = useState<{
    worker: Worker;
    dayKey: DayKey;
  } | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const weekDates = useMemo(() => getWeekDates(weekKey), [weekKey]);
  const activeWorkers = useMemo(
    () =>
      workers
        .filter((w) => w.active)
        .sort((a, b) => a.workingNumber.localeCompare(b.workingNumber, undefined, { numeric: true })),
    [workers]
  );

  const summary = useMemo(() => {
    let totalDays = 0;
    let passwordLogs = 0;
    let presentToday = 0;
    for (const w of activeWorkers) {
      for (const dk of DAY_KEYS) {
        const rec = attendanceMap.get(`${w.id}_${dk}`);
        if (rec?.status === 'present') totalDays += 1;
        else if (rec?.status === 'half_day') totalDays += 0.5;
        if (rec?.method === 'password' && rec.status !== 'absent') passwordLogs += 1;
        if (dk === selectedDay && rec && (rec.status === 'present' || rec.status === 'half_day')) {
          presentToday += 1;
        }
      }
    }
    return { totalDays, passwordLogs, presentToday };
  }, [activeWorkers, attendanceMap, selectedDay]);

  const handleOpenCell = (worker: Worker, dayKey: DayKey) => {
    const existing = attendanceMap.get(`${worker.id}_${dayKey}`);
    setEditingCell({ worker, dayKey });
    setNoteDraft(existing?.note || '');
    onSelectWorker(worker.id);
  };

  const handleApplyStatus = async (status: AttendanceStatus | null) => {
    if (!editingCell) return;
    const key = `${editingCell.worker.id}_${editingCell.dayKey}`;
    setBusyKey(key);
    try {
      await onSetAttendance(editingCell.worker.id, editingCell.dayKey, status, noteDraft);
      setEditingCell(null);
    } finally {
      setBusyKey(null);
    }
  };

  if (activeWorkers.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <h3 className="font-display text-xl font-semibold text-slate-900">
          Line up your crew to track attendance
        </h3>
        <p className="mt-2 text-sm text-slate-500 max-w-md mx-auto">
          Add each worker with their working number and personal password so they can log in Monday through Saturday.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onOpenAddWorker}
            className="px-5 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
          >
            Add First Worker
          </button>
          <button
            type="button"
            onClick={onLoadSample}
            disabled={loadingSample}
            className="px-5 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            {loadingSample ? 'Loading sample...' : 'Load Sample Crew (5)'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
          <p className="text-xs text-slate-500">Active lineup</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {activeWorkers.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
          <p className="text-xs text-slate-500">In on {DAY_SHORT_LABELS[selectedDay]}</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-teal-800 tabular-nums">
            {summary.presentToday}
            <span className="text-sm font-normal text-slate-400"> / {activeWorkers.length}</span>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
          <p className="text-xs text-slate-500">Total days logged</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {summary.totalDays}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
          <p className="text-xs text-slate-500">Password check-ins</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {summary.passwordLogs}
          </p>
        </div>
      </div>

      {/* Mon–Sat Matrix Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-slate-900">
            Monday–Saturday attendance sheet
          </p>
          <p className="text-xs text-slate-500">
            Click any day cell to adjust status or add a note
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-[#fafbfc]">
                <th className="py-3 pl-5 pr-3 text-xs font-medium text-slate-500 whitespace-nowrap">
                  Worker
                </th>
                {DAY_KEYS.map((dk) => (
                  <th
                    key={dk}
                    className={`py-3 px-2 text-center text-xs font-medium whitespace-nowrap ${
                      dk === selectedDay ? 'text-teal-800 bg-teal-50/50' : 'text-slate-500'
                    }`}
                  >
                    <div>{DAY_SHORT_LABELS[dk]}</div>
                    <div className="font-mono text-[11px] font-normal text-slate-400 tabular-nums">
                      {formatDayNumber(weekDates[dk])}
                    </div>
                  </th>
                ))}
                <th className="py-3 pl-3 pr-5 text-right text-xs font-medium text-slate-500 whitespace-nowrap">
                  Days
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activeWorkers.map((worker) => {
                let daysCount = 0;
                for (const dk of DAY_KEYS) {
                  const rec = attendanceMap.get(`${worker.id}_${dk}`);
                  if (rec?.status === 'present') daysCount += 1;
                  else if (rec?.status === 'half_day') daysCount += 0.5;
                }
                const isSelected = selectedWorkerId === worker.id;
                return (
                  <tr
                    key={worker.id}
                    className={isSelected ? 'bg-teal-50/30' : 'hover:bg-slate-50/70'}
                  >
                    <td className="py-3 pl-5 pr-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onSelectWorker(worker.id)}
                        className="text-left cursor-pointer"
                      >
                        <div className="flex items-baseline gap-2">
                          <span className="font-mono text-xs text-slate-500 tabular-nums">
                            #{worker.workingNumber}
                          </span>
                          <span className="text-sm font-medium text-slate-900">
                            {worker.name}
                          </span>
                        </div>
                        {worker.role && (
                          <div className="text-xs text-slate-400 mt-0.5">{worker.role}</div>
                        )}
                      </button>
                    </td>

                    {DAY_KEYS.map((dk) => {
                      const rec = attendanceMap.get(`${worker.id}_${dk}`);
                      const isDayActive = dk === selectedDay;
                      const isBusy = busyKey === `${worker.id}_${dk}`;

                      return (
                        <td
                          key={dk}
                          className={`py-2 px-1.5 text-center ${
                            isDayActive ? 'bg-teal-50/30' : ''
                          }`}
                        >
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleOpenCell(worker, dk)}
                            aria-label={`${worker.name}, ${DAY_FULL_LABELS[dk]}: ${
                              rec ? rec.status.replace('_', ' ') : 'not logged'
                            }`}
                            className={`w-14 h-10 mx-auto rounded-lg flex flex-col items-center justify-center transition-colors cursor-pointer ${
                              rec?.status === 'present'
                                ? 'bg-teal-700 text-white hover:bg-teal-800'
                                : rec?.status === 'half_day'
                                ? 'bg-amber-100 text-amber-900 border border-amber-300 hover:bg-amber-200'
                                : rec?.status === 'absent'
                                ? 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100'
                                : 'bg-slate-50 text-slate-300 border border-dashed border-slate-200 hover:border-slate-400 hover:text-slate-600'
                            }`}
                          >
                            {rec?.status === 'present' ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span className="text-[9px] font-mono leading-none mt-0.5 opacity-90">
                                  {rec.method === 'password' ? 'PIN' : 'Boss'}
                                </span>
                              </>
                            ) : rec?.status === 'half_day' ? (
                              <span className="text-[11px] font-mono font-semibold">0.5</span>
                            ) : rec?.status === 'absent' ? (
                              <X className="w-3.5 h-3.5" />
                            ) : (
                              <Minus className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </td>
                      );
                    })}

                    <td className="py-3 pl-3 pr-5 text-right font-mono text-sm font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {daysCount}
                      <span className="text-xs font-normal text-slate-400"> / 6</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3 border-t border-slate-100 bg-[#fafbfc] flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-500">
          <span><strong className="text-teal-800">PIN</strong> = worker logged in with password</span>
          <span>·</span>
          <span><strong className="text-slate-700">Boss</strong> = manually marked</span>
          <span>·</span>
          <span><strong className="text-amber-800">0.5</strong> = half day</span>
          <span>·</span>
          <span><strong className="text-red-700">X</strong> = absent</span>
        </div>
      </div>

      {/* Inline Editor Drawer/Modal for Clicked Day Cell */}
      {editingCell && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/35 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="attendance-edit-title"
        >
          <div className="w-full max-w-sm bg-white border border-slate-200 rounded-xl shadow-lg p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 id="attendance-edit-title" className="font-display text-base font-semibold text-slate-900">
                  {editingCell.worker.name}{' '}
                  <span className="font-mono text-xs text-slate-500">
                    #{editingCell.worker.workingNumber}
                  </span>
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  {DAY_FULL_LABELS[editingCell.dayKey]} ·{' '}
                  {weekDates[editingCell.dayKey].toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                  })}
                  {(() => {
                    const existing = attendanceMap.get(
                      `${editingCell.worker.id}_${editingCell.dayKey}`
                    );
                    if (!existing?.checkedInAt) return '';
                    return ` · Logged ${formatTime(existing.checkedInAt)}`;
                  })()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingCell(null)}
                aria-label="Close"
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4">
              <label htmlFor="att-note" className="block text-xs font-medium text-slate-700 mb-1.5">
                Boss note (optional)
              </label>
              <input
                id="att-note"
                type="text"
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                maxLength={160}
                placeholder="e.g. Arrived late, left early..."
                className="w-full h-9 px-3 text-sm border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleApplyStatus('present')}
                disabled={busyKey !== null}
                className="py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
              >
                Full Day
              </button>
              <button
                type="button"
                onClick={() => handleApplyStatus('half_day')}
                disabled={busyKey !== null}
                className="py-2 text-xs font-medium text-amber-900 bg-amber-100 hover:bg-amber-200 rounded-lg cursor-pointer"
              >
                Half Day
              </button>
              <button
                type="button"
                onClick={() => handleApplyStatus('absent')}
                disabled={busyKey !== null}
                className="py-2 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer"
              >
                Absent
              </button>
            </div>

            <div className="mt-3 flex items-center justify-between pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => handleApplyStatus(null)}
                disabled={busyKey !== null}
                className="text-xs font-medium text-slate-500 hover:text-red-700 cursor-pointer"
              >
                Clear entry
              </button>
              <button
                type="button"
                onClick={() => setEditingCell(null)}
                className="text-xs font-medium text-slate-700 hover:text-slate-900 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
