import React, { useMemo, useState } from 'react';
import { Search, Filter, AlertTriangle, MessageSquareCode } from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { LexerResult, TokenCategory } from '../types/compiler';

interface TokenTableProps {
  lexer: LexerResult;
  theme: 'dark' | 'light';
  showComments?: boolean;
  compact?: boolean;
  onExplainAI?: () => void;
}

const CATEGORY_COLORS: Record<string, string> = {
  KEYWORD: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  IDENTIFIER: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
  ASSIGNMENT_OPERATOR: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  ARITHMETIC_OPERATOR: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  RELATIONAL_OPERATOR: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  LOGICAL_OPERATOR: 'bg-pink-500/15 text-pink-300 border-pink-500/30',
  UNARY_OPERATOR: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  INTEGER_LITERAL: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  FLOAT_LITERAL: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
  STRING_LITERAL: 'bg-lime-500/15 text-lime-300 border-lime-500/30',
  CHAR_LITERAL: 'bg-green-500/15 text-green-300 border-green-500/30',
  SEPARATOR: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
  SPECIAL_SYMBOL: 'bg-slate-500/20 text-slate-300 border-slate-500/30',
  PREPROCESSOR_DIRECTIVE: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  COMMENT: 'bg-slate-700/30 text-slate-400 border-slate-600/30',
};

