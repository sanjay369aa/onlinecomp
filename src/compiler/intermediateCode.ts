import {
  ASTNode,
  CompilerDiagnostic,
  ExpressionNode,
  ProgramNode,
  TACInstruction,
  TACResult,
} from '../types/compiler';

export function generateTAC(program: ProgramNode | null): TACResult {
  if (!program) {
    return {
      instructions: [],
      tempCount: 0,
      labelCount: 0,
      errors: [],
    };
  }

  const instructions: TACInstruction[] = [];
  const errors: CompilerDiagnostic[] = [];
  let tempCounter = 0;
  let labelCounter = 0;
  let instrId = 1;

  const loopStack: { breakLabel: string; continueLabel: string }[] = [];

  const newTemp = () => `t${++tempCounter}`;
  const newLabel = () => `L${++labelCounter}`;

  const emit = (
    instr: Omit<TACInstruction, 'id'>
  ): TACInstruction => {
    const full: TACInstruction = {
      id: instrId++,
      ...instr,
    };
    instructions.push(full);
    return full;
  };

  const genExpr = (expr: ExpressionNode): string => {
    switch (expr.kind) {
      case 'Literal':
        return expr.raw;

      case 'Identifier':
        return expr.name;

      case 'BinaryExpr': {
        const left = genExpr(expr.left);
        const right = genExpr(expr.right);
        const temp = newTemp();
        emit({
          op: 'BINARY',
          result: temp,
          arg1: left,
          operator: expr.operator,
          arg2: right,
          text: `${temp} = ${left} ${expr.operator} ${right}`,
          sourceLine: expr.loc.line,
        });
        return temp;
      }

      case 'UnaryExpr': {
        if (expr.operator === '++' || expr.operator === '--') {
          const targetName =
            expr.operand.kind === 'Identifier' ? expr.operand.name : genExpr(expr.operand);
          const arithOp = expr.operator === '++' ? '+' : '-';
          if (expr.prefix) {
            const temp = newTemp();
            emit({
              op: 'BINARY',
              result: temp,
              arg1: targetName,
              operator: arithOp,
              arg2: '1',
              text: `${temp} = ${targetName} ${arithOp} 1`,
              sourceLine: expr.loc.line,
            });
            emit({
              op: 'ASSIGN',
              result: targetName,
              arg1: temp,
              text: `${targetName} = ${temp}`,
              sourceLine: expr.loc.line,
            });
            return targetName;
          } else {
            // Postfix: preserve original value if used in expression, then update
            const oldVal = newTemp();
            emit({
              op: 'ASSIGN',
              result: oldVal,
              arg1: targetName,
              text: `${oldVal} = ${targetName}`,
              sourceLine: expr.loc.line,
            });
            const nextVal = newTemp();
            emit({
              op: 'BINARY',
              result: nextVal,
              arg1: targetName,
              operator: arithOp,
              arg2: '1',
              text: `${nextVal} = ${targetName} ${arithOp} 1`,
              sourceLine: expr.loc.line,
            });
            emit({
              op: 'ASSIGN',
              result: targetName,
              arg1: nextVal,
              text: `${targetName} = ${nextVal}`,
              sourceLine: expr.loc.line,
            });
            return oldVal;
          }
        }

        const operand = genExpr(expr.operand);
        if (expr.operator === '+') {
          return operand;
        }
        const temp = newTemp();
        emit({
          op: 'UNARY',
          result: temp,
          operator: expr.operator,
          arg1: operand,
          text: `${temp} = ${expr.operator}${operand}`,
          sourceLine: expr.loc.line,
        });
        return temp;
      }

      case 'AssignExpr': {
        const rhs = genExpr(expr.value);
        if (expr.operator === '=') {
          emit({
            op: 'ASSIGN',
            result: expr.target.name,
            arg1: rhs,
            text: `${expr.target.name} = ${rhs}`,
            sourceLine: expr.loc.line,
          });
          return expr.target.name;
        }
        const baseOp = expr.operator[0]; // '+', '-', '*', '/', '%'
        const temp = newTemp();
        emit({
          op: 'BINARY',
          result: temp,
          arg1: expr.target.name,
          operator: baseOp,
          arg2: rhs,
          text: `${temp} = ${expr.target.name} ${baseOp} ${rhs}`,
          sourceLine: expr.loc.line,
        });
        emit({
          op: 'ASSIGN',
          result: expr.target.name,
          arg1: temp,
          text: `${expr.target.name} = ${temp}`,
          sourceLine: expr.loc.line,
        });
        return expr.target.name;
      }

      case 'CallExpr': {
        const argResults = expr.arguments.map((arg) => genExpr(arg));
        for (const argVal of argResults) {
          emit({
            op: 'PARAM',
            arg1: argVal,
            text: `PARAM ${argVal}`,
            sourceLine: expr.loc.line,
          });
        }
        const temp = newTemp();
        emit({
          op: 'CALL',
          result: temp,
          arg1: expr.callee,
          arg2: String(argResults.length),
          text: `${temp} = CALL ${expr.callee}, ${argResults.length}`,
          sourceLine: expr.loc.line,
        });
        return temp;
      }
    }
  };

  const genStmt = (node: ASTNode): void => {
    switch (node.kind) {
      case 'Preprocessor':
      case 'EmptyStmt':
        break;

      case 'FunctionDecl': {
        emit({
          op: 'FUNC_BEGIN',
          arg1: node.name,
          text: `FUNC_BEGIN ${node.name}`,
          sourceLine: node.loc.line,
        });
        for (const stmt of node.body.statements) {
          genStmt(stmt);
        }
        emit({
          op: 'FUNC_END',
          arg1: node.name,
          text: `FUNC_END ${node.name}`,
          sourceLine: node.loc.line,
        });
        break;
      }

      case 'Block': {
        for (const stmt of node.statements) {
          genStmt(stmt);
        }
        break;
      }

      case 'VarDecl': {
        for (const decl of node.declarators) {
          if (decl.initializer) {
            const val = genExpr(decl.initializer);
            emit({
              op: 'ASSIGN',
              result: decl.name,
              arg1: val,
              text: `${decl.name} = ${val}`,
              sourceLine: decl.loc.line,
            });
          }
        }
        break;
      }

      case 'ExprStmt': {
        // For standalone postfix i++ or i-- statements, don't emit an unused old-value temp!
        if (
          node.expression.kind === 'UnaryExpr' &&
          !node.expression.prefix &&
          (node.expression.operator === '++' || node.expression.operator === '--') &&
          node.expression.operand.kind === 'Identifier'
        ) {
          const targetName = node.expression.operand.name;
          const arithOp = node.expression.operator === '++' ? '+' : '-';
          const temp = newTemp();
          emit({
            op: 'BINARY',
            result: temp,
            arg1: targetName,
            operator: arithOp,
            arg2: '1',
            text: `${temp} = ${targetName} ${arithOp} 1`,
            sourceLine: node.loc.line,
          });
          emit({
            op: 'ASSIGN',
            result: targetName,
            arg1: temp,
            text: `${targetName} = ${temp}`,
            sourceLine: node.loc.line,
          });
        } else if (node.expression.kind === 'CallExpr') {
          const argResults = node.expression.arguments.map((arg) => genExpr(arg));
          for (const argVal of argResults) {
            emit({
              op: 'PARAM',
              arg1: argVal,
              text: `PARAM ${argVal}`,
              sourceLine: node.loc.line,
            });
          }
          emit({
            op: 'CALL',
            arg1: node.expression.callee,
            arg2: String(argResults.length),
            text: `CALL ${node.expression.callee}, ${argResults.length}`,
            sourceLine: node.loc.line,
          });
        } else {
          genExpr(node.expression);
        }
        break;
      }

      case 'ReturnStmt': {
        if (node.argument) {
          const val = genExpr(node.argument);
          emit({
            op: 'RETURN',
            arg1: val,
            text: `RETURN ${val}`,
            sourceLine: node.loc.line,
          });
        } else {
          emit({
            op: 'RETURN',
            text: 'RETURN',
            sourceLine: node.loc.line,
          });
        }
        break;
      }

      case 'IfStmt': {
        const cond = genExpr(node.condition);
        const elseLabel = newLabel();
        emit({
          op: 'IF_FALSE',
          arg1: cond,
          label: elseLabel,
          text: `IF_FALSE ${cond} GOTO ${elseLabel}`,
          sourceLine: node.loc.line,
        });
        genStmt(node.consequent);

        if (node.alternate) {
          const endLabel = newLabel();
          emit({
            op: 'GOTO',
            label: endLabel,
            text: `GOTO ${endLabel}`,
            sourceLine: node.loc.line,
          });
          emit({
            op: 'LABEL',
            label: elseLabel,
            text: `${elseLabel}:`,
            sourceLine: node.alternate.loc.line,
          });
          genStmt(node.alternate);
          emit({
            op: 'LABEL',
            label: endLabel,
            text: `${endLabel}:`,
            sourceLine: node.alternate.loc.line,
          });
        } else {
          emit({
            op: 'LABEL',
            label: elseLabel,
            text: `${elseLabel}:`,
            sourceLine: node.loc.line,
          });
        }
        break;
      }

      case 'WhileStmt': {
        const startLabel = newLabel();
        const endLabel = newLabel();
        emit({
          op: 'LABEL',
          label: startLabel,
          text: `${startLabel}:`,
          sourceLine: node.loc.line,
        });
        const cond = genExpr(node.condition);
        emit({
          op: 'IF_FALSE',
          arg1: cond,
          label: endLabel,
          text: `IF_FALSE ${cond} GOTO ${endLabel}`,
          sourceLine: node.loc.line,
        });
        loopStack.push({ breakLabel: endLabel, continueLabel: startLabel });
        genStmt(node.body);
        loopStack.pop();
        emit({
          op: 'GOTO',
          label: startLabel,
          text: `GOTO ${startLabel}`,
          sourceLine: node.loc.line,
        });
        emit({
          op: 'LABEL',
          label: endLabel,
          text: `${endLabel}:`,
          sourceLine: node.loc.line,
        });
        break;
      }

      case 'DoWhileStmt': {
        const startLabel = newLabel();
        const condLabel = newLabel();
        const endLabel = newLabel();
        emit({
          op: 'LABEL',
          label: startLabel,
          text: `${startLabel}:`,
          sourceLine: node.loc.line,
        });
        loopStack.push({ breakLabel: endLabel, continueLabel: condLabel });
        genStmt(node.body);
        loopStack.pop();
        emit({
          op: 'LABEL',
          label: condLabel,
          text: `${condLabel}:`,
          sourceLine: node.condition.loc.line,
        });
        const cond = genExpr(node.condition);
        emit({
          op: 'IF_TRUE',
          arg1: cond,
          label: startLabel,
          text: `IF_TRUE ${cond} GOTO ${startLabel}`,
          sourceLine: node.condition.loc.line,
        });
        emit({
          op: 'LABEL',
          label: endLabel,
          text: `${endLabel}:`,
          sourceLine: node.condition.loc.line,
        });
        break;
      }

      case 'ForStmt': {
        if (node.init) {
          if (node.init.kind === 'VarDecl') {
            genStmt(node.init);
          } else {
            genExpr(node.init);
          }
        }
        const condLabel = newLabel();
        const updateLabel = newLabel();
        const endLabel = newLabel();

        emit({
          op: 'LABEL',
          label: condLabel,
          text: `${condLabel}:`,
          sourceLine: node.loc.line,
        });

        if (node.condition) {
          const cond = genExpr(node.condition);
          emit({
            op: 'IF_FALSE',
            arg1: cond,
            label: endLabel,
            text: `IF_FALSE ${cond} GOTO ${endLabel}`,
            sourceLine: node.loc.line,
          });
        }

        loopStack.push({ breakLabel: endLabel, continueLabel: updateLabel });
        genStmt(node.body);
        loopStack.pop();

        emit({
          op: 'LABEL',
          label: updateLabel,
          text: `${updateLabel}:`,
          sourceLine: node.loc.line,
        });

        if (node.update) {
          if (
            node.update.kind === 'UnaryExpr' &&
            !node.update.prefix &&
            (node.update.operator === '++' || node.update.operator === '--') &&
            node.update.operand.kind === 'Identifier'
          ) {
            const targetName = node.update.operand.name;
            const arithOp = node.update.operator === '++' ? '+' : '-';
            const temp = newTemp();
            emit({
              op: 'BINARY',
              result: temp,
              arg1: targetName,
              operator: arithOp,
              arg2: '1',
              text: `${temp} = ${targetName} ${arithOp} 1`,
              sourceLine: node.update.loc.line,
            });
            emit({
              op: 'ASSIGN',
              result: targetName,
              arg1: temp,
              text: `${targetName} = ${temp}`,
              sourceLine: node.update.loc.line,
            });
          } else {
            genExpr(node.update);
          }
        }

        emit({
          op: 'GOTO',
          label: condLabel,
          text: `GOTO ${condLabel}`,
          sourceLine: node.loc.line,
        });

        emit({
          op: 'LABEL',
          label: endLabel,
          text: `${endLabel}:`,
          sourceLine: node.loc.line,
        });
        break;
      }

      case 'BreakStmt': {
        const top = loopStack[loopStack.length - 1];
        if (top) {
          emit({
            op: 'GOTO',
            label: top.breakLabel,
            text: `GOTO ${top.breakLabel}`,
            sourceLine: node.loc.line,
          });
        }
        break;
      }

      case 'ContinueStmt': {
        const top = loopStack[loopStack.length - 1];
        if (top) {
          emit({
            op: 'GOTO',
            label: top.continueLabel,
            text: `GOTO ${top.continueLabel}`,
            sourceLine: node.loc.line,
          });
        }
        break;
      }
    }
  };

  for (const node of program.body) {
    genStmt(node);
  }

  return {
    instructions,
    tempCount: tempCounter,
    labelCount: labelCounter,
    errors,
  };
}
