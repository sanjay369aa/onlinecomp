import { SUPPORTED_TYPE_KEYWORDS, UNSUPPORTED_KEYWORDS } from './grammar';
import {
  ASTNode,
  BlockNode,
  CompilerDiagnostic,
  DataType,
  ExpressionNode,
  ForStmtNode,
  FunctionDeclNode,
  ParamNode,
  ParserResult,
  PreprocessorNode,
  ProgramNode,
  SourceLocation,
  Token,
  VarDeclNode,
  VarDeclaratorNode,
} from '../types/compiler';

class RecursiveDescentParser {
  private tokens: Token[];
  private pos = 0;
  private errors: CompilerDiagnostic[] = [];
  private warnings: CompilerDiagnostic[] = [];

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  private isAtEnd(): boolean {
    return this.pos >= this.tokens.length;
  }

  private peek(offset = 0): Token | null {
    const idx = this.pos + offset;
    return idx >= 0 && idx < this.tokens.length ? this.tokens[idx] : null;
  }

  private previous(): Token | null {
    return this.pos > 0 ? this.tokens[this.pos - 1] : null;
  }

  private advance(): Token | null {
    if (!this.isAtEnd()) {
      return this.tokens[this.pos++];
    }
    return null;
  }

  private check(lexeme: string): boolean {
    const tok = this.peek();
    return tok !== null && tok.lexeme === lexeme;
  }

  private match(...lexemes: string[]): Token | null {
    const tok = this.peek();
    if (tok && lexemes.includes(tok.lexeme)) {
      return this.advance();
    }
    return null;
  }

  private locFromToken(tok: Token | null): SourceLocation {
    if (tok) return { line: tok.line, column: tok.column };
    const prev = this.previous();
    if (prev) return { line: prev.line, column: prev.endColumn };
    return { line: 1, column: 1 };
  }

  private addError(
    errorType: string,
    message: string,
    line: number,
    column: number,
    suggestion?: string,
    endColumn?: number
  ) {
    // Prevent duplicate errors at the exact same location and type
    const exists = this.errors.some(
      (e) => e.line === line && e.column === column && e.errorType === errorType
    );
    if (exists) return;

    this.errors.push({
      id: `syn-${line}-${column}-${this.errors.length + 1}`,
      phase: 'syntax',
      severity: 'error',
      errorType,
      message,
      line,
      column,
      endColumn: endColumn ?? column + 1,
      suggestion,
    });
  }

  private expectSemicolon(contextDesc: string): void {
    if (this.check(';')) {
      this.advance();
      return;
    }
    const prev = this.previous();
    const cur = this.peek();
    const line = prev ? prev.line : cur ? cur.line : 1;
    const column = prev ? prev.endColumn : cur ? cur.column : 1;
    this.addError(
      'Missing Semicolon',
      `Expected ';' after ${contextDesc}${cur ? ` before '${cur.lexeme}'` : ''}.`,
      line,
      column,
      `Insert a semicolon ';' at the end of line ${line}.`,
      column + 1
    );
  }

  private expectClosingParen(contextDesc: string, openToken: Token | null): boolean {
    if (this.check(')')) {
      this.advance();
      return true;
    }
    const prev = this.previous();
    const cur = this.peek();
    const line = cur ? cur.line : prev ? prev.line : openToken?.line ?? 1;
    const column = cur ? cur.column : prev ? prev.endColumn : openToken?.column ?? 1;
    this.addError(
      'Missing Parenthesis',
      `Expected closing ')' for ${contextDesc}${openToken ? ` opened at line ${openToken.line}` : ''}.`,
      line,
      column,
      "Add the missing closing parenthesis ')'."
    );
    return false;
  }

  private synchronize(stopAtBrace = true): void {
    while (!this.isAtEnd()) {
      const prev = this.previous();
      if (prev && prev.lexeme === ';') return;
      const cur = this.peek();
      if (!cur) return;
      if (stopAtBrace && cur.lexeme === '}') return;
      if (
        cur.type === 'KEYWORD' &&
        (SUPPORTED_TYPE_KEYWORDS.has(cur.lexeme) ||
          ['if', 'while', 'for', 'do', 'return', 'break', 'continue'].includes(cur.lexeme))
      ) {
        return;
      }
      this.advance();
    }
  }

  private isTypeKeyword(tok: Token | null): boolean {
    return tok !== null && tok.type === 'KEYWORD' && SUPPORTED_TYPE_KEYWORDS.has(tok.lexeme);
  }

