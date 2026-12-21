import { useState, type FormEvent } from 'react';
import { LogOut, Shield } from 'lucide-react';
import { CURRENCY_OPTIONS, SCHEMA_LIMITS, type CurrencyCode, type Workspace } from '../types';

interface SettingsTabProps {
  workspace: Workspace;
  userEmail: string;
  onSaveSettings: (data: {
    businessName: string;
    bossName: string;
    currency: CurrencyCode;
  }) => Promise<void>;
  onSavePasscode: (passcode: string) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function SettingsTab({
  workspace,
  userEmail,
  onSaveSettings,
  onSavePasscode,
  onSignOut,
}: SettingsTabProps) {
  const [businessName, setBusinessName] = useState(workspace.businessName);
  const [bossName, setBossName] = useState(workspace.bossName);
  const [currency, setCurrency] = useState<CurrencyCode>(workspace.currency);
  const [savingGeneral, setSavingGeneral] = useState(false);
  const [generalMessage, setGeneralMessage] = useState<string | null>(null);

  const [newPasscode, setNewPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [savingPass, setSavingPass] = useState(false);
  const [passMessage, setPassMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const hasPasscode = Boolean(workspace.deskPasscodeHash && workspace.deskPasscodeSalt);

  const handleGeneralSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSavingGeneral(true);
    setGeneralMessage(null);
    try {
      await onSaveSettings({ businessName, bossName, currency });
      setGeneralMessage('Workspace settings saved.');
    } finally {
      setSavingGeneral(false);
    }
  };

  const handlePasscodeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setPassMessage(null);
    if (newPasscode.length < 4 || newPasscode.length > 32) {
      setPassMessage({ ok: false, text: 'Enter a boss passcode between 4 and 32 characters.' });
      return;
    }
    if (newPasscode !== confirmPasscode) {
      setPassMessage({ ok: false, text: 'Passcodes do not match.' });
      return;
    }
    setSavingPass(true);
    try {
      await onSavePasscode(newPasscode);
      setNewPasscode('');
      setConfirmPasscode('');
      setPassMessage({ ok: true, text: 'Boss desk passcode updated.' });
    } finally {
      setSavingPass(false);
    }
  };

  const handleRemovePasscode = async () => {
    setSavingPass(true);
    setPassMessage(null);
    try {
      await onSavePasscode('');
      setPassMessage({ ok: true, text: 'Desk passcode removed. Unlock will use your Google account.' });
    } finally {
      setSavingPass(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <form
        onSubmit={handleGeneralSubmit}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
      >
        <div>
          <h3 className="font-display text-lg font-semibold text-slate-900">Workspace details</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Shown on your weekly payroll sheets and printouts.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="ws-business" className="block text-xs font-medium text-slate-700 mb-1.5">
              Workshop or site name
            </label>
            <input
              id="ws-business"
              type="text"
              required
              maxLength={SCHEMA_LIMITS.businessNameMax}
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          <div>
            <label htmlFor="ws-boss" className="block text-xs font-medium text-slate-700 mb-1.5">
              Boss name
            </label>
            <input
              id="ws-boss"
              type="text"
              required
              maxLength={SCHEMA_LIMITS.bossNameMax}
              value={bossName}
              onChange={(e) => setBossName(e.target.value)}
              className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>
        </div>

        <div className="max-w-[200px]">
          <label htmlFor="ws-currency" className="block text-xs font-medium text-slate-700 mb-1.5">
            Payroll currency
          </label>
          <select
            id="ws-currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
            className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
          >
            {CURRENCY_OPTIONS.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
        </div>

        <div className="pt-2 flex items-center gap-4">
          <button
            type="submit"
            disabled={savingGeneral}
            className="px-5 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            {savingGeneral ? 'Saving...' : 'Save Settings'}
          </button>
          {generalMessage && <span className="text-xs text-teal-800">{generalMessage}</span>}
        </div>
      </form>

      <form
        onSubmit={handlePasscodeSubmit}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
      >
        <div className="flex items-start gap-3">
          <Shield className="w-5 h-5 text-teal-700 mt-0.5 shrink-0" />
          <div>
            <h3 className="font-display text-lg font-semibold text-slate-900">
              Boss desk passcode
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {hasPasscode
                ? 'Passcode protection is enabled. Use it to unlock your side after workers check in.'
                : 'Optional: set a quick passcode so you can lock your side while leaving the Worker Lineup open on a shared device.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input
            type="password"
            value={newPasscode}
            onChange={(e) => setNewPasscode(e.target.value)}
            placeholder={hasPasscode ? 'New passcode' : 'Set passcode'}
            aria-label="New boss desk passcode"
            autoComplete="new-password"
            className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
          />
          <input
            type="password"
            value={confirmPasscode}
            onChange={(e) => setConfirmPasscode(e.target.value)}
            placeholder="Confirm passcode"
            aria-label="Confirm boss desk passcode"
            autoComplete="new-password"
            className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={savingPass}
            className="px-5 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            {savingPass ? 'Updating...' : hasPasscode ? 'Update Passcode' : 'Enable Passcode'}
          </button>
          {hasPasscode && (
            <button
              type="button"
              disabled={savingPass}
              onClick={handleRemovePasscode}
              className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-red-700 transition-colors cursor-pointer"
            >
              Remove passcode
            </button>
          )}
          {passMessage && (
            <span className={`text-xs ${passMessage.ok ? 'text-teal-800' : 'text-red-700'}`}>
              {passMessage.text}
            </span>
          )}
        </div>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-900">Signed in as boss</p>
          <p className="text-xs text-slate-500 mt-0.5">{userEmail}</p>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Sign out
        </button>
      </div>
    </div>
  );
}
