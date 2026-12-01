import { C_KEYWORDS } from './grammar';
import { CompilerDiagnostic, LexerResult, Token, TokenCategory } from '../types/compiler';

function isAlpha(ch: string): boolean {
  return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_';
}

function isDigit(ch: string): boolean {
  return ch >= '0' && ch <= '9';
}

function isAlphaNumeric(ch: string): boolean {
  return isAlpha(ch) || isDigit(ch);
}

export function tokenize(source: string): LexerResult {
  const tokens: Token[] = [];
  const allTokens: Token[] = [];
  const errors: CompilerDiagnostic[] = [];
  const warnings: CompilerDiagnostic[] = [];
  const invalidCharacters: { char: string; line: number; column: number }[] = [];
  const categoryCounts: Record<string, number> = {};

  let i = 0;
  let line = 1;
  let column = 1;
  let commentCount = 0;
  let tokenIndex = 1;
  let allTokenIndex = 1;

  const pushToken = (
    lexeme: string,
    type: TokenCategory,
    startLine: number,
    startCol: number,
    endCol: number,
    includeInStream = true
  ) => {
    const tokenForAll: Token = {
      index: allTokenIndex++,
      lexeme,
      type,
      line: startLine,
      column: startCol,
      endColumn: endCol,
    };
    allTokens.push(tokenForAll);
    categoryCounts[type] = (categoryCounts[type] || 0) + 1;

    if (includeInStream) {
      tokens.push({
        ...tokenForAll,
        index: tokenIndex++,
      });
    }
  };

  const addError = (
    errorType: string,
    message: string,
    errLine: number,
    errCol: number,
    endCol: number,
    suggestion?: string
  ) => {
    errors.push({
      id: `lex-${errLine}-${errCol}-${errors.length + 1}`,
      phase: 'lexical',
      severity: 'error',
      errorType,
      message,
      line: errLine,
      column: errCol,
      endColumn: endCol,
      suggestion,
    });
  };

  while (i < source.length) {
    const ch = source[i];

    // Whitespace
    if (ch === ' ' || ch === '\t' || ch === '\r') {
      i++;
      column++;
      continue;
    }

    if (ch === '\n') {
      i++;
      line++;
      column = 1;
      continue;
    }

    // Single-line comment //
    if (ch === '/' && source[i + 1] === '/') {
      const startCol = column;
      let lexeme = '';
      while (i < source.length && source[i] !== '\n') {
        lexeme += source[i];
        i++;
        column++;
      }
      commentCount++;
      pushToken(lexeme, 'COMMENT', line, startCol, column, false);
      continue;
    }

    // Multi-line comment /* ... */
    if (ch === '/' && source[i + 1] === '*') {
      const startLine = line;
      const startCol = column;
      let lexeme = '/*';
      i += 2;
      column += 2;
      let closed = false;

      while (i < source.length) {
        if (source[i] === '*' && source[i + 1] === '/') {
          lexeme += '*/';
          i += 2;
          column += 2;
          closed = true;
          break;
        }
        if (source[i] === '\n') {
          lexeme += '\n';
          i++;
          line++;
          column = 1;
        } else {
          lexeme += source[i];
          i++;
          column++;
        }
      }

      if (!closed) {
        addError(
          'Unterminated Comment',
          'Multi-line comment started with /* was not closed before end of file.',
          startLine,
          startCol,
          startCol + 2,
          'Add a closing */ delimiter to terminate the comment block.'
        );
      } else {
        commentCount++;
        pushToken(lexeme, 'COMMENT', startLine, startCol, column, false);
      }
      continue;
    }

    // Preprocessor directive (#...)
    if (ch === '#') {
      const startLine = line;
      const startCol = column;
      let lexeme = '';
      while (i < source.length && source[i] !== '\n' && source[i] !== '\r') {
        lexeme += source[i];
        i++;
        column++;
      }
      pushToken(lexeme.trimEnd(), 'PREPROCESSOR_DIRECTIVE', startLine, startCol, column, true);
      continue;
    }

    // String literal "..."
    if (ch === '"') {
      const startLine = line;
      const startCol = column;
      let lexeme = '"';
      i++;
      column++;
      let closed = false;

      while (i < source.length) {
        const cur = source[i];
        if (cur === '\\' && i + 1 < source.length) {
          lexeme += cur + source[i + 1];
          i += 2;
          column += 2;
          continue;
        }
        if (cur === '"') {
          lexeme += '"';
          i++;
          column++;
          closed = true;
          break;
        }
        if (cur === '\n') {
          break;
        }
        lexeme += cur;
        i++;
        column++;
      }

      if (!closed) {
        addError(
          'Unterminated String Literal',
          `String literal starting at line ${startLine}, column ${startCol} is missing a closing quote (").`,
          startLine,
          startCol,
          column,
          'Add a closing double quote " at the end of the string.'
        );
      } else {
        pushToken(lexeme, 'STRING_LITERAL', startLine, startCol, column, true);
      }
      continue;
    }

    // Character literal '...'
    if (ch === "'") {
      const startLine = line;
      const startCol = column;
      let lexeme = "'";
      i++;
      column++;
      let closed = false;

      while (i < source.length) {
        const cur = source[i];
        if (cur === '\\' && i + 1 < source.length) {
          lexeme += cur + source[i + 1];
          i += 2;
          column += 2;
          continue;
        }
        if (cur === "'") {
          lexeme += "'";
          i++;
          column++;
          closed = true;
          break;
        }
        if (cur === '\n') {
          break;
        }
        lexeme += cur;
        i++;
        column++;
      }

      if (!closed) {
        addError(
          'Unterminated Character Literal',
          `Character literal starting at line ${startLine}, column ${startCol} is missing a closing single quote (').`,
          startLine,
          startCol,
          column,
          "Wrap a single character in single quotes, e.g. 'a'."
        );
      } else {
        const inner = lexeme.slice(1, -1);
        if (inner.length === 0) {
          addError(
            'Empty Character Literal',
            'Empty character constant is not valid in C.',
            startLine,
            startCol,
            column,
            "Provide a character inside single quotes, e.g. 'x' or '\\0'."
          );
        } else if (inner.length > 1 && !inner.startsWith('\\')) {
          addError(
            'Invalid Character Literal',
            `Character literal ${lexeme} contains multiple characters.`,
            startLine,
            startCol,
            column,
            'Use double quotes "..." for strings or a single character inside \'...\'.'
          );
        } else {
          pushToken(lexeme, 'CHAR_LITERAL', startLine, startCol, column, true);
        }
      }
      continue;
    }

    // Numeric literal (integer or float)
    if (isDigit(ch) || (ch === '.' && i + 1 < source.length && isDigit(source[i + 1]))) {
      const startCol = column;
      let lexeme = '';
      let isFloat = false;
      let dotCount = 0;

      while (i < source.length && (isDigit(source[i]) || source[i] === '.')) {
        if (source[i] === '.') {
          dotCount++;
          isFloat = true;
        }
        lexeme += source[i];
        i++;
        column++;
      }

      // Optional scientific notation e/E
      if (i < source.length && (source[i] === 'e' || source[i] === 'E')) {
        isFloat = true;
        lexeme += source[i];
        i++;
        column++;
        if (i < source.length && (source[i] === '+' || source[i] === '-')) {
          lexeme += source[i];
          i++;
          column++;
        }
        if (i < source.length && isDigit(source[i])) {
          while (i < source.length && isDigit(source[i])) {
            lexeme += source[i];
            i++;
            column++;
          }
        } else {
          addError(
            'Malformed Floating-Point Literal',
            `Invalid exponent in numeric literal "${lexeme}".`,
            line,
            startCol,
            column,
            'Provide digits after the exponent marker (e.g., 1.5e2).'
          );
          continue;
        }
      }

      // Optional float suffix f/F
      if (i < source.length && (source[i] === 'f' || source[i] === 'F')) {
        isFloat = true;
        lexeme += source[i];
        i++;
        column++;
      }

      // Check for invalid identifier characters directly attached to number (e.g., 12abc)
      if (i < source.length && isAlpha(source[i])) {
        while (i < source.length && isAlphaNumeric(source[i])) {
          lexeme += source[i];
          i++;
          column++;
        }
        addError(
          'Invalid Numeric Literal',
          `Invalid numeric constant or identifier "${lexeme}". Identifiers cannot start with a digit.`,
          line,
          startCol,
          column,
          'Rename the identifier so it starts with a letter or underscore (_).'
        );
        continue;
      }

      if (dotCount > 1) {
        addError(
          'Invalid Floating-Point Literal',
          `Numeric literal "${lexeme}" contains multiple decimal points.`,
          line,
          startCol,
          column,
          'Remove the extra decimal point from the floating-point number.'
        );
        continue;
      }

      pushToken(
        lexeme,
        isFloat ? 'FLOAT_LITERAL' : 'INTEGER_LITERAL',
        line,
        startCol,
        column,
        true
      );
      continue;
    }

    // Identifiers and Keywords
    if (isAlpha(ch)) {
      const startCol = column;
      let lexeme = '';
      while (i < source.length && isAlphaNumeric(source[i])) {
        lexeme += source[i];
        i++;
        column++;
      }
      const category: TokenCategory = C_KEYWORDS.has(lexeme) ? 'KEYWORD' : 'IDENTIFIER';
      pushToken(lexeme, category, line, startCol, column, true);
      continue;
    }

    // Multi-character operators
    const twoChar = source.slice(i, i + 2);
    const startCol = column;

    if (twoChar === '++' || twoChar === '--') {
      i += 2;
      column += 2;
      pushToken(twoChar, 'UNARY_OPERATOR', line, startCol, column, true);
      continue;
    }

    if (twoChar === '==' || twoChar === '!=' || twoChar === '<=' || twoChar === '>=') {
      i += 2;
      column += 2;
      pushToken(twoChar, 'RELATIONAL_OPERATOR', line, startCol, column, true);
      continue;
    }

    if (twoChar === '&&' || twoChar === '||') {
      i += 2;
      column += 2;
      pushToken(twoChar, 'LOGICAL_OPERATOR', line, startCol, column, true);
      continue;
    }

    if (twoChar === '+=' || twoChar === '-=' || twoChar === '*=' || twoChar === '/=' || twoChar === '%=') {
      i += 2;
      column += 2;
      pushToken(twoChar, 'ASSIGNMENT_OPERATOR', line, startCol, column, true);
      continue;
    }

    if (twoChar === '<<' || twoChar === '>>') {
      i += 2;
      column += 2;
      pushToken(twoChar, 'BITWISE_OPERATOR', line, startCol, column, true);
      continue;
    }

    // Single-character operators and symbols
    if (ch === '=') {
      i++;
      column++;
      pushToken(ch, 'ASSIGNMENT_OPERATOR', line, startCol, column, true);
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '%') {
      i++;
      column++;
      pushToken(ch, 'ARITHMETIC_OPERATOR', line, startCol, column, true);
      continue;
    }

    if (ch === '<' || ch === '>') {
      i++;
      column++;
      pushToken(ch, 'RELATIONAL_OPERATOR', line, startCol, column, true);
      continue;
    }

    if (ch === '!') {
      i++;
      column++;
      pushToken(ch, 'LOGICAL_OPERATOR', line, startCol, column, true);
      continue;
    }

    if (ch === '&' || ch === '|' || ch === '^' || ch === '~') {
      i++;
      column++;
      pushToken(ch, 'BITWISE_OPERATOR', line, startCol, column, true);
      continue;
    }

    if (ch === ';' || ch === ',' || ch === '(' || ch === ')' || ch === '{' || ch === '}') {
      i++;
      column++;
      pushToken(ch, 'SEPARATOR', line, startCol, column, true);
      continue;
    }

    if (ch === '[' || ch === ']' || ch === ':' || ch === '?' || ch === '.') {
      i++;
      column++;
      pushToken(ch, 'SPECIAL_SYMBOL', line, startCol, column, true);
      continue;
    }

    // Invalid / unrecognized character
    invalidCharacters.push({ char: ch, line, column: startCol });
    addError(
      'Invalid Character',
      `Unexpected character '${ch}' (ASCII ${ch.charCodeAt(0)}) is not a valid C token.`,
      line,
      startCol,
      startCol + 1,
      `Remove or replace '${ch}' with valid C syntax.`
    );
    i++;
    column++;
  }

  return {
    tokens,
    allTokens,
    categoryCounts,
    errors,
    warnings,
    commentCount,
    invalidCharacters,
  };
}