  public parseProgram(): ParserResult {
    const preprocessors: PreprocessorNode[] = [];
    const body: ASTNode[] = [];

    while (!this.isAtEnd()) {
      const tok = this.peek()!;

      if (tok.type === 'PREPROCESSOR_DIRECTIVE') {
        preprocessors.push(this.parsePreprocessor());
        continue;
      }

      if (tok.lexeme === '}') {
        this.addError(
          'Unmatched Brace',
          "Unexpected closing brace '}' with no matching opening brace '{'.",
          tok.line,
          tok.column,
          "Remove the extra '}' or add a matching opening '{'."
        );
        this.advance();
        continue;
      }

      if (tok.lexeme === ')' || tok.lexeme === ']') {
        this.addError(
          'Unmatched Bracket',
          `Unexpected closing '${tok.lexeme}' with no matching opening bracket.`,
          tok.line,
          tok.column,
          `Remove the stray '${tok.lexeme}' or balance the brackets.`
        );
        this.advance();
        continue;
      }

      const stmt = this.parseTopLevelItem();
      if (stmt) {
        body.push(stmt);
      }
    }

    const program: ProgramNode = {
      kind: 'Program',
      preprocessors,
      body,
      loc: { line: 1, column: 1 },
    };

    return {
      ast: program,
      errors: this.errors,
      warnings: this.warnings,
      succeeded: this.errors.length === 0,
    };
  }

  private parsePreprocessor(): PreprocessorNode {
    const tok = this.advance()!;
    const trimmed = tok.lexeme.trim();
    const isStdioInclude = /^#\s*include\s*<\s*stdio\.h\s*>$/.test(trimmed);

    if (!isStdioInclude) {
      this.addError(
        'Unsupported C Feature',
        `Preprocessor directive '${trimmed}' is not supported in this educational C subset.`,
        tok.line,
        tok.column,
        'Only #include <stdio.h> is supported in this educational compiler.',
        tok.endColumn
      );
    }

    return {
      kind: 'Preprocessor',
      directive: trimmed,
      supported: isStdioInclude,
      loc: { line: tok.line, column: tok.column },
    };
  }

  private parseTopLevelItem(): ASTNode | null {
    const tok = this.peek();
    if (!tok) return null;

    if (tok.type === 'KEYWORD' && UNSUPPORTED_KEYWORDS.has(tok.lexeme)) {
      this.addError(
        'Unsupported C Feature',
        `Keyword '${tok.lexeme}' is not part of the supported C subset.`,
        tok.line,
        tok.column,
        'Use int, float, double, char, void, if/else, while, for, and functions.',
        tok.endColumn
      );
      this.advance();
      this.synchronize(false);
      return null;
    }

    // Lookahead for FunctionDecl: Type IDENTIFIER "("
    if (this.isTypeKeyword(tok)) {
      const next1 = this.peek(1);
      const next2 = this.peek(2);
      if (next1 && next1.type === 'IDENTIFIER' && next2 && next2.lexeme === '(') {
        return this.parseFunctionDecl();
      }
      // Pointer syntax check: Type * ...
      if (next1 && next1.lexeme === '*') {
        this.addError(
          'Unsupported C Feature',
          'Pointers (*) are not supported in this educational C subset.',
          next1.line,
          next1.column,
          'Declare scalar variables (int, float, double, char) instead of pointers.'
        );
        this.advance();
        this.synchronize(false);
        return null;
      }
      return this.parseVarDecl(true);
    }

    return this.parseStatement();
  }

