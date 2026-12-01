import { CompilerDiagnostic } from '../types/compiler';

export type AIExplainMode =
  | 'error'
  | 'tokens'
  | 'ast'
  | 'tac'
  | 'optimization'
  | 'general';

export interface AIStatusResponse {
  status: string;
  aiConfigured: boolean;
  model: string;
  availableModels?: string[];
}

export interface AIExplainRequest {
  mode: AIExplainMode;
  sourceCode: string;
  diagnostics?: CompilerDiagnostic[];
  contextData?: unknown;
  question?: string;
  model?: string;
}

export interface AIModelsResponse {
  aiConfigured: boolean;
  defaultModel: string;
  models: string[];
}

export interface AIExplainResponse {
  available: boolean;
  model?: string;
  explanation?: string;
  error?: string;
}

export async function checkAIStatus(): Promise<AIStatusResponse> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) {
      return { status: 'unreachable', aiConfigured: false, model: 'unavailable' };
    }
    return (await res.json()) as AIStatusResponse;
  } catch {
    return { status: 'offline', aiConfigured: false, model: 'unavailable' };
  }
}

export async function fetchAIModels(): Promise<AIModelsResponse> {
  try {
    const res = await fetch('/api/ai/models');
    if (!res.ok) {
      return { aiConfigured: false, defaultModel: 'gemini-3.5-flash', models: ['gemini-3.5-flash', 'gemini-3.8-flash', 'gemini-4-hydrogen'] };
    }
    return (await res.json()) as AIModelsResponse;
  } catch {
    return { aiConfigured: false, defaultModel: 'gemini-3.5-flash', models: ['gemini-3.5-flash', 'gemini-3.8-flash', 'gemini-4-hydrogen'] };
  }
}

export async function requestAIExplanation(
  payload: AIExplainRequest
): Promise<AIExplainResponse> {
  try {
    const res = await fetch('/api/ai/explain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = (await res.json()) as AIExplainResponse;
    if (!res.ok) {
      return {
        available: Boolean(data.available),
        error: data.error || `Server returned status ${res.status}.`,
      };
    }
    return data;
  } catch {
    return {
      available: false,
      error:
        'Backend AI service is unreachable. The core C compiler continues running locally in your browser.',
    };
  }
}
