import { ASTNode, ProgramNode } from '../types/compiler';

export interface ASTTreeItem {
  id: string;
  label: string;
  detail?: string;
  line: number;
  column: number;
  children: ASTTreeItem[];
}

export function countASTNodes(node: ASTNode | null | undefined): number {
  if (!node) return 0;
  let count = 1;
  switch (node.kind) {
    case 'Program':
      count += node.preprocessors.length;
      for (const stmt of node.body) count += countASTNodes(stmt);
      break;
    case 'FunctionDecl':
      count += node.params.length;
      count += countASTNodes(node.body);
      break;
    case 'Block':
      for (const stmt of node.statements) count += countASTNodes(stmt);
      break;
    case 'VarDecl':
      for (const decl of node.declarators) {
        count += 1;
        if (decl.initializer) count += countASTNodes(decl.initializer);
      }
      break;
    case 'ReturnStmt':
      if (node.argument) count += countASTNodes(node.argument);
      break;
    case 'IfStmt':
      count += countASTNodes(node.condition);
      count += countASTNodes(node.consequent);
      if (node.alternate) count += countASTNodes(node.alternate);
      break;
    case 'WhileStmt':
    case 'DoWhileStmt':
      count += countASTNodes(node.condition);
      count += countASTNodes(node.body);
      break;
    case 'ForStmt':
      if (node.init) count += countASTNodes(node.init);
      if (node.condition) count += countASTNodes(node.condition);
      if (node.update) count += countASTNodes(node.update);
      count += countASTNodes(node.body);
      break;
    case 'ExprStmt':
      count += countASTNodes(node.expression);
      break;
    case 'BinaryExpr':
      count += countASTNodes(node.left) + countASTNodes(node.right);
      break;
    case 'UnaryExpr':
      count += countASTNodes(node.operand);
      break;
    case 'AssignExpr':
      count += countASTNodes(node.target) + countASTNodes(node.value);
      break;
    case 'CallExpr':
      for (const arg of node.arguments) count += countASTNodes(arg);
      break;
    default:
      break;
  }
  return count;
}

