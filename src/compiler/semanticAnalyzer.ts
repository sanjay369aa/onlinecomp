import { SymbolTableManager } from './symbolTable';
import {
  ASTNode,
  CompilerDiagnostic,
  DataType,
  ExpressionNode,
  ProgramNode,
  SemanticResult,
} from '../types/compiler';

type ExprType = DataType | 'string' | 'unknown';

function formatInitExpression(expr: ExpressionNode | null): string {
  if (!expr) return 'uninitialized';
  switch (expr.kind) {
    case 'Literal':
      return expr.raw;
    case 'Identifier':
      return expr.name;
    case 'UnaryExpr':
      return expr.prefix
        ? `${expr.operator}${formatInitExpression(expr.operand)}`
        : `${formatInitExpression(expr.operand)}${expr.operator}`;
    case 'BinaryExpr':
      return `${formatInitExpression(expr.left)} ${expr.operator} ${formatInitExpression(expr.right)}`;
    case 'CallExpr':
      return `${expr.callee}(...)`;
    case 'AssignExpr':
      return `${expr.target.name} ${expr.operator} ${formatInitExpression(expr.value)}`;
  }
}

function isNumericType(t: ExprType): boolean {
  return t === 'int' || t === 'float' || t === 'double' || t === 'char';
}

function promoteNumericType(a: ExprType, b: ExprType): DataType {
  if (a === 'double' || b === 'double') return 'double';
  if (a === 'float' || b === 'float') return 'float';
  return 'int';
}

