import 'dotenv/config';
import express, { Request, Response } from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { GoogleGenAI } from '@google/genai';
import { runCompilerPipeline } from '../src/compiler/compilerPipeline';
import { executeProgram } from '../src/compiler/interpreter';

const app = express();
const PORT = Number(process.env.PORT) || 3001;
const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash';

const RECOMMENDED_MODELS = [
  'gemini-3.5-flash',
  'gemini-3.8-flash',
  'gemini-4-hydrogen',
  'gemini-4-carbon',
  'gemini-4-neon',
  'gemini-4-argon',
  'gemini-flash-latest',
  'gemini-3.5-flash-lite',
  'gemini-2.5-flash',
];

function getConfiguredModel(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
}

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  res.json({
    status: 'ok',
    aiConfigured: Boolean(apiKey),
    model: getConfiguredModel(),
    availableModels: RECOMMENDED_MODELS,
  });
});

app.get('/api/ai/models', async (_req: Request, res: Response) => {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const configured = getConfiguredModel();
  if (!apiKey) {
    res.json({
      aiConfigured: false,
      defaultModel: configured,
      models: RECOMMENDED_MODELS,
    });
    return;
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const pager = await ai.models.list();
    const discovered: string[] = [];
    for await (const m of pager) {
      const name = m.name?.replace(/^models\//, '') ?? '';
      const actions = m.supportedActions ?? [];
      if (
        name.startsWith('gemini-') &&
        actions.includes('generateContent') &&
        !name.includes('-tts') &&
        !name.includes('-image')
      ) {
        discovered.push(name);
      }
    }
    const merged = Array.from(new Set([configured, ...RECOMMENDED_MODELS, ...discovered]));
    res.json({
      aiConfigured: true,
      defaultModel: configured,
      models: merged,
    });
  } catch {
    res.json({
      aiConfigured: true,
      defaultModel: configured,
      models: Array.from(new Set([configured, ...RECOMMENDED_MODELS])),
    });
  }
});

app.post('/api/compile', (req: Request, res: Response) => {
  try {
    const { sourceCode, optimizerOptions } = req.body ?? {};
    if (typeof sourceCode !== 'string') {
      res.status(400).json({ error: 'sourceCode must be a string.' });
      return;
    }
    const result = runCompilerPipeline(sourceCode, optimizerOptions);
    res.json(result);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Compiler pipeline failed.',
    });
  }
});

app.post('/api/run', (req: Request, res: Response) => {
  try {
    const { sourceCode, maxSteps } = req.body ?? {};
    if (typeof sourceCode !== 'string') {
      res.status(400).json({ error: 'sourceCode must be a string.' });
      return;
    }
    const compiled = runCompilerPipeline(sourceCode);
    if (!compiled.compiledSuccessfully) {
      res.status(422).json({
        error: 'Compilation failed. Fix errors before running.',
        diagnostics: compiled.allErrors,
      });
      return;
    }
    const execResult = executeProgram(
      compiled.parser.ast,
      typeof maxSteps === 'number' ? maxSteps : 10000
    );
    res.json(execResult);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Execution engine error.',
    });
  }
});

app.post('/api/ai/explain', async (req: Request, res: Response) => {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    res.status(503).json({
      available: false,
      error:
        'Gemini AI assistant is not configured (GEMINI_API_KEY is missing on the server). Add your Google AI Studio API key to .env and restart the server. All core compiler features work without it.',
    });
    return;
  }

  const { mode, sourceCode, diagnostics, contextData, question, model } = req.body ?? {};
  if (typeof sourceCode !== 'string') {
    res.status(400).json({ available: true, error: 'Missing sourceCode string.' });
    return;
  }

  const selectedModel =
    typeof model === 'string' && /^[a-zA-Z0-9._-]+$/.test(model.trim())
      ? model.trim()
      : getConfiguredModel();

  const promptSections = [
    'You are an undergraduate Compiler Design teaching assistant inside IntelliC Studio.',
    'Keep explanations clear, accurate, concise, and beginner-friendly.',
    'Do NOT invent compiler outputs or claim unsupported C features are valid.',
    `Focus mode: ${String(mode || 'general')}`,
    `Source Code:\n\`\`\`c\n${sourceCode.slice(0, 6000)}\n\`\`\``,
  ];

  if (Array.isArray(diagnostics) && diagnostics.length > 0) {
    promptSections.push(
      `Compiler Diagnostics:\n${JSON.stringify(diagnostics.slice(0, 15), null, 2)}`
    );
  }

  if (contextData) {
    promptSections.push(
      `Phase Context:\n${JSON.stringify(contextData, null, 2).slice(0, 4000)}`
    );
  }

  if (typeof question === 'string' && question.trim().length > 0) {
    promptSections.push(`Student Question: ${question.trim()}`);
  } else {
    promptSections.push(
      'Explain: (1) What is happening in simple English, (2) Why any errors or transformations occur, and (3) Concrete suggested fix or educational takeaway.'
    );
  }

  const candidates = Array.from(
    new Set([
      selectedModel,
      'gemini-3.5-flash',
      'gemini-flash-latest',
      'gemini-3.8-flash',
      'gemini-2.5-flash',
      'gemini-4-hydrogen',
    ])
  );

  try {
    const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: 30000 } });
    let lastError: unknown = null;
    let text: string | undefined;
    let usedModel = selectedModel;

    for (const candidate of candidates) {
      try {
        const response = await ai.models.generateContent({
          model: candidate,
          contents: promptSections.join('\n\n'),
        });
        if (response.text) {
          text = response.text;
          usedModel = candidate;
          break;
        }
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        const isTransientOrMissing =
          msg.includes('503') ||
          msg.includes('504') ||
          msg.includes('429') ||
          msg.includes('404') ||
          msg.includes('UNAVAILABLE') ||
          msg.includes('DEADLINE_EXCEEDED') ||
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('NOT_FOUND') ||
          msg.includes('fetch failed');
        if (!isTransientOrMissing) {
          throw err;
        }
      }
    }

    if (!text) {
      if (lastError) throw lastError;
      res.status(502).json({
        available: true,
        error: 'Gemini API returned an empty response.',
      });
      return;
    }

    res.json({
      available: true,
      model: usedModel,
      explanation: text,
    });
  } catch (err) {
    res.status(502).json({
      available: true,
      error:
        err instanceof Error
          ? `Gemini API error: ${err.message}`
          : 'Failed to contact Gemini API.',
    });
  }
});

// Serve production frontend locally when dist exists (Vercel CDN serves dist in serverless deploys)
const distPath = path.resolve(process.cwd(), 'dist');
if (!process.env.VERCEL && fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('*', (_req: Request, res: Response) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`IntelliC Studio API listening on http://localhost:${PORT}`);
  });
}

export { app };
export default app;
