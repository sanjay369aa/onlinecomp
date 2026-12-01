import { tokenize } from './lexer';
import { parse } from './parser';
import { analyzeSemantics } from './semanticAnalyzer';
import { generateTAC } from './intermediateCode';
import { optimizeTAC, OptimizerOptions } from './optimizer';
import {
  CompilerDiagnostic,
  PhaseSummary,
  PipelineResult,
} from '../types/compiler';

export function runCompilerPipeline(
  sourceCode: string,
  optimizerOptions?: Partial<OptimizerOptions>
): PipelineResult {
  const pipelineStart = performance.now();
  const timestamp = new Date().toISOString();

  // Empty source code validation (Test 13)
  if (!sourceCode || sourceCode.trim().length === 0) {
    const emptyDiag: CompilerDiagnostic = {
      id: 'empty-source-1',
      phase: 'lexical',
      severity: 'error',
      errorType: 'Empty Source Code',
      message: 'Source code editor is empty. Please enter a C program or load a sample program.',
      line: 1,
      column: 1,
      suggestion: 'Try loading "Sample 1: Hello World" from the Samples menu or write int main() { return 0; }.',
    };

    return {
      timestamp,
      sourceCode,
      status: 'errors-detected',
      compiledSuccessfully: false,
      durationMs: Number((performance.now() - pipelineStart).toFixed(2)),
      lexer: {
        tokens: [],
        allTokens: [],
        categoryCounts: {},
        errors: [emptyDiag],
        warnings: [],
        commentCount: 0,
        invalidCharacters: [],
      },
      parser: { ast: null, errors: [], warnings: [], succeeded: false },
      semantic: { symbols: [], errors: [], warnings: [], succeeded: false },
      tac: { instructions: [], tempCount: 0, labelCount: 0, errors: [] },
      optimization: {
        originalInstructions: [],
        optimizedInstructions: [],
        originalCount: 0,
        optimizedCount: 0,
        reductionPercentage: 0,
        techniquesApplied: [],
        logs: [],
        note: 'No intermediate code generated because source code is empty.',
      },
      allErrors: [emptyDiag],
      allWarnings: [],
      phases: [
        { name: 'Lexical Analysis', status: 'failed', details: 'Source code is empty.', durationMs: 0 },
        { name: 'Syntax Analysis', status: 'skipped', details: 'Skipped due to empty input.', durationMs: 0 },
        { name: 'Semantic Analysis', status: 'skipped', details: 'Skipped due to empty input.', durationMs: 0 },
        { name: 'Intermediate Code', status: 'skipped', details: 'Skipped due to empty input.', durationMs: 0 },
        { name: 'Code Optimization', status: 'skipped', details: 'Skipped due to empty input.', durationMs: 0 },
      ],
      blockedReason: 'Source code is empty. Enter valid C code to compile.',
    };
  }

  // Phase 1: Lexical Analysis
  const lexStart = performance.now();
  const lexer = tokenize(sourceCode);
  const lexDuration = Number((performance.now() - lexStart).toFixed(2));

  // Phase 2: Syntax Analysis (runs on valid token stream even if lex had minor invalid chars, for better error diagnostics)
  const synStart = performance.now();
  const parser = parse(lexer.tokens);
  const synDuration = Number((performance.now() - synStart).toFixed(2));

  // Phase 3: Semantic Analysis (runs when AST was produced so students see semantic errors alongside syntax errors)
  const semStart = performance.now();
  const semantic = parser.ast
    ? analyzeSemantics(parser.ast)
    : { symbols: [], errors: [], warnings: [], succeeded: false };
  const semDuration = Number((performance.now() - semStart).toFixed(2));

  const frontEndErrors = [
    ...lexer.errors,
    ...parser.errors,
    ...semantic.errors,
  ];
  const allWarnings = [
    ...lexer.warnings,
    ...parser.warnings,
    ...semantic.warnings,
  ];

  // Stop dependent phases if lexical, syntax, or semantic errors prevent compilation
  if (frontEndErrors.length > 0) {
    const failedPhase =
      lexer.errors.length > 0
        ? 'Lexical Analysis'
        : parser.errors.length > 0
        ? 'Syntax Analysis'
        : 'Semantic Analysis';
    const blockedReason = `Compilation halted before Intermediate Code Generation because ${frontEndErrors.length} error(s) were detected during ${failedPhase}${
      parser.errors.length > 0 && semantic.errors.length > 0 ? ' and Semantic Analysis' : ''
    }.`;

    const phases: PhaseSummary[] = [
      {
        name: 'Lexical Analysis',
        status: lexer.errors.length > 0 ? 'failed' : 'passed',
        details:
          lexer.errors.length > 0
            ? `${lexer.errors.length} lexical error(s) found.`
            : `${lexer.tokens.length} token(s) identified.`,
        durationMs: lexDuration,
      },
      {
        name: 'Syntax Analysis',
        status: parser.errors.length > 0 ? 'failed' : 'passed',
        details:
          parser.errors.length > 0
            ? `${parser.errors.length} syntax error(s) found.`
            : 'AST built successfully.',
        durationMs: synDuration,
      },
      {
        name: 'Semantic Analysis',
        status: semantic.errors.length > 0 ? 'failed' : allWarnings.length > 0 ? 'warning' : 'passed',
        details:
          semantic.errors.length > 0
            ? `${semantic.errors.length} semantic error(s) found.`
            : `${semantic.symbols.length} symbol(s) verified.`,
        durationMs: semDuration,
      },
      {
        name: 'Intermediate Code',
        status: 'skipped',
        details: 'Blocked due to earlier compilation errors.',
        durationMs: 0,
      },
      {
        name: 'Code Optimization',
        status: 'skipped',
        details: 'Blocked due to earlier compilation errors.',
        durationMs: 0,
      },
    ];

    return {
      timestamp,
      sourceCode,
      status: 'errors-detected',
      compiledSuccessfully: false,
      durationMs: Number((performance.now() - pipelineStart).toFixed(2)),
      lexer,
      parser,
      semantic,
      tac: { instructions: [], tempCount: 0, labelCount: 0, errors: [] },
      optimization: {
        originalInstructions: [],
        optimizedInstructions: [],
        originalCount: 0,
        optimizedCount: 0,
        reductionPercentage: 0,
        techniquesApplied: [],
        logs: [],
        note: blockedReason,
      },
      allErrors: frontEndErrors,
      allWarnings,
      phases,
      blockedReason,
    };
  }

  // Phase 4: Intermediate Code Generation
  const tacStart = performance.now();
  const tac = generateTAC(parser.ast);
  const tacDuration = Number((performance.now() - tacStart).toFixed(2));

  // Phase 5: Code Optimization
  const optStart = performance.now();
  const optimization = optimizeTAC(tac.instructions, optimizerOptions);
  const optDuration = Number((performance.now() - optStart).toFixed(2));

  const phases: PhaseSummary[] = [
    {
      name: 'Lexical Analysis',
      status: 'passed',
      details: `${lexer.tokens.length} active token(s), ${lexer.commentCount} comment(s).`,
      durationMs: lexDuration,
    },
    {
      name: 'Syntax Analysis',
      status: 'passed',
      details: 'Valid parse tree & AST constructed.',
      durationMs: synDuration,
    },
    {
      name: 'Semantic Analysis',
      status: allWarnings.length > 0 ? 'warning' : 'passed',
      details: `${semantic.symbols.length} symbol(s) checked${allWarnings.length > 0 ? `, ${allWarnings.length} warning(s)` : ''}.`,
      durationMs: semDuration,
    },
    {
      name: 'Intermediate Code',
      status: 'passed',
      details: `${tac.instructions.length} TAC instruction(s), ${tac.tempCount} temporary var(s).`,
      durationMs: tacDuration,
    },
    {
      name: 'Code Optimization',
      status: 'passed',
      details: `${optimization.originalCount} → ${optimization.optimizedCount} instructions (${optimization.reductionPercentage}% reduction).`,
      durationMs: optDuration,
    },
  ];

  return {
    timestamp,
    sourceCode,
    status: 'compilation-successful',
    compiledSuccessfully: true,
    durationMs: Number((performance.now() - pipelineStart).toFixed(2)),
    lexer,
    parser,
    semantic,
    tac,
    optimization,
    allErrors: [],
    allWarnings,
    phases,
    blockedReason: null,
  };
}
