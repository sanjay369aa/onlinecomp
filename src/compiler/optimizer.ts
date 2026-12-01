import {
  OptimizationResult,
  OptimizationStepLog,
  OptimizationTechnique,
  TACInstruction,
} from '../types/compiler';

export interface OptimizerOptions {
  constantFolding: boolean;
  constantPropagation: boolean;
  algebraicSimplification: boolean;
  cse: boolean;
  deadCodeElimination: boolean;
}

const DEFAULT_OPTIONS: OptimizerOptions = {
  constantFolding: true,
  constantPropagation: true,
  algebraicSimplification: true,
  cse: true,
  deadCodeElimination: true,
};

function isNumericLiteral(val: string | undefined): boolean {
  if (!val) return false;
  return /^-?\d+(\.\d+)?([eE][+-]?\d+)?[fF]?$/.test(val.trim());
}

function parseNum(val: string): number {
  return parseFloat(val.replace(/[fF]$/, ''));
}

function isIntegerLiteralStr(val: string): boolean {
  return /^-?\d+$/.test(val.trim());
}

function formatNum(num: number, bothInts: boolean): string {
  if (bothInts && Number.isFinite(num)) {
    return String(Math.trunc(num));
  }
  if (Number.isInteger(num)) {
    return String(num);
  }
  return String(Number(num.toFixed(6)));
}

function evaluateBinaryConstant(
  op: string,
  aStr: string,
  bStr: string
): string | null {
  if (!isNumericLiteral(aStr) || !isNumericLiteral(bStr)) return null;
  const a = parseNum(aStr);
  const b = parseNum(bStr);
  const bothInts = isIntegerLiteralStr(aStr) && isIntegerLiteralStr(bStr);

  switch (op) {
    case '+':
      return formatNum(a + b, bothInts);
    case '-':
      return formatNum(a - b, bothInts);
    case '*':
      return formatNum(a * b, bothInts);
    case '/':
      if (b === 0) return null;
      return bothInts ? String(Math.trunc(a / b)) : formatNum(a / b, false);
    case '%':
      if (b === 0 || !bothInts) return null;
      return String(Math.trunc(a) % Math.trunc(b));
    case '<':
      return a < b ? '1' : '0';
    case '<=':
      return a <= b ? '1' : '0';
    case '>':
      return a > b ? '1' : '0';
    case '>=':
      return a >= b ? '1' : '0';
    case '==':
      return a === b ? '1' : '0';
    case '!=':
      return a !== b ? '1' : '0';
    case '&&':
      return a !== 0 && b !== 0 ? '1' : '0';
    case '||':
      return a !== 0 || b !== 0 ? '1' : '0';
    default:
      return null;
  }
}

function evaluateUnaryConstant(op: string, aStr: string): string | null {
  if (!isNumericLiteral(aStr)) return null;
  const a = parseNum(aStr);
  const isInt = isIntegerLiteralStr(aStr);
  switch (op) {
    case '-':
      return formatNum(-a, isInt);
    case '+':
      return formatNum(a, isInt);
    case '!':
      return a === 0 ? '1' : '0';
    default:
      return null;
  }
}

function isTempVar(name: string | undefined): boolean {
  return !!name && /^t\d+$/.test(name);
}

