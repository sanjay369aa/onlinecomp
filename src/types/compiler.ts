export type DataType = 'int' | 'float' | 'double' | 'char' | 'void';

export type TokenCategory =
  | 'KEYWORD'
  | 'IDENTIFIER'
  | 'ASSIGNMENT_OPERATOR'
  | 'ARITHMETIC_OPERATOR'
  | 'RELATIONAL_OPERATOR'
  | 'LOGICAL_OPERATOR'
  | 'UNARY_OPERATOR'
  | 'BITWISE_OPERATOR'
  | 'INTEGER_LITERAL'
  | 'FLOAT_LITERAL'
  | 'STRING_LITERAL'
  | 'CHAR_LITERAL'
  | 'SEPARATOR'
  | 'SPECIAL_SYMBOL'
  | 'PREPROCESSOR_DIRECTIVE'
  | 'COMMENT'
  | 'UNKNOWN';

export interface Token {
  index: number;
  lexeme: string;
  type: TokenCategory;
  line: number;
  column: number;
  endColumn: number;
}

export type DiagnosticPhase = 'lexical' | 'syntax' | 'semantic' | 'tac' | 'optimizer' | 'runtime';
export type DiagnosticSeverity = 'error' | 'warning' | 'info';

export interface CompilerDiagnostic {
  id: string;
  phase: DiagnosticPhase;
  severity: DiagnosticSeverity;
  errorType: string;
  message: string;
  line: number;
  column: number;
  endColumn?: number;
  suggestion?: string;
}

export interface LexerResult {
  tokens: Token[];
  allTokens: Token[]; // includes comments for display/inspection
  categoryCounts: Record<string, number>;
  errors: CompilerDiagnostic[];
  warnings: CompilerDiagnostic[];
  commentCount: number;
  invalidCharacters: { char: string; line: number; column: number }[];
}

// AST Node Definitions
export type ASTNode =
  | ProgramNode
  | PreprocessorNode
  | FunctionDeclNode
  | BlockNode
  | VarDeclNode
  | ReturnStmtNode
  | IfStmtNode
  | WhileStmtNode
  | ForStmtNode
  | DoWhileStmtNode
  | BreakStmtNode
  | ContinueStmtNode
  | ExprStmtNode
  | EmptyStmtNode
  | BinaryExprNode
  | UnaryExprNode
  | AssignExprNode
  | CallExprNode
  | IdentifierNode
  | LiteralNode;

export interface SourceLocation {
  line: number;
  column: number;
}

export interface ProgramNode {
  kind: 'Program';
  preprocessors: PreprocessorNode[];
  body: ASTNode[];
  loc: SourceLocation;
}

export interface PreprocessorNode {
  kind: 'Preprocessor';
  directive: string;
  supported: boolean;
  loc: SourceLocation;
}

export interface ParamNode {
  name: string;
  dataType: DataType;
  loc: SourceLocation;
}

export interface FunctionDeclNode {
  kind: 'FunctionDecl';
  returnType: DataType;
  name: string;
  params: ParamNode[];
  body: BlockNode;
  loc: SourceLocation;
}

export interface BlockNode {
  kind: 'Block';
  statements: ASTNode[];
  loc: SourceLocation;
}

export interface VarDeclaratorNode {
  name: string;
  initializer: ExpressionNode | null;
  loc: SourceLocation;
}

export interface VarDeclNode {
  kind: 'VarDecl';
  dataType: DataType;
  declarators: VarDeclaratorNode[];
  loc: SourceLocation;
}

export interface ReturnStmtNode {
  kind: 'ReturnStmt';
  argument: ExpressionNode | null;
  loc: SourceLocation;
}

export interface IfStmtNode {
  kind: 'IfStmt';
  condition: ExpressionNode;
  consequent: ASTNode;
  alternate: ASTNode | null;
  loc: SourceLocation;
}

export interface WhileStmtNode {
  kind: 'WhileStmt';
  condition: ExpressionNode;
  body: ASTNode;
  loc: SourceLocation;
}

export interface DoWhileStmtNode {
  kind: 'DoWhileStmt';
  body: ASTNode;
  condition: ExpressionNode;
  loc: SourceLocation;
}

export interface ForStmtNode {
  kind: 'ForStmt';
  init: VarDeclNode | ExpressionNode | null;
  condition: ExpressionNode | null;
  update: ExpressionNode | null;
  body: ASTNode;
  loc: SourceLocation;
}

export interface BreakStmtNode {
  kind: 'BreakStmt';
  loc: SourceLocation;
}

export interface ContinueStmtNode {
  kind: 'ContinueStmt';
  loc: SourceLocation;
}

export interface ExprStmtNode {
  kind: 'ExprStmt';
  expression: ExpressionNode;
  loc: SourceLocation;
}

export interface EmptyStmtNode {
  kind: 'EmptyStmt';
  loc: SourceLocation;
}

export type ExpressionNode =
  | BinaryExprNode
  | UnaryExprNode
  | AssignExprNode
  | CallExprNode
  | IdentifierNode
  | LiteralNode;

export interface BinaryExprNode {
  kind: 'BinaryExpr';
  operator: string;
  left: ExpressionNode;
  right: ExpressionNode;
  inferredType?: DataType;
  loc: SourceLocation;
}

