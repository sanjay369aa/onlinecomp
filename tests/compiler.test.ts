import { describe, expect, it } from 'vitest';
import { runCompilerPipeline } from '../src/compiler/compilerPipeline';
import { executeProgram } from '../src/compiler/interpreter';
import { SAMPLE_PROGRAMS } from '../src/compiler/samples';
import { optimizeTAC } from '../src/compiler/optimizer';

describe('Intelligent C Compiler Pipeline — Required Validation Suite', () => {
  it('Test 1: Valid variable declaration produces no errors', () => {
    const code = `int main() {
      int a = 10;
      float pi = 3.14;
      char grade = 'A';
      return 0;
    }`;
    const res = runCompilerPipeline(code);
    expect(res.compiledSuccessfully).toBe(true);
    expect(res.allErrors).toHaveLength(0);
    expect(res.semantic.symbols.some((s) => s.name === 'a' && s.dataType === 'int')).toBe(true);
    expect(res.semantic.symbols.some((s) => s.name === 'pi' && s.dataType === 'float')).toBe(true);
    expect(res.semantic.symbols.some((s) => s.name === 'grade' && s.dataType === 'char')).toBe(true);
  });

  it('Test 2: Valid arithmetic expression produces correct tokens, AST, and TAC', () => {
    const code = `int a = 10;
int b = 20;
int sum = a + b;`;
    const res = runCompilerPipeline(code);
    expect(res.compiledSuccessfully).toBe(true);
    expect(res.lexer.tokens[0]).toMatchObject({ lexeme: 'int', type: 'KEYWORD' });
    expect(res.lexer.tokens[1]).toMatchObject({ lexeme: 'a', type: 'IDENTIFIER' });
    expect(res.lexer.tokens[2]).toMatchObject({ lexeme: '=', type: 'ASSIGNMENT_OPERATOR' });
    expect(res.lexer.tokens[3]).toMatchObject({ lexeme: '10', type: 'INTEGER_LITERAL' });
    expect(res.lexer.tokens[4]).toMatchObject({ lexeme: ';', type: 'SEPARATOR' });
    expect(res.parser.ast?.body).toHaveLength(3);
    expect(res.tac.instructions.some((ins) => ins.text.includes('a + b'))).toBe(true);
    expect(res.tac.instructions.some((ins) => ins.text.startsWith('sum ='))).toBe(true);
  });

  it('Test 3: Missing semicolon reports syntax error with exact line number', () => {
    const code = `int main() {
    int a = 10
    int b = 20;
    return 0;
}`;
    const res = runCompilerPipeline(code);
    expect(res.compiledSuccessfully).toBe(false);
    expect(res.parser.errors.length).toBeGreaterThan(0);
    expect(res.parser.errors[0].errorType).toBe('Missing Semicolon');
    expect(res.parser.errors[0].line).toBe(2);
    expect(res.tac.instructions).toHaveLength(0);
  });

  it('Test 4: Undeclared variable reports semantic error', () => {
    const code = `int main() {
    int a = 10;
    c = a + 5;
    return 0;
}`;
    const res = runCompilerPipeline(code);
    expect(res.compiledSuccessfully).toBe(false);
    expect(res.semantic.errors.some((e) => e.errorType === 'Undeclared Variable' && e.line === 3)).toBe(true);
    expect(res.tac.instructions).toHaveLength(0);
  });

  it('Test 5: Duplicate variable declaration reports semantic error', () => {
    const code = `int main() {
    int x = 5;
    int x = 10;
    return x;
}`;
    const res = runCompilerPipeline(code);
    expect(res.compiledSuccessfully).toBe(false);
    expect(res.semantic.errors.some((e) => e.errorType === 'Duplicate Declaration' && e.line === 3)).toBe(true);
  });

  it('Test 6: Type mismatch reports semantic error', () => {
    const code = `int main() {
    int x = "hello";
    return 0;
}`;
    const res = runCompilerPipeline(code);
    expect(res.compiledSuccessfully).toBe(false);
    expect(res.semantic.errors.some((e) => e.errorType === 'Type Mismatch' && e.line === 2)).toBe(true);
  });

  it('Test 7: Constant expression triggers Constant Folding & Propagation', () => {
    const code = `int main() {
    int x = 10 + 20;
    int y = x + 5;
    return y;
}`;
    const res = runCompilerPipeline(code);
    expect(res.compiledSuccessfully).toBe(true);
    expect(res.optimization.techniquesApplied).toContain('Constant Folding');
    expect(res.optimization.techniquesApplied).toContain('Constant Propagation');
    expect(res.optimization.optimizedInstructions.some((i) => i.text === 'RETURN 35')).toBe(true);
    expect(res.optimization.reductionPercentage).toBeGreaterThan(0);
  });

  it('Test 8: Unused variable assignment undergoes safe Dead Code Elimination', () => {
    const code = `int main() {
    int used = 42;
    int unused = 99;
    return used;
}`;
    const res = runCompilerPipeline(code);
    expect(res.compiledSuccessfully).toBe(true);
    expect(res.optimization.techniquesApplied).toContain('Dead Code Elimination');
    expect(
      res.optimization.optimizedInstructions.some((i) => i.text.includes('unused'))
    ).toBe(false);
  });

  it('Test 9: Corrected source code clears all previous errors', () => {
    const broken = runCompilerPipeline(`int main() {\n int a = 10\n return a;\n}`);
    expect(broken.compiledSuccessfully).toBe(false);
    expect(broken.allErrors.length).toBeGreaterThan(0);

    const fixed = runCompilerPipeline(`int main() {\n int a = 10;\n return a;\n}`);
    expect(fixed.compiledSuccessfully).toBe(true);
    expect(fixed.allErrors).toHaveLength(0);
  });

  it('Test 10: Invalid character reports lexical error with line and column', () => {
    const code = `int main() {
    int a = 10 @ 2;
    return a;
}`;
    const res = runCompilerPipeline(code);
    expect(res.compiledSuccessfully).toBe(false);
    expect(res.lexer.invalidCharacters).toHaveLength(1);
    expect(res.lexer.errors[0]).toMatchObject({
      phase: 'lexical',
      errorType: 'Invalid Character',
      line: 2,
    });
  });

  it('Test 11: Conditional statement produces correct AST and TAC jumps', () => {
    const code = `int main() {
    int a = 10;
    if (a > 5) {
        a = a + 1;
    } else {
        a = 0;
    }
    return a;
}`;
    const res = runCompilerPipeline(code);
    expect(res.compiledSuccessfully).toBe(true);
    expect(res.tac.instructions.some((i) => i.op === 'IF_FALSE')).toBe(true);
    expect(res.tac.instructions.some((i) => i.op === 'GOTO')).toBe(true);
    expect(res.tac.instructions.some((i) => i.op === 'LABEL')).toBe(true);
  });

  it('Test 12: Loop statement produces correct AST, TAC labels, and safe execution', () => {
    const code = `#include <stdio.h>
int main() {
    int i;
    int sum = 0;
    for (i = 0; i < 5; i++) {
        sum = sum + i;
    }
    printf("sum=%d", sum);
    return sum;
}`;
    const res = runCompilerPipeline(code);
    expect(res.compiledSuccessfully).toBe(true);
    expect(res.tac.labelCount).toBeGreaterThanOrEqual(2);
    const exec = executeProgram(res.parser.ast);
    expect(exec.succeeded).toBe(true);
    expect(exec.returnValue).toBe(10);
    expect(exec.output).toEqual(['sum=10']);
  });

  it('Test 13: Empty source code returns friendly validation message', () => {
    const res = runCompilerPipeline('   \n  ');
    expect(res.compiledSuccessfully).toBe(false);
    expect(res.allErrors[0].errorType).toBe('Empty Source Code');
  });

  it('Test 14: Unsupported C features are explicitly flagged without false success', () => {
    const pointerRes = runCompilerPipeline(`int main() { int x = 5; int *p = &x; return 0; }`);
    expect(pointerRes.compiledSuccessfully).toBe(false);
    expect(pointerRes.allErrors.some((e) => e.errorType === 'Unsupported C Feature')).toBe(true);

    const structRes = runCompilerPipeline(`struct Point { int x; }; int main() { return 0; }`);
    expect(structRes.compiledSuccessfully).toBe(false);
    expect(structRes.allErrors.some((e) => e.errorType === 'Unsupported C Feature')).toBe(true);

    const macroRes = runCompilerPipeline(`#define PI 3.14\nint main() { return 0; }`);
    expect(macroRes.compiledSuccessfully).toBe(false);
    expect(macroRes.allErrors.some((e) => e.errorType === 'Unsupported C Feature')).toBe(true);
  });
});

