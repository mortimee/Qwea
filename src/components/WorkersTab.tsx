import { useMemo, useState } from 'react';
import { Pencil, Trash2, UserPlus } from 'lucide-react';
import { formatMoney } from '../lib/dates';
import type { CurrencyCode, Worker } from '../types';

interface WorkersTabProps {
  workers: Worker[];
  currency: CurrencyCode;
  onAddWorker: () => void;
  onEditWorker: (worker: Worker) => void;
  onToggleActive: (worker: Worker) => Promise<void>;
  onDeleteWorker: (worker: Worker) => Promise<void>;
  onLoadSample: () => Promise<void>;
  loadingSample: boolean;
}

export function WorkersTab({
  workers,
  currency,
  onAddWorker,
  onEditWorker,
  onToggleActive,
  onDeleteWorker,
  onLoadSample,
  loadingSample,
}: WorkersTabProps) {
  const [confirmDelete, setConfirmDelete] = useState<Worker | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const sorted = useMemo(
    () =>
      [...workers].sort((a, b) => {
        if (a.active !== b.active) return a.active ? -1 : 1;
        return a.workingNumber.localeCompare(b.workingNumber, undefined, { numeric: true });
      }),
    [workers]
  );

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setBusyId(confirmDelete.id);
    try {
      await onDeleteWorker(confirmDelete);
      setConfirmDelete(null);
    } finally {
      setBusyId(null);
    }
  };

  const handleToggle = async (worker: Worker) => {
    setBusyId(worker.id);
    try {
      await onToggleActive(worker);
    } finally {
      setBusyId(null);
    }
  };

  if (workers.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <h3 className="font-display text-xl font-semibold text-slate-900">
          Your worker roster is empty
        </h3>
        <p className="mt-2 text-sm text-slate-500 max-w-md mx-auto">
          Every worker gets a name, working number, daily wage rate, and a hashed check-in password managed strictly by you.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onAddWorker}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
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
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">Worker roster ({workers.length})</p>
            <p className="text-xs text-slate-500">
              Only you can add workers, edit daily wages, or reset passwords.
            </p>
          </div>
          <button
            type="button"
            onClick={onAddWorker}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Add Worker
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-[#fafbfc]">
                <th className="py-3 pl-5 pr-3 text-xs font-medium text-slate-500 whitespace-nowrap">
                  Working #
                </th>
                <th className="py-3 px-3 text-xs font-medium text-slate-500 whitespace-nowrap">
                  Name
                </th>
                <th className="py-3 px-3 text-xs font-medium text-slate-500 whitespace-nowrap">
                  Role
                </th>
                <th className="py-3 px-3 text-right text-xs font-medium text-slate-500 whitespace-nowrap">
                  Daily rate
                </th>
                <th className="py-3 px-3 text-xs font-medium text-slate-500 whitespace-nowrap">
                  Status
                </th>
                <th className="py-3 pl-3 pr-5 text-right text-xs font-medium text-slate-500 whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sorted.map((worker) => (
                <tr key={worker.id} className={worker.active ? 'hover:bg-slate-50/70' : 'bg-slate-50/60 opacity-75'}>
                  <td className="py-3 pl-5 pr-3 font-mono text-sm font-medium text-slate-700 tabular-nums whitespace-nowrap">
                    #{worker.workingNumber}
                  </td>
                  <td className="py-3 px-3 text-sm font-medium text-slate-900 whitespace-nowrap">
                    {worker.name}
                  </td>
                  <td className="py-3 px-3 text-sm text-slate-500 whitespace-nowrap">
                    {worker.role || '—'}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-sm text-slate-900 tabular-nums whitespace-nowrap">
                    {formatMoney(worker.dailyRate, currency)}
                  </td>
                  <td className="py-3 px-3 text-xs whitespace-nowrap">
                    <button
                      type="button"
                      disabled={busyId === worker.id}
                      onClick={() => handleToggle(worker)}
                      className={`font-medium cursor-pointer hover:underline ${
                        worker.active ? 'text-teal-800' : 'text-slate-500'
                      }`}
                    >
                      {worker.active ? 'Active' : 'Inactive'}
                    </button>
                  </td>
                  <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onEditWorker(worker)}
                        aria-label={`Edit ${worker.name}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        Edit / Password
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(worker)}
                        aria-label={`Delete ${worker.name}`}
                        className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm bg-white border border-slate-200 rounded-xl shadow-lg p-6">
            <h4 className="font-display text-lg font-semibold text-slate-900">
              Remove {confirmDelete.name}?
            </h4>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              This removes worker #{confirmDelete.workingNumber} and their check-in password from your lineup. To keep their record without allowing check-ins, mark them Inactive instead.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === confirmDelete.id}
                onClick={handleConfirmDelete}
                className="px-4 py-2 text-sm font-medium text-white bg-red-700 hover:bg-red-800 disabled:opacity-60 rounded-lg cursor-pointer"
              >
                {busyId === confirmDelete.id ? 'Removing...' : 'Remove worker'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
