import React from 'react';
import {
  LayoutDashboard,
  Code2,
  ScanText,
  GitBranch,
  ShieldCheck,
  Cpu,
  Sparkles,
  History,
  BookOpen,
  Settings,
  X,
  Terminal,
} from 'lucide-react';
import { AnalysisStatus } from '../types/compiler';

export type NavRoute =
  | 'dashboard'
  | 'editor'
  | 'lexical'
  | 'syntax'
  | 'semantic'
  | 'tac'
  | 'optimization'
  | 'history'
  | 'documentation'
  | 'settings';

interface SidebarProps {
  activeRoute: NavRoute;
  onSelectRoute: (route: NavRoute) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  theme: 'dark' | 'light';
  status: AnalysisStatus;
  errorCount: number;
  warningCount: number;
}

const NAV_ITEMS: {
  id: NavRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'editor', label: 'Code Editor', icon: Code2 },
  { id: 'lexical', label: 'Lexical Analysis', icon: ScanText, badge: 'M1' },
  { id: 'syntax', label: 'Syntax Analysis', icon: GitBranch, badge: 'M2' },
  { id: 'semantic', label: 'Semantic Analysis', icon: ShieldCheck, badge: 'M3' },
  { id: 'tac', label: 'Intermediate Code', icon: Cpu, badge: 'M4' },
  { id: 'optimization', label: 'Code Optimization', icon: Sparkles, badge: 'M5' },
  { id: 'history', label: 'Compilation History', icon: History },
  { id: 'documentation', label: 'Documentation', icon: BookOpen },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeRoute,
  onSelectRoute,
  mobileOpen,
  onCloseMobile,
  theme,
  status,
  errorCount,
  warningCount,
}) => {
  const isDark = theme === 'dark';

  const statusPill = () => {
    if (status === 'analyzing') {
      return { text: 'Analyzing...', cls: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30' };
    }
    if (status === 'errors-detected') {
      return {
        text: `${errorCount} Error${errorCount === 1 ? '' : 's'}`,
        cls: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
      };
    }
    if (status === 'compilation-successful' || status === 'no-errors') {
      return {
        text: warningCount > 0 ? `Ready (${warningCount} warn)` : 'Ready / Clean',
        cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
      };
    }
    return { text: 'Idle', cls: 'bg-slate-500/15 text-slate-400 border-slate-500/30' };
  };

  const pill = statusPill();

  const content = (
    <div
      className={`flex h-full w-64 flex-col border-r transition-colors duration-200 ${
        isDark
          ? 'border-slate-800/80 bg-[#0b111e] text-slate-200'
          : 'border-slate-200 bg-white text-slate-800'
      }`}
    >
      <div
        className={`flex items-center justify-between border-b px-4 py-3.5 ${
          isDark ? 'border-slate-800/80' : 'border-slate-200'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/20">
            <Terminal className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight">IntelliC Studio</div>
            <div className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Educational C Compiler
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-800/60 lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-3 pt-3 pb-1">
        <div
          className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-medium ${pill.cls}`}
        >
          <span>Pipeline Status</span>
          <span>{pill.text}</span>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
        <div
          className={`px-2.5 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-wider ${
            isDark ? 'text-slate-500' : 'text-slate-400'
          }`}
        >
          Workspace & Phases
        </div>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectRoute(item.id);
                onCloseMobile();
              }}
              className={`group flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150 ${
                isActive
                  ? isDark
                    ? 'bg-gradient-to-r from-cyan-500/20 to-blue-600/15 text-cyan-300 ring-1 ring-cyan-500/40'
                    : 'bg-cyan-50 text-cyan-700 ring-1 ring-cyan-500/30'
                  : isDark
                  ? 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon
                  className={`h-4 w-4 transition-colors ${
                    isActive
                      ? 'text-cyan-400'
                      : isDark
                      ? 'text-slate-500 group-hover:text-cyan-400'
                      : 'text-slate-400 group-hover:text-cyan-600'
                  }`}
                />
                <span>{item.label}</span>
              </span>
              {item.badge && (
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                    isActive
                      ? 'bg-cyan-500/25 text-cyan-300'
                      : isDark
                      ? 'bg-slate-800 text-slate-400'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div
        className={`border-t p-3 text-xs ${
          isDark ? 'border-slate-800/80 text-slate-400' : 'border-slate-200 text-slate-500'
        }`}
      >
        <div className="font-semibold text-cyan-400">Supported Subset: C89/C99 Edu</div>
        <p className="mt-0.5 leading-relaxed">
          int, float, double, char, if/else, for, while, do-while, functions & printf.
        </p>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden h-full shrink-0 lg:block">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 h-full">{content}</aside>
        </div>
      )}
    </>
  );
};