export interface UnaryExprNode {
  kind: 'UnaryExpr';
  operator: string;
  operand: ExpressionNode;
  prefix: boolean;
  inferredType?: DataType;
  loc: SourceLocation;
}

export interface AssignExprNode {
  kind: 'AssignExpr';
  operator: string; // '=', '+=', '-=', '*=', '/=', '%='
  target: IdentifierNode;
  value: ExpressionNode;
  inferredType?: DataType;
  loc: SourceLocation;
}

export interface CallExprNode {
  kind: 'CallExpr';
  callee: string;
  arguments: ExpressionNode[];
  inferredType?: DataType;
  loc: SourceLocation;
}

export interface IdentifierNode {
  kind: 'Identifier';
  name: string;
  inferredType?: DataType;
  loc: SourceLocation;
}

export interface LiteralNode {
  kind: 'Literal';
  literalType: 'int' | 'float' | 'char' | 'string';
  raw: string;
  value: number | string;
  inferredType?: DataType | 'string';
  loc: SourceLocation;
}

export interface ParserResult {
  ast: ProgramNode | null;
  errors: CompilerDiagnostic[];
  warnings: CompilerDiagnostic[];
  succeeded: boolean;
}

export interface SymbolEntry {
  id: string;
  name: string;
  dataType: DataType;
  kind: 'variable' | 'parameter' | 'function';
  scope: string;
  initialValue: string;
  declarationLine: number;
  declarationColumn: number;
  initialized: boolean;
  used: boolean;
  paramTypes?: DataType[];
}

export interface SemanticResult {
  symbols: SymbolEntry[];
  errors: CompilerDiagnostic[];
  warnings: CompilerDiagnostic[];
  succeeded: boolean;
}

export type TACOpType =
  | 'ASSIGN'
  | 'BINARY'
  | 'UNARY'
  | 'LABEL'
  | 'GOTO'
  | 'IF_FALSE'
  | 'IF_TRUE'
  | 'PARAM'
  | 'CALL'
  | 'RETURN'
  | 'FUNC_BEGIN'
  | 'FUNC_END'
  | 'NOP';

export interface TACInstruction {
  id: number;
  op: TACOpType;
  result?: string;
  arg1?: string;
  operator?: string;
  arg2?: string;
  label?: string;
  text: string;
  sourceLine?: number;
}

export interface TACResult {
  instructions: TACInstruction[];
  tempCount: number;
  labelCount: number;
  errors: CompilerDiagnostic[];
}

export type OptimizationTechnique =
  | 'Constant Folding'
  | 'Constant Propagation'
  | 'Algebraic Simplification'
  | 'Common Subexpression Elimination'
  | 'Copy Propagation'
  | 'Dead Code Elimination';

export interface OptimizationStepLog {
  technique: OptimizationTechnique;
  description: string;
  before: string;
  after: string;
  line?: number;
}

export interface OptimizationResult {
  originalInstructions: TACInstruction[];
  optimizedInstructions: TACInstruction[];
  originalCount: number;
  optimizedCount: number;
  reductionPercentage: number;
  techniquesApplied: OptimizationTechnique[];
  logs: OptimizationStepLog[];
  note: string;
}

export interface ExecutionStep {
  step: number;
  line: number;
  statement: string;
  variables: Record<string, string | number>;
}

export interface ExecutionResult {
  succeeded: boolean;
  output: string[];
  returnValue: number | string | null;
  stepsExecuted: number;
  finalVariables: Record<string, { type: DataType; value: number | string }>;
  error: CompilerDiagnostic | null;
  warnings: string[];
  trace: ExecutionStep[];
  durationMs: number;
}

export type AnalysisStatus =
  | 'idle'
  | 'analyzing'
  | 'no-errors'
  | 'errors-detected'
  | 'compilation-successful';

export interface PhaseSummary {
  name: string;
  status: 'passed' | 'failed' | 'skipped' | 'warning';
  details: string;
  durationMs: number;
}

export interface PipelineResult {
  timestamp: string;
  sourceCode: string;
  status: AnalysisStatus;
  compiledSuccessfully: boolean;
  durationMs: number;
  lexer: LexerResult;
  parser: ParserResult;
  semantic: SemanticResult;
  tac: TACResult;
  optimization: OptimizationResult;
  allErrors: CompilerDiagnostic[];
  allWarnings: CompilerDiagnostic[];
  phases: PhaseSummary[];
  blockedReason: string | null;
}

export interface SavedProgram {
  id: string;
  name: string;
  code: string;
  updatedAt: string;
}

export interface CompilationHistoryEntry {
  id: string;
  programName: string;
  sourceCode: string;
  timestamp: string;
  status: 'success' | 'error' | 'warning';
  errorCount: number;
  warningCount: number;
  tokenCount: number;
  originalTacCount: number;
  optimizedTacCount: number;
  reductionPercentage: number;
  durationMs: number;
}

export interface AppSettings {
  theme: 'dark' | 'light';
  realTimeAnalysis: boolean;
  debounceMs: number;
  editorFontSize: number;
  tabSize: number;
  enableConstantFolding: boolean;
  enableConstantPropagation: boolean;
  enableAlgebraicSimplification: boolean;
  enableCSE: boolean;
  enableDeadCodeElimination: boolean;
  maxExecutionSteps: number;
}
