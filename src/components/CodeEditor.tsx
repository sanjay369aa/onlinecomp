import React, { useEffect, useRef, useState } from 'react';
import Editor, { loader, OnMount } from '@monaco-editor/react';
import * as monaco from 'monaco-editor';
import {
  Copy,
  Check,
  Download,
  Upload,
  Wand2,
  RotateCcw,
  FolderOpen,
  FileCode2,
} from 'lucide-react';
import { SAMPLE_PROGRAMS, SampleProgram } from '../compiler/samples';
import { AnalysisStatus, CompilerDiagnostic, SavedProgram } from '../types/compiler';

// Configure Monaco to load directly from bundled monaco-editor rather than external CDN
loader.config({ monaco });

interface CodeEditorProps {
  code: string;
  onChange: (newCode: string) => void;
  diagnostics: CompilerDiagnostic[];
  warnings: CompilerDiagnostic[];
  theme: 'dark' | 'light';
  fontSize: number;
  tabSize: number;
  status: AnalysisStatus;
  savedPrograms: SavedProgram[];
  onLoadSample: (sample: SampleProgram) => void;
  onLoadSaved: (prog: SavedProgram) => void;
  onUploadFile: (name: string, content: string) => void;
  onDownload: () => void;
  onResetAnalysis: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
  jumpToLocation?: { line: number; column: number; nonce: number } | null;
}

export function formatCCode(source: string, indentSize = 4): string {
  const lines = source.split('\n');
  let indent = 0;
  const formatted: string[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      if (formatted.length > 0 && formatted[formatted.length - 1] !== '') {
        formatted.push('');
      }
      continue;
    }

    if (trimmed.startsWith('}')) {
      indent = Math.max(0, indent - 1);
    }

    const pad = ' '.repeat(indent * indentSize);
    formatted.push(`${pad}${trimmed}`);

    // Count net brace change ignoring strings
    const withoutStrings = trimmed.replace(/"(?:\\.|[^"\\])*"/g, '');
    const opens = (withoutStrings.match(/\{/g) || []).length;
    const closes = (withoutStrings.match(/\}/g) || []).length;
    const startsWithClose = trimmed.startsWith('}') ? 1 : 0;
    indent = Math.max(0, indent + opens - (closes - startsWithClose));
  }

  return formatted.join('\n').trimEnd() + '\n';
}

