import React from 'react';
import { Cpu, Lock, MessageSquareCode } from 'lucide-react';
import { TACResult } from '../types/compiler';

interface TACViewerProps {
  tac: TACResult;
  blockedReason: string | null;
  theme: 'dark' | 'light';
  onExplainAI?: () => void;
}

export const TACViewer: React.FC<TACViewerProps> = ({
  tac,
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
        <div className="mt-2 text-sm font-semibold">
          Intermediate Code Generation Halted
        </div>
        <p className="mt-1 text-xs opacity-90">{blockedReason}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Cpu className="h-4 w-4 text-cyan-400" />
          <span className="font-semibold">Three Address Code (TAC)</span>
          <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[11px] text-cyan-300">
            {tac.instructions.length} instruction(s)
          </span>
          <span className="rounded-full border border-blue-500/30 bg-blue-500/10 px-2 py-0.5 font-mono text-[11px] text-blue-300">
            {tac.tempCount} temp(s)
          </span>
          <span className="rounded-full border border-purple-500/30 bg-purple-500/10 px-2 py-0.5 font-mono text-[11px] text-purple-300">
            {tac.labelCount} label(s)
          </span>
        </div>

        {onExplainAI && tac.instructions.length > 0 && (
          <button
            type="button"
            onClick={onExplainAI}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-xs font-medium text-cyan-300 hover:bg-cyan-500/20"
          >
            <MessageSquareCode className="h-3.5 w-3.5" />
            AI Explain TAC
          </button>
        )}
      </div>

      {tac.instructions.length === 0 ? (
        <div
          className={`rounded-xl border p-6 text-center text-xs ${
            isDark
              ? 'border-slate-800 bg-slate-900/50 text-slate-400'
              : 'border-slate-200 bg-slate-50 text-slate-500'
          }`}
        >
          No Three Address Code instructions generated for this program.
        </div>
      ) : (
        <div
          className={`overflow-hidden rounded-xl border ${
            isDark ? 'border-slate-800 bg-[#080d17]' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="max-h-[400px] overflow-auto divide-y divide-slate-800/30 font-mono text-xs">
            {tac.instructions.map((ins, idx) => {
              const isLabel = ins.op === 'LABEL' || ins.op === 'FUNC_BEGIN' || ins.op === 'FUNC_END';
              const isJump = ins.op === 'GOTO' || ins.op === 'IF_FALSE' || ins.op === 'IF_TRUE';
              return (
                <div
                  key={ins.id}
                  className={`flex items-center justify-between px-3 py-2 ${
                    isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="w-7 text-right text-[11px] text-slate-500">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span
                      className={
                        isLabel
                          ? 'font-bold text-amber-400'
                          : isJump
                          ? 'text-purple-300'
                          : 'text-cyan-300'
                      }
                    >
                      {ins.text}
                    </span>
                  </div>
                  {ins.sourceLine && (
                    <span className="text-[10px] text-slate-500">
                      src Ln {ins.sourceLine}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