export function analyzeSemantics(program: ProgramNode | null): SemanticResult {
  if (!program) {
    return {
      symbols: [],
      errors: [],
      warnings: [],
      succeeded: false,
    };
  }

  const symTable = new SymbolTableManager();
  const errors: CompilerDiagnostic[] = [];
  const warnings: CompilerDiagnostic[] = [];

  let currentFunctionReturnType: DataType | null = null;
  let currentFunctionName: string | null = null;
  let currentFunctionHasReturn = false;
  let loopDepth = 0;

  const hasStdio = program.preprocessors.some((p) =>
    /^#\s*include\s*<\s*stdio\.h\s*>$/.test(p.directive)
  );

  const addError = (
    errorType: string,
    message: string,
    line: number,
    column: number,
    suggestion?: string
  ) => {
    errors.push({
      id: `sem-${line}-${column}-${errors.length + 1}`,
      phase: 'semantic',
      severity: 'error',
      errorType,
      message,
      line,
      column,
      suggestion,
    });
  };

  const addWarning = (
    errorType: string,
    message: string,
    line: number,
    column: number,
    suggestion?: string
  ) => {
    warnings.push({
      id: `sem-w-${line}-${column}-${warnings.length + 1}`,
      phase: 'semantic',
      severity: 'warning',
      errorType,
      message,
      line,
      column,
      suggestion,
    });
  };

  const checkAssignmentCompatibility = (
    targetType: DataType,
    valueType: ExprType,
    line: number,
    column: number,
    context: string
  ) => {
    if (valueType === 'unknown') return;

    if (valueType === 'void') {
      addError(
        'Type Mismatch',
        `Cannot ${context} a 'void' value to type '${targetType}'.`,
        line,
        column,
        'Use a function or expression that returns a compatible value.'
      );
      return;
    }

    if (valueType === 'string') {
      addError(
        'Type Mismatch',
        `Incompatible types: cannot ${context} string literal to '${targetType}'.`,
        line,
        column,
        targetType === 'char'
          ? "Use single quotes for a single char literal, e.g., 'a'."
          : `Assign a numeric value compatible with '${targetType}'.`
      );
      return;
    }

    if (targetType === 'int' && (valueType === 'float' || valueType === 'double')) {
      addWarning(
        'Implicit Narrowing Conversion',
        `Assigning '${valueType}' value to 'int' (${context}) may truncate fractional digits.`,
        line,
        column,
        'Use float/double if decimal precision is needed.'
      );
    }

    if (targetType === 'char' && (valueType === 'float' || valueType === 'double')) {
      addError(
        'Type Mismatch',
        `Cannot ${context} floating-point type '${valueType}' directly to 'char'.`,
        line,
        column,
        "Use a character literal like 'A' or an integer ASCII code."
      );
    }
  };

  const analyzeExpression = (expr: ExpressionNode): ExprType => {
    switch (expr.kind) {
      case 'Literal': {
        expr.inferredType = expr.literalType;
        return expr.literalType;
      }

      case 'Identifier': {
        const sym = symTable.lookup(expr.name);
        if (!sym) {
          addError(
            'Undeclared Variable',
            `Variable '${expr.name}' is used before being declared.`,
            expr.loc.line,
            expr.loc.column,
            `Declare '${expr.name}' before using it, e.g., int ${expr.name};`
          );
          return 'unknown';
        }
        sym.used = true;
        if (!sym.initialized && sym.kind === 'variable') {
          addWarning(
            'Uninitialized Variable',
            `Variable '${expr.name}' may be read before initialization.`,
            expr.loc.line,
            expr.loc.column,
            `Initialize '${expr.name}' at declaration, e.g., ${sym.dataType} ${expr.name} = 0;`
          );
        }
        expr.inferredType = sym.dataType;
        return sym.dataType;
      }

      case 'AssignExpr': {
        const rhsType = analyzeExpression(expr.value);
        const sym = symTable.lookup(expr.target.name);
        if (!sym) {
          addError(
            'Undeclared Variable',
            `Cannot assign to undeclared variable '${expr.target.name}'.`,
            expr.target.loc.line,
            expr.target.loc.column,
            `Declare '${expr.target.name}' first, e.g., int ${expr.target.name} = ...;`
          );
          return 'unknown';
        }
        if (sym.kind === 'function') {
          addError(
            'Invalid Assignment',
            `Cannot assign a value to function '${expr.target.name}'.`,
            expr.target.loc.line,
            expr.target.loc.column,
            'Assign only to declared variables.'
          );
          return 'unknown';
        }

        if (expr.operator !== '=' && !sym.initialized) {
          addWarning(
            'Uninitialized Variable',
            `Compound assignment '${expr.operator}' uses uninitialized variable '${expr.target.name}'.`,
            expr.target.loc.line,
            expr.target.loc.column,
            `Initialize '${expr.target.name}' before using '${expr.operator}'.`
          );
        }

        if (expr.operator === '%=' && (sym.dataType === 'float' || sym.dataType === 'double' || rhsType === 'float' || rhsType === 'double')) {
          addError(
            'Invalid Operation',
            "Modulo assignment '%=' requires integer operands, not floating-point.",
            expr.loc.line,
            expr.loc.column,
            'Use int operands with %='
          );
        }

        checkAssignmentCompatibility(
          sym.dataType,
          rhsType,
          expr.loc.line,
          expr.loc.column,
          `assign to '${sym.name}'`
        );

        sym.initialized = true;
        expr.target.inferredType = sym.dataType;
        expr.inferredType = sym.dataType;
        return sym.dataType;
      }

      case 'UnaryExpr': {
        const opType = analyzeExpression(expr.operand);
        if (expr.operator === '++' || expr.operator === '--') {
          if (expr.operand.kind !== 'Identifier') {
            addError(
              'Invalid Operation',
              `Operator '${expr.operator}' requires a variable operand.`,
              expr.loc.line,
              expr.loc.column,
              `Apply '${expr.operator}' to a variable name.`
            );
            return 'unknown';
          }
          const sym = symTable.lookup(expr.operand.name);
          if (sym) {
            sym.initialized = true;
            sym.used = true;
          }
        }
        if (opType === 'string' || opType === 'void') {
          addError(
            'Type Mismatch',
            `Unary operator '${expr.operator}' cannot be applied to type '${opType}'.`,
            expr.loc.line,
            expr.loc.column,
            'Apply unary operators only to numeric or character expressions.'
          );
          return 'unknown';
        }
        if (opType !== 'unknown') {
          expr.inferredType = opType;
        }
        return opType;
      }

      case 'BinaryExpr': {
        const leftType = analyzeExpression(expr.left);
        const rightType = analyzeExpression(expr.right);

        if (leftType === 'unknown' || rightType === 'unknown') {
          return 'unknown';
        }

        if (leftType === 'string' || rightType === 'string' || leftType === 'void' || rightType === 'void') {
          addError(
            'Incompatible Operation',
            `Operator '${expr.operator}' cannot be applied to operands of type '${leftType}' and '${rightType}'.`,
            expr.loc.line,
            expr.loc.column,
            'Ensure both operands are numeric (int, float, double, or char).'
          );
          return 'unknown';
        }

        if (expr.operator === '%') {
          if (
            leftType === 'float' ||
            leftType === 'double' ||
            rightType === 'float' ||
            rightType === 'double'
          ) {
            addError(
              'Invalid Operation',
              "Modulo operator '%' requires integer operands; floating-point operands are invalid.",
              expr.loc.line,
              expr.loc.column,
              'Use int variables or integer literals with %.'
            );
            return 'unknown';
          }
        }

        if (
          expr.operator === '/' &&
          expr.right.kind === 'Literal' &&
          typeof expr.right.value === 'number' &&
          expr.right.value === 0
        ) {
          addWarning(
            'Division by Zero',
            'Division by constant zero detected.',
            expr.right.loc.line,
            expr.right.loc.column,
            'Ensure the divisor is non-zero.'
          );
        }

        const isRelationalOrLogical = [
          '==', '!=', '<', '<=', '>', '>=', '&&', '||',
        ].includes(expr.operator);

        const resType: DataType = isRelationalOrLogical
          ? 'int'
          : promoteNumericType(leftType, rightType);
        expr.inferredType = resType;
        return resType;
      }

      case 'CallExpr': {
        if (expr.callee === 'printf') {
          if (!hasStdio) {
            addWarning(
              'Missing Header',
              "Using 'printf' without '#include <stdio.h>'.",
              expr.loc.line,
              expr.loc.column,
              'Add #include <stdio.h> at the top of your program.'
            );
          }
          if (expr.arguments.length === 0) {
            addError(
              'Invalid Function Call',
              "'printf' requires at least a format string argument.",
              expr.loc.line,
              expr.loc.column,
              'Example: printf("Value: %d\\n", x);'
            );
          } else {
            const firstType = analyzeExpression(expr.arguments[0]);
            if (firstType !== 'string' && firstType !== 'unknown') {
              addError(
                'Type Mismatch',
                "First argument to 'printf' must be a format string literal.",
                expr.arguments[0].loc.line,
                expr.arguments[0].loc.column,
                'Pass a string literal as the first argument, e.g., printf("%d", x);'
              );
            }
            for (let idx = 1; idx < expr.arguments.length; idx++) {
              analyzeExpression(expr.arguments[idx]);
            }
          }
          expr.inferredType = 'int';
          return 'int';
        }

        if (expr.callee === 'scanf') {
          addError(
            'Unsupported C Feature',
            "Interactive 'scanf' is not supported in this browser-based educational compiler.",
            expr.loc.line,
            expr.loc.column,
            'Initialize variables directly in code instead of calling scanf().'
          );
          return 'unknown';
        }

        const fnSym = symTable.lookup(expr.callee);
        if (!fnSym) {
          addError(
            'Undeclared Function',
            `Function '${expr.callee}' is called before declaration.`,
            expr.loc.line,
            expr.loc.column,
            `Define '${expr.callee}' before calling it.`
          );
          for (const arg of expr.arguments) analyzeExpression(arg);
          return 'unknown';
        }

        if (fnSym.kind !== 'function') {
          addError(
            'Invalid Call',
            `'${expr.callee}' is a variable, not a callable function.`,
            expr.loc.line,
            expr.loc.column,
            'Remove parentheses () or call a valid function name.'
          );
          return 'unknown';
        }

        fnSym.used = true;
        const expectedParams = fnSym.paramTypes ?? [];
        if (expr.arguments.length !== expectedParams.length) {
          addError(
            'Argument Count Mismatch',
            `Function '${expr.callee}' expects ${expectedParams.length} argument(s), but ${expr.arguments.length} provided.`,
            expr.loc.line,
            expr.loc.column,
            `Pass ${expectedParams.length} argument(s) to '${expr.callee}'.`
          );
        }

        expr.arguments.forEach((arg, idx) => {
          const argType = analyzeExpression(arg);
          if (idx < expectedParams.length) {
            checkAssignmentCompatibility(
              expectedParams[idx],
              argType,
              arg.loc.line,
              arg.loc.column,
              `pass argument ${idx + 1} to '${expr.callee}'`
            );
          }
        });

        expr.inferredType = fnSym.dataType;
        return fnSym.dataType;
      }
    }
  };

  const analyzeStatement = (node: ASTNode): void => {
    switch (node.kind) {
      case 'Preprocessor':
      case 'EmptyStmt':
        break;

      case 'FunctionDecl': {
        const res = symTable.declare({
          name: node.name,
          dataType: node.returnType,
          kind: 'function',
          initialValue: `fn(${node.params.map((p) => p.dataType).join(', ')})`,
          declarationLine: node.loc.line,
          declarationColumn: node.loc.column,
          initialized: true,
          paramTypes: node.params.map((p) => p.dataType),
        });

        if (!res.ok && res.existing) {
          addError(
            'Duplicate Declaration',
            `Function '${node.name}' is already declared at line ${res.existing.declarationLine}.`,
            node.loc.line,
            node.loc.column,
            `Rename or remove the duplicate definition of '${node.name}'.`
          );
        }

        const prevRetType = currentFunctionReturnType;
        const prevFnName = currentFunctionName;
        const prevHasRet = currentFunctionHasReturn;

        currentFunctionReturnType = node.returnType;
        currentFunctionName = node.name;
        currentFunctionHasReturn = false;

        symTable.enterScope(`function:${node.name}`);
        for (const param of node.params) {
          const pRes = symTable.declare({
            name: param.name,
            dataType: param.dataType,
            kind: 'parameter',
            initialValue: 'parameter',
            declarationLine: param.loc.line,
            declarationColumn: param.loc.column,
            initialized: true,
          });
          if (!pRes.ok && pRes.existing) {
            addError(
              'Duplicate Parameter',
              `Duplicate parameter '${param.name}' in function '${node.name}'.`,
              param.loc.line,
              param.loc.column,
              `Rename one of the '${param.name}' parameters.`
            );
          }
        }

        for (const stmt of node.body.statements) {
          analyzeStatement(stmt);
        }

        if (node.returnType !== 'void' && !currentFunctionHasReturn) {
          addWarning(
            'Missing Return Statement',
            `Function '${node.name}' has return type '${node.returnType}' but no return statement was found.`,
            node.loc.line,
            node.loc.column,
            `Add 'return ...;' at the end of '${node.name}'.`
          );
        }

        symTable.exitScope();
        currentFunctionReturnType = prevRetType;
        currentFunctionName = prevFnName;
        currentFunctionHasReturn = prevHasRet;
        break;
      }

      case 'Block': {
        symTable.enterScope(`block:L${node.loc.line}`);
        for (const stmt of node.statements) {
          analyzeStatement(stmt);
        }
        symTable.exitScope();
        break;
      }

      case 'VarDecl': {
        for (const decl of node.declarators) {
          let initType: ExprType | null = null;
          if (decl.initializer) {
            initType = analyzeExpression(decl.initializer);
          }

          const res = symTable.declare({
            name: decl.name,
            dataType: node.dataType,
            kind: 'variable',
            initialValue: formatInitExpression(decl.initializer),
            declarationLine: decl.loc.line,
            declarationColumn: decl.loc.column,
            initialized: decl.initializer !== null,
          });

          if (!res.ok && res.existing) {
            addError(
              'Duplicate Declaration',
              `Variable '${decl.name}' is already declared in scope '${symTable.getCurrentScopeName()}' at line ${res.existing.declarationLine}.`,
              decl.loc.line,
              decl.loc.column,
              `Remove the duplicate declaration or rename '${decl.name}'.`
            );
          } else if (initType !== null) {
            checkAssignmentCompatibility(
              node.dataType,
              initType,
              decl.loc.line,
              decl.loc.column,
              `initialize '${decl.name}'`
            );
          }
        }
        break;
      }

      case 'ReturnStmt': {
        currentFunctionHasReturn = true;
        if (!currentFunctionReturnType) {
          addError(
            'Invalid Return Statement',
            "'return' statement appears outside of any function.",
            node.loc.line,
            node.loc.column,
            "Place 'return' inside a function body such as int main() { ... }."
          );
          if (node.argument) analyzeExpression(node.argument);
          break;
        }

        if (currentFunctionReturnType === 'void') {
          if (node.argument) {
            analyzeExpression(node.argument);
            addError(
              'Incorrect Return Statement',
              `Void function '${currentFunctionName}' cannot return a value.`,
              node.loc.line,
              node.loc.column,
              "Use 'return;' without a value, or change the function return type."
            );
          }
        } else {
          if (!node.argument) {
            addError(
              'Incorrect Return Statement',
              `Non-void function '${currentFunctionName}' (returns '${currentFunctionReturnType}') must return a value.`,
              node.loc.line,
              node.loc.column,
              `Return a value of type '${currentFunctionReturnType}', e.g., return 0;`
            );
          } else {
            const retType = analyzeExpression(node.argument);
            checkAssignmentCompatibility(
              currentFunctionReturnType,
              retType,
              node.loc.line,
              node.loc.column,
              `return from '${currentFunctionName}'`
            );
          }
        }
        break;
      }

      case 'IfStmt': {
        const condType = analyzeExpression(node.condition);
        if (condType === 'string' || condType === 'void') {
          addError(
            'Invalid Condition',
            `Condition in 'if' cannot have type '${condType}'.`,
            node.condition.loc.line,
            node.condition.loc.column,
            'Use a relational or numeric expression like (a > 5).'
          );
        }
        analyzeStatement(node.consequent);
        if (node.alternate) {
          analyzeStatement(node.alternate);
        }
        break;
      }

      case 'WhileStmt': {
        const condType = analyzeExpression(node.condition);
        if (condType === 'string' || condType === 'void') {
          addError(
            'Invalid Condition',
            `Condition in 'while' cannot have type '${condType}'.`,
            node.condition.loc.line,
            node.condition.loc.column,
            'Use a relational or numeric expression.'
          );
        }
        loopDepth++;
        analyzeStatement(node.body);
        loopDepth--;
        break;
      }

      case 'DoWhileStmt': {
        loopDepth++;
        analyzeStatement(node.body);
        loopDepth--;
        const condType = analyzeExpression(node.condition);
        if (condType === 'string' || condType === 'void') {
          addError(
            'Invalid Condition',
            `Condition in 'do-while' cannot have type '${condType}'.`,
            node.condition.loc.line,
            node.condition.loc.column,
            'Use a relational or numeric expression.'
          );
        }
        break;
      }

      case 'ForStmt': {
        symTable.enterScope(`for:L${node.loc.line}`);
        if (node.init) {
          if (node.init.kind === 'VarDecl') {
            analyzeStatement(node.init);
          } else {
            analyzeExpression(node.init);
          }
        }
        if (node.condition) {
          const condType = analyzeExpression(node.condition);
          if (condType === 'string' || condType === 'void') {
            addError(
              'Invalid Condition',
              `Condition in 'for' loop cannot have type '${condType}'.`,
              node.condition.loc.line,
              node.condition.loc.column,
              'Use a relational expression like i < 10.'
            );
          }
        }
        if (node.update) {
          analyzeExpression(node.update);
        }
        loopDepth++;
        analyzeStatement(node.body);
        loopDepth--;
        symTable.exitScope();
        break;
      }

      case 'BreakStmt': {
        if (loopDepth === 0) {
          addError(
            'Invalid Break Statement',
            "'break' statement is only valid inside a loop (for, while, do-while).",
            node.loc.line,
            node.loc.column,
            "Remove 'break;' or place it inside a loop."
          );
        }
        break;
      }

      case 'ContinueStmt': {
        if (loopDepth === 0) {
          addError(
            'Invalid Continue Statement',
            "'continue' statement is only valid inside a loop (for, while, do-while).",
            node.loc.line,
            node.loc.column,
            "Remove 'continue;' or place it inside a loop."
          );
        }
        break;
      }

      case 'ExprStmt': {
        analyzeExpression(node.expression);
        break;
      }

      default:
        break;
    }
  };

  for (const node of program.body) {
    analyzeStatement(node);
  }

  // Note unused variables as informational warnings (skip main function)
  const symbols = symTable.getAllSymbols();
  for (const sym of symbols) {
    if (sym.kind === 'variable' && !sym.used) {
      addWarning(
        'Unused Variable',
        `Variable '${sym.name}' declared at line ${sym.declarationLine} is never read.`,
        sym.declarationLine,
        sym.declarationColumn,
        `Remove '${sym.name}' if unneeded or use it in an expression/output.`
      );
    }
  }

  // Ensure numeric type usage check helper isn't marked unused
  void isNumericType;

  return {
    symbols,
    errors,
    warnings,
    succeeded: errors.length === 0,
  };
}