  private parseFunctionDecl(): FunctionDeclNode | null {
    const typeTok = this.advance()!;
    const nameTok = this.advance()!;
    const openParen = this.advance()!; // '('
    const params: ParamNode[] = [];

    if (!this.check(')')) {
      // Allow `int main(void)`
      if (this.check('void') && this.peek(1)?.lexeme === ')') {
        this.advance();
      } else {
        while (!this.isAtEnd() && !this.check(')') && !this.check('{')) {
          const pTypeTok = this.peek();
          if (!this.isTypeKeyword(pTypeTok) || pTypeTok?.lexeme === 'void') {
            this.addError(
              'Invalid Parameter',
              `Expected parameter type (int, float, double, char) in function '${nameTok.lexeme}'.`,
              pTypeTok ? pTypeTok.line : openParen.line,
              pTypeTok ? pTypeTok.column : openParen.column,
              'Specify a valid parameter type and name, e.g., int x.'
            );
            while (!this.isAtEnd() && !this.check(',') && !this.check(')') && !this.check('{')) {
              this.advance();
            }
            if (this.match(',')) continue;
            break;
          }
          this.advance();
          const pNameTok = this.peek();
          if (!pNameTok || pNameTok.type !== 'IDENTIFIER') {
            this.addError(
              'Invalid Parameter',
              `Expected parameter name after '${pTypeTok!.lexeme}'.`,
              pNameTok ? pNameTok.line : pTypeTok!.line,
              pNameTok ? pNameTok.column : pTypeTok!.endColumn,
              'Provide an identifier name for the parameter.'
            );
            break;
          }
          this.advance();
          params.push({
            name: pNameTok.lexeme,
            dataType: pTypeTok!.lexeme as DataType,
            loc: { line: pTypeTok!.line, column: pTypeTok!.column },
          });
          if (!this.match(',')) break;
        }
      }
    }

    this.expectClosingParen(`parameter list of '${nameTok.lexeme}'`, openParen);

    if (!this.check('{')) {
      const cur = this.peek();
      if (this.match(';')) {
        this.addError(
          'Unsupported C Feature',
          `Forward function prototypes without a body ('${nameTok.lexeme}(...);') are not supported.`,
          typeTok.line,
          typeTok.column,
          'Define the full function body { ... } before calling it.'
        );
        return null;
      }
      this.addError(
        'Missing Brace',
        `Expected '{' to start body of function '${nameTok.lexeme}'.`,
        cur ? cur.line : nameTok.line,
        cur ? cur.column : nameTok.endColumn,
        `Add '{' after '${nameTok.lexeme}(...)' to begin the function body.`
      );
      return null;
    }

    const body = this.parseBlock();

    return {
      kind: 'FunctionDecl',
      returnType: typeTok.lexeme as DataType,
      name: nameTok.lexeme,
      params,
      body,
      loc: { line: typeTok.line, column: typeTok.column },
    };
  }

  private parseBlock(): BlockNode {
    const openBrace = this.advance()!; // '{'
    const statements: ASTNode[] = [];

    while (!this.isAtEnd() && !this.check('}')) {
      const stmt = this.parseStatement();
      if (stmt) {
        statements.push(stmt);
      }
    }

    if (!this.match('}')) {
      const prev = this.previous();
      this.addError(
        'Missing Brace',
        `Expected closing '}' for block opened at line ${openBrace.line}, column ${openBrace.column}.`,
        prev ? prev.line : openBrace.line,
        prev ? prev.endColumn : openBrace.column,
        `Add a closing '}' to match '{' on line ${openBrace.line}.`
      );
    }

    return {
      kind: 'Block',
      statements,
      loc: { line: openBrace.line, column: openBrace.column },
    };
  }

  private parseVarDecl(requireSemicolon: boolean): VarDeclNode | null {
    const typeTok = this.advance()!;
    if (typeTok.lexeme === 'void') {
      this.addError(
        'Invalid Variable Type',
        "Variables cannot be declared with type 'void'.",
        typeTok.line,
        typeTok.column,
        'Use int, float, double, or char for variable declarations.'
      );
      this.synchronize();
      return null;
    }

    const declarators: VarDeclaratorNode[] = [];

    while (!this.isAtEnd()) {
      const cur = this.peek();
      if (cur && cur.lexeme === '*') {
        this.addError(
          'Unsupported C Feature',
          'Pointers (*) are not supported in this educational C subset.',
          cur.line,
          cur.column,
          'Remove * and declare a scalar variable.'
        );
        this.advance();
        continue;
      }

      const nameTok = this.peek();
      if (!nameTok || nameTok.type !== 'IDENTIFIER') {
        this.addError(
          'Invalid Declaration',
          `Expected variable identifier after '${typeTok.lexeme}'.`,
          nameTok ? nameTok.line : typeTok.line,
          nameTok ? nameTok.column : typeTok.endColumn,
          'Provide a valid variable name, e.g., int count = 0;'
        );
        this.synchronize();
        break;
      }
      this.advance();

      // Check unsupported array syntax: int arr[10];
      if (this.check('[')) {
        const bracket = this.peek()!;
        this.addError(
          'Unsupported C Feature',
          `Arrays ('${nameTok.lexeme}[...]') are not supported in this educational C subset.`,
          bracket.line,
          bracket.column,
          'Use individual scalar variables (int, float, double, char) instead.'
        );
        while (!this.isAtEnd() && !this.check(';') && !this.check('}')) {
          this.advance();
        }
        break;
      }

      let initializer: ExpressionNode | null = null;
      if (this.match('=')) {
        const eqPrev = this.previous()!;
        if (this.check(';') || this.check(',') || this.check('}')) {
          this.addError(
            'Missing Operand',
            `Expected expression after '=' in initialization of '${nameTok.lexeme}'.`,
            eqPrev.line,
            eqPrev.endColumn,
            `Provide an initial value after '=', e.g., ${nameTok.lexeme} = 0.`
          );
        } else {
          initializer = this.parseExpression();
        }
      }

      declarators.push({
        name: nameTok.lexeme,
        initializer,
        loc: { line: nameTok.line, column: nameTok.column },
      });

      if (!this.match(',')) {
        break;
      }
    }

    if (requireSemicolon) {
      this.expectSemicolon('variable declaration');
    }

    return {
      kind: 'VarDecl',
      dataType: typeTok.lexeme as DataType,
      declarators,
      loc: { line: typeTok.line, column: typeTok.column },
    };
  }