export function optimizeTAC(
  originalInstructions: TACInstruction[],
  opts: Partial<OptimizerOptions> = {}
): OptimizationResult {
  const options: OptimizerOptions = { ...DEFAULT_OPTIONS, ...opts };

  if (originalInstructions.length === 0) {
    return {
      originalInstructions: [],
      optimizedInstructions: [],
      originalCount: 0,
      optimizedCount: 0,
      reductionPercentage: 0,
      techniquesApplied: [],
      logs: [],
      note: 'No intermediate instructions were generated to optimize.',
    };
  }

  let current: TACInstruction[] = originalInstructions.map((ins) => ({ ...ins }));
  const logs: OptimizationStepLog[] = [];
  const techniquesSet = new Set<OptimizationTechnique>();

  const recordLog = (
    technique: OptimizationTechnique,
    description: string,
    before: string,
    after: string,
    line?: number
  ) => {
    techniquesSet.add(technique);
    logs.push({ technique, description, before, after, line });
  };

  // Run iterative fixed-point optimization passes (up to 6 iterations)
  for (let iteration = 0; iteration < 6; iteration++) {
    let changed = false;

    // 1. Constant Propagation & Copy Propagation (basic-block scoped for safety)
    if (options.constantPropagation) {
      const constEnv = new Map<string, string>();
      const copyEnv = new Map<string, string>();

      const invalidateVar = (v: string) => {
        constEnv.delete(v);
        copyEnv.delete(v);
        for (const [k, target] of copyEnv.entries()) {
          if (target === v) copyEnv.delete(k);
        }
      };

      const resolveVal = (v: string | undefined): string | undefined => {
        if (!v) return v;
        if (constEnv.has(v)) return constEnv.get(v);
        if (copyEnv.has(v)) return copyEnv.get(v);
        return v;
      };

      for (let i = 0; i < current.length; i++) {
        const ins = current[i];

        // Control flow boundaries reset environment to preserve soundness across loops/branches
        if (
          ins.op === 'LABEL' ||
          ins.op === 'FUNC_BEGIN' ||
          ins.op === 'FUNC_END' ||
          ins.op === 'GOTO'
        ) {
          constEnv.clear();
          copyEnv.clear();
          continue;
        }

        if (ins.op === 'ASSIGN' && ins.result && ins.arg1) {
          const resolved = resolveVal(ins.arg1)!;
          if (resolved !== ins.arg1) {
            const before = ins.text;
            const technique: OptimizationTechnique = isNumericLiteral(resolved)
              ? 'Constant Propagation'
              : 'Copy Propagation';
            ins.arg1 = resolved;
            ins.text = `${ins.result} = ${resolved}`;
            recordLog(
              technique,
              `Replaced '${before.split('=')[1].trim()}' with known value '${resolved}'.`,
              before,
              ins.text,
              ins.sourceLine
            );
            changed = true;
          }

          invalidateVar(ins.result);
          if (isNumericLiteral(ins.arg1)) {
            constEnv.set(ins.result, ins.arg1);
          } else if (ins.arg1 !== ins.result && !ins.arg1.startsWith('"')) {
            copyEnv.set(ins.result, ins.arg1);
          }
        } else if (ins.op === 'BINARY' && ins.result && ins.arg1 && ins.arg2 && ins.operator) {
          const r1 = resolveVal(ins.arg1)!;
          const r2 = resolveVal(ins.arg2)!;
          if (r1 !== ins.arg1 || r2 !== ins.arg2) {
            const before = ins.text;
            ins.arg1 = r1;
            ins.arg2 = r2;
            ins.text = `${ins.result} = ${r1} ${ins.operator} ${r2}`;
            recordLog(
              'Constant Propagation',
              `Propagated known operand value(s) into '${ins.result}'.`,
              before,
              ins.text,
              ins.sourceLine
            );
            changed = true;
          }
          invalidateVar(ins.result);
        } else if (ins.op === 'UNARY' && ins.result && ins.arg1 && ins.operator) {
          const r1 = resolveVal(ins.arg1)!;
          if (r1 !== ins.arg1) {
            const before = ins.text;
            ins.arg1 = r1;
            ins.text = `${ins.result} = ${ins.operator}${r1}`;
            recordLog(
              'Constant Propagation',
              `Propagated known value '${r1}' into unary operation.`,
              before,
              ins.text,
              ins.sourceLine
            );
            changed = true;
          }
          invalidateVar(ins.result);
        } else if ((ins.op === 'IF_FALSE' || ins.op === 'IF_TRUE') && ins.arg1 && ins.label) {
          const r1 = resolveVal(ins.arg1)!;
          if (r1 !== ins.arg1) {
            const before = ins.text;
            ins.arg1 = r1;
            ins.text = `${ins.op} ${r1} GOTO ${ins.label}`;
            recordLog(
              'Constant Propagation',
              `Propagated condition value '${r1}'.`,
              before,
              ins.text,
              ins.sourceLine
            );
            changed = true;
          }
          constEnv.clear();
          copyEnv.clear();
        } else if (ins.op === 'PARAM' && ins.arg1) {
          const r1 = resolveVal(ins.arg1)!;
          if (r1 !== ins.arg1) {
            const before = ins.text;
            ins.arg1 = r1;
            ins.text = `PARAM ${r1}`;
            recordLog(
              'Constant Propagation',
              `Propagated parameter value '${r1}'.`,
              before,
              ins.text,
              ins.sourceLine
            );
            changed = true;
          }
        } else if (ins.op === 'RETURN' && ins.arg1) {
          const r1 = resolveVal(ins.arg1)!;
          if (r1 !== ins.arg1) {
            const before = ins.text;
            ins.arg1 = r1;
            ins.text = `RETURN ${r1}`;
            recordLog(
              'Constant Propagation',
              `Propagated return value '${r1}'.`,
              before,
              ins.text,
              ins.sourceLine
            );
            changed = true;
          }
        } else if (ins.op === 'CALL') {
          if (ins.result) invalidateVar(ins.result);
        }
      }
    }

    // 2. Constant Folding
    if (options.constantFolding) {
      for (let i = 0; i < current.length; i++) {
        const ins = current[i];
        if (ins.op === 'BINARY' && ins.result && ins.arg1 && ins.arg2 && ins.operator) {
          const folded = evaluateBinaryConstant(ins.operator, ins.arg1, ins.arg2);
          if (folded !== null) {
            const before = ins.text;
            ins.op = 'ASSIGN';
            ins.arg1 = folded;
            delete ins.operator;
            delete ins.arg2;
            ins.text = `${ins.result} = ${folded}`;
            recordLog(
              'Constant Folding',
              `Evaluated constant expression '${before.split('=')[1].trim()}' at compile time to '${folded}'.`,
              before,
              ins.text,
              ins.sourceLine
            );
            changed = true;
          }
        } else if (ins.op === 'UNARY' && ins.result && ins.arg1 && ins.operator) {
          const folded = evaluateUnaryConstant(ins.operator, ins.arg1);
          if (folded !== null) {
            const before = ins.text;
            ins.op = 'ASSIGN';
            ins.arg1 = folded;
            delete ins.operator;
            ins.text = `${ins.result} = ${folded}`;
            recordLog(
              'Constant Folding',
              `Evaluated unary constant '${before.split('=')[1].trim()}' to '${folded}'.`,
              before,
              ins.text,
              ins.sourceLine
            );
            changed = true;
          }
        }
      }
    }

    // 3. Algebraic Simplification
    if (options.algebraicSimplification) {
      for (let i = 0; i < current.length; i++) {
        const ins = current[i];
        if (ins.op === 'BINARY' && ins.result && ins.arg1 && ins.arg2 && ins.operator) {
          const a = ins.arg1;
          const b = ins.arg2;
          const op = ins.operator;
          const before = ins.text;
          let simplifiedArg: string | null = null;
          let rule = '';

          if (op === '+' && b === '0') {
            simplifiedArg = a;
            rule = 'x + 0 = x';
          } else if (op === '+' && a === '0') {
            simplifiedArg = b;
            rule = '0 + x = x';
          } else if (op === '-' && b === '0') {
            simplifiedArg = a;
            rule = 'x - 0 = x';
          } else if (op === '-' && a === b) {
            simplifiedArg = '0';
            rule = 'x - x = 0';
          } else if (op === '*' && b === '1') {
            simplifiedArg = a;
            rule = 'x * 1 = x';
          } else if (op === '*' && a === '1') {
            simplifiedArg = b;
            rule = '1 * x = x';
          } else if (op === '*' && (a === '0' || b === '0')) {
            simplifiedArg = '0';
            rule = 'x * 0 = 0';
          } else if (op === '/' && b === '1') {
            simplifiedArg = a;
            rule = 'x / 1 = x';
          } else if (op === '%' && b === '1') {
            simplifiedArg = '0';
            rule = 'x % 1 = 0';
          }

          if (simplifiedArg !== null) {
            ins.op = 'ASSIGN';
            ins.arg1 = simplifiedArg;
            delete ins.operator;
            delete ins.arg2;
            ins.text = `${ins.result} = ${simplifiedArg}`;
            recordLog(
              'Algebraic Simplification',
              `Applied algebraic identity (${rule}).`,
              before,
              ins.text,
              ins.sourceLine
            );
            changed = true;
          }
        }
      }
    }

    // 4. Common Subexpression Elimination (CSE) within basic blocks
    if (options.cse) {
      const exprTable = new Map<string, { result: string; deps: Set<string> }>();

      const invalidateExprsDependingOn = (varName: string) => {
        for (const [key, entry] of exprTable.entries()) {
          if (entry.result === varName || entry.deps.has(varName)) {
            exprTable.delete(key);
          }
        }
      };

      for (let i = 0; i < current.length; i++) {
        const ins = current[i];
        if (
          ins.op === 'LABEL' ||
          ins.op === 'FUNC_BEGIN' ||
          ins.op === 'FUNC_END' ||
          ins.op === 'GOTO' ||
          ins.op === 'IF_FALSE' ||
          ins.op === 'IF_TRUE'
        ) {
          exprTable.clear();
          continue;
        }

        if (ins.op === 'BINARY' && ins.result && ins.arg1 && ins.arg2 && ins.operator) {
          const commutative = ['+', '*', '==', '!=', '&&', '||'].includes(ins.operator);
          const [p1, p2] =
            commutative && ins.arg1 > ins.arg2
              ? [ins.arg2, ins.arg1]
              : [ins.arg1, ins.arg2];
          const key = `${ins.operator}|${p1}|${p2}`;
          const existing = exprTable.get(key);

          if (existing && existing.result !== ins.result) {
            const before = ins.text;
            ins.op = 'ASSIGN';
            ins.arg1 = existing.result;
            delete ins.operator;
            delete ins.arg2;
            ins.text = `${ins.result} = ${existing.result}`;
            recordLog(
              'Common Subexpression Elimination',
              `Reused previously computed expression result '${existing.result}'.`,
              before,
              ins.text,
              ins.sourceLine
            );
            invalidateExprsDependingOn(ins.result);
            changed = true;
          } else {
            invalidateExprsDependingOn(ins.result);
            const deps = new Set<string>();
            if (!isNumericLiteral(ins.arg1)) deps.add(ins.arg1);
            if (!isNumericLiteral(ins.arg2)) deps.add(ins.arg2);
            exprTable.set(key, { result: ins.result, deps });
          }
        } else if (ins.result) {
          invalidateExprsDependingOn(ins.result);
        }
      }
    }

    // 5. Dead Code Elimination & Self-Assignment Cleanup
    if (options.deadCodeElimination) {
      // Remove self-assignments x = x
      const afterSelf = current.filter((ins) => {
        if (ins.op === 'ASSIGN' && ins.result && ins.result === ins.arg1) {
          recordLog(
            'Dead Code Elimination',
            `Removed redundant self-assignment '${ins.text}'.`,
            ins.text,
            '(removed)',
            ins.sourceLine
          );
          changed = true;
          return false;
        }
        return true;
      });
      current = afterSelf;

      // Remove unreachable instructions directly after RETURN / GOTO before next LABEL / FUNC_END
      const reachable: TACInstruction[] = [];
      let unreachable = false;
      for (const ins of current) {
        if (ins.op === 'LABEL' || ins.op === 'FUNC_END' || ins.op === 'FUNC_BEGIN') {
          unreachable = false;
          reachable.push(ins);
          continue;
        }
        if (unreachable) {
          recordLog(
            'Dead Code Elimination',
            `Removed unreachable instruction after control-flow jump/return.`,
            ins.text,
            '(removed)',
            ins.sourceLine
          );
          changed = true;
          continue;
        }
        reachable.push(ins);
        if (ins.op === 'RETURN' || ins.op === 'GOTO') {
          unreachable = true;
        }
      }
      current = reachable;

      // Collect all read symbols and check whether program has observable outputs (RETURN/CALL)
      const hasObservableSinks = current.some(
        (ins) => ins.op === 'RETURN' || ins.op === 'CALL' || ins.op === 'PARAM'
      );

      // Compute variables read anywhere in instructions
      const usedVars = new Set<string>();
      for (const ins of current) {
        if (ins.op === 'ASSIGN' && ins.arg1) usedVars.add(ins.arg1);
        if (ins.op === 'BINARY') {
          if (ins.arg1) usedVars.add(ins.arg1);
          if (ins.arg2) usedVars.add(ins.arg2);
        }
        if (ins.op === 'UNARY' && ins.arg1) usedVars.add(ins.arg1);
        if ((ins.op === 'IF_FALSE' || ins.op === 'IF_TRUE') && ins.arg1) usedVars.add(ins.arg1);
        if (ins.op === 'PARAM' && ins.arg1) usedVars.add(ins.arg1);
        if (ins.op === 'RETURN' && ins.arg1) usedVars.add(ins.arg1);
      }

      // If there are no RETURN/CALL sinks (e.g. standalone top-level snippet `int a = 10; int b = 20; int c = a + b;`),
      // treat the final assignment of non-temporary user variables as observable so the snippet keeps its final result.
      const finalUserResults = new Set<string>();
      if (!hasObservableSinks) {
        for (const ins of current) {
          if (ins.result && !isTempVar(ins.result)) {
            finalUserResults.add(ins.result);
          }
        }
      }

      // Check if an instruction's target is overwritten later before ever being read
      // or never read at all anywhere.
      const nextCurrent: TACInstruction[] = [];
      for (let i = 0; i < current.length; i++) {
        const ins = current[i];
        const isPureDef =
          (ins.op === 'ASSIGN' || ins.op === 'BINARY' || ins.op === 'UNARY') && !!ins.result;

        if (isPureDef && ins.result) {
          const target = ins.result;
          const keepAsFinalSnippetVar = !hasObservableSinks && finalUserResults.has(target);
          // Is it read later in the same block before being overwritten, or anywhere if non-block?
          const isNeverReadAnywhere = !usedVars.has(target) && !keepAsFinalSnippetVar;

          // Also check if overwritten in the very same basic block before being read
          let overwrittenBeforeRead = false;
          for (let j = i + 1; j < current.length; j++) {
            const next = current[j];
            if (
              next.op === 'LABEL' ||
              next.op === 'FUNC_BEGIN' ||
              next.op === 'FUNC_END' ||
              next.op === 'GOTO' ||
              next.op === 'IF_FALSE' ||
              next.op === 'IF_TRUE'
            ) {
              if ((next.op === 'IF_FALSE' || next.op === 'IF_TRUE') && next.arg1 === target) {
                overwrittenBeforeRead = false;
              }
              break;
            }
            if (
              next.arg1 === target ||
              next.arg2 === target
            ) {
              overwrittenBeforeRead = false;
              break;
            }
            if (next.result === target && next.op !== 'CALL') {
              overwrittenBeforeRead = true;
              break;
            }
          }

          if (isNeverReadAnywhere || overwrittenBeforeRead) {
            recordLog(
              'Dead Code Elimination',
              isNeverReadAnywhere
                ? `Removed dead assignment to '${target}' because its value is never used.`
                : `Removed dead assignment to '${target}' because it is overwritten before being read.`,
              ins.text,
              '(removed)',
              ins.sourceLine
            );
            changed = true;
            continue;
          }
        }
        nextCurrent.push(ins);
      }
      current = nextCurrent;
    }

    if (!changed) break;
  }

  // Re-number instruction IDs cleanly
  const optimizedInstructions = current.map((ins, idx) => ({
    ...ins,
    id: idx + 1,
  }));

  const originalCount = originalInstructions.length;
  const optimizedCount = optimizedInstructions.length;
  const reductionPercentage =
    originalCount === 0
      ? 0
      : Number((((originalCount - optimizedCount) / originalCount) * 100).toFixed(2));

  return {
    originalInstructions,
    optimizedInstructions,
    originalCount,
    optimizedCount,
    reductionPercentage,
    techniquesApplied: Array.from(techniquesSet),
    logs,
    note: 'Optimization percentage measures intermediate TAC instruction-count reduction only; actual execution speed depends on target architecture and runtime workload.',
  };
}
