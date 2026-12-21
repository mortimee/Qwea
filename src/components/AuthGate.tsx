import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { ArrowRight, Check, Lock, ShieldCheck } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';

export function AuthGate() {
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignIn = async () => {
    setSigningIn(true);
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      if (code.includes('popup-closed-by-user')) {
        setError('Sign-in was cancelled. Click below to open your Boss Desk.');
      } else {
        setError('Could not complete Google sign-in. Please allow pop-ups and try again.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f6f7f9] flex flex-col">
      <header className="w-full border-b border-slate-200 bg-white">
        <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <span className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Company Flow
          </span>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <span className="whitespace-nowrap shrink-0">Worker Lineup</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="whitespace-nowrap shrink-0">Mon–Sat Check-In</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="whitespace-nowrap shrink-0">Weekly Wages</span>
          </nav>
          <button
            type="button"
            onClick={handleSignIn}
            disabled={signingIn}
            className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {signingIn ? 'Opening...' : 'Boss Sign In'}
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-6 py-12 lg:py-20 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium text-teal-800 tracking-wide mb-3">
              Attendance &amp; Payroll Desk
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-slate-900 leading-[1.1] [text-wrap:balance]">
              Workers lined up on one side. Your desk on the other.
            </h1>
            <p className="mt-5 text-base text-slate-600 leading-relaxed max-w-[54ch]">
              Give each worker their working number and personal password to clock in every day from Monday through Saturday. Track attendance in real time and calculate weekly wages from your protected boss workspace.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={handleSignIn}
                disabled={signingIn}
                className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {signingIn ? 'Signing in...' : 'Sign in as Boss with Google'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {error && (
              <p className="mt-4 text-sm text-red-700" role="alert">
                {error}
              </p>
            )}

            <div className="mt-10 pt-8 border-t border-slate-200 grid grid-cols-3 gap-6 max-w-lg">
              <div>
                <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">Mon–Sat</p>
                <p className="mt-1 text-xs text-slate-500">Daily check-in schedule</p>
              </div>
              <div>
                <p className="font-mono text-sm font-semibold text-slate-900">PBKDF2</p>
                <p className="mt-1 text-xs text-slate-500">Hashed worker passwords</p>
              </div>
              <div>
                <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">1-Click</p>
                <p className="mt-1 text-xs text-slate-500">Weekly wage totals</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 flex">
            <div className="w-full bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 sm:grid-cols-12">
              <div className="sm:col-span-5 border-b sm:border-b-0 sm:border-r border-slate-200 p-5 bg-[#fafbfc]">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-semibold text-slate-900">Worker Lineup</span>
                  <span className="font-mono text-[11px] text-slate-500">6 days</span>
                </div>
                <div className="space-y-2.5">
                  {[
                    { num: '101', name: 'S. Ochieng', days: [1, 1, 1, 1, 0, 0] },
                    { num: '102', name: 'G. Wanjiku', days: [1, 1, 1, 1, 0, 0] },
                    { num: '103', name: 'D. Kamau', days: [1, 1, 0, 1, 0, 0] },
                    { num: '104', name: 'M. Njeri', days: [1, 1, 1, 0, 0, 0] },
                  ].map((row) => (
                    <div
                      key={row.num}
                      className="pb-2.5 border-b border-slate-200/80 last:border-b-0 last:pb-0"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-slate-900 truncate">{row.name}</span>
                        <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                          #{row.num}
                        </span>
                      </div>
                      <div className="mt-1.5 grid grid-cols-6 gap-1">
                        {['M', 'T', 'W', 'T', 'F', 'S'].map((lbl, idx) => (
                          <span
                            key={`${row.num}-${idx}`}
                            className={`h-5 flex items-center justify-center rounded text-[10px] font-mono ${
                              row.days[idx]
                                ? 'bg-teal-700 text-white'
                                : 'bg-slate-100 text-slate-400'
                            }`}
                          >
                            {lbl}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-5 pt-4 border-t border-slate-200 flex items-center gap-2 text-xs text-slate-500">
                  <Lock className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                  <span>Password required daily</span>
                </div>
              </div>

              <div className="sm:col-span-7 p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <span className="text-xs font-semibold text-slate-900">Boss Desk</span>
                    <span className="text-[11px] text-slate-500 flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-teal-700" />
                      Owner only
                    </span>
                  </div>

                  <p className="text-xs text-slate-500">Weekly wage calculation</p>
                  <p className="mt-1 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
                    $1,245.00
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    15 full days logged · Mon–Sat
                  </p>

                  <div className="mt-6 border-t border-slate-200 pt-4 space-y-3">
                    {[
                      { label: 'S. Ochieng', sub: '4 days × $85.00', total: '$340.00' },
                      { label: 'G. Wanjiku', sub: '4 days × $95.00', total: '$380.00' },
                      { label: 'D. Kamau', sub: '3 days × $78.00', total: '$234.00' },
                      { label: 'M. Njeri', sub: '3 days × $97.00', total: '$291.00' },
                    ].map((item) => (
                      <div key={item.label} className="flex items-baseline justify-between gap-3 text-xs">
                        <div>
                          <span className="font-medium text-slate-900">{item.label}</span>
                          <span className="ml-2 text-slate-400 font-mono tabular-nums">{item.sub}</span>
                        </div>
                        <span className="font-mono font-medium text-slate-900 tabular-nums">{item.total}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
                  <span>Lock desk during morning check-in</span>
                  <Check className="w-4 h-4 text-teal-700 shrink-0" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
