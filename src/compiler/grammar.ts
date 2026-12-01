export interface GrammarRule {
  nonTerminal: string;
  production: string;
  description: string;
}

export const SUPPORTED_C_GRAMMAR: GrammarRule[] = [
  {
    nonTerminal: 'Program',
    production: 'PreprocessorList DeclarationList',
    description: 'Zero or more #include <stdio.h> directives followed by top-level declarations/statements.',
  },
  {
    nonTerminal: 'FunctionDecl',
    production: 'TypeSpecifier IDENTIFIER "(" ParamList? ")" CompoundStmt',
    description: 'Function definitions such as int main() or helper functions with typed parameters.',
  },
  {
    nonTerminal: 'CompoundStmt',
    production: '"{" Statement* "}"',
    description: 'Scoped block containing local declarations and statements.',
  },
  {
    nonTerminal: 'VarDecl',
    production: 'TypeSpecifier InitDeclarator ("," InitDeclarator)* ";"',
    description: 'Variable declarations for int, float, double, and char with optional initializers.',
  },
  {
    nonTerminal: 'Statement',
    production: 'VarDecl | CompoundStmt | IfStmt | WhileStmt | DoWhileStmt | ForStmt | ReturnStmt | BreakStmt | ContinueStmt | ExprStmt | ";"',
    description: 'Supported imperative control-flow and expression statements.',
  },
  {
    nonTerminal: 'IfStmt',
    production: '"if" "(" Expression ")" Statement ("else" Statement)?',
    description: 'Conditional branching with optional else / else-if chain.',
  },
  {
    nonTerminal: 'WhileStmt',
    production: '"while" "(" Expression ")" Statement',
    description: 'Pre-test loop statement.',
  },
  {
    nonTerminal: 'ForStmt',
    production: '"for" "(" (VarDecl | Expression? ";") Expression? ";" Expression? ")" Statement',
    description: 'Counted or condition-controlled for loop.',
  },
  {
    nonTerminal: 'ReturnStmt',
    production: '"return" Expression? ";"',
    description: 'Returns control (and optional value) from a function.',
  },
  {
    nonTerminal: 'Expression',
    production: 'AssignmentExpr',
    description: 'Assignments (=, +=, -=, *=, /=, %=) right-associative.',
  },
  {
    nonTerminal: 'LogicalExpr',
    production: 'EqualityExpr ( ("&&" | "||") EqualityExpr )*',
    description: 'Logical conjunction and disjunction.',
  },
  {
    nonTerminal: 'RelationalExpr',
    production: 'AdditiveExpr ( ("==" | "!=" | "<" | "<=" | ">" | ">=") AdditiveExpr )*',
    description: 'Comparisons producing boolean integer result (0 or 1).',
  },
  {
    nonTerminal: 'AdditiveExpr',
    production: 'MultiplicativeExpr ( ("+" | "-") MultiplicativeExpr )*',
    description: 'Addition and subtraction.',
  },
  {
    nonTerminal: 'MultiplicativeExpr',
    production: 'UnaryExpr ( ("*" | "/" | "%") UnaryExpr )*',
    description: 'Multiplication, division, and modulo.',
  },
  {
    nonTerminal: 'UnaryExpr',
    production: '("+" | "-" | "!" | "++" | "--") UnaryExpr | PostfixExpr',
    description: 'Prefix unary operators and postfix ++/-- or function calls.',
  },
  {
    nonTerminal: 'PrimaryExpr',
    production: 'IDENTIFIER | INTEGER_LITERAL | FLOAT_LITERAL | CHAR_LITERAL | STRING_LITERAL | "(" Expression ")"',
    description: 'Atomic values and parenthesized sub-expressions.',
  },
];

export const SUPPORTED_FEATURES = [
  'Data types: int, float, double, char, void (for functions)',
  'Variable declarations & multi-variable declarations (e.g., int a = 1, b = 2;)',
  'Arithmetic (+, -, *, /, %), relational (<, <=, >, >=, ==, !=), and logical (&&, ||, !) operators',
  'Assignment (=, +=, -=, *=, /=, %=) and increment/decrement (++, --)',
  'Control flow: if / else if / else, while, do-while, for, break, continue',
  'User-defined functions with parameters and return values, plus main()',
  'Standard output via printf(...) with format specifiers (%d, %f, %c, %s, \\n)',
  '#include <stdio.h> header directive and single-line // or multi-line /* */ comments',
];

export const UNSUPPORTED_C_FEATURES = [
  { feature: 'Pointers & Memory Addresses (*ptr, &var, malloc)', reason: 'Educational subset omits raw memory address arithmetic for safety.' },
  { feature: 'Arrays & Strings as char[] buffers', reason: 'Only scalar variables and string literals in printf are supported.' },
  { feature: 'Structs, Unions, Enums, Typedefs', reason: 'Aggregate user-defined types are outside the current grammar.' },
  { feature: 'Switch-Case & Goto statements', reason: 'Use if / else-if / else chains for multi-way branching.' },
  { feature: 'Preprocessor Macros (#define, #ifdef)', reason: 'Only #include <stdio.h> is recognized in this educational subset.' },
  { feature: 'Bitwise shifts & Ternary operator (?:)', reason: 'Flagged clearly when encountered so students know what is outside the subset.' },
  { feature: 'Interactive scanf() input', reason: 'Execution runs deterministically without blocking stdin.' },
];

export const C_KEYWORDS = new Set([
  'auto', 'break', 'case', 'char', 'const', 'continue', 'default', 'do',
  'double', 'else', 'enum', 'extern', 'float', 'for', 'goto', 'if',
  'int', 'long', 'register', 'return', 'short', 'signed', 'sizeof', 'static',
  'struct', 'switch', 'typedef', 'union', 'unsigned', 'void', 'volatile', 'while',
]);

export const SUPPORTED_TYPE_KEYWORDS = new Set(['int', 'float', 'double', 'char', 'void']);

export const UNSUPPORTED_KEYWORDS = new Set([
  'struct', 'union', 'enum', 'typedef', 'switch', 'case', 'default', 'goto',
  'sizeof', 'static', 'extern', 'register', 'volatile', 'const', 'unsigned',
  'signed', 'short', 'long', 'auto',
]);
