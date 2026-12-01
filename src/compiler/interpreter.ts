import {
  ASTNode,
  CompilerDiagnostic,
  DataType,
  ExecutionResult,
  ExecutionStep,
  ExpressionNode,
  FunctionDeclNode,
  ProgramNode,
} from '../types/compiler';

interface RuntimeVal {
  type: DataType | 'string';
  value: number | string;
}

class ReturnSignal {
  public value: RuntimeVal | null;
  constructor(value: RuntimeVal | null) {
    this.value = value;
  }
}

class BreakSignal {}
class ContinueSignal {}

class RuntimeErrorSignal extends Error {
  public diagnostic: CompilerDiagnostic;
  constructor(diagnostic: CompilerDiagnostic) {
    super(diagnostic.message);
    this.diagnostic = diagnostic;
  }
}

function coerceForType(val: RuntimeVal, targetType: DataType): RuntimeVal {
  if (targetType === 'int') {
    const num =
      typeof val.value === 'number'
        ? Math.trunc(val.value)
        : val.type === 'char' && typeof val.value === 'string'
        ? val.value.charCodeAt(0)
        : 0;
    return { type: 'int', value: num };
  }
  if (targetType === 'float' || targetType === 'double') {
    const num =
      typeof val.value === 'number'
        ? val.value
        : val.type === 'char' && typeof val.value === 'string'
        ? val.value.charCodeAt(0)
        : 0;
    return { type: targetType, value: num };
  }
  if (targetType === 'char') {
    if (typeof val.value === 'string') {
      return { type: 'char', value: val.value.charAt(0) || '\0' };
    }
    return { type: 'char', value: String.fromCharCode(Math.trunc(val.value) & 0xff) };
  }
  return val;
}

function toNumber(val: RuntimeVal): number {
  if (typeof val.value === 'number') return val.value;
  if (val.type === 'char') return val.value.charCodeAt(0) || 0;
  return 0;
}

function formatPrintfString(fmt: string, args: RuntimeVal[]): string {
  // Unescape \n, \t, \\, \"
  let unescaped = '';
  for (let i = 0; i < fmt.length; i++) {
    if (fmt[i] === '\\' && i + 1 < fmt.length) {
      const next = fmt[i + 1];
      if (next === 'n') {
        unescaped += '\n';
        i++;
        continue;
      }
      if (next === 't') {
        unescaped += '\t';
        i++;
        continue;
      }
      if (next === '\\') {
        unescaped += '\\';
        i++;
        continue;
      }
      if (next === '"') {
        unescaped += '"';
        i++;
        continue;
      }
    }
    unescaped += fmt[i];
  }

  let argIdx = 0;
  return unescaped.replace(/%(\.\d+)?([dfsic%])/g, (match, precision, spec) => {
    if (spec === '%') return '%';
    const arg = args[argIdx++];
    if (!arg) return match;
    if (spec === 'd' || spec === 'i') {
      return String(Math.trunc(toNumber(arg)));
    }
    if (spec === 'f') {
      const p = precision ? parseInt(precision.slice(1), 10) : 6;
      return toNumber(arg).toFixed(p);
    }
    if (spec === 'c') {
      return typeof arg.value === 'string'
        ? arg.value.charAt(0)
        : String.fromCharCode(Math.trunc(arg.value));
    }
    if (spec === 's') {
      return String(arg.value);
    }
    return String(arg.value);
  });
}

