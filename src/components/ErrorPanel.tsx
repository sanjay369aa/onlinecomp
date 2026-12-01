import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Lightbulb,
  MapPin,
  Sparkles,
} from 'lucide-react';
import { CompilerDiagnostic } from '../types/compiler';

interface ErrorPanelProps {
  errors: CompilerDiagnostic[];
  warnings: CompilerDiagnostic[];
  theme: 'dark' | 'light';
  onJumpToLine?: (line: number, column: number) => void;
  onAskAI?: (diagnostic?: CompilerDiagnostic) => void;
  title?: string;
}

const PHASE_BADGE: Record<string, string> = {
  lexical: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  syntax: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  semantic: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  runtime: 'bg-red-500/15 text-red-300 border-red-500/30',
};

export const ErrorPanel: React.FC<ErrorPanelProps> = ({
  errors,
  warnings,
  theme,
  onJumpToLine,
  onAskAI,
}) => {
  const isDark = theme === 'dark';

  if (errors.length === 0 && warnings.length === 0) {
    return (
      <div
        className={`flex flex-col items-center justify-center rounded-xl border p-8 text-center ${
          isDark
            ? 'border-emerald-500/20 bg-emerald-500/5 text-emerald-300'
            : 'border-emerald-200 bg-emerald-50 text-emerald-700'
        }`}
      >
        <CheckCircle2 className="h-8 w-8 text-emerald-400" />
        <div className="mt-2 text-sm font-semibold">No Errors or Warnings Detected</div>
        <p className="mt-1 text-xs opacity-80">
          Lexical, syntax, and semantic checks passed cleanly.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {onAskAI && errors.length > 0 && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => onAskAI(errors[0])}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-300 transition hover:bg-cyan-500/20"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Explain All Errors with Gemini AI
          </button>
        </div>
      )}

      {errors.map((err) => (
        <div
          key={err.id}
          className={`rounded-xl border p-3.5 transition ${
            isDark
              ? 'border-rose-500/30 bg-rose-500/10'
              : 'border-rose-200 bg-rose-50'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
              <span className="text-xs font-bold text-rose-300">{err.errorType}</span>
              <span
                className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                  PHASE_BADGE[err.phase] || 'bg-slate-700 text-slate-300'
                }`}
              >
                {err.phase}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onJumpToLine?.(err.line, err.column)}
                className="inline-flex items-center gap-1 rounded-md border border-slate-700/60 bg-slate-900/60 px-2 py-0.5 font-mono text-[11px] text-cyan-300 hover:border-cyan-500/50"
                title="Jump to location in editor"
              >
                <MapPin className="h-3 w-3" />
                Ln {err.line}, Col {err.column}
              </button>

              {onAskAI && (
                <button
                  type="button"
                  onClick={() => onAskAI(err)}
                  className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[11px] font-medium text-cyan-300 hover:bg-cyan-500/20"
                >
                  AI Explain
                </button>
              )}
            </div>
          </div>

          <p className={`mt-1.5 text-xs ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
            {err.message}
          </p>

          {err.suggestion && (
            <div
              className={`mt-2 flex items-start gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] ${
                isDark ? 'bg-slate-900/60 text-cyan-200' : 'bg-white/80 text-cyan-800'
              }`}
            >
              <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>
                <strong>Suggested fix:</strong> {err.suggestion}
              </span>
            </div>
          )}
        </div>
      ))}

      {warnings.map((warn) => (
        <div
          key={warn.id}
          className={`rounded-xl border p-3 transition ${
            isDark
              ? 'border-amber-500/30 bg-amber-500/10'
              : 'border-amber-200 bg-amber-50'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
              <span className="text-xs font-bold text-amber-300">{warn.errorType}</span>
              <span className="rounded-md border border-amber-500/30 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-300">
                {warn.phase} warning
              </span>
            </div>

            <button
              type="button"
              onClick={() => onJumpToLine?.(warn.line, warn.column)}
              className="inline-flex items-center gap-1 rounded-md border border-slate-700/60 bg-slate-900/60 px-2 py-0.5 font-mono text-[11px] text-amber-300 hover:border-amber-500/50"
            >
              <MapPin className="h-3 w-3" />
              Ln {warn.line}, Col {warn.column}
            </button>
          </div>
          <p className={`mt-1.5 text-xs ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
            {warn.message}
          </p>
        </div>
      ))}
    </div>
  );
};
