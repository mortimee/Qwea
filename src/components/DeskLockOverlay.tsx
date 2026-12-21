import { useState, type FormEvent } from 'react';
import { Lock, Unlock } from 'lucide-react';
import { verifySecret } from '../lib/crypto';
import type { Workspace } from '../types';

interface DeskLockOverlayProps {
  workspace: Workspace;
  onUnlock: () => void;
  onUnlockWithGoogle: () => Promise<void>;
}

export function DeskLockOverlay({
  workspace,
  onUnlock,
  onUnlockWithGoogle,
}: DeskLockOverlayProps) {
  const hasPasscode = Boolean(workspace.deskPasscodeHash && workspace.deskPasscodeSalt);
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const handlePasscodeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!hasPasscode) return;
    setChecking(true);
    setError(null);
    try {
      const ok = await verifySecret(
        passcode,
        workspace.deskPasscodeHash || '',
        workspace.deskPasscodeSalt || ''
      );
      if (ok) {
        setPasscode('');
        onUnlock();
      } else {
        setError('Incorrect boss desk passcode.');
      }
    } catch {
      setError('Could not verify passcode. Try unlocking with your Google account.');
    } finally {
      setChecking(false);
    }
  };

  const handleGoogleUnlock = async () => {
    setChecking(true);
    setError(null);
    try {
      await onUnlockWithGoogle();
    } catch {
      setError('Google verification was cancelled or failed.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="flex-1 h-full bg-[#f6f7f9] flex items-center justify-center p-8">
      <div className="max-w-sm w-full bg-white border border-slate-200 rounded-xl p-7 text-center">
        <div className="mx-auto w-11 h-11 rounded-full bg-slate-100 flex items-center justify-center text-slate-700">
          <Lock className="w-5 h-5" />
        </div>
        <h2 className="mt-4 font-display text-xl font-semibold text-slate-900">
          Boss Desk is locked
        </h2>
        <p className="mt-2 text-sm text-slate-500 leading-relaxed">
          Workers can continue logging in from the lineup on the left. Unlock this side to manage attendance and wages.
        </p>

        {hasPasscode && (
          <form onSubmit={handlePasscodeSubmit} className="mt-6 space-y-3 text-left">
            <input
              type="password"
              value={passcode}
              onChange={(e) => {
                setPasscode(e.target.value);
                setError(null);
              }}
              placeholder="Enter boss desk passcode"
              aria-label="Boss desk passcode"
              autoComplete="off"
              className="w-full h-10 px-3 text-sm bg-[#f8fafc] border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
            <button
              type="submit"
              disabled={checking || !passcode}
              className="w-full h-10 inline-flex items-center justify-center gap-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
            >
              <Unlock className="w-4 h-4" />
              {checking ? 'Verifying...' : 'Unlock Desk'}
            </button>
          </form>
        )}

        <div className={hasPasscode ? 'mt-4 pt-4 border-t border-slate-100' : 'mt-6'}>
          <button
            type="button"
            onClick={handleGoogleUnlock}
            disabled={checking}
            className={`w-full h-10 px-4 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
              hasPasscode
                ? 'text-slate-700 bg-slate-100 hover:bg-slate-200'
                : 'text-white bg-teal-700 hover:bg-teal-800'
            }`}
          >
            {hasPasscode ? 'Unlock with Google account' : 'Unlock Boss Desk'}
          </button>
        </div>

        {error && (
          <p className="mt-3 text-xs text-red-700" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