  private parseStatement(): ASTNode | null {
    const tok = this.peek();
    if (!tok) return null;

    if (tok.type === 'PREPROCESSOR_DIRECTIVE') {
      return this.parsePreprocessor();
    }

    if (tok.type === 'KEYWORD' && UNSUPPORTED_KEYWORDS.has(tok.lexeme)) {
      this.addError(
        'Unsupported C Feature',
        `Keyword '${tok.lexeme}' is not supported in this educational C subset.`,
        tok.line,
        tok.column,
        'Rewrite using supported constructs (if/else, while, for, int/float/double/char).',
        tok.endColumn
      );
      this.advance();
      this.synchronize();
      return null;
    }

    if (tok.lexeme === ';') {
      this.advance();
      return { kind: 'EmptyStmt', loc: { line: tok.line, column: tok.column } };
    }

    if (tok.lexeme === '{') {
      return this.parseBlock();
    }

    if (tok.lexeme === ')' || tok.lexeme === ']' || tok.lexeme === '[') {
      this.addError(
        'Unmatched Bracket',
        `Unexpected '${tok.lexeme}' in statement.`,
        tok.line,
        tok.column,
        `Check for missing or extra '${tok.lexeme}' on line ${tok.line}.`
      );
      this.advance();
      return null;
    }

    if (this.isTypeKeyword(tok)) {
      return this.parseVarDecl(true);
    }

    if (tok.lexeme === 'if') return this.parseIfStmt();
    if (tok.lexeme === 'while') return this.parseWhileStmt();
    if (tok.lexeme === 'do') return this.parseDoWhileStmt();
    if (tok.lexeme === 'for') return this.parseForStmt();
    if (tok.lexeme === 'return') return this.parseReturnStmt();

    if (tok.lexeme === 'break') {
      this.advance();
      this.expectSemicolon("'break' statement");
      return { kind: 'BreakStmt', loc: { line: tok.line, column: tok.column } };
    }

    if (tok.lexeme === 'continue') {
      this.advance();
      this.expectSemicolon("'continue' statement");
      return { kind: 'ContinueStmt', loc: { line: tok.line, column: tok.column } };
    }

    if (tok.lexeme === 'else') {
      this.addError(
        'Invalid Statement',
        "'else' without a matching 'if' statement.",
        tok.line,
        tok.column,
        "Ensure 'else' immediately follows an 'if (...) { ... }' block."
      );
      this.advance();
      return null;
    }

    const expr = this.parseExpression();
    if (!expr) {
      this.synchronize();
      return null;
    }

    this.expectSemicolon('expression statement');
    return {
      kind: 'ExprStmt',
      expression: expr,
      loc: expr.loc,
    };
  }

