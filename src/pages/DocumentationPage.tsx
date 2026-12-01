import React from 'react';
import {
  BookOpen,
  ArrowRight,
  CheckCircle2,
  XCircle,
  GraduationCap,
} from 'lucide-react';
import { SUPPORTED_FEATURES, UNSUPPORTED_C_FEATURES } from '../compiler/grammar';

interface DocumentationPageProps {
  theme: 'dark' | 'light';
}

const PHASES = [
  {
    step: '1',
    title: 'Lexical Analysis (Scanner)',
    definition:
      'Reads raw source code character by character and groups lexemes into meaningful tokens (keywords, identifiers, operators, literals, separators) while stripping comments and whitespace.',
    exampleInput: 'int sum = a + 10;',
    exampleOutput:
      'int (KEYWORD), sum (IDENTIFIER), = (ASSIGNMENT_OPERATOR), a (IDENTIFIER), + (ARITHMETIC_OPERATOR), 10 (INTEGER_LITERAL), ; (SEPARATOR)',
  },
  {
    step: '2',
    title: 'Syntax Analysis (Recursive-Descent Parser)',
    definition:
      'Checks whether the token stream follows the Context-Free Grammar (CFG) of the supported C subset and builds a hierarchical Abstract Syntax Tree (AST).',
    exampleInput: 'int a = 10   // missing ;',
    exampleOutput:
      'Syntax Error: Missing Semicolon at end of statement + AST recovery for following lines.',
  },
  {
    step: '3',
    title: 'Semantic Analysis & Symbol Table',
    definition:
      'Traverses the AST using scoped Symbol Tables to verify meaning: variable declarations before use, duplicate declarations, type compatibility, and valid return/loop constructs.',
    exampleInput: 'int a = 10; c = a + 5; // c undeclared',
    exampleOutput:
      "Semantic Error: Undeclared Variable 'c' at line 2, column 1.",
  },
  {
    step: '4',
    title: 'Intermediate Code Generation (Three Address Code)',
    definition:
      'Translates the validated AST into platform-independent Three Address Code (TAC), where each instruction performs at most one operation with numbered temporaries (t1, t2) and labels (L1, L2).',
    exampleInput: 'int c = a + b * 2;',
    exampleOutput: 't1 = b * 2\nt2 = a + t1\nc = t2',
  },
  {
    step: '5',
    title: 'Code Optimization',
    definition:
      'Transforms TAC to reduce redundant computations and instruction count while strictly preserving program semantics: Constant Folding, Constant Propagation, Algebraic Simplification, CSE, and Dead Code Elimination.',
    exampleInput: 'x = 10 + 20\ny = x + 5',
    exampleOutput: 'x = 30\ny = 35  (after Constant Folding + Propagation)',
  },
  {
    step: '6',
    title: 'Safe Educational Execution',
    definition:
      'Executes the validated AST inside a controlled browser interpreter with step limits (infinite-loop guard) and simulated printf output—without using eval() or shell commands.',
    exampleInput: 'printf("Hello World");',
    exampleOutput: 'stdout: Hello World  |  Exit code: 0',
  },
];

