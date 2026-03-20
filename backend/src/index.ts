import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import path from 'path';

import chatRouter from './routes/chat';
import blobRouter from './routes/blob';
import { errorMiddleware } from './middleware/error.middleware';

const app = express();
const PORT = process.env.PORT ?? 3001;

// Trust Azure App Service's ARR reverse proxy so rate-limiter and
// IP-based logic see the real client IP rather than the proxy IP.
app.set('trust proxy', 1);

// ─── Security & middleware ────────────────────────────────────────────────────
app.use(helmet());
app.use(
  cors({
    origin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
    credentials: true,
  })
);
app.use(morgan('combined'));

// Standard JSON body parser — reliable behind Azure App Service / IIS reverse proxy
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: false, limit: '10mb' }));

// ─── Rate limiting ────────────────────────────────────────────────────────────
const apiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  // Azure App Service sometimes includes the port in the x-forwarded-for header
  // which causes express-rate-limit to throw ERR_ERL_INVALID_IP_ADDRESS
  keyGenerator: (req) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    // Strip port if present (e.g., "62.3.36.205:30588" -> "62.3.36.205")
    return ip.split(':')[0];
  },
});
app.use('/api', apiLimiter);

// ─── API routes ───────────────────────────────────────────────────────────────
app.use('/api/chat', chatRouter);
app.use('/api/blob', blobRouter);

// ─── Health check ─────────────────────────────────────────────────────────────
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('/api/health/blob', async (_req, res) => {
  try {
    const { checkBlobHealth } = await import('./services/blob.service');
    const result = await checkBlobHealth();
    res.json(result);
  } catch (err) {
    res.status(500).json({ status: 'error', message: err instanceof Error ? err.message : String(err) });
  }
});

// ─── Serve React frontend in production ───────────────────────────────────────
const frontendDist = path.join(__dirname, '..', '..', 'frontend', 'dist');

app.use(express.static(frontendDist));
app.get('*', (_req, res) => {
  res.sendFile(path.join(frontendDist, 'index.html'));
});

// ─── Error handler ────────────────────────────────────────────────────────────
app.use(errorMiddleware);

app.listen(PORT, () => {
  console.log(`[server] Running on http://localhost:${PORT}`);
});

export default app;