export function astToTree(program: ProgramNode): ASTTreeItem {
  let idCounter = 1;
  const nextId = () => `ast-${idCounter++}`;

  const convert = (node: ASTNode): ASTTreeItem => {
    switch (node.kind) {
      case 'Program':
        return {
          id: nextId(),
          label: 'Program',
          detail: `${node.body.length} declaration(s)/statement(s)`,
          line: node.loc.line,
          column: node.loc.column,
          children: [
            ...node.preprocessors.map((p) => convert(p)),
            ...node.body.map((b) => convert(b)),
          ],
        };
      case 'Preprocessor':
        return {
          id: nextId(),
          label: 'PreprocessorDirective',
          detail: node.directive,
          line: node.loc.line,
          column: node.loc.column,
          children: [],
        };
      case 'FunctionDecl':
        return {
          id: nextId(),
          label: `FunctionDecl (${node.returnType} ${node.name})`,
          detail: `params: ${node.params.map((p) => `${p.dataType} ${p.name}`).join(', ') || 'none'}`,
          line: node.loc.line,
          column: node.loc.column,
          children: [convert(node.body)],
        };
      case 'Block':
        return {
          id: nextId(),
          label: 'CompoundStmt { }',
          detail: `${node.statements.length} statement(s)`,
          line: node.loc.line,
          column: node.loc.column,
          children: node.statements.map((s) => convert(s)),
        };
      case 'VarDecl':
        return {
          id: nextId(),
          label: `VarDecl (${node.dataType})`,
          detail: node.declarators.map((d) => d.name).join(', '),
          line: node.loc.line,
          column: node.loc.column,
          children: node.declarators.map((d) => ({
            id: nextId(),
            label: `Declarator: ${d.name}`,
            detail: d.initializer ? 'initialized' : 'uninitialized',
            line: d.loc.line,
            column: d.loc.column,
            children: d.initializer ? [convert(d.initializer)] : [],
          })),
        };
      case 'ReturnStmt':
        return {
          id: nextId(),
          label: 'ReturnStmt',
          line: node.loc.line,
          column: node.loc.column,
          children: node.argument ? [convert(node.argument)] : [],
        };
      case 'IfStmt':
        return {
          id: nextId(),
          label: 'IfStmt',
          line: node.loc.line,
          column: node.loc.column,
          children: [
            {
              id: nextId(),
              label: 'Condition',
              line: node.condition.loc.line,
              column: node.condition.loc.column,
              children: [convert(node.condition)],
            },
            {
              id: nextId(),
              label: 'Then',
              line: node.consequent.loc.line,
              column: node.consequent.loc.column,
              children: [convert(node.consequent)],
            },
            ...(node.alternate
              ? [
                  {
                    id: nextId(),
                    label: 'Else',
                    line: node.alternate.loc.line,
                    column: node.alternate.loc.column,
                    children: [convert(node.alternate)],
                  },
                ]
              : []),
          ],
        };
      case 'WhileStmt':
        return {
          id: nextId(),
          label: 'WhileStmt',
          line: node.loc.line,
          column: node.loc.column,
          children: [
            {
              id: nextId(),
              label: 'Condition',
              line: node.condition.loc.line,
              column: node.condition.loc.column,
              children: [convert(node.condition)],
            },
            {
              id: nextId(),
              label: 'Body',
              line: node.body.loc.line,
              column: node.body.loc.column,
              children: [convert(node.body)],
            },
          ],
        };
      case 'DoWhileStmt':
        return {
          id: nextId(),
          label: 'DoWhileStmt',
          line: node.loc.line,
          column: node.loc.column,
          children: [
            convert(node.body),
            convert(node.condition),
          ],
        };
      case 'ForStmt':
        return {
          id: nextId(),
          label: 'ForStmt',
          line: node.loc.line,
          column: node.loc.column,
          children: [
            ...(node.init
              ? [{ id: nextId(), label: 'Init', line: node.init.loc.line, column: node.init.loc.column, children: [convert(node.init)] }]
              : []),
            ...(node.condition
              ? [{ id: nextId(), label: 'Condition', line: node.condition.loc.line, column: node.condition.loc.column, children: [convert(node.condition)] }]
              : []),
            ...(node.update
              ? [{ id: nextId(), label: 'Update', line: node.update.loc.line, column: node.update.loc.column, children: [convert(node.update)] }]
              : []),
            { id: nextId(), label: 'Body', line: node.body.loc.line, column: node.body.loc.column, children: [convert(node.body)] },
          ],
        };
      case 'BreakStmt':
        return { id: nextId(), label: 'BreakStmt', line: node.loc.line, column: node.loc.column, children: [] };
      case 'ContinueStmt':
        return { id: nextId(), label: 'ContinueStmt', line: node.loc.line, column: node.loc.column, children: [] };
      case 'EmptyStmt':
        return { id: nextId(), label: 'EmptyStmt (;)', line: node.loc.line, column: node.loc.column, children: [] };
      case 'ExprStmt':
        return {
          id: nextId(),
          label: 'ExprStmt',
          line: node.loc.line,
          column: node.loc.column,
          children: [convert(node.expression)],
        };
      case 'AssignExpr':
        return {
          id: nextId(),
          label: `AssignExpr (${node.operator})`,
          detail: node.inferredType ? `type: ${node.inferredType}` : undefined,
          line: node.loc.line,
          column: node.loc.column,
          children: [convert(node.target), convert(node.value)],
        };
      case 'BinaryExpr':
        return {
          id: nextId(),
          label: `BinaryExpr (${node.operator})`,
          detail: node.inferredType ? `type: ${node.inferredType}` : undefined,
          line: node.loc.line,
          column: node.loc.column,
          children: [convert(node.left), convert(node.right)],
        };
      case 'UnaryExpr':
        return {
          id: nextId(),
          label: `UnaryExpr (${node.prefix ? 'prefix ' : 'postfix '}${node.operator})`,
          detail: node.inferredType ? `type: ${node.inferredType}` : undefined,
          line: node.loc.line,
          column: node.loc.column,
          children: [convert(node.operand)],
        };
      case 'CallExpr':
        return {
          id: nextId(),
          label: `CallExpr (${node.callee})`,
          detail: `${node.arguments.length} arg(s)`,
          line: node.loc.line,
          column: node.loc.column,
          children: node.arguments.map((a) => convert(a)),
        };
      case 'Identifier':
        return {
          id: nextId(),
          label: `Identifier (${node.name})`,
          detail: node.inferredType ? `type: ${node.inferredType}` : undefined,
          line: node.loc.line,
          column: node.loc.column,
          children: [],
        };
      case 'Literal':
        return {
          id: nextId(),
          label: `Literal (${node.literalType})`,
          detail: node.raw,
          line: node.loc.line,
          column: node.loc.column,
          children: [],
        };
    }
  };

  return convert(program);
}
