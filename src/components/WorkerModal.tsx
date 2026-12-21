import { useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff, X } from 'lucide-react';
import { validateWorkerInput } from '../lib/validation';
import type { CurrencyCode, Worker } from '../types';

interface WorkerModalProps {
  open: boolean;
  editingWorker: Worker | null;
  currency: CurrencyCode;
  existingWorkers: Worker[];
  onClose: () => void;
  onSave: (payload: {
    name: string;
    workingNumber: string;
    role: string;
    dailyRate: number;
    password: string;
    active: boolean;
  }) => Promise<void>;
}

export function WorkerModal({
  open,
  editingWorker,
  currency,
  existingWorkers,
  onClose,
  onSave,
}: WorkerModalProps) {
  const [name, setName] = useState('');
  const [workingNumber, setWorkingNumber] = useState('');
  const [role, setRole] = useState('');
  const [dailyRate, setDailyRate] = useState('');
  const [password, setPassword] = useState('');
  const [active, setActive] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setShowPassword(false);
    setPassword('');
    if (editingWorker) {
      setName(editingWorker.name);
      setWorkingNumber(editingWorker.workingNumber);
      setRole(editingWorker.role);
      setDailyRate(String(editingWorker.dailyRate));
      setActive(editingWorker.active);
    } else {
      const nextNum = existingWorkers.length + 101;
      setName('');
      setWorkingNumber(String(nextNum));
      setRole('');
      setDailyRate('');
      setActive(true);
    }
  }, [open, editingWorker, existingWorkers.length]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const otherNumbers = existingWorkers
      .filter((w) => w.id !== editingWorker?.id)
      .map((w) => w.workingNumber);

    const validationError = validateWorkerInput({
      name,
      workingNumber,
      role,
      dailyRate,
      password,
      requirePassword: !editingWorker,
      existingNumbers: otherNumbers,
    });

    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave({
        name: name.trim(),
        workingNumber: workingNumber.trim(),
        role: role.trim(),
        dailyRate: Number(dailyRate),
        password,
        active,
      });
      onClose();
    } catch {
      setError('Could not save worker. Please check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="worker-modal-title"
    >
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 id="worker-modal-title" className="font-display text-lg font-semibold text-slate-900">
            {editingWorker ? 'Edit worker' : 'Add worker to lineup'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label htmlFor="wk-name" className="block text-xs font-medium text-slate-700 mb-1.5">
              Full name
            </label>
            <input
              id="wk-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Samuel Ochieng"
              required
              maxLength={80}
              className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="wk-num" className="block text-xs font-medium text-slate-700 mb-1.5">
                Working number
              </label>
              <input
                id="wk-num"
                type="text"
                value={workingNumber}
                onChange={(e) => setWorkingNumber(e.target.value)}
                placeholder="e.g. 101"
                required
                maxLength={20}
                className="w-full h-10 px-3 text-sm font-mono border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>

            <div>
              <label htmlFor="wk-rate" className="block text-xs font-medium text-slate-700 mb-1.5">
                Daily wage ({currency})
              </label>
              <input
                id="wk-rate"
                type="number"
                step="0.01"
                min="0"
                value={dailyRate}
                onChange={(e) => setDailyRate(e.target.value)}
                placeholder="e.g. 85"
                required
                className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>
          </div>

          <div>
            <label htmlFor="wk-role" className="block text-xs font-medium text-slate-700 mb-1.5">
              Trade or role (optional)
            </label>
            <input
              id="wk-role"
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="e.g. Mason, Driver, Welder"
              maxLength={40}
              className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          <div>
            <label htmlFor="wk-password" className="block text-xs font-medium text-slate-700 mb-1.5">
              {editingWorker ? 'Reset password (leave blank to keep current)' : 'Daily check-in password'}
            </label>
            <div className="relative">
              <input
                id="wk-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={editingWorker ? 'New password (optional)' : 'Minimum 4 characters'}
                required={!editingWorker}
                maxLength={64}
                autoComplete="new-password"
                className="w-full h-10 pl-3 pr-9 text-sm border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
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
            <p className="mt-1 text-[11px] text-slate-500">
              Stored securely as a salted hash. Share this directly with the worker.
            </p>
          </div>

          {editingWorker && (
            <label className="flex items-center gap-2.5 pt-1 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
              />
              Active on the daily worker lineup
            </label>
          )}

          {error && (
            <p className="text-xs text-red-700" role="alert">
              {error}
            </p>
          )}

          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              {saving ? 'Saving...' : editingWorker ? 'Save changes' : 'Add worker'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
