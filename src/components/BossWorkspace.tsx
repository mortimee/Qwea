import { ChevronLeft, ChevronRight, Lock } from 'lucide-react';
import { formatWeekRange, getWeekKey } from '../lib/dates';
import type {
  AttendanceRecord,
  AttendanceStatus,
  BossTab,
  CurrencyCode,
  DayKey,
  WeeklyPayrollEntry,
  Worker,
  Workspace,
} from '../types';
import { AttendanceTab } from './AttendanceTab';
import { PayrollTab } from './PayrollTab';
import { SettingsTab } from './SettingsTab';
import { WorkersTab } from './WorkersTab';

interface BossWorkspaceProps {
  workspace: Workspace;
  userEmail: string;
  activeTab: BossTab;
  onChangeTab: (tab: BossTab) => void;
  weekKey: string;
  onShiftWeek: (delta: number) => void;
  onResetWeek: () => void;
  selectedDay: DayKey;
  workers: Worker[];
  attendanceMap: Map<string, AttendanceRecord>;
  payrollMap: Map<string, WeeklyPayrollEntry>;
  selectedWorkerId: string | null;
  onSelectWorker: (id: string) => void;
  onLockDesk: () => void;
  onOpenAddWorker: () => void;
  onEditWorker: (worker: Worker) => void;
  onToggleWorkerActive: (worker: Worker) => Promise<void>;
  onDeleteWorker: (worker: Worker) => Promise<void>;
  onSetAttendance: (
    workerId: string,
    dayKey: DayKey,
    status: AttendanceStatus | null,
    note?: string
  ) => Promise<void>;
  onSavePayroll: (
    worker: Worker,
    daysWorked: number,
    bonus: number,
    deductions: number,
    note: string,
    existing?: WeeklyPayrollEntry
  ) => Promise<void>;
  onTogglePaid: (
    worker: Worker,
    daysWorked: number,
    bonus: number,
    deductions: number,
    note: string,
    paid: boolean,
    existing?: WeeklyPayrollEntry
  ) => Promise<void>;
  onSaveSettings: (data: {
    businessName: string;
    bossName: string;
    currency: CurrencyCode;
  }) => Promise<void>;
  onSavePasscode: (passcode: string) => Promise<void>;
  onSignOut: () => Promise<void>;
  onLoadSample: () => Promise<void>;
  loadingSample: boolean;
}

const TABS: { key: BossTab; label: string }[] = [
  { key: 'attendance', label: 'Attendance' },
  { key: 'payroll', label: 'Weekly Wages' },
  { key: 'workers', label: 'Workers' },
  { key: 'settings', label: 'Settings' },
];

export function BossWorkspace(props: BossWorkspaceProps) {
  const currentWeekKey = getWeekKey();
  const isCurrentWeek = props.weekKey === currentWeekKey;

  return (
    <section className="print-full flex-1 flex flex-col min-w-0 h-full bg-[#f6f7f9] overflow-hidden">
      {/* Boss Desk Toolbar */}
      <div className="no-print bg-white border-b border-slate-200 px-5 lg:px-8 py-4 space-y-3 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-display text-xl lg:text-2xl font-semibold text-slate-900 truncate">
              {props.workspace.businessName}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              Boss Desk · Managed by {props.workspace.bossName}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex items-center border border-slate-200 rounded-lg bg-[#fafbfc] overflow-hidden">
              <button
                type="button"
                onClick={() => props.onShiftWeek(-1)}
                aria-label="Previous week"
                className="h-9 w-8 flex items-center justify-center text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={props.onResetWeek}
                title={isCurrentWeek ? 'Current week' : 'Jump to this week'}
                className="h-9 px-3 text-xs font-mono font-medium text-slate-900 tabular-nums whitespace-nowrap hover:bg-slate-100 cursor-pointer"
              >
                {formatWeekRange(props.weekKey)}
              </button>
              <button
                type="button"
                onClick={() => props.onShiftWeek(1)}
                aria-label="Next week"
                className="h-9 w-8 flex items-center justify-center text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={props.onLockDesk}
              title="Lock the boss desk while leaving Worker Lineup ready for daily check-ins"
              className="h-9 inline-flex items-center gap-1.5 px-3 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              Lock Desk
            </button>
          </div>
        </div>

        {/* Clean Single-Line Navigation Tabs */}
        <nav className="flex items-center gap-1 overflow-x-auto" aria-label="Boss workspace sections">
          {TABS.map((tab) => {
            const active = props.activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => props.onChangeTab(tab.key)}
                className={`px-3.5 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Scrollable Workspace Content */}
      <div className="print-full flex-1 overflow-y-auto px-5 lg:px-8 py-6">
        <div className="max-w-[1160px] mx-auto">
          {props.activeTab === 'attendance' && (
            <AttendanceTab
              workers={props.workers}
              attendanceMap={props.attendanceMap}
              weekKey={props.weekKey}
              selectedDay={props.selectedDay}
              selectedWorkerId={props.selectedWorkerId}
              onSelectWorker={props.onSelectWorker}
              onSetAttendance={props.onSetAttendance}
              onOpenAddWorker={props.onOpenAddWorker}
              onLoadSample={props.onLoadSample}
              loadingSample={props.loadingSample}
            />
          )}

          {props.activeTab === 'payroll' && (
            <PayrollTab
              workers={props.workers}
              attendanceMap={props.attendanceMap}
              payrollMap={props.payrollMap}
              weekKey={props.weekKey}
              businessName={props.workspace.businessName}
              currency={props.workspace.currency}
              onSavePayroll={props.onSavePayroll}
              onTogglePaid={props.onTogglePaid}
              onOpenAddWorker={props.onOpenAddWorker}
            />
          )}

          {props.activeTab === 'workers' && (
            <WorkersTab
              workers={props.workers}
              currency={props.workspace.currency}
              onAddWorker={props.onOpenAddWorker}
              onEditWorker={props.onEditWorker}
              onToggleActive={props.onToggleWorkerActive}
              onDeleteWorker={props.onDeleteWorker}
              onLoadSample={props.onLoadSample}
              loadingSample={props.loadingSample}
            />
          )}

          {props.activeTab === 'settings' && (
            <SettingsTab
              workspace={props.workspace}
              userEmail={props.userEmail}
              onSaveSettings={props.onSaveSettings}
              onSavePasscode={props.onSavePasscode}
              onSignOut={props.onSignOut}
            />
          )}
        </div>
      </div>
    </section>
  );
}
