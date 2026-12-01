import React from 'react';
import { Play, AlertCircle, CheckCircle2, TerminalSquare, Variable } from 'lucide-react';
import { ExecutionResult } from '../types/compiler';

interface ExecutionPanelProps {
  execution: ExecutionResult | null;
  theme: 'dark' | 'light';
  onRun: () => void;
}

export const ExecutionPanel: React.FC<ExecutionPanelProps> = ({
  execution,
  theme,
  onRun,
}) => {
  const isDark = theme === 'dark';

  if (!execution) {
    return (
      <div
        className={`flex flex-col items-center justify-center rounded-xl border p-8 text-center ${
          isDark ? 'border-slate-800 bg-slate-900/40' : 'border-slate-200 bg-slate-50'
        }`}
      >
        <TerminalSquare className="h-8 w-8 text-emerald-400" />
        <div className="mt-2 text-sm font-semibold">Safe Educational Runtime Ready</div>
        <p className="mt-1 max-w-md text-xs text-slate-400">
          Executes the supported C subset inside a controlled AST interpreter with infinite-loop protection (never uses eval or native shell commands).
        </p>
        <button
          type="button"
          onClick={onRun}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
        >
          <Play className="h-3.5 w-3.5" />
          Run Program Now
        </button>
      </div>
    );
  }

  const varEntries = Object.entries(execution.finalVariables);

  return (
    <div className="space-y-4">
      {/* Execution Summary */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          {execution.succeeded ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-semibold text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Program Exited ({execution.returnValue ?? 0})
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 font-semibold text-rose-300">
              <AlertCircle className="h-3.5 w-3.5" />
              Runtime Error
            </span>
          )}
          <span className="font-mono text-slate-400">
            {execution.stepsExecuted} step(s) • {execution.durationMs} ms
          </span>
        </div>

        <button
          type="button"
          onClick={onRun}
          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-500"
        >
          <Play className="h-3 w-3" />
          Re-run
        </button>
      </div>

      {/* Error Box */}
      {execution.error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
          <div className="font-bold text-rose-300">
            {execution.error.errorType} (Line {execution.error.line})
          </div>
          <p className="mt-1">{execution.error.message}</p>
          {execution.error.suggestion && (
            <p className="mt-1 text-cyan-300">Tip: {execution.error.suggestion}</p>
          )}
        </div>
      )}

      {/* Program Console Output */}
      <div
        className={`overflow-hidden rounded-xl border ${
          isDark ? 'border-slate-800 bg-[#05080f]' : 'border-slate-300 bg-slate-900 text-slate-100'
        }`}
      >
        <div className="border-b border-slate-800 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Program Output (stdout)
        </div>
        <pre className="min-h-[90px] max-h-[220px] overflow-auto p-3 font-mono text-xs text-emerald-300">
          {execution.output.length > 0
            ? execution.output.join('\n')
            : '(Program produced no printf output)'}
        </pre>
      </div>

      {/* Final Variable State */}
      {varEntries.length > 0 && (
        <div
          className={`overflow-hidden rounded-xl border ${
            isDark ? 'border-slate-800 bg-slate-900/40' : 'border-slate-200 bg-white'
          }`}
        >
          <div
            className={`flex items-center gap-1.5 border-b px-3 py-2 text-xs font-semibold ${
              isDark ? 'border-slate-800 text-slate-300' : 'border-slate-200 text-slate-700'
            }`}
          >
            <Variable className="h-3.5 w-3.5 text-cyan-400" />
            Final Variable Memory State
          </div>
          <div className="grid grid-cols-2 gap-2 p-3 sm:grid-cols-3">
            {varEntries.map(([name, info]) => (
              <div
                key={name}
                className={`rounded-lg border px-2.5 py-2 font-mono text-xs ${
                  isDark ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div className="text-[10px] text-slate-400">{info.type}</div>
                <div className="font-semibold text-cyan-400">
                  {name} ={' '}
                  <span className="text-amber-300">
                    {info.type === 'char' ? `'${info.value}'` : String(info.value)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