const CHART_PALETTE = ['#06b6d4', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899'];

export const TokenTable: React.FC<TokenTableProps> = ({
  lexer,
  theme,
  compact = false,
  onExplainAI,
}) => {
  const isDark = theme === 'dark';
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [includeComments, setIncludeComments] = useState(false);

  const sourceList = includeComments ? lexer.allTokens : lexer.tokens;

  const categories = useMemo(() => {
    const set = new Set<TokenCategory>();
    sourceList.forEach((t) => set.add(t.type));
    return Array.from(set).sort();
  }, [sourceList]);

  const filteredTokens = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sourceList.filter((tok) => {
      if (categoryFilter !== 'ALL' && tok.type !== categoryFilter) return false;
      if (!q) return true;
      return (
        tok.lexeme.toLowerCase().includes(q) ||
        tok.type.toLowerCase().includes(q) ||
        String(tok.line).includes(q)
      );
    });
  }, [sourceList, search, categoryFilter]);

  const chartData = useMemo(() => {
    return Object.entries(lexer.categoryCounts)
      .map(([name, count]) => ({
        name: name.replace('_OPERATOR', '_OP').replace('_LITERAL', '_LIT'),
        fullName: name,
        count,
      }))
      .sort((a, b) => b.count - a.count);
  }, [lexer.categoryCounts]);

  return (
    <div className="space-y-4">
      {/* Top Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div
          className={`rounded-xl border p-3 ${
            isDark ? 'border-slate-800 bg-slate-900/60' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="text-xs text-slate-400">Active Tokens</div>
          <div className="mt-1 text-xl font-bold text-cyan-400">{lexer.tokens.length}</div>
        </div>
        <div
          className={`rounded-xl border p-3 ${
            isDark ? 'border-slate-800 bg-slate-900/60' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="text-xs text-slate-400">Categories</div>
          <div className="mt-1 text-xl font-bold text-blue-400">
            {Object.keys(lexer.categoryCounts).length}
          </div>
        </div>
        <div
          className={`rounded-xl border p-3 ${
            isDark ? 'border-slate-800 bg-slate-900/60' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="text-xs text-slate-400">Comments Stripped</div>
          <div className="mt-1 text-xl font-bold text-slate-300">{lexer.commentCount}</div>
        </div>
        <div
          className={`rounded-xl border p-3 ${
            isDark ? 'border-slate-800 bg-slate-900/60' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="text-xs text-slate-400">Lexical Errors</div>
          <div
            className={`mt-1 text-xl font-bold ${
              lexer.errors.length > 0 ? 'text-rose-400' : 'text-emerald-400'
            }`}
          >
            {lexer.errors.length}
          </div>
        </div>
      </div>

      {/* Invalid Characters / Lexical Errors Banner */}
      {(lexer.invalidCharacters.length > 0 || lexer.errors.length > 0) && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
          <div className="flex items-center gap-2 font-semibold text-rose-300">
            <AlertTriangle className="h-4 w-4" />
            Lexical Errors & Invalid Characters Detected
          </div>
          <ul className="mt-2 space-y-1">
            {lexer.errors.map((err) => (
              <li key={err.id}>
                <span className="font-mono text-rose-300">
                  Line {err.line}, Col {err.column}:
                </span>{' '}
                {err.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Category Distribution Chart (hidden in ultra-compact mode if desired, shown in full) */}
      {!compact && chartData.length > 0 && (
        <div
          className={`rounded-xl border p-4 ${
            isDark ? 'border-slate-800 bg-slate-900/50' : 'border-slate-200 bg-white'
          }`}
        >
          <div className="mb-3 flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Token Category Distribution
            </h4>
            {onExplainAI && (
              <button
                type="button"
                onClick={onExplainAI}
                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-xs font-medium text-cyan-300 hover:bg-cyan-500/20"
              >
                <MessageSquareCode className="h-3.5 w-3.5" />
                AI Explain Tokens
              </button>
            )}
          </div>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 4, right: 12, left: -16, bottom: 4 }}>
                <XAxis
                  dataKey="name"
                  tick={{ fill: isDark ? '#94a3b8' : '#475569', fontSize: 10 }}
                  interval={0}
                  angle={-15}
                  textAnchor="end"
                  height={45}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: isDark ? '#94a3b8' : '#475569', fontSize: 11 }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#0f172a' : '#ffffff',
                    borderColor: isDark ? '#334155' : '#cbd5e1',
                    borderRadius: '0.75rem',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {chartData.map((_, idx) => (
                    <Cell key={idx} fill={CHART_PALETTE[idx % CHART_PALETTE.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Search & Filter Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative min-w-[180px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search lexeme, type, or line..."
            className={`w-full rounded-xl border py-1.5 pl-8 pr-3 text-xs outline-none transition focus:border-cyan-500 ${
              isDark
                ? 'border-slate-700 bg-slate-900/90 text-slate-100 placeholder:text-slate-500'
                : 'border-slate-300 bg-white text-slate-800 placeholder:text-slate-400'
            }`}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <Filter className="h-3.5 w-3.5 text-slate-400" />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter token category"
              className={`rounded-xl border px-2.5 py-1.5 text-xs outline-none focus:border-cyan-500 ${
                isDark
                  ? 'border-slate-700 bg-slate-900 text-slate-200'
                  : 'border-slate-300 bg-white text-slate-800'
              }`}
            >
              <option value="ALL">All Categories ({sourceList.length})</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat} ({lexer.categoryCounts[cat] ?? 0})
                </option>
              ))}
            </select>
          </div>

          <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-400">
            <input
              type="checkbox"
              checked={includeComments}
              onChange={(e) => setIncludeComments(e.target.checked)}
              className="rounded border-slate-600 accent-cyan-500"
            />
            Show Comments
          </label>
        </div>
      </div>

      {/* Token Table */}
      <div
        className={`overflow-hidden rounded-xl border ${
          isDark ? 'border-slate-800' : 'border-slate-200'
        }`}
      >
        <div className="max-h-[400px] overflow-auto">
          <table className="w-full text-left text-xs">
            <thead
              className={`sticky top-0 z-10 border-b text-[11px] uppercase tracking-wider ${
                isDark
                  ? 'border-slate-800 bg-slate-900 text-slate-400'
                  : 'border-slate-200 bg-slate-100 text-slate-600'
              }`}
            >
              <tr>
                <th className="px-3 py-2.5">Token #</th>
                <th className="px-3 py-2.5">Lexeme</th>
                <th className="px-3 py-2.5">Token Type</th>
                <th className="px-3 py-2.5">Line</th>
                <th className="px-3 py-2.5">Column</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/40">
              {filteredTokens.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                    No matching tokens found.
                  </td>
                </tr>
              ) : (
                filteredTokens.map((tok) => (
                  <tr
                    key={`${tok.index}-${tok.line}-${tok.column}`}
                    className={
                      isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50'
                    }
                  >
                    <td className="px-3 py-2 font-mono text-slate-400">#{tok.index}</td>
                    <td className="px-3 py-2 font-mono font-semibold text-cyan-400">
                      {tok.lexeme}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`inline-block rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                          CATEGORY_COLORS[tok.type] ||
                          'bg-slate-500/15 text-slate-300 border-slate-500/30'
                        }`}
                      >
                        {tok.type}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-mono">{tok.line}</td>
                    <td className="px-3 py-2 font-mono">{tok.column}</td>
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
