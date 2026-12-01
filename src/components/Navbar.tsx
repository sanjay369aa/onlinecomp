import React from 'react';
import {
  Menu,
  Play,
  Hammer,
  Save,
  Trash2,
  Sun,
  Moon,
  Sparkles,
  ScanSearch,
  Cpu,
} from 'lucide-react';
import { AnalysisStatus } from '../types/compiler';

interface NavbarProps {
  programName: string;
  onProgramNameChange: (name: string) => void;
  language: string;
  onLanguageChange: (lang: string) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onSave: () => void;
  onAnalyze: () => void;
  onCompile: () => void;
  onOptimize: () => void;
  onRun: () => void;
  onClearRequest: () => void;
  onOpenMobileMenu: () => void;
  status: AnalysisStatus;
  aiConfigured: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  programName,
  onProgramNameChange,
  language,
  onLanguageChange,
  theme,
  onToggleTheme,
  onSave,
  onAnalyze,
  onCompile,
  onOptimize,
  onRun,
  onClearRequest,
  onOpenMobileMenu,
  status,
  aiConfigured,
}) => {
  const isDark = theme === 'dark';

  return (
    <header
      className={`flex flex-wrap items-center justify-between gap-3 border-b px-4 py-2.5 transition-colors ${
        isDark
          ? 'border-slate-800/80 bg-[#0d1424] text-slate-100'
          : 'border-slate-200 bg-white text-slate-900'
      }`}
    >
      {/* Left: Hamburger + Project Title + Program Name */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className={`rounded-lg p-2 lg:hidden ${
            isDark ? 'text-slate-300 hover:bg-slate-800' : 'text-slate-600 hover:bg-slate-100'
          }`}
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="hidden items-center gap-2 sm:flex lg:hidden">
          <Cpu className="h-5 w-5 text-cyan-400" />
          <span className="font-bold">IntelliC Studio</span>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={programName}
            onChange={(e) => onProgramNameChange(e.target.value)}
            aria-label="Program filename"
            className={`w-36 rounded-lg border px-2.5 py-1.5 font-mono text-xs font-medium outline-none transition focus:border-cyan-500 sm:w-44 ${
              isDark
                ? 'border-slate-700 bg-slate-900/90 text-slate-100'
                : 'border-slate-300 bg-slate-50 text-slate-900'
            }`}
            placeholder="program.c"
          />
          <select
            value={language}
            onChange={(e) => onLanguageChange(e.target.value)}
            aria-label="Target language"
            className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium outline-none transition focus:border-cyan-500 ${
              isDark
                ? 'border-slate-700 bg-slate-900/90 text-cyan-300'
                : 'border-slate-300 bg-slate-50 text-cyan-700'
            }`}
          >
            <option value="c-subset">C (Educational Subset)</option>
          </select>
        </div>
      </div>

      {/* Right: Actions */}
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium xl:inline-flex ${
            aiConfigured
              ? 'border-cyan-500/30 bg-cyan-500/10 text-cyan-400'
              : isDark
              ? 'border-slate-700 bg-slate-800/70 text-slate-400'
              : 'border-slate-300 bg-slate-100 text-slate-500'
          }`}
          title={
            aiConfigured
              ? 'Gemini AI Assistant is connected on server'
              : 'Gemini AI key not configured on server (core compiler works offline)'
          }
        >
          <Sparkles className="h-3 w-3" />
          {aiConfigured ? 'Gemini AI Ready' : 'Offline Core Mode'}
        </span>

        <button
          type="button"
          onClick={onAnalyze}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
            isDark
              ? 'border-slate-700 bg-slate-800/80 text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300'
              : 'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
          title="Run Lexical, Syntax & Semantic Analysis"
        >
          <ScanSearch className="h-3.5 w-3.5 text-cyan-400" />
          <span>Analyze</span>
        </button>

        <button
          type="button"
          onClick={onCompile}
          className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-md shadow-cyan-500/20 transition hover:from-cyan-400 hover:to-blue-500"
          title="Run full compilation pipeline"
        >
          <Hammer className="h-3.5 w-3.5" />
          <span>{status === 'analyzing' ? 'Compiling...' : 'Compile'}</span>
        </button>

        <button
          type="button"
          onClick={onOptimize}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
            isDark
              ? 'border-blue-500/30 bg-blue-500/10 text-blue-300 hover:bg-blue-500/20'
              : 'border-blue-300 bg-blue-50 text-blue-700 hover:bg-blue-100'
          }`}
          title="Generate and optimize Three Address Code"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Optimize</span>
        </button>

        <button
          type="button"
          onClick={onRun}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-500"
          title="Execute program in safe educational interpreter"
        >
          <Play className="h-3.5 w-3.5" />
          <span>Run</span>
        </button>

        <button
          type="button"
          onClick={onSave}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
            isDark
              ? 'border-slate-700 bg-slate-800/80 text-slate-200 hover:bg-slate-700'
              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
          }`}
          title="Save program locally"
        >
          <Save className="h-3.5 w-3.5 text-cyan-400" />
          <span className="hidden md:inline">Save</span>
        </button>

        <button
          type="button"
          onClick={onClearRequest}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
            isDark
              ? 'border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
              : 'border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100'
          }`}
          title="Clear code editor"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Clear</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          className={`rounded-lg border p-1.5 transition ${
            isDark
              ? 'border-slate-700 bg-slate-800/80 text-amber-300 hover:bg-slate-700'
              : 'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
          aria-label="Toggle dark/light theme"
          title={`Switch to ${isDark ? 'Light' : 'Dark'} mode`}
        >
          {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>
    </header>
  );
};
