import React, { useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Terminal,
  Cpu,
  GitBranch,
  ScanText,
  ShieldCheck,
  Sparkles,
  Play,
  Bot,
  Clock,
} from 'lucide-react';
import { CodeEditor } from '../components/CodeEditor';
import { TokenTable } from '../components/TokenTable';
import { ErrorPanel } from '../components/ErrorPanel';
import { ASTViewer } from '../components/ASTViewer';
import { SymbolTable } from '../components/SymbolTable';
import { TACViewer } from '../components/TACViewer';
import { OptimizationPanel } from '../components/OptimizationPanel';
import { ExecutionPanel } from '../components/ExecutionPanel';
import { AIAssistantPanel } from '../components/AIAssistantPanel';
import { AIExplainMode } from '../services/geminiService';
import { SampleProgram } from '../compiler/samples';
import {
  AppSettings,
  CompilerDiagnostic,
  ExecutionResult,
  PipelineResult,
  SavedProgram,
} from '../types/compiler';

export type OutputTab =
  | 'summary'
  | 'tokens'
  | 'ast'
  | 'symbols'
  | 'tac'
  | 'optimization'
  | 'runtime'
  | 'ai';

type BottomTab = 'errors' | 'warnings' | 'tokens' | 'logs';

interface EditorPageProps {
  code: string;
  onChangeCode: (code: string) => void;
  pipeline: PipelineResult;
  execution: ExecutionResult | null;
  settings: AppSettings;
  savedPrograms: SavedProgram[];
  aiConfigured: boolean;
  aiModel: string;
  availableModels: string[];
  onChangeAIModel: (model: string) => void;
  activeOutputTab: OutputTab;
  onChangeOutputTab: (tab: OutputTab) => void;
  onLoadSample: (sample: SampleProgram) => void;
  onLoadSaved: (prog: SavedProgram) => void;
  onUploadFile: (name: string, content: string) => void;
  onDownload: () => void;
  onResetAnalysis: () => void;
  onRun: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export const EditorPage: React.FC<EditorPageProps> = ({
  code,
  onChangeCode,
  pipeline,
  execution,
  settings,
  savedPrograms,
  aiConfigured,
  aiModel,
  availableModels,
  onChangeAIModel,
  activeOutputTab,
  onChangeOutputTab,
  onLoadSample,
  onLoadSaved,
  onUploadFile,
  onDownload,
  onResetAnalysis,
  onRun,
  onNotify,
}) => {
  const isDark = settings.theme === 'dark';
  const [bottomTab, setBottomTab] = useState<BottomTab>('errors');
  const [aiMode, setAiMode] = useState<AIExplainMode>('error');
  const [jumpLocation, setJumpLocation] = useState<{
    line: number;
    column: number;
    nonce: number;
  } | null>(null);

  const handleJump = (line: number, column: number) => {
    setJumpLocation({ line, column, nonce: Date.now() });
  };

  const handleOpenAI = (mode: AIExplainMode) => {
    setAiMode(mode);
    onChangeOutputTab('ai');
  };

  const outputTabs: {
    id: OutputTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string | number;
  }[] = [
    { id: 'summary', label: 'Summary', icon: Terminal },
    { id: 'tokens', label: 'Tokens', icon: ScanText, badge: pipeline.lexer.tokens.length },
    { id: 'ast', label: 'AST', icon: GitBranch },
    { id: 'symbols', label: 'Symbols', icon: ShieldCheck, badge: pipeline.semantic.symbols.length },
    { id: 'tac', label: 'TAC', icon: Cpu, badge: pipeline.tac.instructions.length },
    { id: 'optimization', label: 'Optimize', icon: Sparkles },
    { id: 'runtime', label: 'Output', icon: Play },
    { id: 'ai', label: 'AI Tutor', icon: Bot },
  ];

  return (
    <div className="flex h-full flex-col gap-3 p-3 sm:p-4">
      {/* Main Split: Source Editor (Left) + Compiler Output (Right) */}
      <div className="grid min-h-[430px] flex-1 grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="min-h-[360px] lg:col-span-6">
          <CodeEditor
            code={code}
            onChange={onChangeCode}
            diagnostics={pipeline.allErrors}
            warnings={pipeline.allWarnings}
            theme={settings.theme}
            fontSize={settings.editorFontSize}
            tabSize={settings.tabSize}
            status={pipeline.status}
            savedPrograms={savedPrograms}
            onLoadSample={onLoadSample}
            onLoadSaved={onLoadSaved}
            onUploadFile={onUploadFile}
            onDownload={onDownload}
            onResetAnalysis={onResetAnalysis}
            onNotify={onNotify}
            jumpToLocation={jumpLocation}
          />
        </div>

        {/* Right Compiler Output Panel */}
        <div
          className={`flex min-h-[360px] flex-col overflow-hidden rounded-2xl border lg:col-span-6 ${
            isDark
              ? 'border-slate-800/90 bg-[#0b111e]'
              : 'border-slate-200 bg-white'
          }`}
        >
          {/* Output Tabs */}
          <div
            className={`flex items-center gap-1 overflow-x-auto border-b px-2 py-1.5 ${
              isDark ? 'border-slate-800/90 bg-[#0e1627]' : 'border-slate-200 bg-slate-50'
            }`}
          >
            {outputTabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeOutputTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onChangeOutputTab(tab.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                    active
                      ? isDark
                        ? 'bg-cyan-500/20 text-cyan-300 ring-1 ring-cyan-500/40'
                        : 'bg-cyan-50 text-cyan-700 ring-1 ring-cyan-400'
                      : isDark
                      ? 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                      : 'text-slate-600 hover:bg-slate-200/70'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                  {tab.badge !== undefined && (
                    <span
                      className={`rounded px-1.5 py-0.2 font-mono text-[10px] ${
                        active
                          ? 'bg-cyan-500/25 text-cyan-200'
                          : isDark
                          ? 'bg-slate-800 text-slate-400'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Output Tab Body */}
          <div className="flex-1 overflow-y-auto p-4">
            {activeOutputTab === 'summary' && (
              <div className="space-y-4">
                {/* Status Banner */}
                <div
                  className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 ${
                    pipeline.compiledSuccessfully
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                      : 'border-rose-500/30 bg-rose-500/10 text-rose-200'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {pipeline.compiledSuccessfully ? (
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                    ) : (
                      <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
                    )}
                    <div>
                      <div className="text-sm font-bold">
                        {pipeline.compiledSuccessfully
                          ? 'Compilation Successful'
                          : 'Compilation Failed'}
                      </div>
                      <p className="mt-0.5 text-xs opacity-90">
                        {pipeline.blockedReason ??
                          'All compiler phases completed and optimized intermediate code is ready.'}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-black/20 px-2 py-1 font-mono text-[11px]">
                    <Clock className="h-3 w-3" />
                    {pipeline.durationMs} ms
                  </span>
                </div>

                {/* Metrics Grid */}
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {[
                    { label: 'Total Tokens', val: pipeline.lexer.tokens.length, cls: 'text-cyan-400' },
                    { label: 'Syntax Errors', val: pipeline.parser.errors.length, cls: pipeline.parser.errors.length > 0 ? 'text-rose-400' : 'text-emerald-400' },
                    { label: 'Semantic Errors', val: pipeline.semantic.errors.length, cls: pipeline.semantic.errors.length > 0 ? 'text-rose-400' : 'text-emerald-400' },
                    { label: 'Warnings', val: pipeline.allWarnings.length, cls: pipeline.allWarnings.length > 0 ? 'text-amber-400' : 'text-slate-300' },
                    { label: 'TAC Instructions', val: pipeline.optimization.originalCount, cls: 'text-blue-400' },
                    { label: 'Optimized TAC', val: `${pipeline.optimization.optimizedCount} (-${pipeline.optimization.reductionPercentage}%)`, cls: 'text-emerald-400' },
                  ].map((m) => (
                    <div
                      key={m.label}
                      className={`rounded-xl border p-2.5 ${
                        isDark ? 'border-slate-800 bg-slate-900/60' : 'border-slate-200 bg-slate-50'
                      }`}
                    >
                      <div className="text-[11px] text-slate-400">{m.label}</div>
                      <div className={`mt-1 font-mono text-base font-bold ${m.cls}`}>{m.val}</div>
                    </div>
                  ))}
                </div>

                {/* Phase Stepper */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Compilation Pipeline Trace
                  </div>
                  {pipeline.phases.map((p, idx) => (
                    <div
                      key={p.name}
                      className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
                        isDark ? 'border-slate-800 bg-slate-900/40' : 'border-slate-200 bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-800 font-mono text-[10px] text-cyan-300">
                          {idx + 1}
                        </span>
                        <div>
                          <div className="font-semibold">{p.name}</div>
                          <div className="text-[11px] text-slate-400">{p.details}</div>
                        </div>
                      </div>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          p.status === 'passed'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : p.status === 'warning'
                            ? 'bg-amber-500/15 text-amber-300'
                            : p.status === 'failed'
                            ? 'bg-rose-500/15 text-rose-300'
                            : 'bg-slate-700/40 text-slate-400'
                        }`}
                      >
                        {p.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeOutputTab === 'tokens' && (
              <TokenTable
                lexer={pipeline.lexer}
                theme={settings.theme}
                compact
                onExplainAI={() => handleOpenAI('tokens')}
              />
            )}

            {activeOutputTab === 'ast' && (
              <ASTViewer
                ast={pipeline.parser.ast}
                theme={settings.theme}
                onExplainAI={() => handleOpenAI('ast')}
              />
            )}

            {activeOutputTab === 'symbols' && (
              <SymbolTable semantic={pipeline.semantic} theme={settings.theme} />
            )}

            {activeOutputTab === 'tac' && (
              <TACViewer
                tac={pipeline.tac}
                blockedReason={pipeline.blockedReason}
                theme={settings.theme}
                onExplainAI={() => handleOpenAI('tac')}
              />
            )}

            {activeOutputTab === 'optimization' && (
              <OptimizationPanel
                optimization={pipeline.optimization}
                blockedReason={pipeline.blockedReason}
                theme={settings.theme}
                onExplainAI={() => handleOpenAI('optimization')}
              />
            )}

            {activeOutputTab === 'runtime' && (
              <ExecutionPanel
                execution={execution}
                theme={settings.theme}
                onRun={onRun}
              />
            )}

            {activeOutputTab === 'ai' && (
              <AIAssistantPanel
                pipeline={pipeline}
                aiConfigured={aiConfigured}
                aiModel={aiModel}
                availableModels={availableModels}
                onChangeModel={onChangeAIModel}
                theme={settings.theme}
                initialMode={aiMode}
              />
            )}
          </div>
        </div>
      </div>

      {/* Bottom Panel: Errors, Warnings, Tokens & Logs */}
      <div
        className={`flex h-56 flex-col overflow-hidden rounded-2xl border ${
          isDark ? 'border-slate-800/90 bg-[#0b111e]' : 'border-slate-200 bg-white'
        }`}
      >
        <div
          className={`flex items-center justify-between border-b px-3 py-1.5 ${
            isDark ? 'border-slate-800/90 bg-[#0e1627]' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="flex items-center gap-2">
            {[
              { id: 'errors' as BottomTab, label: 'Errors', count: pipeline.allErrors.length, color: 'text-rose-400' },
              { id: 'warnings' as BottomTab, label: 'Warnings', count: pipeline.allWarnings.length, color: 'text-amber-400' },
              { id: 'tokens' as BottomTab, label: 'Tokens Quick View', count: pipeline.lexer.tokens.length, color: 'text-cyan-400' },
              { id: 'logs' as BottomTab, label: 'Compiler Logs', count: pipeline.phases.length, color: 'text-blue-400' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setBottomTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  bottomTab === t.id
                    ? isDark
                      ? 'bg-slate-800 text-white'
                      : 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <span>{t.label}</span>
                <span className={`font-mono text-[11px] ${t.color}`}>{t.count}</span>
              </button>
            ))}
          </div>

          <span className="hidden text-[11px] text-slate-500 sm:inline">
            Click any error location to jump in editor
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-3">
          {bottomTab === 'errors' && (
            <ErrorPanel
              errors={pipeline.allErrors}
              warnings={[]}
              theme={settings.theme}
              onJumpToLine={handleJump}
              onAskAI={(_d?: CompilerDiagnostic) => handleOpenAI('error')}
            />
          )}

          {bottomTab === 'warnings' && (
            <ErrorPanel
              errors={[]}
              warnings={pipeline.allWarnings}
              theme={settings.theme}
              onJumpToLine={handleJump}
            />
          )}

          {bottomTab === 'tokens' && (
            <div className="flex flex-wrap gap-1.5">
              {pipeline.lexer.tokens.length === 0 ? (
                <span className="text-xs text-slate-400">No tokens produced.</span>
              ) : (
                pipeline.lexer.tokens.map((tok) => (
                  <button
                    key={`${tok.index}-${tok.line}-${tok.column}`}
                    type="button"
                    onClick={() => handleJump(tok.line, tok.column)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 font-mono text-[11px] transition ${
                      isDark
                        ? 'border-slate-800 bg-slate-900/80 hover:border-cyan-500/40'
                        : 'border-slate-200 bg-slate-50 hover:border-cyan-400'
                    }`}
                  >
                    <span className="font-semibold text-cyan-400">{tok.lexeme}</span>
                    <span className="text-[10px] text-slate-400">{tok.type}</span>
                    <span className="text-[10px] text-slate-500">
                      {tok.line}:{tok.column}
                    </span>
                  </button>
                ))
              )}
            </div>
          )}

          {bottomTab === 'logs' && (
            <div className="space-y-1.5 font-mono text-xs">
              <div className="text-slate-400">
                [{new Date(pipeline.timestamp).toLocaleTimeString()}] Pipeline completed in{' '}
                {pipeline.durationMs} ms — Status: {pipeline.status}
              </div>
              {pipeline.phases.map((p) => (
                <div key={p.name} className="flex items-center gap-2">
                  {p.status === 'passed' ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  ) : p.status === 'warning' ? (
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5 text-rose-400" />
                  )}
                  <span className="text-cyan-300">[{p.name}]</span>
                  <span className={isDark ? 'text-slate-300' : 'text-slate-700'}>
                    {p.details} ({p.durationMs} ms)
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
