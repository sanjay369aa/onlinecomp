import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Sidebar, NavRoute } from './components/Sidebar';
import { Navbar } from './components/Navbar';
import { DashboardPage } from './pages/DashboardPage';
import { EditorPage, OutputTab } from './pages/EditorPage';
import { PhaseFocusPage, PhaseRoute } from './pages/PhaseFocusPage';
import { HistoryPage } from './pages/HistoryPage';
import { DocumentationPage } from './pages/DocumentationPage';
import { SettingsPage } from './pages/SettingsPage';
import { runCompilerPipeline } from './compiler/compilerPipeline';
import { executeProgram } from './compiler/interpreter';
import { SAMPLE_PROGRAMS, SampleProgram } from './compiler/samples';
import { storageService } from './services/storageService';
import { checkAIStatus, fetchAIModels } from './services/geminiService';
import {
  AppSettings,
  CompilationHistoryEntry,
  ExecutionResult,
  PipelineResult,
  SavedProgram,
} from './types/compiler';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

interface ToastMessage {
  id: number;
  type: 'success' | 'error' | 'info';
  message: string;
}

export function App() {
  const [settings, setSettings] = useState<AppSettings>(() => storageService.getSettings());
  const [history, setHistory] = useState<CompilationHistoryEntry[]>(() =>
    storageService.getHistory()
  );
  const [savedPrograms, setSavedPrograms] = useState<SavedProgram[]>(() =>
    storageService.getSavedPrograms()
  );

  const initialWorkspace = useMemo(() => storageService.getLastWorkspace(), []);
  const [programName, setProgramName] = useState<string>(
    initialWorkspace.name ?? 'hello_world.c'
  );
  const [code, setCode] = useState<string>(
    initialWorkspace.code ?? SAMPLE_PROGRAMS[0].code
  );
  const [language, setLanguage] = useState<string>('c-subset');

  const optimizerOpts = useMemo(
    () => ({
      constantFolding: settings.enableConstantFolding,
      constantPropagation: settings.enableConstantPropagation,
      algebraicSimplification: settings.enableAlgebraicSimplification,
      cse: settings.enableCSE,
      deadCodeElimination: settings.enableDeadCodeElimination,
    }),
    [settings]
  );

  const [pipeline, setPipeline] = useState<PipelineResult>(() =>
    runCompilerPipeline(initialWorkspace.code ?? SAMPLE_PROGRAMS[0].code)
  );
  const [execution, setExecution] = useState<ExecutionResult | null>(null);

  const [activeRoute, setActiveRoute] = useState<NavRoute>('editor');
  const [activeOutputTab, setActiveOutputTab] = useState<OutputTab>('summary');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [aiConfigured, setAiConfigured] = useState(false);
  const [aiModel, setAiModel] = useState('gemini-3.5-flash');
  const [availableModels, setAvailableModels] = useState<string[]>([
    'gemini-3.5-flash',
    'gemini-3.8-flash',
    'gemini-4-hydrogen',
    'gemini-4-carbon',
    'gemini-2.5-flash',
  ]);

  const debounceRef = useRef<number | null>(null);

  const notify = useCallback((type: 'success' | 'error' | 'info', message: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-2), { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  // Sync html dark class & persist settings
  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.theme === 'dark');
    storageService.saveSettings(settings);
  }, [settings]);

  // Check backend Gemini API availability & available models on startup
  useEffect(() => {
    checkAIStatus().then((res) => {
      setAiConfigured(res.aiConfigured);
      if (res.model && res.model !== 'unavailable') setAiModel(res.model);
      if (res.availableModels?.length) setAvailableModels(res.availableModels);
    });
    fetchAIModels().then((res) => {
      if (res.models.length > 0) setAvailableModels(res.models);
      if (res.defaultModel) setAiModel(res.defaultModel);
    });
  }, []);

  // Persist current editor contents
  useEffect(() => {
    storageService.saveLastWorkspace(programName, code);
  }, [programName, code]);

  // Real-time error detection with debounce
  useEffect(() => {
    if (!settings.realTimeAnalysis) return;

    setPipeline((prev) => ({ ...prev, status: 'analyzing' }));
    if (debounceRef.current) {
      window.clearTimeout(debounceRef.current);
    }

    debounceRef.current = window.setTimeout(() => {
      const next = runCompilerPipeline(code, optimizerOpts);
      setPipeline(next);
    }, settings.debounceMs);

    return () => {
      if (debounceRef.current) {
        window.clearTimeout(debounceRef.current);
      }
    };
  }, [code, optimizerOpts, settings.realTimeAnalysis, settings.debounceMs]);

  const recordCompilationHistory = useCallback(
    (result: PipelineResult, name: string) => {
      const entry: CompilationHistoryEntry = {
        id: `hist-${Date.now()}`,
        programName: name.trim() || 'untitled.c',
        sourceCode: result.sourceCode,
        timestamp: result.timestamp,
        status:
          result.allErrors.length > 0
            ? 'error'
            : result.allWarnings.length > 0
            ? 'warning'
            : 'success',
        errorCount: result.allErrors.length,
        warningCount: result.allWarnings.length,
        tokenCount: result.lexer.tokens.length,
        originalTacCount: result.optimization.originalCount,
        optimizedTacCount: result.optimization.optimizedCount,
        reductionPercentage: result.optimization.reductionPercentage,
        durationMs: result.durationMs,
      };
      const res = storageService.addHistoryEntry(entry);
      setHistory(res.entries);
      if (!res.ok) {
        notify('error', 'Local storage quota reached; history could not be persisted.');
      }
    },
    [notify]
  );

  const handleAnalyze = () => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    const result = runCompilerPipeline(code, optimizerOpts);
    setPipeline(result);
    if (activeRoute !== 'editor') setActiveRoute('editor');
    if (result.allErrors.length > 0) {
      setActiveOutputTab('summary');
      notify('error', `Analysis detected ${result.allErrors.length} error(s).`);
    } else {
      notify('success', `Analysis complete: ${result.lexer.tokens.length} tokens, 0 errors.`);
    }
  };

  const handleCompile = () => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    const result = runCompilerPipeline(code, optimizerOpts);
    setPipeline(result);
    recordCompilationHistory(result, programName);
    if (activeRoute !== 'editor') setActiveRoute('editor');
    setActiveOutputTab('summary');

    if (result.compiledSuccessfully) {
      notify(
        'success',
        `Compiled successfully in ${result.durationMs} ms (${result.optimization.reductionPercentage}% TAC reduction).`
      );
    } else {
      notify(
        'error',
        `Compilation stopped with ${result.allErrors.length} error(s).`
      );
    }
  };

  const handleOptimize = () => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    const result = runCompilerPipeline(code, optimizerOpts);
    setPipeline(result);
    if (activeRoute !== 'editor') setActiveRoute('editor');
    setActiveOutputTab('optimization');

    if (result.compiledSuccessfully) {
      notify(
        'success',
        `TAC optimized: ${result.optimization.originalCount} → ${result.optimization.optimizedCount} instructions.`
      );
    } else {
      notify('error', 'Fix compilation errors before optimizing intermediate code.');
    }
  };

  const handleRun = () => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    const compiled = runCompilerPipeline(code, optimizerOpts);
    setPipeline(compiled);
    if (activeRoute !== 'editor') setActiveRoute('editor');

    if (!compiled.compiledSuccessfully) {
      setActiveOutputTab('summary');
      notify('error', 'Cannot run program while compilation errors exist.');
      return;
    }

    const execRes = executeProgram(compiled.parser.ast, settings.maxExecutionSteps);
    setExecution(execRes);
    setActiveOutputTab('runtime');

    if (execRes.succeeded) {
      notify('success', `Program executed in ${execRes.stepsExecuted} step(s).`);
    } else {
      notify('error', execRes.error?.message || 'Runtime execution failed.');
    }
  };

  const handleSave = () => {
    const res = storageService.saveProgram(programName, code);
    setSavedPrograms(res.programs);
    if (res.ok) {
      notify('success', `Saved "${res.saved.name}" locally.`);
    } else {
      notify('error', 'Failed to save program to local storage.');
    }
  };

  const handleDownload = () => {
    const fileName = programName.endsWith('.c') ? programName : `${programName}.c`;
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    notify('success', `Downloaded ${fileName}.`);
  };

  const handleUploadFile = (name: string, content: string) => {
    setProgramName(name);
    setCode(content);
    setExecution(null);
    const res = runCompilerPipeline(content, optimizerOpts);
    setPipeline(res);
    notify('success', `Loaded "${name}" into editor.`);
  };

  const handleLoadSample = (sample: SampleProgram) => {
    const slug = `${sample.id.replace(/-/g, '_')}.c`;
    setProgramName(slug);
    setCode(sample.code);
    setExecution(null);
    const res = runCompilerPipeline(sample.code, optimizerOpts);
    setPipeline(res);
    notify('info', `Loaded ${sample.name}.`);
  };

  const handleLoadSaved = (prog: SavedProgram) => {
    setProgramName(prog.name);
    setCode(prog.code);
    setExecution(null);
    setActiveRoute('editor');
    const res = runCompilerPipeline(prog.code, optimizerOpts);
    setPipeline(res);
    notify('info', `Opened "${prog.name}".`);
  };

  const handleReloadHistory = (entry: CompilationHistoryEntry) => {
    setProgramName(entry.programName);
    setCode(entry.sourceCode);
    setExecution(null);
    setActiveRoute('editor');
    setActiveOutputTab('summary');
    const res = runCompilerPipeline(entry.sourceCode, optimizerOpts);
    setPipeline(res);
    notify('info', `Reloaded "${entry.programName}" from history.`);
  };

  const handleConfirmClear = () => {
    setCode('');
    setExecution(null);
    const res = runCompilerPipeline('', optimizerOpts);
    setPipeline(res);
    setConfirmClearOpen(false);
    notify('info', 'Editor cleared.');
  };

  const handleResetAnalysis = () => {
    setExecution(null);
    const res = runCompilerPipeline(code, optimizerOpts);
    setPipeline(res);
    setActiveOutputTab('summary');
    notify('info', 'Compiler analysis and runtime output reset.');
  };

  const isPhaseRoute = (r: NavRoute): r is PhaseRoute =>
    ['lexical', 'syntax', 'semantic', 'tac', 'optimization'].includes(r);

  const isDark = settings.theme === 'dark';

  return (
    <div
      className={`flex h-screen w-screen overflow-hidden transition-colors duration-200 ${
        isDark ? 'bg-[#090d16] text-slate-100' : 'bg-slate-100 text-slate-900'
      }`}
    >
      <Sidebar
        activeRoute={activeRoute}
        onSelectRoute={setActiveRoute}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        theme={settings.theme}
        status={pipeline.status}
        errorCount={pipeline.allErrors.length}
        warningCount={pipeline.allWarnings.length}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Navbar
          programName={programName}
          onProgramNameChange={setProgramName}
          language={language}
          onLanguageChange={setLanguage}
          theme={settings.theme}
          onToggleTheme={() =>
            setSettings((prev) => ({
              ...prev,
              theme: prev.theme === 'dark' ? 'light' : 'dark',
            }))
          }
          onSave={handleSave}
          onAnalyze={handleAnalyze}
          onCompile={handleCompile}
          onOptimize={handleOptimize}
          onRun={handleRun}
          onClearRequest={() => setConfirmClearOpen(true)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          status={pipeline.status}
          aiConfigured={aiConfigured}
        />

        <main className="flex-1 overflow-y-auto">
          {activeRoute === 'dashboard' && (
            <DashboardPage
              history={history}
              savedPrograms={savedPrograms}
              pipeline={pipeline}
              theme={settings.theme}
              onOpenEditor={() => setActiveRoute('editor')}
              onSelectRoute={setActiveRoute}
              onLoadSavedProgram={handleLoadSaved}
              onLoadHistoryCode={handleReloadHistory}
            />
          )}

          {activeRoute === 'editor' && (
            <EditorPage
              code={code}
              onChangeCode={setCode}
              pipeline={pipeline}
              execution={execution}
              settings={settings}
              savedPrograms={savedPrograms}
              aiConfigured={aiConfigured}
              aiModel={aiModel}
              availableModels={availableModels}
              onChangeAIModel={setAiModel}
              activeOutputTab={activeOutputTab}
              onChangeOutputTab={setActiveOutputTab}
              onLoadSample={handleLoadSample}
              onLoadSaved={handleLoadSaved}
              onUploadFile={handleUploadFile}
              onDownload={handleDownload}
              onResetAnalysis={handleResetAnalysis}
              onRun={handleRun}
              onNotify={notify}
            />
          )}

          {isPhaseRoute(activeRoute) && (
            <PhaseFocusPage
              phase={activeRoute}
              pipeline={pipeline}
              programName={programName}
              theme={settings.theme}
              onOpenEditor={() => setActiveRoute('editor')}
              onExplainInEditor={(_mode) => {
                setActiveRoute('editor');
                setActiveOutputTab('ai');
              }}
            />
          )}

          {activeRoute === 'history' && (
            <HistoryPage
              history={history}
              theme={settings.theme}
              onReloadCode={handleReloadHistory}
              onDeleteEntry={(id) => {
                setHistory(storageService.deleteHistoryEntry(id));
                notify('info', 'Removed history entry.');
              }}
              onClearAll={() => {
                setHistory(storageService.clearHistory());
                notify('info', 'All compilation history cleared.');
              }}
            />
          )}

          {activeRoute === 'documentation' && (
            <DocumentationPage theme={settings.theme} />
          )}

          {activeRoute === 'settings' && (
            <SettingsPage
              settings={settings}
              onUpdateSettings={setSettings}
              aiConfigured={aiConfigured}
              aiModel={aiModel}
              availableModels={availableModels}
              onChangeAIModel={setAiModel}
            />
          )}
        </main>
      </div>

      {/* Clear Confirmation Modal */}
      {confirmClearOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div
            className={`w-full max-w-md rounded-2xl border p-5 shadow-2xl ${
              isDark ? 'border-slate-700 bg-[#0d1424]' : 'border-slate-200 bg-white'
            }`}
          >
            <h3 className="text-base font-bold">Clear Source Code Editor?</h3>
            <p className="mt-2 text-xs text-slate-400">
              Unsaved changes in <strong>{programName}</strong> will be removed. You can load a sample program or saved program anytime.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmClear}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500"
              >
                Clear Editor
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notifications */}
      <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium shadow-xl backdrop-blur-md ${
              t.type === 'success'
                ? 'border-emerald-500/40 bg-emerald-950/90 text-emerald-200'
                : t.type === 'error'
                ? 'border-rose-500/40 bg-rose-950/90 text-rose-200'
                : 'border-cyan-500/40 bg-slate-900/95 text-cyan-200'
            }`}
          >
            {t.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            ) : t.type === 'error' ? (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            ) : (
              <Info className="h-4 w-4 shrink-0 text-cyan-400" />
            )}
            <span>{t.message}</span>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
              className="ml-1 opacity-70 hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
