import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, GitBranch, MessageSquareCode } from 'lucide-react';
import { ASTTreeItem, astToTree, countASTNodes } from '../compiler/ast';
import { ProgramNode } from '../types/compiler';

interface ASTViewerProps {
  ast: ProgramNode | null;
  theme: 'dark' | 'light';
  onExplainAI?: () => void;
}

const TreeNode: React.FC<{
  item: ASTTreeItem;
  depth: number;
  isDark: boolean;
}> = ({ item, depth, isDark }) => {
  const [expanded, setExpanded] = useState(depth < 3);
  const hasChildren = item.children.length > 0;

  return (
    <div className="select-none">
      <div
        onClick={() => hasChildren && setExpanded((prev) => !prev)}
        className={`flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs transition ${
          hasChildren ? 'cursor-pointer' : ''
        } ${isDark ? 'hover:bg-slate-800/60' : 'hover:bg-slate-100'}`}
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
      >
        {hasChildren ? (
          expanded ? (
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          )
        ) : (
          <span className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-500/60 ml-1 mr-1" />
        )}
        <span className="font-mono font-semibold text-cyan-400">{item.label}</span>
        {item.detail && (
          <span
            className={`rounded px-1.5 py-0.5 font-mono text-[11px] ${
              isDark ? 'bg-slate-800 text-amber-300' : 'bg-slate-200 text-amber-700'
            }`}
          >
            {item.detail}
          </span>
        )}
        <span className="ml-auto font-mono text-[10px] text-slate-500">
          L{item.line}:{item.column}
        </span>
      </div>

      {hasChildren && expanded && (
        <div>
          {item.children.map((child) => (
            <TreeNode key={child.id} item={child} depth={depth + 1} isDark={isDark} />
          ))}
        </div>
      )}
    </div>
  );
};

export const ASTViewer: React.FC<ASTViewerProps> = ({ ast, theme, onExplainAI }) => {
  const isDark = theme === 'dark';

  const tree = useMemo(() => (ast ? astToTree(ast) : null), [ast]);
  const nodeCount = useMemo(() => countASTNodes(ast), [ast]);

  if (!tree) {
    return (
      <div
        className={`rounded-xl border p-6 text-center text-xs ${
          isDark ? 'border-slate-800 bg-slate-900/50 text-slate-400' : 'border-slate-200 bg-slate-50 text-slate-500'
        }`}
      >
        No Abstract Syntax Tree available yet. Enter valid C statements to parse.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <GitBranch className="h-4 w-4 text-cyan-400" />
          <span className="font-semibold">Abstract Syntax Tree</span>
          <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[11px] text-cyan-300">
            {nodeCount} AST nodes
          </span>
        </div>

        {onExplainAI && (
          <button
            type="button"
            onClick={onExplainAI}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-xs font-medium text-cyan-300 hover:bg-cyan-500/20"
          >
            <MessageSquareCode className="h-3.5 w-3.5" />
            AI Explain AST
          </button>
        )}
      </div>

      <div
        className={`max-h-[420px] overflow-auto rounded-xl border p-2 ${
          isDark ? 'border-slate-800 bg-[#080d17]' : 'border-slate-200 bg-slate-50'
        }`}
      >
        <TreeNode item={tree} depth={0} isDark={isDark} />
      </div>
    </div>
  );
};