  private parseIfStmt(): ASTNode {
    const ifTok = this.advance()!;
    let openParen: Token | null = null;
    if (this.check('(')) {
      openParen = this.advance();
    } else {
      this.addError(
        'Missing Parenthesis',
        "Expected '(' after 'if'.",
        ifTok.line,
        ifTok.endColumn,
        "Wrap the condition in parentheses: if (condition) { ... }"
      );
    }

    const condition = this.parseExpression() ?? {
      kind: 'Literal',
      literalType: 'int',
      raw: '0',
      value: 0,
      loc: this.locFromToken(this.peek()),
    };

    if (openParen) {
      this.expectClosingParen("'if' condition", openParen);
    } else if (this.check(')')) {
      this.advance();
    }

    const consequent = this.parseStatement() ?? {
      kind: 'EmptyStmt',
      loc: this.locFromToken(this.peek()),
    };

    let alternate: ASTNode | null = null;
    if (this.match('else')) {
      alternate = this.parseStatement();
    }

    return {
      kind: 'IfStmt',
      condition,
      consequent,
      alternate,
      loc: { line: ifTok.line, column: ifTok.column },
    };
  }

  private parseWhileStmt(): ASTNode {
    const whileTok = this.advance()!;
    let openParen: Token | null = null;
    if (this.check('(')) {
      openParen = this.advance();
    } else {
      this.addError(
        'Missing Parenthesis',
        "Expected '(' after 'while'.",
        whileTok.line,
        whileTok.endColumn,
        "Wrap the loop condition in parentheses: while (condition) { ... }"
      );
    }

    const condition = this.parseExpression() ?? {
      kind: 'Literal',
      literalType: 'int',
      raw: '0',
      value: 0,
      loc: this.locFromToken(this.peek()),
    };

    if (openParen) {
      this.expectClosingParen("'while' condition", openParen);
    } else if (this.check(')')) {
      this.advance();
    }

    const body = this.parseStatement() ?? {
      kind: 'EmptyStmt',
      loc: this.locFromToken(this.peek()),
    };

    return {
      kind: 'WhileStmt',
      condition,
      body,
      loc: { line: whileTok.line, column: whileTok.column },
    };
  }

  private parseDoWhileStmt(): ASTNode {
    const doTok = this.advance()!;
    const body = this.parseStatement() ?? {
      kind: 'EmptyStmt',
      loc: this.locFromToken(this.peek()),
    };

    if (!this.match('while')) {
      const cur = this.peek();
      this.addError(
        'Invalid Statement',
        "Expected 'while' after 'do' loop body.",
        cur ? cur.line : doTok.line,
        cur ? cur.column : doTok.endColumn,
        "Complete the do-while loop with 'while (condition);'."
      );
      return {
        kind: 'DoWhileStmt',
        body,
        condition: { kind: 'Literal', literalType: 'int', raw: '0', value: 0, loc: body.loc },
        loc: { line: doTok.line, column: doTok.column },
      };
    }

    let openParen: Token | null = null;
    if (this.check('(')) {
      openParen = this.advance();
    } else {
      this.addError(
        'Missing Parenthesis',
        "Expected '(' after 'while' in do-while loop.",
        this.locFromToken(this.peek()).line,
        this.locFromToken(this.peek()).column,
        'Add parentheses around the while condition.'
      );
    }

    const condition = this.parseExpression() ?? {
      kind: 'Literal',
      literalType: 'int',
      raw: '0',
      value: 0,
      loc: this.locFromToken(this.peek()),
    };

    if (openParen) {
      this.expectClosingParen("'do-while' condition", openParen);
    }
    this.expectSemicolon('do-while statement');

    return {
      kind: 'DoWhileStmt',
      body,
      condition,
      loc: { line: doTok.line, column: doTok.column },
    };
  }

  private parseForStmt(): ForStmtNode {
    const forTok = this.advance()!;
    let openParen: Token | null = null;
    if (this.check('(')) {
      openParen = this.advance();
    } else {
      this.addError(
        'Missing Parenthesis',
        "Expected '(' after 'for'.",
        forTok.line,
        forTok.endColumn,
        'Use syntax: for (init; condition; update) { ... }'
      );
    }

    // Init clause
    let init: VarDeclNode | ExpressionNode | null = null;
    if (this.match(';')) {
      init = null;
    } else if (this.isTypeKeyword(this.peek())) {
      init = this.parseVarDecl(true);
    } else {
      init = this.parseExpression();
      this.expectSemicolon("'for' loop initializer");
    }

    // Condition clause
    let condition: ExpressionNode | null = null;
    if (!this.check(';')) {
      condition = this.parseExpression();
    }
    this.expectSemicolon("'for' loop condition");

    // Update clause
    let update: ExpressionNode | null = null;
    if (!this.check(')') && !this.check('{')) {
      update = this.parseExpression();
    }

    if (openParen) {
      this.expectClosingParen("'for' header", openParen);
    } else if (this.check(')')) {
      this.advance();
    }

    const body = this.parseStatement() ?? {
      kind: 'EmptyStmt',
      loc: this.locFromToken(this.peek()),
    };

    return {
      kind: 'ForStmt',
      init,
      condition,
      update,
      body,
      loc: { line: forTok.line, column: forTok.column },
    };
  }

