import { useEffect, useMemo, useState } from 'react';
import { Check, Download, Printer, RotateCcw, Save } from 'lucide-react';
import { formatMoney, formatWeekRange } from '../lib/dates';
import { clampMoney, computeNetPay } from '../lib/validation';
import {
  DAY_KEYS,
  SCHEMA_LIMITS,
  type AttendanceRecord,
  type CurrencyCode,
  type WeeklyPayrollEntry,
  type Worker,
} from '../types';

interface PayrollTabProps {
  workers: Worker[];
  attendanceMap: Map<string, AttendanceRecord>;
  payrollMap: Map<string, WeeklyPayrollEntry>; // key: workerId
  weekKey: string;
  businessName: string;
  currency: CurrencyCode;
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
  onOpenAddWorker: () => void;
}

interface DraftValues {
  bonus: string;
  deductions: string;
  note: string;
}

export function PayrollTab({
  workers,
  attendanceMap,
  payrollMap,
  weekKey,
  businessName,
  currency,
  onSavePayroll,
  onTogglePaid,
  onOpenAddWorker,
}: PayrollTabProps) {
  const [drafts, setDrafts] = useState<Record<string, DraftValues>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [payingAll, setPayingAll] = useState(false);

  const visibleWorkers = useMemo(
    () =>
      workers
        .filter((w) => w.active || payrollMap.has(w.id))
        .sort((a, b) => a.workingNumber.localeCompare(b.workingNumber, undefined, { numeric: true })),
    [workers, payrollMap]
  );

  // Sync draft state when week or persisted entries change
  useEffect(() => {
    setDrafts((prev) => {
      const next: Record<string, DraftValues> = {};
      for (const w of visibleWorkers) {
        const entry = payrollMap.get(w.id);
        if (entry?.paid) {
          next[w.id] = {
            bonus: String(entry.bonus),
            deductions: String(entry.deductions),
            note: entry.note,
          };
        } else if (prev[w.id]) {
          next[w.id] = prev[w.id];
        } else {
          next[w.id] = {
            bonus: entry ? String(entry.bonus) : '0',
            deductions: entry ? String(entry.deductions) : '0',
            note: entry?.note || '',
          };
        }
      }
      return next;
    });
  }, [weekKey, visibleWorkers, payrollMap]);

  const rows = useMemo(() => {
    return visibleWorkers.map((worker) => {
      let computedDays = 0;
      for (const dk of DAY_KEYS) {
        const rec = attendanceMap.get(`${worker.id}_${dk}`);
        if (rec?.status === 'present') computedDays += 1;
        else if (rec?.status === 'half_day') computedDays += 0.5;
      }

      const existing = payrollMap.get(worker.id);
      const isPaid = Boolean(existing?.paid);
      const daysWorked = isPaid && existing ? existing.daysWorked : computedDays;
      const rateUsed = isPaid && existing ? existing.dailyRateSnapshot : worker.dailyRate;

      const draft = drafts[worker.id] || {
        bonus: existing ? String(existing.bonus) : '0',
        deductions: existing ? String(existing.deductions) : '0',
        note: existing?.note || '',
      };

      const bonusNum = clampMoney(Number(draft.bonus) || 0, SCHEMA_LIMITS.maxBonus);
      const deductionsNum = clampMoney(Number(draft.deductions) || 0, SCHEMA_LIMITS.maxDeductions);
      const { basePay, netPay } = computeNetPay(daysWorked, rateUsed, bonusNum, deductionsNum);

      const isDirty =
        !isPaid &&
        (!existing
          ? bonusNum > 0 || deductionsNum > 0 || draft.note.trim().length > 0
          : existing.bonus !== bonusNum ||
            existing.deductions !== deductionsNum ||
            existing.note !== draft.note.trim() ||
            existing.daysWorked !== computedDays ||
            existing.dailyRateSnapshot !== worker.dailyRate);

      return {
        worker,
        existing,
        isPaid,
        daysWorked,
        rateUsed,
        bonusNum,
        deductionsNum,
        basePay,
        netPay,
        draft,
        isDirty,
      };
    });
  }, [visibleWorkers, attendanceMap, payrollMap, drafts]);

  const totals = useMemo(() => {
    let totalDays = 0;
    let totalGross = 0;
    let totalPaid = 0;
    let unpaidCount = 0;
    for (const r of rows) {
      totalDays += r.daysWorked;
      totalGross += r.netPay;
      if (r.isPaid) totalPaid += r.netPay;
      else if (r.netPay > 0 || r.daysWorked > 0) unpaidCount += 1;
    }
    return { totalDays, totalGross, totalPaid, unpaidCount };
  }, [rows]);

  const updateDraft = (workerId: string, field: keyof DraftValues, value: string) => {
    setDrafts((prev) => ({
      ...prev,
      [workerId]: {
        bonus: prev[workerId]?.bonus ?? '0',
        deductions: prev[workerId]?.deductions ?? '0',
        note: prev[workerId]?.note ?? '',
        [field]: value,
      },
    }));
  };

  const handleSaveRow = async (row: (typeof rows)[number]) => {
    setSavingId(row.worker.id);
    try {
      await onSavePayroll(
        row.worker,
        row.daysWorked,
        row.bonusNum,
        row.deductionsNum,
        row.draft.note,
        row.existing
      );
    } finally {
      setSavingId(null);
    }
  };

  const handleTogglePaid = async (row: (typeof rows)[number]) => {
    setSavingId(row.worker.id);
    try {
      if (!row.isPaid && row.isDirty && row.existing) {
        await onSavePayroll(
          row.worker,
          row.daysWorked,
          row.bonusNum,
          row.deductionsNum,
          row.draft.note,
          row.existing
        );
      }
      await onTogglePaid(
        row.worker,
        row.daysWorked,
        row.bonusNum,
        row.deductionsNum,
        row.draft.note,
        !row.isPaid,
        row.existing
      );
    } finally {
      setSavingId(null);
    }
  };

  const handleMarkAllPaid = async () => {
    const unpaid = rows.filter((r) => !r.isPaid);
    if (unpaid.length === 0) return;
    setPayingAll(true);
    try {
      for (const row of unpaid) {
        if (row.isDirty && row.existing) {
          await onSavePayroll(
            row.worker,
            row.daysWorked,
            row.bonusNum,
            row.deductionsNum,
            row.draft.note,
            row.existing
          );
        }
        await onTogglePaid(
          row.worker,
          row.daysWorked,
          row.bonusNum,
          row.deductionsNum,
          row.draft.note,
          true,
          row.existing
        );
      }
    } finally {
      setPayingAll(false);
    }
  };

  const handleExportCsv = () => {
    const header = [
      'Working Number',
      'Worker Name',
      'Role',
      'Days Worked (Mon-Sat)',
      `Daily Rate (${currency})`,
      `Base Pay (${currency})`,
      `Bonus (${currency})`,
      `Deductions (${currency})`,
      `Net Weekly Wage (${currency})`,
      'Status',
      'Memo',
    ];
    const escape = (val: string | number) => {
      const str = String(val);
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };
    const lines = [
      header.map(escape).join(','),
      ...rows.map((r) =>
        [
          r.worker.workingNumber,
          r.worker.name,
          r.worker.role,
          r.daysWorked,
          r.rateUsed.toFixed(2),
          r.basePay.toFixed(2),
          r.bonusNum.toFixed(2),
          r.deductionsNum.toFixed(2),
          r.netPay.toFixed(2),
          r.isPaid ? 'Paid' : 'Open',
          r.draft.note,
        ]
          .map(escape)
          .join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${businessName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-payroll-${weekKey}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (visibleWorkers.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <h3 className="font-display text-xl font-semibold text-slate-900">
          No workers to calculate wages for
        </h3>
        <p className="mt-2 text-sm text-slate-500">
          Add workers and their daily rates first to calculate weekly payroll automatically.
        </p>
        <button
          type="button"
          onClick={onOpenAddWorker}
          className="mt-5 px-5 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
        >
          Add First Worker
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Print-only Heading */}
      <div className="hidden print:block pb-4 border-b border-slate-300">
        <h1 className="font-display text-2xl font-bold text-slate-900">{businessName}</h1>
        <p className="text-sm text-slate-600">Weekly Wage Sheet · {formatWeekRange(weekKey)}</p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
          <p className="text-xs text-slate-500">Total weekly payroll</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatMoney(totals.totalGross, currency)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
          <p className="text-xs text-slate-500">Paid out</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-teal-800 tabular-nums">
            {formatMoney(totals.totalPaid, currency)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
          <p className="text-xs text-slate-500">Balance remaining</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatMoney(Math.max(0, totals.totalGross - totals.totalPaid), currency)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
          <p className="text-xs text-slate-500">Days worked (Mon–Sat)</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {totals.totalDays}
          </p>
        </div>
      </div>

      {/* Weekly Wage Calculation Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">Weekly wage calculation</p>
            <p className="text-xs text-slate-500">
              Base pay = days logged × daily rate. Mark a worker paid to lock their figures.
            </p>
          </div>
          <div className="no-print flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Sheet
            </button>
            {rows.some((r) => !r.isPaid) && (
              <button
                type="button"
                onClick={handleMarkAllPaid}
                disabled={payingAll}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                {payingAll ? 'Finalizing...' : 'Mark All Paid'}
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-[#fafbfc]">
                <th className="py-3 pl-5 pr-3 text-xs font-medium text-slate-500 whitespace-nowrap">
                  Worker
                </th>
                <th className="py-3 px-2.5 text-right text-xs font-medium text-slate-500 whitespace-nowrap">
                  Days
                </th>
                <th className="py-3 px-2.5 text-right text-xs font-medium text-slate-500 whitespace-nowrap">
                  Rate / day
                </th>
                <th className="py-3 px-2.5 text-right text-xs font-medium text-slate-500 whitespace-nowrap">
                  Base pay
                </th>
                <th className="py-3 px-2.5 text-right text-xs font-medium text-slate-500 whitespace-nowrap">
                  Bonus (+)
                </th>
                <th className="py-3 px-2.5 text-right text-xs font-medium text-slate-500 whitespace-nowrap">
                  Deductions (−)
                </th>
                <th className="py-3 px-2.5 text-right text-xs font-medium text-slate-500 whitespace-nowrap">
                  Net wage
                </th>
                <th className="no-print py-3 pl-3 pr-5 text-right text-xs font-medium text-slate-500 whitespace-nowrap">
                  Payout
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row) => {
                const isBusy = savingId === row.worker.id;
                return (
                  <tr key={row.worker.id} className={row.isPaid ? 'bg-teal-50/25' : 'hover:bg-slate-50/60'}>
                    <td className="py-3 pl-5 pr-3 whitespace-nowrap">
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono text-xs text-slate-500 tabular-nums">
                          #{row.worker.workingNumber}
                        </span>
                        <span className="text-sm font-medium text-slate-900">
                          {row.worker.name}
                        </span>
                      </div>
                      <input
                        type="text"
                        value={row.draft.note}
                        disabled={row.isPaid}
                        onChange={(e) => updateDraft(row.worker.id, 'note', e.target.value)}
                        placeholder="Add memo (optional)"
                        maxLength={200}
                        aria-label={`Memo for ${row.worker.name}`}
                        className="no-print mt-1 w-44 text-xs text-slate-600 placeholder:text-slate-300 bg-transparent border-b border-transparent hover:border-slate-200 focus:border-teal-700 focus:outline-none disabled:hover:border-transparent"
                      />
                    </td>

                    <td className="py-3 px-2.5 text-right font-mono text-sm text-slate-900 tabular-nums whitespace-nowrap">
                      {row.daysWorked}
                    </td>

                    <td className="py-3 px-2.5 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {formatMoney(row.rateUsed, currency)}
                    </td>

                    <td className="py-3 px-2.5 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {formatMoney(row.basePay, currency)}
                    </td>

                    <td className="py-3 px-2.5 text-right whitespace-nowrap">
                      {row.isPaid ? (
                        <span className="font-mono text-xs text-slate-700 tabular-nums">
                          {formatMoney(row.bonusNum, currency)}
                        </span>
                      ) : (
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={row.draft.bonus}
                          onChange={(e) => updateDraft(row.worker.id, 'bonus', e.target.value)}
                          aria-label={`Bonus for ${row.worker.name}`}
                          className="w-20 h-8 px-2 text-right font-mono text-xs tabular-nums border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                        />
                      )}
                    </td>

                    <td className="py-3 px-2.5 text-right whitespace-nowrap">
                      {row.isPaid ? (
                        <span className="font-mono text-xs text-slate-700 tabular-nums">
                          {formatMoney(row.deductionsNum, currency)}
                        </span>
                      ) : (
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={row.draft.deductions}
                          onChange={(e) => updateDraft(row.worker.id, 'deductions', e.target.value)}
                          aria-label={`Deductions for ${row.worker.name}`}
                          className="w-20 h-8 px-2 text-right font-mono text-xs tabular-nums border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                        />
                      )}
                    </td>

                    <td className="py-3 px-2.5 text-right font-mono text-sm font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {formatMoney(row.netPay, currency)}
                    </td>

                    <td className="no-print py-3 pl-3 pr-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {!row.isPaid && row.isDirty && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleSaveRow(row)}
                            title="Save adjustments"
                            aria-label={`Save payroll for ${row.worker.name}`}
                            className="p-1.5 text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                          >
                            <Save className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {row.isPaid ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleTogglePaid(row)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-teal-800 bg-teal-100/80 hover:bg-teal-200/80 rounded-md transition-colors cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            Paid · Reopen
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleTogglePaid(row)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-md transition-colors cursor-pointer"
                          >
                            Mark Paid
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-200 bg-[#fafbfc]">
                <td className="py-3.5 pl-5 pr-3 text-sm font-semibold text-slate-900">
                  Total ({rows.length} workers)
                </td>
                <td className="py-3.5 px-2.5 text-right font-mono text-sm font-semibold text-slate-900 tabular-nums">
                  {totals.totalDays}
                </td>
                <td className="py-3.5 px-2.5" colSpan={4} />
                <td className="py-3.5 px-2.5 text-right font-mono text-base font-bold text-slate-900 tabular-nums whitespace-nowrap">
                  {formatMoney(totals.totalGross, currency)}
                </td>
                <td className="no-print py-3.5 pl-3 pr-5 text-right text-xs text-slate-500">
                  {totals.unpaidCount === 0 ? 'All settled' : `${totals.unpaidCount} open`}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}
