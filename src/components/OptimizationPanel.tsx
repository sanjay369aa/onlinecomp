import React from 'react';
import { Sparkles, Lock, Info, ArrowRight, MessageSquareCode } from 'lucide-react';
import { OptimizationResult } from '../types/compiler';

interface OptimizationPanelProps {
  optimization: OptimizationResult;
  blockedReason: string | null;
  theme: 'dark' | 'light';
  onExplainAI?: () => void;
}

export const OptimizationPanel: React.FC<OptimizationPanelProps> = ({
  optimization,
  blockedReason,
  theme,
  onExplainAI,
}) => {
  const isDark = theme === 'dark';

  if (blockedReason) {
    return (
      <div
        className={`rounded-xl border p-6 text-center ${
          isDark
            ? 'border-rose-500/30 bg-rose-500/10 text-rose-200'
            : 'border-rose-200 bg-rose-50 text-rose-700'
        }`}
      >
        <Lock className="mx-auto h-7 w-7 text-rose-400" />
        <div className="mt-2 text-sm font-semibold">Code Optimization Blocked</div>
        <p className="mt-1 text-xs opacity-90">{blockedReason}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Metrics Row */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div
          className={`rounded-xl border p-3.5 ${
            isDark ? 'border-slate-800 bg-slate-900/60' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="text-xs text-slate-400">Original TAC Instructions</div>
          <div className="mt-1 text-2xl font-bold text-slate-200">
            {optimization.originalCount}
          </div>
        </div>

        <div
          className={`rounded-xl border p-3.5 ${
            isDark ? 'border-slate-800 bg-slate-900/60' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="text-xs text-slate-400">Optimized TAC Instructions</div>
          <div className="mt-1 text-2xl font-bold text-cyan-400">
            {optimization.optimizedCount}
          </div>
        </div>

        <div
          className={`rounded-xl border p-3.5 ${
            isDark ? 'border-slate-800 bg-slate-900/60' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="text-xs text-slate-400">Instruction Count Reduction</div>
          <div className="mt-1 text-2xl font-bold text-emerald-400">
            {optimization.reductionPercentage}%
          </div>
        </div>
      </div>

      {/* Techniques Applied & AI button */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-semibold text-slate-400">
            Techniques Applied:
          </span>
          {optimization.techniquesApplied.length === 0 ? (
            <span className="text-xs text-slate-500">
              None needed (already minimal)
            </span>
          ) : (
            optimization.techniquesApplied.map((tech) => (
              <span
                key={tech}
                className="inline-flex items-center gap-1 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-300"
              >
                <Sparkles className="h-3 w-3" />
                {tech}
              </span>
            ))
          )}
        </div>

        {onExplainAI && optimization.originalCount > 0 && (
          <button
            type="button"
            onClick={onExplainAI}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-xs font-medium text-cyan-300 hover:bg-cyan-500/20"
          >
            <MessageSquareCode className="h-3.5 w-3.5" />
            AI Explain Optimizations
          </button>
        )}
      </div>

      {/* Educational disclaimer */}
      <div
        className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs ${
          isDark
            ? 'border-blue-500/25 bg-blue-500/10 text-blue-200'
            : 'border-blue-200 bg-blue-50 text-blue-800'
        }`}
      >
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />
        <span>{optimization.note}</span>
      </div>

      {/* Side-by-Side Comparison */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div
          className={`overflow-hidden rounded-xl border ${
            isDark ? 'border-slate-800 bg-[#080d17]' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div
            className={`flex items-center justify-between border-b px-3 py-2 text-xs font-semibold ${
              isDark ? 'border-slate-800 bg-slate-900 text-slate-300' : 'border-slate-200 bg-slate-100 text-slate-700'
            }`}
          >
            <span>Original Intermediate Code</span>
            <span className="font-mono text-slate-400">
              {optimization.originalCount} instr
            </span>
          </div>
          <div className="max-h-[300px] overflow-auto p-2 font-mono text-xs space-y-1">
            {optimization.originalInstructions.length === 0 ? (
              <div className="p-4 text-center text-slate-500">Empty</div>
            ) : (
              optimization.originalInstructions.map((ins, i) => (
                <div key={ins.id} className="flex gap-2 px-2 py-0.5">
                  <span className="w-6 text-right text-slate-500">{i + 1}</span>
                  <span className="text-slate-300">{ins.text}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div
          className={`overflow-hidden rounded-xl border ${
            isDark ? 'border-cyan-500/30 bg-[#080d17]' : 'border-cyan-200 bg-cyan-50/30'
          }`}
        >
          <div
            className={`flex items-center justify-between border-b px-3 py-2 text-xs font-semibold ${
              isDark
                ? 'border-cyan-500/20 bg-cyan-950/30 text-cyan-300'
                : 'border-cyan-200 bg-cyan-50 text-cyan-800'
            }`}
          >
            <span>Optimized Intermediate Code</span>
            <span className="font-mono text-emerald-400">
              {optimization.optimizedCount} instr
            </span>
          </div>
          <div className="max-h-[300px] overflow-auto p-2 font-mono text-xs space-y-1">
            {optimization.optimizedInstructions.length === 0 ? (
              <div className="p-4 text-center text-slate-500">
                All dead instructions eliminated
              </div>
            ) : (
              optimization.optimizedInstructions.map((ins, i) => (
                <div key={ins.id} className="flex gap-2 px-2 py-0.5">
                  <span className="w-6 text-right text-slate-500">{i + 1}</span>
                  <span className="text-emerald-300">{ins.text}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Transformation Log */}
      {optimization.logs.length > 0 && (
        <div
          className={`overflow-hidden rounded-xl border ${
            isDark ? 'border-slate-800 bg-slate-900/40' : 'border-slate-200 bg-white'
          }`}
        >
          <div
            className={`border-b px-3 py-2 text-xs font-semibold ${
              isDark ? 'border-slate-800 text-slate-300' : 'border-slate-200 text-slate-700'
            }`}
          >
            Optimization Pass Transformations ({optimization.logs.length})
          </div>
          <div className="max-h-[220px] divide-y divide-slate-800/40 overflow-auto text-xs">
            {optimization.logs.map((log, idx) => (
              <div key={idx} className="px-3 py-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-300">
                    {log.technique}
                  </span>
                  <span className="text-slate-300">{log.description}</span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[11px]">
                  <span className="rounded bg-rose-500/10 px-1.5 py-0.5 text-rose-300">
                    {log.before}
                  </span>
                  <ArrowRight className="h-3 w-3 text-slate-500" />
                  <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 text-emerald-300">
                    {log.after}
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
