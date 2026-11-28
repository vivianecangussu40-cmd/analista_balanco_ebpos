import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  analyzeFinancialStatement,
  testOpenRouterConnection,
  type AnalyzeRequestPayload,
} from './server/aiAnalyst.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Bounded JSON payload for financial statements & base64 PDFs (max 25MB)
  app.use(express.json({ limit: '25mb' }));

  // Health & environment capability flags (never exposes secrets)
  app.get('/api/health', (_req, res) => {
    const geminiConfigured = Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    );
    const openRouterEnvConfigured = Boolean(process.env.OPENROUTER_API_KEY?.trim());
    res.json({
      ok: true,
      geminiConfigured,
      openRouterEnvConfigured,
    });
  });

  // Main financial statement analysis endpoint (Primary Gemini + OpenRouter Fallback)
  app.post('/api/analyze', async (req, res) => {
    try {
      const body = req.body as AnalyzeRequestPayload;

      if (!body || typeof body !== 'object') {
        res.status(400).json({ error: 'Corpo da requisição inválido.' });
        return;
      }

      const fileName =
        typeof body.fileName === 'string' && body.fileName.trim().length > 0
          ? body.fileName.trim().slice(0, 180)
          : 'Demonstracao_Financeira';

      const hasText =
        typeof body.textContent === 'string' && body.textContent.trim().length > 0;
      const hasPdf =
        typeof body.pdfBase64 === 'string' && body.pdfBase64.trim().length > 0;

      if (!hasText && !hasPdf) {
        res.status(400).json({
          error: 'Envie o conteúdo extraído do demonstrativo ou um arquivo PDF válido.',
        });
        return;
      }

      if (hasText && body.textContent!.length > 400_000) {
        res.status(413).json({
          error: 'O conteúdo textual excede o tamanho máximo permitido (400 mil caracteres).',
        });
        return;
      }

      const refererUrl =
        process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
          ? process.env.APP_URL
          : 'https://finsight-contabil-ai.local';

      const result = await analyzeFinancialStatement(
        {
          fileName,
          textContent: hasText ? body.textContent : undefined,
          pdfBase64: hasPdf ? body.pdfBase64 : undefined,
          primaryModel: body.primaryModel,
          thinkingLevel: body.thinkingLevel,
          openRouter: body.openRouter,
        },
        refererUrl
      );

      res.json(result);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Erro interno ao processar a análise das demonstrações financeiras.';
      res.status(502).json({ error: message });
    }
  });

  // OpenRouter live connection verification endpoint
  app.post('/api/openrouter/test', async (req, res) => {
    try {
      const { apiKey, model } = req.body as { apiKey?: string; model?: string };
      const refererUrl =
        process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
          ? process.env.APP_URL
          : 'https://finsight-contabil-ai.local';

      const result = await testOpenRouterConnection({
        apiKey: typeof apiKey === 'string' ? apiKey : undefined,
        model: typeof model === 'string' ? model : '',
        refererUrl,
      });

      res.json(result);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Erro ao testar conexão com OpenRouter.';
      res.status(400).json({ error: message });
    }
  });

  // Mount Vite dev middleware in development or serve static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FinSight Contábil AI rodando em http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Falha ao iniciar servidor FinSight Contábil AI:', err);
  process.exit(1);
});