export function executeProgram(
  program: ProgramNode | null,
  maxSteps = 10000
): ExecutionResult {
  const startTime = performance.now();
  const outputBuffer: string[] = [];
  const warnings: string[] = [];
  const trace: ExecutionStep[] = [];

  if (!program) {
    return {
      succeeded: false,
      output: [],
      returnValue: null,
      stepsExecuted: 0,
      finalVariables: {},
      error: {
        id: 'rt-no-ast',
        phase: 'runtime',
        severity: 'error',
        errorType: 'Execution Blocked',
        message: 'Cannot execute program because parsing did not produce a valid AST.',
        line: 1,
        column: 1,
        suggestion: 'Fix syntax and semantic errors before running.',
      },
      warnings,
      trace,
      durationMs: 0,
    };
  }

  const functions = new Map<string, FunctionDeclNode>();
  const globalScope = new Map<string, RuntimeVal>();
  const scopeStack: Map<string, RuntimeVal>[] = [globalScope];
  let stepsExecuted = 0;
  let lastMainVariables: Record<string, { type: DataType; value: number | string }> = {};

  const lookupVar = (name: string): RuntimeVal | undefined => {
    for (let i = scopeStack.length - 1; i >= 0; i--) {
      const found = scopeStack[i].get(name);
      if (found) return found;
    }
    return undefined;
  };

  const setVar = (name: string, val: RuntimeVal): boolean => {
    for (let i = scopeStack.length - 1; i >= 0; i--) {
      const existing = scopeStack[i].get(name);
      if (existing) {
        scopeStack[i].set(name, coerceForType(val, existing.type as DataType));
        return true;
      }
    }
    return false;
  };

  const snapshotVars = (): Record<string, string | number> => {
    const snap: Record<string, string | number> = {};
    for (const frame of scopeStack) {
      for (const [k, v] of frame.entries()) {
        snap[k] = v.value;
      }
    }
    return snap;
  };

  const snapshotTypedVars = (): Record<string, { type: DataType; value: number | string }> => {
    const snap: Record<string, { type: DataType; value: number | string }> = {};
    for (const frame of scopeStack) {
      for (const [k, v] of frame.entries()) {
        if (v.type !== 'string') {
          snap[k] = { type: v.type, value: v.value };
        }
      }
    }
    return snap;
  };

  const stepTick = (line: number, column: number, label: string) => {
    stepsExecuted++;
    if (stepsExecuted > maxSteps) {
      throw new RuntimeErrorSignal({
        id: `rt-limit-${line}`,
        phase: 'runtime',
        severity: 'error',
        errorType: 'Execution Limit Exceeded',
        message: `Execution stopped after ${maxSteps} steps to prevent an infinite loop.`,
        line,
        column,
        suggestion: 'Check loop termination conditions (for, while, do-while).',
      });
    }
    if (trace.length < 150) {
      trace.push({
        step: stepsExecuted,
        line,
        statement: label,
        variables: snapshotVars(),
      });
    }
  };

  const evalExpr = (expr: ExpressionNode): RuntimeVal => {
    switch (expr.kind) {
      case 'Literal':
        return {
          type: expr.literalType,
          value: expr.value,
        };

      case 'Identifier': {
        const v = lookupVar(expr.name);
        if (!v) {
          throw new RuntimeErrorSignal({
            id: `rt-undef-${expr.loc.line}`,
            phase: 'runtime',
            severity: 'error',
            errorType: 'Undefined Variable',
            message: `Variable '${expr.name}' is undefined at runtime.`,
            line: expr.loc.line,
            column: expr.loc.column,
          });
        }
        return v;
      }

      case 'UnaryExpr': {
        if (expr.operator === '++' || expr.operator === '--') {
          if (expr.operand.kind !== 'Identifier') {
            throw new RuntimeErrorSignal({
              id: `rt-lval-${expr.loc.line}`,
              phase: 'runtime',
              severity: 'error',
              errorType: 'Invalid L-Value',
              message: `Operator '${expr.operator}' requires a variable.`,
              line: expr.loc.line,
              column: expr.loc.column,
            });
          }
          const cur = lookupVar(expr.operand.name);
          if (!cur) {
            throw new RuntimeErrorSignal({
              id: `rt-undef-${expr.loc.line}`,
              phase: 'runtime',
              severity: 'error',
              errorType: 'Undefined Variable',
              message: `Variable '${expr.operand.name}' is undefined.`,
              line: expr.loc.line,
              column: expr.loc.column,
            });
          }
          const oldNum = toNumber(cur);
          const nextNum = expr.operator === '++' ? oldNum + 1 : oldNum - 1;
          setVar(expr.operand.name, { type: cur.type, value: nextNum });
          return {
            type: cur.type,
            value: expr.prefix ? nextNum : oldNum,
          };
        }

        const inner = evalExpr(expr.operand);
        const num = toNumber(inner);
        if (expr.operator === '-') return { type: inner.type, value: -num };
        if (expr.operator === '+') return { type: inner.type, value: +num };
        if (expr.operator === '!') return { type: 'int', value: num === 0 ? 1 : 0 };
        return inner;
      }

      case 'BinaryExpr': {
        if (expr.operator === '&&') {
          const left = evalExpr(expr.left);
          if (toNumber(left) === 0) return { type: 'int', value: 0 };
          const right = evalExpr(expr.right);
          return { type: 'int', value: toNumber(right) !== 0 ? 1 : 0 };
        }
        if (expr.operator === '||') {
          const left = evalExpr(expr.left);
          if (toNumber(left) !== 0) return { type: 'int', value: 1 };
          const right = evalExpr(expr.right);
          return { type: 'int', value: toNumber(right) !== 0 ? 1 : 0 };
        }

        const lVal = evalExpr(expr.left);
        const rVal = evalExpr(expr.right);
        const a = toNumber(lVal);
        const b = toNumber(rVal);
        const isFloat =
          lVal.type === 'float' ||
          lVal.type === 'double' ||
          rVal.type === 'float' ||
          rVal.type === 'double';
        const resType: DataType =
          lVal.type === 'double' || rVal.type === 'double'
            ? 'double'
            : isFloat
            ? 'float'
            : 'int';

        switch (expr.operator) {
          case '+':
            return { type: resType, value: a + b };
          case '-':
            return { type: resType, value: a - b };
          case '*':
            return { type: resType, value: a * b };
          case '/':
            if (b === 0) {
              throw new RuntimeErrorSignal({
                id: `rt-div0-${expr.loc.line}`,
                phase: 'runtime',
                severity: 'error',
                errorType: 'Division by Zero',
                message: 'Runtime division by zero encountered.',
                line: expr.loc.line,
                column: expr.loc.column,
                suggestion: 'Ensure the divisor evaluates to a non-zero value.',
              });
            }
            return { type: resType, value: isFloat ? a / b : Math.trunc(a / b) };
          case '%':
            if (b === 0) {
              throw new RuntimeErrorSignal({
                id: `rt-mod0-${expr.loc.line}`,
                phase: 'runtime',
                severity: 'error',
                errorType: 'Modulo by Zero',
                message: 'Runtime modulo by zero encountered.',
                line: expr.loc.line,
                column: expr.loc.column,
              });
            }
            return { type: 'int', value: Math.trunc(a) % Math.trunc(b) };
          case '<':
            return { type: 'int', value: a < b ? 1 : 0 };
          case '<=':
            return { type: 'int', value: a <= b ? 1 : 0 };
          case '>':
            return { type: 'int', value: a > b ? 1 : 0 };
          case '>=':
            return { type: 'int', value: a >= b ? 1 : 0 };
          case '==':
            return { type: 'int', value: a === b ? 1 : 0 };
          case '!=':
            return { type: 'int', value: a !== b ? 1 : 0 };
          default:
            return { type: 'int', value: 0 };
        }
      }

      case 'AssignExpr': {
        const rhs = evalExpr(expr.value);
        if (expr.operator === '=') {
          setVar(expr.target.name, rhs);
          return lookupVar(expr.target.name) ?? rhs;
        }
        const cur = lookupVar(expr.target.name);
        if (!cur) {
          throw new RuntimeErrorSignal({
            id: `rt-undef-${expr.loc.line}`,
            phase: 'runtime',
            severity: 'error',
            errorType: 'Undefined Variable',
            message: `Variable '${expr.target.name}' is undefined.`,
            line: expr.loc.line,
            column: expr.loc.column,
          });
        }
        const a = toNumber(cur);
        const b = toNumber(rhs);
        let nextVal = a;
        if (expr.operator === '+=') nextVal = a + b;
        else if (expr.operator === '-=') nextVal = a - b;
        else if (expr.operator === '*=') nextVal = a * b;
        else if (expr.operator === '/=') {
          if (b === 0) {
            throw new RuntimeErrorSignal({
              id: `rt-div0-${expr.loc.line}`,
              phase: 'runtime',
              severity: 'error',
              errorType: 'Division by Zero',
              message: 'Division by zero in /= assignment.',
              line: expr.loc.line,
              column: expr.loc.column,
            });
          }
          nextVal = cur.type === 'int' ? Math.trunc(a / b) : a / b;
        } else if (expr.operator === '%=') {
          if (b === 0) {
            throw new RuntimeErrorSignal({
              id: `rt-mod0-${expr.loc.line}`,
              phase: 'runtime',
              severity: 'error',
              errorType: 'Modulo by Zero',
              message: 'Modulo by zero in %= assignment.',
              line: expr.loc.line,
              column: expr.loc.column,
            });
          }
          nextVal = Math.trunc(a) % Math.trunc(b);
        }
        setVar(expr.target.name, { type: cur.type, value: nextVal });
        return lookupVar(expr.target.name) ?? { type: cur.type, value: nextVal };
      }

      case 'CallExpr': {
        if (expr.callee === 'printf') {
          const evaluatedArgs = expr.arguments.map((a) => evalExpr(a));
          const fmt = String(evaluatedArgs[0]?.value ?? '');
          const formatted = formatPrintfString(fmt, evaluatedArgs.slice(1));
          outputBuffer.push(formatted);
          return { type: 'int', value: formatted.length };
        }

        const fn = functions.get(expr.callee);
        if (!fn) {
          throw new RuntimeErrorSignal({
            id: `rt-fn-${expr.loc.line}`,
            phase: 'runtime',
            severity: 'error',
            errorType: 'Unsupported Function',
            message: `Function '${expr.callee}' is not defined in the program.`,
            line: expr.loc.line,
            column: expr.loc.column,
          });
        }

        const argValues = expr.arguments.map((a) => evalExpr(a));
        const fnScope = new Map<string, RuntimeVal>();
        fn.params.forEach((p, idx) => {
          const val = argValues[idx] ?? { type: p.dataType, value: 0 };
          fnScope.set(p.name, coerceForType(val, p.dataType));
        });

        scopeStack.push(fnScope);
        try {
          execBlock(fn.body.statements);
        } catch (sig) {
          if (sig instanceof ReturnSignal) {
            scopeStack.pop();
            return sig.value ?? { type: fn.returnType, value: 0 };
          }
          scopeStack.pop();
          throw sig;
        }
        scopeStack.pop();
        return { type: fn.returnType, value: 0 };
      }
    }
  };

  const execBlock = (stmts: ASTNode[]): void => {
    for (const stmt of stmts) {
      execStmt(stmt);
    }
  };

  const execStmt = (node: ASTNode): void => {
    switch (node.kind) {
      case 'Preprocessor':
      case 'EmptyStmt':
      case 'FunctionDecl':
        break;

      case 'Block': {
        scopeStack.push(new Map());
        try {
          execBlock(node.statements);
        } finally {
          if (scopeStack.length === 2) {
            lastMainVariables = snapshotTypedVars();
          }
          scopeStack.pop();
        }
        break;
      }

      case 'VarDecl': {
        const frame = scopeStack[scopeStack.length - 1];
        for (const decl of node.declarators) {
          const val = decl.initializer
            ? coerceForType(evalExpr(decl.initializer), node.dataType)
            : { type: node.dataType, value: node.dataType === 'char' ? '\0' : 0 };
          frame.set(decl.name, val);
          stepTick(decl.loc.line, decl.loc.column, `${node.dataType} ${decl.name} = ${val.value}`);
        }
        break;
      }

      case 'ExprStmt': {
        const val = evalExpr(node.expression);
        stepTick(node.loc.line, node.loc.column, `expr -> ${val.value}`);
        break;
      }

      case 'ReturnStmt': {
        const val = node.argument ? evalExpr(node.argument) : null;
        stepTick(node.loc.line, node.loc.column, `return ${val ? val.value : ''}`);
        lastMainVariables = snapshotTypedVars();
        throw new ReturnSignal(val);
      }

      case 'IfStmt': {
        const cond = evalExpr(node.condition);
        stepTick(node.loc.line, node.loc.column, `if (${toNumber(cond) !== 0})`);
        if (toNumber(cond) !== 0) {
          execStmt(node.consequent);
        } else if (node.alternate) {
          execStmt(node.alternate);
        }
        break;
      }

      case 'WhileStmt': {
        while (true) {
          const cond = evalExpr(node.condition);
          stepTick(node.loc.line, node.loc.column, `while (${toNumber(cond) !== 0})`);
          if (toNumber(cond) === 0) break;
          try {
            execStmt(node.body);
          } catch (sig) {
            if (sig instanceof BreakSignal) break;
            if (sig instanceof ContinueSignal) continue;
            throw sig;
          }
        }
        break;
      }

      case 'DoWhileStmt': {
        do {
          try {
            execStmt(node.body);
          } catch (sig) {
            if (sig instanceof BreakSignal) break;
            if (sig instanceof ContinueSignal) {
              // proceed to condition check
            } else {
              throw sig;
            }
          }
          const cond = evalExpr(node.condition);
          stepTick(node.condition.loc.line, node.condition.loc.column, `do-while (${toNumber(cond) !== 0})`);
          if (toNumber(cond) === 0) break;
        } while (true);
        break;
      }

      case 'ForStmt': {
        scopeStack.push(new Map());
        try {
          if (node.init) {
            if (node.init.kind === 'VarDecl') {
              execStmt(node.init);
            } else {
              evalExpr(node.init);
            }
          }
          while (true) {
            if (node.condition) {
              const cond = evalExpr(node.condition);
              stepTick(node.loc.line, node.loc.column, `for-cond (${toNumber(cond) !== 0})`);
              if (toNumber(cond) === 0) break;
            } else {
              stepTick(node.loc.line, node.loc.column, 'for-cond (true)');
            }
            try {
              execStmt(node.body);
            } catch (sig) {
              if (sig instanceof BreakSignal) break;
              if (!(sig instanceof ContinueSignal)) throw sig;
            }
            if (node.update) {
              evalExpr(node.update);
              stepTick(node.update.loc.line, node.update.loc.column, 'for-update');
            }
          }
        } finally {
          scopeStack.pop();
        }
        break;
      }

      case 'BreakStmt':
        throw new BreakSignal();

      case 'ContinueStmt':
        throw new ContinueSignal();
    }
  };

  try {
    // Register functions and run top-level VarDecls/statements
    const topLevelExec: ASTNode[] = [];
    for (const item of program.body) {
      if (item.kind === 'FunctionDecl') {
        functions.set(item.name, item);
      } else {
        topLevelExec.push(item);
      }
    }

    for (const stmt of topLevelExec) {
      execStmt(stmt);
    }

    let returnValue: number | string | null = null;
    const mainFn = functions.get('main');

    if (mainFn) {
      const mainScope = new Map<string, RuntimeVal>();
      scopeStack.push(mainScope);
      try {
        execBlock(mainFn.body.statements);
        lastMainVariables = snapshotTypedVars();
      } catch (sig) {
        if (sig instanceof ReturnSignal) {
          returnValue = sig.value ? sig.value.value : 0;
        } else {
          throw sig;
        }
      } finally {
        if (Object.keys(lastMainVariables).length === 0) {
          lastMainVariables = snapshotTypedVars();
        }
        scopeStack.pop();
      }
    } else {
      lastMainVariables = snapshotTypedVars();
      if (topLevelExec.length === 0) {
        warnings.push('No executable statements or main() function found.');
      }
    }

    const joined = outputBuffer.join('');
    const lines = joined.length > 0 ? joined.split('\n') : [];
    // Remove trailing empty line caused by ending \n
    if (lines.length > 1 && lines[lines.length - 1] === '') {
      lines.pop();
    }

    return {
      succeeded: true,
      output: lines,
      returnValue,
      stepsExecuted,
      finalVariables: lastMainVariables,
      error: null,
      warnings,
      trace,
      durationMs: Number((performance.now() - startTime).toFixed(2)),
    };
  } catch (err) {
    if (err instanceof RuntimeErrorSignal) {
      return {
        succeeded: false,
        output: outputBuffer.join('').split('\n').filter(Boolean),
        returnValue: null,
        stepsExecuted,
        finalVariables: lastMainVariables,
        error: err.diagnostic,
        warnings,
        trace,
        durationMs: Number((performance.now() - startTime).toFixed(2)),
      };
    }

    return {
      succeeded: false,
      output: [],
      returnValue: null,
      stepsExecuted,
      finalVariables: lastMainVariables,
      error: {
        id: 'rt-unexpected',
        phase: 'runtime',
        severity: 'error',
        errorType: 'Runtime Error',
        message: err instanceof Error ? err.message : 'Unexpected interpreter error.',
        line: 1,
        column: 1,
      },
      warnings,
      trace,
      durationMs: Number((performance.now() - startTime).toFixed(2)),
    };
  }
}