  private parseReturnStmt(): ASTNode {
    const retTok = this.advance()!;
    let argument: ExpressionNode | null = null;
    if (!this.check(';') && !this.check('}')) {
      argument = this.parseExpression();
    }
    this.expectSemicolon("'return' statement");
    return {
      kind: 'ReturnStmt',
      argument,
      loc: { line: retTok.line, column: retTok.column },
    };
  }

  // Expression hierarchy
  private parseExpression(): ExpressionNode | null {
    return this.parseAssignment();
  }

  private parseAssignment(): ExpressionNode | null {
    const left = this.parseTernaryOrLogicalOr();
    if (!left) return null;

    const tok = this.peek();
    if (tok && tok.type === 'ASSIGNMENT_OPERATOR') {
      const opTok = this.advance()!;
      if (left.kind !== 'Identifier') {
        this.addError(
          'Invalid Assignment Target',
          'Left-hand side of assignment must be a variable identifier.',
          left.loc.line,
          left.loc.column,
          'Assign to a declared variable name, e.g., x = 10;.'
        );
        this.parseAssignment();
        return left;
      }

      if (this.check(';') || this.check(')') || this.check(',') || this.check('}')) {
        this.addError(
          'Missing Operand',
          `Expected right-hand expression after '${opTok.lexeme}'.`,
          opTok.line,
          opTok.endColumn,
          `Provide a value or expression after '${opTok.lexeme}'.`
        );
        return left;
      }

      const right = this.parseAssignment();
      if (!right) return left;

      return {
        kind: 'AssignExpr',
        operator: opTok.lexeme,
        target: left,
        value: right,
        loc: left.loc,
      };
    }

    return left;
  }

  private parseTernaryOrLogicalOr(): ExpressionNode | null {
    const expr = this.parseLogicalOr();
    if (expr && this.check('?')) {
      const qTok = this.advance()!;
      this.addError(
        'Unsupported C Feature',
        'Ternary conditional operator (? :) is not supported in this educational C subset.',
        qTok.line,
        qTok.column,
        'Use an if / else statement instead of ? :.'
      );
      this.synchronize();
    }
    return expr;
  }

  private parseLogicalOr(): ExpressionNode | null {
    let left = this.parseLogicalAnd();
    if (!left) return null;

    while (this.check('||')) {
      const op = this.advance()!;
      const right = this.parseLogicalAnd();
      if (!right) {
        this.addError(
          'Missing Operand',
          `Expected right operand after '${op.lexeme}'.`,
          op.line,
          op.endColumn,
          `Complete the expression after '${op.lexeme}'.`
        );
        break;
      }
      left = {
        kind: 'BinaryExpr',
        operator: op.lexeme,
        left,
        right,
        loc: left.loc,
      };
    }
    return left;
  }

  private parseLogicalAnd(): ExpressionNode | null {
    let left = this.parseBitwiseCheck();
    if (!left) return null;

    while (this.check('&&')) {
      const op = this.advance()!;
      const right = this.parseBitwiseCheck();
      if (!right) {
        this.addError(
          'Missing Operand',
          `Expected right operand after '${op.lexeme}'.`,
          op.line,
          op.endColumn,
          `Complete the expression after '${op.lexeme}'.`
        );
        break;
      }
      left = {
        kind: 'BinaryExpr',
        operator: op.lexeme,
        left,
        right,
        loc: left.loc,
      };
    }
    return left;
  }

  private parseBitwiseCheck(): ExpressionNode | null {
    const left = this.parseEquality();
    if (!left) return null;

    const tok = this.peek();
    if (tok && tok.type === 'BITWISE_OPERATOR') {
      this.advance();
      this.addError(
        'Unsupported C Feature',
        `Bitwise operator '${tok.lexeme}' is not supported in this educational C subset.`,
        tok.line,
        tok.column,
        'Use arithmetic (+, -, *, /, %) or logical (&&, ||, !) operators instead.'
      );
      this.parseEquality();
    }
    return left;
  }