export const DocumentationPage: React.FC<DocumentationPageProps> = ({ theme }) => {
  const isDark = theme === 'dark';

  return (
    <div className="space-y-6 p-4 sm:p-6">
      {/* Header */}
      <div
        className={`rounded-2xl border p-5 ${
          isDark
            ? 'border-cyan-500/25 bg-gradient-to-r from-[#0d1629] to-[#0f1d36]'
            : 'border-cyan-200 bg-cyan-50'
        }`}
      >
        <div className="flex items-center gap-3">
          <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-2.5 text-cyan-400">
            <BookOpen className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold">Compiler Design Guide & Language Specification</h1>
            <p className="mt-1 text-xs text-slate-400">
              Written for undergraduate Compiler Design students using IntelliC Studio
            </p>
          </div>
        </div>
      </div>

      {/* Pipeline Flow Diagram */}
      <div
        className={`rounded-2xl border p-5 ${
          isDark ? 'border-slate-800/90 bg-[#0d1424]' : 'border-slate-200 bg-white'
        }`}
      >
        <h2 className="mb-4 text-sm font-semibold">Compiler Architecture Flow Diagram</h2>
        <div className="flex flex-wrap items-center gap-2">
          {[
            'Source Code',
            'Lexical Analyzer',
            'Token Stream',
            'Recursive-Descent Parser',
            'AST',
            'Semantic Analyzer',
            'TAC Generator',
            'TAC Optimizer',
            'Safe Interpreter',
          ].map((node, idx, arr) => (
            <React.Fragment key={node}>
              <div
                className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                  idx % 2 === 0
                    ? 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300'
                    : 'border-blue-500/30 bg-blue-500/10 text-blue-300'
                }`}
              >
                {node}
              </div>
              {idx < arr.length - 1 && (
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-500" />
              )}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* 6 Phase Explanations */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {PHASES.map((phase) => (
          <div
            key={phase.step}
            className={`rounded-2xl border p-5 ${
              isDark ? 'border-slate-800/90 bg-[#0d1424]' : 'border-slate-200 bg-white'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-500/20 font-mono text-xs font-bold text-cyan-300">
                {phase.step}
              </span>
              <h3 className="text-sm font-bold">{phase.title}</h3>
            </div>
            <p className={`mt-2.5 text-xs leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
              {phase.definition}
            </p>
            <div className="mt-3 space-y-2 font-mono text-[11px]">
              <div
                className={`rounded-lg border p-2.5 ${
                  isDark ? 'border-slate-800 bg-[#080d17]' : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div className="mb-1 text-[10px] uppercase text-slate-400">Input</div>
                <div className="whitespace-pre-wrap text-cyan-300">{phase.exampleInput}</div>
              </div>
              <div
                className={`rounded-lg border p-2.5 ${
                  isDark ? 'border-slate-800 bg-[#080d17]' : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div className="mb-1 text-[10px] uppercase text-slate-400">Output</div>
                <div className="whitespace-pre-wrap text-emerald-300">{phase.exampleOutput}</div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Supported vs Unsupported C Subset */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div
          className={`rounded-2xl border p-5 ${
            isDark ? 'border-emerald-500/25 bg-[#0d1424]' : 'border-emerald-200 bg-white'
          }`}
        >
          <div className="mb-3 flex items-center gap-2 text-sm font-bold text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            Supported Educational C Subset
          </div>
          <ul className="space-y-2 text-xs">
            {SUPPORTED_FEATURES.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div
          className={`rounded-2xl border p-5 ${
            isDark ? 'border-rose-500/25 bg-[#0d1424]' : 'border-rose-200 bg-white'
          }`}
        >
          <div className="mb-3 flex items-center gap-2 text-sm font-bold text-rose-400">
            <XCircle className="h-4 w-4" />
            Unsupported C Features (Explicitly Flagged)
          </div>
          <div className="space-y-2.5 text-xs">
            {UNSUPPORTED_C_FEATURES.map((item) => (
              <div key={item.feature} className="rounded-lg border border-slate-800/70 p-2.5">
                <div className="font-semibold text-rose-300">{item.feature}</div>
                <div className="mt-0.5 text-slate-400">{item.reason}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Project Advantages */}
      <div
        className={`rounded-2xl border p-5 ${
          isDark ? 'border-slate-800/90 bg-[#0d1424]' : 'border-slate-200 bg-white'
        }`}
      >
        <div className="mb-3 flex items-center gap-2 text-sm font-bold text-cyan-400">
          <GraduationCap className="h-4 w-4" />
          Educational Advantages of This Project
        </div>
        <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
          {[
            'Zero-setup browser learning: inspect every compiler stage instantaneously as you type.',
            'Transparent intermediate representations: connect C source lines directly to tokens, AST nodes, symbol scopes, and TAC.',
            'Honest & deterministic diagnostics: exact line/column reporting with actionable fix suggestions.',
            'Side-by-side optimization pedagogy: see exact algebraic, folding, propagation, and DCE transformations.',
            'Safe execution sandbox: prevents infinite loops and never relies on unsafe eval() or raw shell execution.',
            'Optional AI Tutor: bridges compiler errors with plain-English explanations when Gemini API is configured.',
          ].map((adv) => (
            <div
              key={adv}
              className={`rounded-xl border p-3 ${
                isDark ? 'border-slate-800 bg-slate-900/50' : 'border-slate-200 bg-slate-50'
              }`}
            >
              {adv}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