export const CodeEditor: React.FC<CodeEditorProps> = ({
  code,
  onChange,
  diagnostics,
  warnings,
  theme,
  fontSize,
  tabSize,
  status,
  savedPrograms,
  onLoadSample,
  onLoadSaved,
  onUploadFile,
  onDownload,
  onResetAnalysis,
  onNotify,
  jumpToLocation,
}) => {
  const isDark = theme === 'dark';
  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [cursor, setCursor] = useState({ line: 1, column: 1 });
  const [copied, setCopied] = useState(false);

  const handleMount: OnMount = (editor, monacoInstance) => {
    editorRef.current = editor;
    editor.onDidChangeCursorPosition((e) => {
      setCursor({
        line: e.position.lineNumber,
        column: e.position.column,
      });
    });

    // Define custom dark navy Monaco theme
    monacoInstance.editor.defineTheme('intellic-dark', {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: 'keyword', foreground: '38bdf8', fontStyle: 'bold' },
        { token: 'number', foreground: 'fbbf24' },
        { token: 'string', foreground: '34d399' },
        { token: 'comment', foreground: '64748b', fontStyle: 'italic' },
      ],
      colors: {
        'editor.background': '#090e1a',
        'editor.lineHighlightBackground': '#131d31',
        'editorLineNumber.foreground': '#475569',
        'editorLineNumber.activeForeground': '#38bdf8',
        'editorGutter.background': '#090e1a',
      },
    });
    monacoInstance.editor.setTheme(isDark ? 'intellic-dark' : 'vs');
  };

  // Sync theme changes
  useEffect(() => {
    monaco.editor.setTheme(isDark ? 'intellic-dark' : 'vs');
  }, [isDark]);

  // Sync diagnostics & warnings as Monaco squiggle markers
  useEffect(() => {
    const model = editorRef.current?.getModel();
    if (!model) return;

    const markers: monaco.editor.IMarkerData[] = [
      ...diagnostics.map((d) => ({
        severity: monaco.MarkerSeverity.Error,
        startLineNumber: Math.max(1, d.line),
        startColumn: Math.max(1, d.column),
        endLineNumber: Math.max(1, d.line),
        endColumn: Math.max(d.column + 1, d.endColumn ?? d.column + 2),
        message: `[${d.phase.toUpperCase()} - ${d.errorType}] ${d.message}${
          d.suggestion ? `\nTip: ${d.suggestion}` : ''
        }`,
      })),
      ...warnings.map((w) => ({
        severity: monaco.MarkerSeverity.Warning,
        startLineNumber: Math.max(1, w.line),
        startColumn: Math.max(1, w.column),
        endLineNumber: Math.max(1, w.line),
        endColumn: Math.max(w.column + 1, w.endColumn ?? w.column + 2),
        message: `[${w.phase.toUpperCase()} - ${w.errorType}] ${w.message}`,
      })),
    ];

    monaco.editor.setModelMarkers(model, 'intellic-compiler', markers);
  }, [diagnostics, warnings]);

  // Jump to diagnostic line/col when user clicks an error
  useEffect(() => {
    if (!jumpToLocation || !editorRef.current) return;
    editorRef.current.revealLineInCenter(jumpToLocation.line);
    editorRef.current.setPosition({
      lineNumber: jumpToLocation.line,
      column: jumpToLocation.column,
    });
    editorRef.current.focus();
  }, [jumpToLocation]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      onNotify('success', 'Source code copied to clipboard.');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify('error', 'Failed to copy to clipboard.');
    }
  };

  const handleFormat = () => {
    const formatted = formatCCode(code, tabSize);
    onChange(formatted);
    onNotify('info', 'Code formatted cleanly.');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validExt = /\.(c|h|txt)$/i.test(file.name);
    if (!validExt) {
      onNotify('error', 'Invalid file type. Please upload a .c, .h, or .txt source file.');
      e.target.value = '';
      return;
    }

    if (file.size > 512 * 1024) {
      onNotify('error', 'File is too large (max 512 KB).');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUploadFile(file.name, reader.result);
      }
    };
    reader.onerror = () => {
      onNotify('error', 'Could not read the selected file.');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const statusBadge = () => {
    switch (status) {
      case 'analyzing':
        return { label: 'Analyzing...', cls: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30' };
      case 'errors-detected':
        return {
          label: `Errors detected (${diagnostics.length})`,
          cls: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
        };
      case 'compilation-successful':
        return {
          label: 'Compilation successful',
          cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
        };
      case 'no-errors':
        return {
          label: 'No errors',
          cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
        };
      default:
        return { label: 'Ready', cls: 'bg-slate-500/15 text-slate-400 border-slate-500/30' };
    }
  };

  const badge = statusBadge();

  return (
    <div
      className={`flex h-full flex-col overflow-hidden rounded-2xl border ${
        isDark
          ? 'border-slate-800/90 bg-[#0b111e]'
          : 'border-slate-200 bg-white'
      }`}
    >
      {/* Editor Toolbar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2 ${
          isDark ? 'border-slate-800/90 bg-[#0e1627]' : 'border-slate-200 bg-slate-50'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <FileCode2 className="h-4 w-4 text-cyan-400" />
            <span className="text-xs font-semibold">Source Editor</span>
          </div>

          {/* Sample Programs Dropdown */}
          <select
            value=""
            onChange={(e) => {
              const found = SAMPLE_PROGRAMS.find((s) => s.id === e.target.value);
              if (found) onLoadSample(found);
            }}
            aria-label="Load sample program"
            className={`rounded-lg border px-2 py-1 text-xs outline-none transition focus:border-cyan-500 ${
              isDark
                ? 'border-slate-700 bg-slate-900 text-slate-200'
                : 'border-slate-300 bg-white text-slate-800'
            }`}
          >
            <option value="" disabled>
              Load Sample Program...
            </option>
            {SAMPLE_PROGRAMS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          {/* Saved Programs Dropdown */}
          {savedPrograms.length > 0 && (
            <select
              value=""
              onChange={(e) => {
                const found = savedPrograms.find((p) => p.id === e.target.value);
                if (found) onLoadSaved(found);
              }}
              aria-label="Load saved program"
              className={`rounded-lg border px-2 py-1 text-xs outline-none transition focus:border-cyan-500 ${
                isDark
                  ? 'border-slate-700 bg-slate-900 text-cyan-300'
                  : 'border-slate-300 bg-white text-cyan-700'
              }`}
            >
              <option value="" disabled>
                Saved ({savedPrograms.length})...
              </option>
              {savedPrograms.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".c,.h,.txt"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition ${
              isDark
                ? 'border-slate-700 bg-slate-800/80 text-slate-300 hover:text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
            }`}
            title="Upload .c or .txt file"
          >
            <Upload className="h-3.5 w-3.5 text-cyan-400" />
            <span className="hidden sm:inline">Upload</span>
          </button>

          <button
            type="button"
            onClick={onDownload}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition ${
              isDark
                ? 'border-slate-700 bg-slate-800/80 text-slate-300 hover:text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
            }`}
            title="Download as .c file"
          >
            <Download className="h-3.5 w-3.5 text-cyan-400" />
            <span className="hidden sm:inline">Download</span>
          </button>

          <button
            type="button"
            onClick={handleFormat}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition ${
              isDark
                ? 'border-slate-700 bg-slate-800/80 text-slate-300 hover:text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
            }`}
            title="Format indentation"
          >
            <Wand2 className="h-3.5 w-3.5 text-blue-400" />
            <span className="hidden sm:inline">Format</span>
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition ${
              isDark
                ? 'border-slate-700 bg-slate-800/80 text-slate-300 hover:text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
            }`}
            title="Copy source code"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-slate-400" />
            )}
            <span className="hidden sm:inline">{copied ? 'Copied' : 'Copy'}</span>
          </button>

          <button
            type="button"
            onClick={onResetAnalysis}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition ${
              isDark
                ? 'border-slate-700 bg-slate-800/80 text-slate-300 hover:text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
            }`}
            title="Reset current analysis & output"
          >
            <RotateCcw className="h-3.5 w-3.5 text-amber-400" />
            <span className="hidden sm:inline">Reset</span>
          </button>
        </div>
      </div>

      {/* Monaco Editor Canvas */}
      <div className="relative min-h-[300px] flex-1">
        <Editor
          height="100%"
          defaultLanguage="c"
          language="c"
          value={code}
          onChange={(val) => onChange(val ?? '')}
          onMount={handleMount}
          theme={isDark ? 'intellic-dark' : 'vs'}
          options={{
            fontSize,
            tabSize,
            fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
            minimap: { enabled: false },
            lineNumbers: 'on',
            autoIndent: 'full',
            matchBrackets: 'always',
            scrollBeyondLastLine: false,
            automaticLayout: true,
            padding: { top: 12, bottom: 12 },
            renderLineHighlight: 'all',
            bracketPairColorization: { enabled: true },
          }}
        />
      </div>

      {/* Status Footer Bar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-t px-3 py-1.5 text-[11px] ${
          isDark
            ? 'border-slate-800/90 bg-[#0e1627] text-slate-400'
            : 'border-slate-200 bg-slate-50 text-slate-600'
        }`}
      >
        <div className="flex items-center gap-3">
          <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-medium ${badge.cls}`}>
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
            {badge.label}
          </span>
          <span className="hidden items-center gap-1 sm:inline-flex">
            <FolderOpen className="h-3 w-3 text-slate-500" />
            Lines: {code ? code.split('\n').length : 0}
          </span>
        </div>

        <div className="flex items-center gap-3 font-mono">
          <span>
            Ln {cursor.line}, Col {cursor.column}
          </span>
          <span>Tab: {tabSize}</span>
          <span>UTF-8</span>
        </div>
      </div>
    </div>
  );
};