  private parseEquality(): ExpressionNode | null {
    let left = this.parseRelational();
    if (!left) return null;

    while (this.check('==') || this.check('!=')) {
      const op = this.advance()!;
      const right = this.parseRelational();
      if (!right) {
        this.addError(
          'Missing Operand',
          `Expected right operand after comparison operator '${op.lexeme}'.`,
          op.line,
          op.endColumn,
          `Provide a value to compare after '${op.lexeme}'.`
        );
        break;
      }
      left = {
        kind: 'BinaryExpr',
        operator: op.lexeme,
        left,
        right,
        loc: left.loc,
      };
    }
    return left;
  }

  private parseRelational(): ExpressionNode | null {
    let left = this.parseAdditive();
    if (!left) return null;

    while (this.check('<') || this.check('<=') || this.check('>') || this.check('>=')) {
      const op = this.advance()!;
      const right = this.parseAdditive();
      if (!right) {
        this.addError(
          'Missing Operand',
          `Expected right operand after relational operator '${op.lexeme}'.`,
          op.line,
          op.endColumn,
          `Provide a value to compare after '${op.lexeme}'.`
        );
        break;
      }
      left = {
        kind: 'BinaryExpr',
        operator: op.lexeme,
        left,
        right,
        loc: left.loc,
      };
    }
    return left;
  }

  private parseAdditive(): ExpressionNode | null {
    let left = this.parseMultiplicative();
    if (!left) return null;

    while (this.check('+') || this.check('-')) {
      const op = this.advance()!;
      const right = this.parseMultiplicative();
      if (!right) {
        this.addError(
          'Missing Operand',
          `Expected right operand after '${op.lexeme}'.`,
          op.line,
          op.endColumn,
          `Add an expression or number after '${op.lexeme}'.`
        );
        break;
      }
      left = {
        kind: 'BinaryExpr',
        operator: op.lexeme,
        left,
        right,
        loc: left.loc,
      };
    }
    return left;
  }

  private parseMultiplicative(): ExpressionNode | null {
    let left = this.parseUnary();
    if (!left) return null;

    while (this.check('*') || this.check('/') || this.check('%')) {
      const op = this.advance()!;
      const right = this.parseUnary();
      if (!right) {
        this.addError(
          'Missing Operand',
          `Expected right operand after '${op.lexeme}'.`,
          op.line,
          op.endColumn,
          `Add an expression or number after '${op.lexeme}'.`
        );
        break;
      }
      left = {
        kind: 'BinaryExpr',
        operator: op.lexeme,
        left,
        right,
        loc: left.loc,
      };
    }
    return left;
  }

  private parseUnary(): ExpressionNode | null {
    const tok = this.peek();
    if (!tok) return null;

    if (tok.lexeme === '&') {
      this.advance();
      this.addError(
        'Unsupported C Feature',
        "Address-of operator '&' and pointers are not supported in this educational C subset.",
        tok.line,
        tok.column,
        'Pass variables directly by value instead of using pointers.'
      );
      return this.parseUnary();
    }

    if (tok.lexeme === '*') {
      this.advance();
      this.addError(
        'Unsupported C Feature',
        "Pointer dereference operator '*' or missing left operand before '*'.",
        tok.line,
        tok.column,
        'Pointers are unsupported; for multiplication, provide an operand before *.'
      );
      return this.parseUnary();
    }

    if (
      tok.lexeme === '+' ||
      tok.lexeme === '-' ||
      tok.lexeme === '!' ||
      tok.lexeme === '++' ||
      tok.lexeme === '--'
    ) {
      const op = this.advance()!;
      const operand = this.parseUnary();
      if (!operand) {
        this.addError(
          'Missing Operand',
          `Expected operand after unary operator '${op.lexeme}'.`,
          op.line,
          op.endColumn,
          `Provide a variable or expression after '${op.lexeme}'.`
        );
        return null;
      }
      return {
        kind: 'UnaryExpr',
        operator: op.lexeme,
        operand,
        prefix: true,
        loc: { line: op.line, column: op.column },
      };
    }

    return this.parsePostfix();
  }

