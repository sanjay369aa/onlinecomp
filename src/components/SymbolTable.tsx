import React from 'react';
import { ShieldAlert, ShieldCheck, Layers } from 'lucide-react';
import { SemanticResult } from '../types/compiler';

interface SymbolTableProps {
  semantic: SemanticResult;
  theme: 'dark' | 'light';
}

export const SymbolTable: React.FC<SymbolTableProps> = ({ semantic, theme }) => {
  const isDark = theme === 'dark';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <Layers className="h-4 w-4 text-cyan-400" />
          <span className="font-semibold">Scoped Symbol Table</span>
          <span className="rounded-full border border-blue-500/30 bg-blue-500/10 px-2 py-0.5 font-mono text-[11px] text-blue-300">
            {semantic.symbols.length} symbol(s)
          </span>
        </div>

        <div className="flex items-center gap-2 text-xs">
          {semantic.errors.length === 0 ? (
            <span className="inline-flex items-center gap-1 text-emerald-400">
              <ShieldCheck className="h-4 w-4" />
              Semantics Verified
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-rose-400">
              <ShieldAlert className="h-4 w-4" />
              {semantic.errors.length} Semantic Error(s)
            </span>
          )}
        </div>
      </div>

      <div
        className={`overflow-hidden rounded-xl border ${
          isDark ? 'border-slate-800' : 'border-slate-200'
        }`}
      >
        <div className="max-h-[360px] overflow-auto">
          <table className="w-full text-left text-xs">
            <thead
              className={`sticky top-0 border-b text-[11px] uppercase tracking-wider ${
                isDark
                  ? 'border-slate-800 bg-slate-900 text-slate-400'
                  : 'border-slate-200 bg-slate-100 text-slate-600'
              }`}
            >
              <tr>
                <th className="px-3 py-2.5">Variable Name</th>
                <th className="px-3 py-2.5">Data Type</th>
                <th className="px-3 py-2.5">Scope</th>
                <th className="px-3 py-2.5">Initial Value</th>
                <th className="px-3 py-2.5">Declaration Line</th>
                <th className="px-3 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/40">
              {semantic.symbols.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    No symbols declared yet.
                  </td>
                </tr>
              ) : (
                semantic.symbols.map((sym) => (
                  <tr
                    key={sym.id}
                    className={isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50'}
                  >
                    <td className="px-3 py-2 font-mono font-semibold text-cyan-400">
                      {sym.name}
                      {sym.kind === 'function' ? '()' : ''}
                    </td>
                    <td className="px-3 py-2">
                      <span className="rounded-md border border-blue-500/30 bg-blue-500/10 px-2 py-0.5 font-mono text-[11px] text-blue-300">
                        {sym.dataType}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-300">{sym.scope}</td>
                    <td className="px-3 py-2 font-mono text-amber-300">{sym.initialValue}</td>
                    <td className="px-3 py-2 font-mono">Line {sym.declarationLine}</td>
                    <td className="px-3 py-2">
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                          sym.used
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-slate-700/40 text-slate-400'
                        }`}
                      >
                        {sym.kind === 'function'
                          ? 'Function'
                          : sym.used
                          ? 'Used'
                          : 'Unused'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
