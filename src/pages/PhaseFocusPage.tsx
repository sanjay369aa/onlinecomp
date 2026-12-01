import React from 'react';
import {
  ScanText,
  GitBranch,
  ShieldCheck,
  Cpu,
  Sparkles,
  Code2,
} from 'lucide-react';
import { TokenTable } from '../components/TokenTable';
import { ASTViewer } from '../components/ASTViewer';
import { ErrorPanel } from '../components/ErrorPanel';
import { SymbolTable } from '../components/SymbolTable';
import { TACViewer } from '../components/TACViewer';
import { OptimizationPanel } from '../components/OptimizationPanel';
import { SUPPORTED_C_GRAMMAR } from '../compiler/grammar';
import { PipelineResult } from '../types/compiler';

export type PhaseRoute = 'lexical' | 'syntax' | 'semantic' | 'tac' | 'optimization';

interface PhaseFocusPageProps {
  phase: PhaseRoute;
  pipeline: PipelineResult;
  programName: string;
  theme: 'dark' | 'light';
  onOpenEditor: () => void;
  onExplainInEditor: (mode: 'tokens' | 'ast' | 'tac' | 'optimization' | 'error') => void;
}

const PHASE_META: Record<
  PhaseRoute,
  {
    title: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  lexical: {
    title: 'Module 1: Lexical Analysis (Scanner)',
    subtitle:
      'Breaks raw C source code into classified tokens while stripping comments/whitespace and recording exact line & column coordinates.',
    icon: ScanText,
  },
  syntax: {
    title: 'Module 2: Syntax Analysis (Recursive-Descent Parser)',
    subtitle:
      'Validates token structure against the supported C subset grammar and constructs an Abstract Syntax Tree (AST).',
    icon: GitBranch,
  },
  semantic: {
    title: 'Module 3: Semantic Analysis & Symbol Table',
    subtitle:
      'Tracks scopes, validates variable declarations and type compatibility, and catches undeclared or duplicate symbols.',
    icon: ShieldCheck,
  },
  tac: {
    title: 'Module 4: Intermediate Code Generation (TAC)',
    subtitle:
      'Lowers the verified AST into linear Three Address Code (TAC) with numbered temporaries and control-flow labels.',
    icon: Cpu,
  },
  optimization: {
    title: 'Module 5: Intermediate Code Optimization',
    subtitle:
      'Applies Constant Folding, Constant Propagation, Algebraic Simplification, CSE, and Dead Code Elimination while preserving semantics.',
    icon: Sparkles,
  },
};