  private parsePostfix(): ExpressionNode | null {
    let expr = this.parsePrimary();
    if (!expr) return null;

    while (!this.isAtEnd()) {
      const tok = this.peek();
      if (!tok) break;

      // Postfix ++ / --
      if (tok.lexeme === '++' || tok.lexeme === '--') {
        const op = this.advance()!;
        if (expr.kind !== 'Identifier') {
          this.addError(
            'Invalid Operand',
            `Postfix '${op.lexeme}' can only be applied to a variable identifier.`,
            op.line,
            op.column,
            `Apply '${op.lexeme}' to a variable name, e.g., i++.`
          );
        } else {
          expr = {
            kind: 'UnaryExpr',
            operator: op.lexeme,
            operand: expr,
            prefix: false,
            loc: expr.loc,
          };
        }
        continue;
      }

      // Function call
      if (tok.lexeme === '(' && expr.kind === 'Identifier') {
        const openParen = this.advance()!;
        const args: ExpressionNode[] = [];

        if (!this.check(')')) {
          while (!this.isAtEnd() && !this.check(')') && !this.check(';')) {
            const arg = this.parseExpression();
            if (arg) {
              args.push(arg);
            } else {
              break;
            }
            if (!this.match(',')) break;
          }
        }
        this.expectClosingParen(`call to '${expr.name}'`, openParen);

        expr = {
          kind: 'CallExpr',
          callee: expr.name,
          arguments: args,
          loc: expr.loc,
        };
        continue;
      }

      // Unsupported array indexing
      if (tok.lexeme === '[') {
        const bracket = this.advance()!;
        this.addError(
          'Unsupported C Feature',
          'Array indexing ([...]) is not supported in this educational C subset.',
          bracket.line,
          bracket.column,
          'Use scalar variables instead of arrays.'
        );
        while (!this.isAtEnd() && !this.check(']') && !this.check(';')) {
          this.advance();
        }
        this.match(']');
        continue;
      }

      break;
    }

    return expr;
  }

  private parsePrimary(): ExpressionNode | null {
    const tok = this.peek();
    if (!tok) return null;

    if (tok.type === 'INTEGER_LITERAL') {
      this.advance();
      return {
        kind: 'Literal',
        literalType: 'int',
        raw: tok.lexeme,
        value: parseInt(tok.lexeme, 10),
        loc: { line: tok.line, column: tok.column },
      };
    }

    if (tok.type === 'FLOAT_LITERAL') {
      this.advance();
      return {
        kind: 'Literal',
        literalType: 'float',
        raw: tok.lexeme,
        value: parseFloat(tok.lexeme.replace(/[fF]$/, '')),
        loc: { line: tok.line, column: tok.column },
      };
    }

    if (tok.type === 'CHAR_LITERAL') {
      this.advance();
      const inner = tok.lexeme.slice(1, -1);
      const charVal = inner.startsWith('\\')
        ? inner === '\\n'
          ? '\n'
          : inner === '\\t'
          ? '\t'
          : inner === '\\0'
          ? '\0'
          : inner[1] || ''
        : inner;
      return {
        kind: 'Literal',
        literalType: 'char',
        raw: tok.lexeme,
        value: charVal,
        loc: { line: tok.line, column: tok.column },
      };
    }

    if (tok.type === 'STRING_LITERAL') {
      this.advance();
      return {
        kind: 'Literal',
        literalType: 'string',
        raw: tok.lexeme,
        value: tok.lexeme.slice(1, -1),
        loc: { line: tok.line, column: tok.column },
      };
    }

    if (tok.type === 'IDENTIFIER') {
      this.advance();
      return {
        kind: 'Identifier',
        name: tok.lexeme,
        loc: { line: tok.line, column: tok.column },
      };
    }

    if (tok.lexeme === '(') {
      const openParen = this.advance()!;
      if (this.check(')')) {
        this.advance();
        this.addError(
          'Invalid Expression',
          'Empty parentheses () are not a valid expression.',
          openParen.line,
          openParen.column,
          'Place a valid expression inside the parentheses.'
        );
        return null;
      }
      const expr = this.parseExpression();
      this.expectClosingParen('parenthesized expression', openParen);
      return expr;
    }

    this.addError(
      'Unexpected Token',
      `Unexpected token '${tok.lexeme}' while parsing expression.`,
      tok.line,
      tok.column,
      `Check syntax around '${tok.lexeme}'.`
    );
    this.advance();
    return null;
  }
}

export function parse(tokens: Token[]): ParserResult {
  const parser = new RecursiveDescentParser(tokens);
  return parser.parseProgram();
}
