import React, { useState } from 'react';
import {
  History,
  Trash2,
  Eye,
  RotateCcw,
  CheckCircle2,
  XCircle,
  X,
} from 'lucide-react';
import { CompilationHistoryEntry } from '../types/compiler';

interface HistoryPageProps {
  history: CompilationHistoryEntry[];
  theme: 'dark' | 'light';
  onReloadCode: (entry: CompilationHistoryEntry) => void;
  onDeleteEntry: (id: string) => void;
  onClearAll: () => void;
}

export const HistoryPage: React.FC<HistoryPageProps> = ({
  history,
  theme,
  onReloadCode,
  onDeleteEntry,
  onClearAll,
}) => {
  const isDark = theme === 'dark';
  const [selected, setSelected] = useState<CompilationHistoryEntry | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div
        className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5 ${
          isDark ? 'border-slate-800/90 bg-[#0d1424]' : 'border-slate-200 bg-white'
        }`}
      >
        <div className="flex items-center gap-3">
          <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-2.5 text-cyan-400">
            <History className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold">Compilation History</h1>
            <p className="text-xs text-slate-400">
              Locally persisted compilation snapshots ({history.length} total)
            </p>
          </div>
        </div>

        {history.length > 0 && (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
          >
            <Trash2 className="h-4 w-4" />
            Clear All History
          </button>
        )}
      </div>

      {history.length === 0 ? (
        <div
          className={`rounded-2xl border p-10 text-center text-xs ${
            isDark ? 'border-slate-800 bg-[#0d1424] text-slate-400' : 'border-slate-200 bg-white text-slate-500'
          }`}
        >
          No compilation history recorded yet. Click <strong>Compile</strong> in the Code Editor to save a snapshot here.
        </div>
      ) : (
        <div
          className={`overflow-hidden rounded-2xl border ${
            isDark ? 'border-slate-800/90 bg-[#0d1424]' : 'border-slate-200 bg-white'
          }`}
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead
                className={`border-b text-[11px] uppercase tracking-wider ${
                  isDark
                    ? 'border-slate-800 bg-slate-900/80 text-slate-400'
                    : 'border-slate-200 bg-slate-100 text-slate-600'
                }`}
              >
                <tr>
                  <th className="px-4 py-3">Program</th>
                  <th className="px-4 py-3">Date & Time</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Errors</th>
                  <th className="px-4 py-3">Optimization</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40">
                {history.map((entry) => (
                  <tr
                    key={entry.id}
                    className={isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50'}
                  >
                    <td className="px-4 py-3 font-mono font-semibold text-cyan-400">
                      {entry.programName}
                    </td>
                    <td className="px-4 py-3 text-slate-400">
                      {new Date(entry.timestamp).toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      {entry.status === 'error' ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-[11px] font-semibold text-rose-300">
                          <XCircle className="h-3 w-3" />
                          Failed
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" />
                          Success
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono">
                      {entry.errorCount} err / {entry.warningCount} warn
                    </td>
                    <td className="px-4 py-3 font-mono text-emerald-400">
                      {entry.status === 'error'
                        ? 'Blocked'
                        : `${entry.originalTacCount} → ${entry.optimizedTacCount} (${entry.reductionPercentage}%)`}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelected(entry)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-cyan-500/50"
                        >
                          <Eye className="h-3 w-3" />
                          View
                        </button>
                        <button
                          type="button"
                          onClick={() => onReloadCode(entry)}
                          className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-medium text-cyan-300 hover:bg-cyan-500/20"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Reload
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteEntry(entry.id)}
                          className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20"
                          title="Delete entry"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div
            className={`w-full max-w-2xl rounded-2xl border p-5 shadow-2xl ${
              isDark ? 'border-slate-700 bg-[#0d1424] text-slate-100' : 'border-slate-200 bg-white text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-mono text-sm font-bold text-cyan-400">
                  {selected.programName}
                </h3>
                <p className="text-[11px] text-slate-400">
                  {new Date(selected.timestamp).toLocaleString()} • {selected.durationMs} ms
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
              <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5">
                <div className="text-slate-400">Tokens</div>
                <div className="font-mono text-base font-bold text-cyan-400">
                  {selected.tokenCount}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5">
                <div className="text-slate-400">Errors / Warnings</div>
                <div className="font-mono text-base font-bold text-rose-400">
                  {selected.errorCount} / {selected.warningCount}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5">
                <div className="text-slate-400">TAC Reduction</div>
                <div className="font-mono text-base font-bold text-emerald-400">
                  {selected.reductionPercentage}%
                </div>
              </div>
            </div>

            <pre className="mt-4 max-h-64 overflow-auto rounded-xl border border-slate-800 bg-[#070b14] p-3 font-mono text-xs text-slate-200">
              {selected.sourceCode}
            </pre>

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  onReloadCode(selected);
                  setSelected(null);
                }}
                className="rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2 text-xs font-semibold text-white"
              >
                Load into Editor
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clear All Confirmation Modal */}
      {confirmClear && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div
            className={`w-full max-w-md rounded-2xl border p-5 shadow-2xl ${
              isDark ? 'border-slate-700 bg-[#0d1424]' : 'border-slate-200 bg-white'
            }`}
          >
            <h3 className="text-base font-bold">Clear All Compilation History?</h3>
            <p className="mt-2 text-xs text-slate-400">
              This will permanently remove all {history.length} saved compilation snapshots from local browser storage.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearAll();
                  setConfirmClear(false);
                }}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500"
              >
                Confirm Clear
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
