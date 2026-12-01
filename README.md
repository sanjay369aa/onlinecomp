# IntelliC Studio — Web-Based Intelligent Compiler

An educational, production-quality full-stack web application demonstrating the complete compiler pipeline for an educational subset of the **C programming language** with real-time error detection, Three Address Code (TAC) generation, multi-pass intermediate code optimization, safe interpretation, and optional Gemini AI explanations.

## Features

- **Real-Time Compiler Pipeline**: Debounced lexical, syntax, and semantic analysis as you type, with inline Monaco Editor markers and line/column jump links.
- **Module 1 — Lexical Analysis**: Tokenizes keywords, identifiers, operators (assignment, arithmetic, relational, logical, unary), integer/float/char/string literals, separators, special symbols, preprocessor directives, and comments with exact line & column numbers, plus a searchable/filterable token table and distribution chart.
- **Module 2 — Syntax Analysis**: Recursive-descent parser for the supported C subset with error recovery, Context-Free Grammar reference, and interactive collapsible Abstract Syntax Tree (AST) viewer.
- **Module 3 — Semantic Analysis**: Scoped Symbol Table tracking variable declarations, types (`int`, `float`, `double`, `char`, `void`), initial values, declaration lines, undeclared variables, duplicate declarations, type mismatches, and invalid returns.
- **Module 4 — Intermediate Code Generation**: Generates Three Address Code (TAC) with numbered temporaries (`t1`, `t2`, ...) and control-flow labels (`L1`, `L2`, ...).
- **Module 5 — Code Optimization**: Implements Constant Folding, Constant & Copy Propagation, Algebraic Simplification, Common Subexpression Elimination (CSE), and Dead Code Elimination with side-by-side comparison and instruction-count reduction metrics.
- **Safe Educational Execution Engine**: Controlled AST interpreter supporting arithmetic, conditionals, loops, functions, and `printf` formatting with infinite-loop step limits (never uses `eval()` or shell execution).
- **Optional Gemini AI Tutor**: Express backend using the official `@google/genai` SDK (`GEMINI_API_KEY` kept strictly on the server). All core compiler features work offline without an API key.
- **Dashboard, History & Documentation**: Real compilation analytics (Recharts), local compilation history & saved programs, Dark/Light theme, and student-friendly Compiler Design documentation.

## Supported C Subset

- **Types**: `int`, `float`, `double`, `char`, `void` (for functions)
- **Declarations & Expressions**: Variable declarations (including multi-declarators), arithmetic (`+`, `-`, `*`, `/`, `%`), relational (`<`, `<=`, `>`, `>=`, `==`, `!=`), logical (`&&`, `||`, `!`), assignment (`=`, `+=`, `-=`, `*=`, `/=`, `%=`), and increment/decrement (`++`, `--`)
- **Control Flow**: `if` / `else if` / `else`, `while`, `do-while`, `for`, `break`, `continue`, `return`
- **Functions & Output**: User-defined functions, `main()`, `#include <stdio.h>`, and `printf(...)`

Pointers, arrays, `struct`/`union`/`enum`, `switch`/`goto`, preprocessor macros (`#define`), and `scanf()` are explicitly flagged as unsupported C features.

## Running Locally

```bash
npm install
npm run dev
```

- Frontend IDE: `http://localhost:5173`
- Backend API: `http://localhost:3001`

To enable optional AI explanations, copy `.env.example` to `.env` and add your Google AI Studio `GEMINI_API_KEY`.

## Testing & Building

```bash
npm test
npm run build
```
