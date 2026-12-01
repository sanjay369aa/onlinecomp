import React from 'react';
import {
  Code2,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Clock,
  FileCode,
  Layers,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { DashboardCards } from '../components/DashboardCards';
import {
  CompilationHistoryEntry,
  PipelineResult,
  SavedProgram,
} from '../types/compiler';
import { NavRoute } from '../components/Sidebar';

interface DashboardPageProps {
  history: CompilationHistoryEntry[];
  savedPrograms: SavedProgram[];
  pipeline: PipelineResult;
  theme: 'dark' | 'light';
  onOpenEditor: () => void;
  onSelectRoute: (route: NavRoute) => void;
  onLoadSavedProgram: (prog: SavedProgram) => void;
  onLoadHistoryCode: (entry: CompilationHistoryEntry) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  history,
  savedPrograms,
  pipeline,
  theme,
  onOpenEditor,
  onSelectRoute,
  onLoadSavedProgram,
  onLoadHistoryCode,
}) => {
  const isDark = theme === 'dark';

  const chartData = [...history]
    .slice(0, 10)
    .reverse()
    .map((h, idx) => ({
      run: `#${idx + 1}`,
      name: h.programName,
      tokens: h.tokenCount,
      errors: h.errorCount,
      reduction: h.reductionPercentage,
    }));

  const phaseRoutes: Record<string, NavRoute> = {
    'Lexical Analysis': 'lexical',
    'Syntax Analysis': 'syntax',
    'Semantic Analysis': 'semantic',
    'Intermediate Code': 'tac',
    'Code Optimization': 'optimization',
  };

  return (
    <div className="space-y-6 p-4 sm:p-6">
      {/* Hero Banner */}
      <div
        className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5 ${
          isDark
            ? 'border-cyan-500/20 bg-gradient-to-r from-[#0d1629] via-[#0f1d36] to-[#0b1526]'
            : 'border-cyan-200 bg-gradient-to-r from-cyan-50 to-blue-50'
        }`}
      >
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-400">
            Educational Compiler Design IDE
          </span>
          <h1 className="mt-2 text-xl font-bold tracking-tight sm:text-2xl">
            Web-Based Intelligent C Compiler
          </h1>
          <p className={`mt-1 max-w-2xl text-xs sm:text-sm ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
            Write C subset programs with real-time lexical, syntax, and semantic error detection, inspect ASTs and Three Address Code, and compare optimizations side by side.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenEditor}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-cyan-500/25 transition hover:from-cyan-400 hover:to-blue-500"
        >
          <Code2 className="h-4 w-4" />
          Open Code Editor
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {/* KPI Cards */}
      <DashboardCards history={history} theme={theme} />

      {/* Middle Grid: Activity Chart + Compiler Phase Overview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <div
          className={`rounded-2xl border p-4 lg:col-span-3 ${
            isDark ? 'border-slate-800/90 bg-[#0d1424]' : 'border-slate-200 bg-white'
          }`}
        >
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold">Compilation Activity Metrics</h2>
              <p className="text-xs text-slate-400">
                Real metrics from your recorded compilation runs (tokens & errors)
              </p>
            </div>
          </div>

          {chartData.length === 0 ? (
            <div className="flex h-56 flex-col items-center justify-center rounded-xl border border-dashed border-slate-700/60 text-center text-xs text-slate-400">
              <p>No compilation runs recorded yet.</p>
              <p className="mt-1">
                Click <strong>Compile</strong> in the Code Editor to record real analytics.
              </p>
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="tokGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="errGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey="run"
                    tick={{ fill: isDark ? '#94a3b8' : '#475569', fontSize: 11 }}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: isDark ? '#94a3b8' : '#475569', fontSize: 11 }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isDark ? '#0f172a' : '#ffffff',
                      borderColor: isDark ? '#334155' : '#cbd5e1',
                      borderRadius: '0.75rem',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="tokens"
                    name="Tokens"
                    stroke="#06b6d4"
                    fillOpacity={1}
                    fill="url(#tokGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="errors"
                    name="Errors"
                    stroke="#f43f5e"
                    fillOpacity={1}
                    fill="url(#errGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Live Compiler Phase Overview */}
        <div
          className={`rounded-2xl border p-4 lg:col-span-2 ${
            isDark ? 'border-slate-800/90 bg-[#0d1424]' : 'border-slate-200 bg-white'
          }`}
        >
          <div className="mb-3 flex items-center gap-2">
            <Layers className="h-4 w-4 text-cyan-400" />
            <h2 className="text-sm font-semibold">Current Workspace Pipeline</h2>
          </div>

          <div className="space-y-2.5">
            {pipeline.phases.map((phase) => {
              const target = phaseRoutes[phase.name] || 'editor';
              const badge =
                phase.status === 'passed'
                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                  : phase.status === 'warning'
                  ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                  : phase.status === 'failed'
                  ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                  : 'bg-slate-500/15 text-slate-400 border-slate-500/30';
              return (
                <button
                  key={phase.name}
                  type="button"
                  onClick={() => onSelectRoute(target)}
                  className={`flex w-full items-center justify-between rounded-xl border p-2.5 text-left transition ${
                    isDark
                      ? 'border-slate-800 bg-slate-900/50 hover:border-cyan-500/40'
                      : 'border-slate-200 bg-slate-50 hover:border-cyan-400'
                  }`}
                >
                  <div>
                    <div className="text-xs font-semibold">{phase.name}</div>
                    <div className="text-[11px] text-slate-400">{phase.details}</div>
                  </div>
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase ${badge}`}
                  >
                    {phase.status}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Grid: Recent Programs & Recent Compilation Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div
          className={`rounded-2xl border p-4 ${
            isDark ? 'border-slate-800/90 bg-[#0d1424]' : 'border-slate-200 bg-white'
          }`}
        >
          <h2 className="mb-3 text-sm font-semibold">Recent Saved Programs</h2>
          {savedPrograms.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-700/60 p-6 text-center text-xs text-slate-400">
              No locally saved programs yet. Use the <strong>Save</strong> button in the toolbar to store programs here.
            </div>
          ) : (
            <div className="space-y-2">
              {savedPrograms.slice(0, 5).map((prog) => (
                <div
                  key={prog.id}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2.5 ${
                    isDark ? 'border-slate-800 bg-slate-900/50' : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <FileCode className="h-4 w-4 text-cyan-400" />
                    <div>
                      <div className="font-mono text-xs font-semibold">{prog.name}</div>
                      <div className="text-[11px] text-slate-400">
                        Updated {new Date(prog.updatedAt).toLocaleString()}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onLoadSavedProgram(prog)}
                    className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20"
                  >
                    Open
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div
          className={`rounded-2xl border p-4 ${
            isDark ? 'border-slate-800/90 bg-[#0d1424]' : 'border-slate-200 bg-white'
          }`}
        >
          <h2 className="mb-3 text-sm font-semibold">Recent Compilation Activity</h2>
          {history.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-700/60 p-6 text-center text-xs text-slate-400">
              Your compilation log is empty. Click <strong>Compile</strong> to generate your first report.
            </div>
          ) : (
            <div className="space-y-2">
              {history.slice(0, 5).map((entry) => (
                <div
                  key={entry.id}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2.5 ${
                    isDark ? 'border-slate-800 bg-slate-900/50' : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    {entry.status === 'error' ? (
                      <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    )}
                    <div>
                      <div className="font-mono text-xs font-semibold">{entry.programName}</div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {new Date(entry.timestamp).toLocaleTimeString()}
                        </span>
                        <span>• {entry.tokenCount} tokens</span>
                        <span>• {entry.errorCount} errors</span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onLoadHistoryCode(entry)}
                    className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:border-cyan-500/50"
                  >
                    Reload
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
