import React from 'react';
import {
  Activity,
  CheckCircle2,
  XCircle,
  AlertTriangle,
} from 'lucide-react';
import { CompilationHistoryEntry } from '../types/compiler';

interface DashboardCardsProps {
  history: CompilationHistoryEntry[];
  theme: 'dark' | 'light';
}

export const DashboardCards: React.FC<DashboardCardsProps> = ({ history, theme }) => {
  const isDark = theme === 'dark';

  const totalCompilations = history.length;
  const successfulCompilations = history.filter((h) => h.status === 'success' || h.status === 'warning').length;
  const totalErrors = history.reduce((acc, h) => acc + h.errorCount, 0);
  const totalWarnings = history.reduce((acc, h) => acc + h.warningCount, 0);

  const cards = [
    {
      label: 'Total Compilations',
      value: totalCompilations,
      sub: 'Recorded pipeline runs',
      icon: Activity,
      accent: 'text-cyan-400',
      bg: 'bg-cyan-500/10 border-cyan-500/25',
    },
    {
      label: 'Successful Compilations',
      value: successfulCompilations,
      sub:
        totalCompilations > 0
          ? `${Math.round((successfulCompilations / totalCompilations) * 100)}% success rate`
          : 'No runs yet',
      icon: CheckCircle2,
      accent: 'text-emerald-400',
      bg: 'bg-emerald-500/10 border-emerald-500/25',
    },
    {
      label: 'Compilation Errors',
      value: totalErrors,
      sub: 'Lexical, syntax & semantic',
      icon: XCircle,
      accent: 'text-rose-400',
      bg: 'bg-rose-500/10 border-rose-500/25',
    },
    {
      label: 'Warnings',
      value: totalWarnings,
      sub: 'Unused / narrowing diagnostics',
      icon: AlertTriangle,
      accent: 'text-amber-400',
      bg: 'bg-amber-500/10 border-amber-500/25',
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className={`rounded-2xl border p-4 transition ${
              isDark
                ? 'border-slate-800/90 bg-[#0d1424] hover:border-slate-700'
                : 'border-slate-200 bg-white shadow-xs'
            }`}
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="text-xs font-medium text-slate-400">{card.label}</div>
                <div className={`mt-2 text-3xl font-bold tracking-tight ${card.accent}`}>
                  {card.value}
                </div>
                <div className="mt-1 text-[11px] text-slate-500">{card.sub}</div>
              </div>
              <div className={`rounded-xl border p-2.5 ${card.bg}`}>
                <Icon className={`h-5 w-5 ${card.accent}`} />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
