import React from 'react';
import { Settings, Sparkles, Sliders, Shield } from 'lucide-react';
import { AppSettings } from '../types/compiler';
import { DEFAULT_SETTINGS } from '../services/storageService';

interface SettingsPageProps {
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  aiConfigured: boolean;
  aiModel: string;
  availableModels: string[];
  onChangeAIModel: (model: string) => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  settings,
  onUpdateSettings,
  aiConfigured,
  aiModel,
  availableModels,
  onChangeAIModel,
}) => {
  const isDark = settings.theme === 'dark';

  const toggle = (key: keyof AppSettings) => {
    onUpdateSettings({
      ...settings,
      [key]: !settings[key],
    });
  };

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div
        className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5 ${
          isDark ? 'border-slate-800/90 bg-[#0d1424]' : 'border-slate-200 bg-white'
        }`}
      >
        <div className="flex items-center gap-3">
          <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-2.5 text-cyan-400">
            <Settings className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold">IDE & Compiler Settings</h1>
            <p className="text-xs text-slate-400">
              Customize editor appearance, real-time analysis debounce, optimization passes, and runtime limits.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onUpdateSettings(DEFAULT_SETTINGS)}
          className="rounded-xl border border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:border-cyan-500/50"
        >
          Reset to Defaults
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Editor & Theme */}
        <div
          className={`space-y-4 rounded-2xl border p-5 ${
            isDark ? 'border-slate-800/90 bg-[#0d1424]' : 'border-slate-200 bg-white'
          }`}
        >
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Sliders className="h-4 w-4 text-cyan-400" />
            Editor & Real-Time Pipeline
          </div>

          <div className="flex items-center justify-between text-xs">
            <div>
              <div className="font-semibold">Color Theme</div>
              <div className="text-slate-400">Switch between Dark Navy and Light mode</div>
            </div>
            <select
              value={settings.theme}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  theme: e.target.value as 'dark' | 'light',
                })
              }
              className={`rounded-lg border px-3 py-1.5 text-xs ${
                isDark ? 'border-slate-700 bg-slate-900 text-slate-100' : 'border-slate-300 bg-white'
              }`}
            >
              <option value="dark">Dark Navy</option>
              <option value="light">Light Mode</option>
            </select>
          </div>

          <label className="flex cursor-pointer items-center justify-between text-xs">
            <div>
              <div className="font-semibold">Real-Time Error Detection</div>
              <div className="text-slate-400">Automatically analyze code while typing</div>
            </div>
            <input
              type="checkbox"
              checked={settings.realTimeAnalysis}
              onChange={() => toggle('realTimeAnalysis')}
              className="h-4 w-4 accent-cyan-500"
            />
          </label>

          <div className="text-xs">
            <div className="flex justify-between font-semibold">
              <span>Debounce Delay</span>
              <span className="font-mono text-cyan-400">{settings.debounceMs} ms</span>
            </div>
            <input
              type="range"
              min={150}
              max={1000}
              step={50}
              value={settings.debounceMs}
              onChange={(e) =>
                onUpdateSettings({ ...settings, debounceMs: Number(e.target.value) })
              }
              className="mt-2 w-full accent-cyan-500"
            />
          </div>

          <div className="text-xs">
            <div className="flex justify-between font-semibold">
              <span>Editor Font Size</span>
              <span className="font-mono text-cyan-400">{settings.editorFontSize} px</span>
            </div>
            <input
              type="range"
              min={12}
              max={20}
              step={1}
              value={settings.editorFontSize}
              onChange={(e) =>
                onUpdateSettings({ ...settings, editorFontSize: Number(e.target.value) })
              }
              className="mt-2 w-full accent-cyan-500"
            />
          </div>

          <div className="flex items-center justify-between text-xs">
            <div>
              <div className="font-semibold">Max Execution Steps (Infinite-Loop Guard)</div>
              <div className="text-slate-400">Interpreter halts safely above this threshold</div>
            </div>
            <input
              type="number"
              min={500}
              max={100000}
              step={500}
              value={settings.maxExecutionSteps}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  maxExecutionSteps: Math.max(500, Number(e.target.value) || 10000),
                })
              }
              className={`w-28 rounded-lg border px-2.5 py-1.5 font-mono text-xs ${
                isDark ? 'border-slate-700 bg-slate-900 text-slate-100' : 'border-slate-300 bg-white'
              }`}
            />
          </div>
        </div>

        {/* Optimization Passes & AI Status */}
        <div className="space-y-6">
          <div
            className={`space-y-3 rounded-2xl border p-5 ${
              isDark ? 'border-slate-800/90 bg-[#0d1424]' : 'border-slate-200 bg-white'
            }`}
          >
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Sparkles className="h-4 w-4 text-cyan-400" />
              Intermediate Code Optimization Passes
            </div>

            {[
              { key: 'enableConstantFolding' as const, label: 'Constant Folding', desc: 'Evaluate constant expressions at compile time' },
              { key: 'enableConstantPropagation' as const, label: 'Constant & Copy Propagation', desc: 'Substitute known constants and variable copies' },
              { key: 'enableAlgebraicSimplification' as const, label: 'Algebraic Simplification', desc: 'Apply identities like x + 0 = x, x * 1 = x, x * 0 = 0' },
              { key: 'enableCSE' as const, label: 'Common Subexpression Elimination', desc: 'Reuse identical expressions computed earlier in a block' },
              { key: 'enableDeadCodeElimination' as const, label: 'Dead Code Elimination', desc: 'Remove unused assignments and unreachable code' },
            ].map((pass) => (
              <label
                key={pass.key}
                className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-800/70 px-3 py-2 text-xs"
              >
                <div>
                  <div className="font-semibold">{pass.label}</div>
                  <div className="text-[11px] text-slate-400">{pass.desc}</div>
                </div>
                <input
                  type="checkbox"
                  checked={settings[pass.key]}
                  onChange={() => toggle(pass.key)}
                  className="h-4 w-4 accent-cyan-500"
                />
              </label>
            ))}
          </div>

          <div
            className={`rounded-2xl border p-5 text-xs ${
              isDark ? 'border-slate-800/90 bg-[#0d1424]' : 'border-slate-200 bg-white'
            }`}
          >
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Shield className="h-4 w-4 text-cyan-400" />
              Backend AI Configuration Status
            </div>
            <p className="mt-2 text-slate-400">
              API keys are stored exclusively on the backend server via <code className="text-cyan-400">GEMINI_API_KEY</code> and are never exposed to the browser bundle.
            </p>
            <div className="mt-3 space-y-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3 font-mono">
              <div>
                Status:{' '}
                <span className={aiConfigured ? 'text-emerald-400' : 'text-amber-400'}>
                  {aiConfigured ? 'Connected' : 'Not Configured (Core Compiler Active)'}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-slate-400">
                <span>Active Model:</span>
                <select
                  value={aiModel}
                  onChange={(e) => onChangeAIModel(e.target.value)}
                  aria-label="Active Gemini model"
                  className={`rounded-lg border px-2.5 py-1 text-xs ${
                    isDark
                      ? 'border-slate-700 bg-slate-950 text-cyan-300'
                      : 'border-slate-300 bg-white text-cyan-700'
                  }`}
                >
                  {(availableModels.length > 0 ? availableModels : [aiModel]).map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
