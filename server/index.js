// =============================================
//  Express Server — SSE + LLM Proxy
// =============================================

import express from 'express';
import cors from 'cors';
import { runPipeline } from './orchestrator.js';
import { getProviders } from './llm-adapter.js';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// ---- API Routes ----

/**
 * GET /api/providers — list available LLM providers
 */
app.get('/api/providers', (_req, res) => {
  res.json(getProviders());
});

/**
 * POST /api/run — Start the pipeline (SSE stream)
 * Body: { requirement: string, provider: string }
 */
app.post('/api/run', (req, res) => {
  const { requirement, provider = 'ftr' } = req.body;

  if (!requirement || typeof requirement !== 'string' || !requirement.trim()) {
    return res.status(400).json({ error: 'Requirement is required' });
  }

  // SSE headers
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  // Run the pipeline
  runPipeline(requirement.trim(), provider, res).catch((err) => {
    console.error('Pipeline fatal error:', err);
    res.write(`data: ${JSON.stringify({ type: 'error', message: err.message })}\n\n`);
    res.write('data: [DONE]\n\n');
    res.end();
  });

  // Handle client disconnect
  req.on('close', () => {
    console.log('Client disconnected');
  });
});

/**
 * GET /api/health — health check
 */
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ---- Start ----

app.listen(PORT, () => {
  console.log(`\n⚡ gstack-visual server running on http://localhost:${PORT}`);
  console.log(`   Providers: ${getProviders().map(p => p.name).join(', ')}`);
  console.log(`   POST /api/run — start pipeline`);
  console.log(`   GET  /api/providers — list providers\n`);
});