export const PhaseFocusPage: React.FC<PhaseFocusPageProps> = ({
  phase,
  pipeline,
  programName,
  theme,
  onOpenEditor,
  onExplainInEditor,
}) => {
  const isDark = theme === 'dark';
  const meta = PHASE_META[phase];
  const Icon = meta.icon;

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div
        className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5 ${
          isDark ? 'border-slate-800/90 bg-[#0d1424]' : 'border-slate-200 bg-white'
        }`}
      >
        <div className="flex items-start gap-3">
          <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-2.5 text-cyan-400">
            <Icon className="h-6 w-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold">{meta.title}</h1>
              <span className="rounded-md border border-slate-700 bg-slate-800/70 px-2 py-0.5 font-mono text-[11px] text-cyan-300">
                {programName}
              </span>
            </div>
            <p className="mt-1 max-w-3xl text-xs text-slate-400">{meta.subtitle}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenEditor}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2 text-xs font-semibold text-white hover:from-cyan-400 hover:to-blue-500"
        >
          <Code2 className="h-4 w-4" />
          Edit Source Code
        </button>
      </div>

      {phase === 'lexical' && (
        <div
          className={`rounded-2xl border p-5 ${
            isDark ? 'border-slate-800/90 bg-[#0d1424]' : 'border-slate-200 bg-white'
          }`}
        >
          <TokenTable
            lexer={pipeline.lexer}
            theme={theme}
            onExplainAI={() => onExplainInEditor('tokens')}
          />
        </div>
      )}

      {phase === 'syntax' && (
        <div className="space-y-6">
          <div
            className={`rounded-2xl border p-5 ${
              isDark ? 'border-slate-800/90 bg-[#0d1424]' : 'border-slate-200 bg-white'
            }`}
          >
            <h2 className="mb-3 text-sm font-semibold">Syntax Errors & Diagnostics</h2>
            <ErrorPanel
              errors={pipeline.parser.errors}
              warnings={pipeline.parser.warnings}
              theme={theme}
              onAskAI={() => onExplainInEditor('error')}
            />
          </div>

          <div
            className={`rounded-2xl border p-5 ${
              isDark ? 'border-slate-800/90 bg-[#0d1424]' : 'border-slate-200 bg-white'
            }`}
          >
            <ASTViewer
              ast={pipeline.parser.ast}
              theme={theme}
              onExplainAI={() => onExplainInEditor('ast')}
            />
          </div>

          <div
            className={`rounded-2xl border p-5 ${
              isDark ? 'border-slate-800/90 bg-[#0d1424]' : 'border-slate-200 bg-white'
            }`}
          >
            <h2 className="mb-3 text-sm font-semibold">
              Supported C Subset Context-Free Grammar
            </h2>
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              {SUPPORTED_C_GRAMMAR.map((rule) => (
                <div
                  key={rule.nonTerminal}
                  className={`rounded-xl border p-3 ${
                    isDark ? 'border-slate-800 bg-slate-900/50' : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <div className="font-mono text-xs font-bold text-cyan-400">
                    {rule.nonTerminal} →{' '}
                    <span className="font-normal text-amber-300">{rule.production}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">{rule.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {phase === 'semantic' && (
        <div className="space-y-6">
          <div
            className={`rounded-2xl border p-5 ${
              isDark ? 'border-slate-800/90 bg-[#0d1424]' : 'border-slate-200 bg-white'
            }`}
          >
            <h2 className="mb-3 text-sm font-semibold">
              Semantic Errors & Warnings (Separate from Syntax Errors)
            </h2>
            <ErrorPanel
              errors={pipeline.semantic.errors}
              warnings={pipeline.semantic.warnings}
              theme={theme}
              onAskAI={() => onExplainInEditor('error')}
            />
          </div>

          <div
            className={`rounded-2xl border p-5 ${
              isDark ? 'border-slate-800/90 bg-[#0d1424]' : 'border-slate-200 bg-white'
            }`}
          >
            <SymbolTable semantic={pipeline.semantic} theme={theme} />
          </div>
        </div>
      )}

      {phase === 'tac' && (
        <div className="space-y-6">
          <div
            className={`rounded-2xl border p-5 ${
              isDark ? 'border-slate-800/90 bg-[#0d1424]' : 'border-slate-200 bg-white'
            }`}
          >
            <TACViewer
              tac={pipeline.tac}
              blockedReason={pipeline.blockedReason}
              theme={theme}
              onExplainAI={() => onExplainInEditor('tac')}
            />
          </div>

          <div
            className={`rounded-2xl border p-5 ${
              isDark ? 'border-slate-800/90 bg-[#0d1424]' : 'border-slate-200 bg-white'
            }`}
          >
            <ASTViewer ast={pipeline.parser.ast} theme={theme} />
          </div>
        </div>
      )}

      {phase === 'optimization' && (
        <div
          className={`rounded-2xl border p-5 ${
            isDark ? 'border-slate-800/90 bg-[#0d1424]' : 'border-slate-200 bg-white'
          }`}
        >
          <OptimizationPanel
            optimization={pipeline.optimization}
            blockedReason={pipeline.blockedReason}
            theme={theme}
            onExplainAI={() => onExplainInEditor('optimization')}
          />
        </div>
      )}
    </div>
  );
};