describe('Sample Programs & Safety Guarantees', () => {
  it('Samples 1-4 and 6 compile cleanly and execute without errors; Sample 5 reports syntax + semantic errors', () => {
    for (const sample of SAMPLE_PROGRAMS) {
      const res = runCompilerPipeline(sample.code);
      if (sample.id === 'error-demo') {
        expect(res.compiledSuccessfully).toBe(false);
        expect(res.parser.errors.length).toBeGreaterThan(0);
        expect(res.semantic.errors.length).toBeGreaterThan(0);
      } else {
        expect(res.compiledSuccessfully).toBe(true);
        const exec = executeProgram(res.parser.ast);
        expect(exec.succeeded).toBe(true);
      }
    }
  });

  it('Safe interpreter halts infinite loops cleanly using maxSteps', () => {
    const res = runCompilerPipeline(`int main() { while (1) { } return 0; }`);
    expect(res.compiledSuccessfully).toBe(true);
    const exec = executeProgram(res.parser.ast, 500);
    expect(exec.succeeded).toBe(false);
    expect(exec.error?.errorType).toBe('Execution Limit Exceeded');
  });

  it('Optimizer handles zero instructions safely without NaN', () => {
    const res = optimizeTAC([]);
    expect(res.originalCount).toBe(0);
    expect(res.optimizedCount).toBe(0);
    expect(res.reductionPercentage).toBe(0);
  });

  it('Algebraic simplification & CSE reduce redundant expressions safely', () => {
    const code = `#include <stdio.h>
int main() {
    int a = 7;
    int b = a * 1 + 0;
    int c = a * 0;
    int s1 = a + b;
    int s2 = a + b;
    printf("%d %d %d", b, c, s1 + s2);
    return 0;
}`;
    const res = runCompilerPipeline(code);
    expect(res.compiledSuccessfully).toBe(true);
    expect(res.optimization.techniquesApplied).toContain('Algebraic Simplification');
    const exec = executeProgram(res.parser.ast);
    expect(exec.succeeded).toBe(true);
    expect(exec.output).toEqual(['7 0 28']);
  });
});
