import { DataType, SymbolEntry } from '../types/compiler';

interface ScopeFrame {
  name: string;
  entries: Map<string, SymbolEntry>;
  parent: ScopeFrame | null;
}

export class SymbolTableManager {
  private root: ScopeFrame;
  private current: ScopeFrame;
  private allSymbols: SymbolEntry[] = [];
  private counter = 1;

  constructor() {
    this.root = {
      name: 'global',
      entries: new Map(),
      parent: null,
    };
    this.current = this.root;
  }

  public enterScope(scopeName: string): void {
    const child: ScopeFrame = {
      name: scopeName,
      entries: new Map(),
      parent: this.current,
    };
    this.current = child;
  }

  public exitScope(): void {
    if (this.current.parent) {
      this.current = this.current.parent;
    }
  }

  public getCurrentScopeName(): string {
    return this.current.name;
  }

  public declare(params: {
    name: string;
    dataType: DataType;
    kind: 'variable' | 'parameter' | 'function';
    initialValue: string;
    declarationLine: number;
    declarationColumn: number;
    initialized: boolean;
    paramTypes?: DataType[];
  }): { ok: boolean; existing?: SymbolEntry; entry?: SymbolEntry } {
    const existing = this.current.entries.get(params.name);
    if (existing) {
      return { ok: false, existing };
    }

    const entry: SymbolEntry = {
      id: `sym-${this.counter++}`,
      name: params.name,
      dataType: params.dataType,
      kind: params.kind,
      scope: this.current.name,
      initialValue: params.initialValue,
      declarationLine: params.declarationLine,
      declarationColumn: params.declarationColumn,
      initialized: params.initialized,
      used: false,
      paramTypes: params.paramTypes,
    };

    this.current.entries.set(params.name, entry);
    this.allSymbols.push(entry);
    return { ok: true, entry };
  }

  public lookup(name: string): SymbolEntry | null {
    let scope: ScopeFrame | null = this.current;
    while (scope) {
      const found = scope.entries.get(name);
      if (found) return found;
      scope = scope.parent;
    }
    return null;
  }

  public lookupCurrentScope(name: string): SymbolEntry | null {
    return this.current.entries.get(name) ?? null;
  }

  public getAllSymbols(): SymbolEntry[] {
    return [...this.allSymbols];
  }
}
