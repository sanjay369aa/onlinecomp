import {
  AppSettings,
  CompilationHistoryEntry,
  SavedProgram,
} from '../types/compiler';

const KEYS = {
  HISTORY: 'intellic_compilation_history_v1',
  SAVED_PROGRAMS: 'intellic_saved_programs_v1',
  SETTINGS: 'intellic_settings_v1',
  LAST_CODE: 'intellic_last_code_v1',
  LAST_NAME: 'intellic_last_name_v1',
};

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  realTimeAnalysis: true,
  debounceMs: 320,
  editorFontSize: 14,
  tabSize: 4,
  enableConstantFolding: true,
  enableConstantPropagation: true,
  enableAlgebraicSimplification: true,
  enableCSE: true,
  enableDeadCodeElimination: true,
  maxExecutionSteps: 10000,
};

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export const storageService = {
  getHistory(): CompilationHistoryEntry[] {
    return safeRead<CompilationHistoryEntry[]>(KEYS.HISTORY, []);
  },

  addHistoryEntry(entry: CompilationHistoryEntry): { ok: boolean; entries: CompilationHistoryEntry[] } {
    const current = this.getHistory();
    const updated = [entry, ...current].slice(0, 100);
    const ok = safeWrite(KEYS.HISTORY, updated);
    return { ok, entries: updated };
  },

  deleteHistoryEntry(id: string): CompilationHistoryEntry[] {
    const updated = this.getHistory().filter((item) => item.id !== id);
    safeWrite(KEYS.HISTORY, updated);
    return updated;
  },

  clearHistory(): CompilationHistoryEntry[] {
    safeWrite(KEYS.HISTORY, []);
    return [];
  },

  getSavedPrograms(): SavedProgram[] {
    return safeRead<SavedProgram[]>(KEYS.SAVED_PROGRAMS, []);
  },

  saveProgram(name: string, code: string): { ok: boolean; programs: SavedProgram[]; saved: SavedProgram } {
    const current = this.getSavedPrograms();
    const trimmedName = name.trim() || 'untitled.c';
    const existingIdx = current.findIndex(
      (p) => p.name.toLowerCase() === trimmedName.toLowerCase()
    );
    const saved: SavedProgram = {
      id: existingIdx >= 0 ? current[existingIdx].id : `prog-${Date.now()}`,
      name: trimmedName,
      code,
      updatedAt: new Date().toISOString(),
    };
    const updated =
      existingIdx >= 0
        ? [saved, ...current.filter((_, idx) => idx !== existingIdx)]
        : [saved, ...current];
    const ok = safeWrite(KEYS.SAVED_PROGRAMS, updated);
    return { ok, programs: updated, saved };
  },

  deleteSavedProgram(id: string): SavedProgram[] {
    const updated = this.getSavedPrograms().filter((p) => p.id !== id);
    safeWrite(KEYS.SAVED_PROGRAMS, updated);
    return updated;
  },

  getSettings(): AppSettings {
    return { ...DEFAULT_SETTINGS, ...safeRead<Partial<AppSettings>>(KEYS.SETTINGS, {}) };
  },

  saveSettings(settings: AppSettings): boolean {
    return safeWrite(KEYS.SETTINGS, settings);
  },

  getLastWorkspace(): { code: string | null; name: string | null } {
    try {
      return {
        code: window.localStorage.getItem(KEYS.LAST_CODE),
        name: window.localStorage.getItem(KEYS.LAST_NAME),
      };
    } catch {
      return { code: null, name: null };
    }
  },

  saveLastWorkspace(name: string, code: string): void {
    try {
      window.localStorage.setItem(KEYS.LAST_NAME, name);
      window.localStorage.setItem(KEYS.LAST_CODE, code);
    } catch {
      // Ignore quota errors on autosave
    }
  },
};
