import React, { useState } from 'react';
import { Sparkles, Send, AlertTriangle, Loader2, Bot } from 'lucide-react';
import { AIExplainMode, requestAIExplanation } from '../services/geminiService';
import { PipelineResult } from '../types/compiler';

interface AIAssistantPanelProps {
  pipeline: PipelineResult;
  aiConfigured: boolean;
  aiModel: string;
  availableModels: string[];
  onChangeModel: (model: string) => void;
  theme: 'dark' | 'light';
  initialMode?: AIExplainMode;
}

export const AIAssistantPanel: React.FC<AIAssistantPanelProps> = ({
  pipeline,
  aiConfigured,
  aiModel,
  availableModels,
  onChangeModel,
  theme,
  initialMode = 'error',
}) => {
  const isDark = theme === 'dark';
  const [mode, setMode] = useState<AIExplainMode>(initialMode);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [responseText, setResponseText] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleExplain = async (selectedMode: AIExplainMode, customQuestion?: string) => {
    setMode(selectedMode);
    setLoading(true);
    setErrorMsg(null);

    let contextData: unknown = undefined;
    if (selectedMode === 'tokens') {
      contextData = pipeline.lexer.tokens.slice(0, 60);
    } else if (selectedMode === 'ast') {
      contextData = pipeline.parser.ast;
    } else if (selectedMode === 'tac') {
      contextData = pipeline.tac.instructions;
    } else if (selectedMode === 'optimization') {
      contextData = {
        original: pipeline.optimization.originalInstructions,
        optimized: pipeline.optimization.optimizedInstructions,
        logs: pipeline.optimization.logs,
      };
    }

    const res = await requestAIExplanation({
      mode: selectedMode,
      sourceCode: pipeline.sourceCode,
      diagnostics: [...pipeline.allErrors, ...pipeline.allWarnings],
      contextData,
      question: customQuestion ?? question,
      model: aiModel,
    });

    setLoading(false);
    if (res.error) {
      setErrorMsg(res.error);
      setResponseText(null);
    } else if (res.explanation) {
      setResponseText(res.explanation);
    }
  };

  const quickModes: { id: AIExplainMode; label: string }[] = [
    { id: 'error', label: 'Explain Errors' },
    { id: 'tokens', label: 'Explain Tokens' },
    { id: 'ast', label: 'Explain AST' },
    { id: 'tac', label: 'Explain TAC' },
    { id: 'optimization', label: 'Explain Optimizations' },
  ];

  return (
    <div className="space-y-4">
      <div
        className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 ${
          aiConfigured
            ? isDark
              ? 'border-cyan-500/30 bg-cyan-500/10'
              : 'border-cyan-200 bg-cyan-50'
            : isDark
            ? 'border-amber-500/30 bg-amber-500/10'
            : 'border-amber-200 bg-amber-50'
        }`}
      >
        <div className="flex items-center gap-2 text-xs">
          <Bot className="h-4 w-4 text-cyan-400" />
          <div>
            <div className="font-semibold">
              Gemini Compiler Tutor ({aiConfigured ? 'Connected' : 'API Key Not Configured'})
            </div>
            <div className="text-[11px] opacity-80">
              {aiConfigured
                ? 'Powered by Google GenAI SDK on the backend server.'
                : 'Set GEMINI_API_KEY in server .env to enable AI explanations. Core compiler runs locally without it.'}
            </div>
          </div>
        </div>

        {availableModels.length > 0 && (
          <select
            value={aiModel}
            onChange={(e) => onChangeModel(e.target.value)}
            aria-label="Select Gemini model"
            className={`rounded-lg border px-2 py-1 font-mono text-[11px] outline-none focus:border-cyan-500 ${
              isDark
                ? 'border-slate-700 bg-slate-900 text-cyan-300'
                : 'border-slate-300 bg-white text-cyan-700'
            }`}
          >
            {availableModels.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Quick Explain Buttons */}
      <div className="flex flex-wrap gap-2">
        {quickModes.map((m) => (
          <button
            key={m.id}
            type="button"
            disabled={loading}
            onClick={() => handleExplain(m.id)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              mode === m.id
                ? 'border-cyan-500/50 bg-cyan-500/20 text-cyan-300'
                : isDark
                ? 'border-slate-700 bg-slate-800/80 text-slate-300 hover:text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
            {m.label}
          </button>
        ))}
      </div>

      {/* Custom Prompt */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleExplain('general', question);
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask anything about your code, errors, or compiler phases..."
          className={`flex-1 rounded-xl border px-3 py-2 text-xs outline-none focus:border-cyan-500 ${
            isDark
              ? 'border-slate-700 bg-slate-900 text-slate-100 placeholder:text-slate-500'
              : 'border-slate-300 bg-white text-slate-900'
          }`}
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2 text-xs font-semibold text-white hover:from-cyan-400 hover:to-blue-500 disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
          Ask
        </button>
      </form>

      {/* Output */}
      {loading && (
        <div className="flex items-center gap-2 rounded-xl border border-slate-800 p-4 text-xs text-cyan-300">
          <Loader2 className="h-4 w-4 animate-spin" />
          Requesting explanation from Gemini...
        </div>
      )}

      {errorMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <div>
            <div className="font-semibold text-amber-300">AI Assistant Unavailable</div>
            <p className="mt-1">{errorMsg}</p>
          </div>
        </div>
      )}

      {responseText && (
        <div
          className={`rounded-xl border p-4 text-xs leading-relaxed whitespace-pre-wrap ${
            isDark
              ? 'border-slate-800 bg-slate-900/70 text-slate-200'
              : 'border-slate-200 bg-slate-50 text-slate-800'
          }`}
        >
          {responseText}
        </div>
      )}
    </div>
  );
};
