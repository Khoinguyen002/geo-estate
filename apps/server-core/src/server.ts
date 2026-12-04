import dns from 'dns';
dns.setDefaultResultOrder('ipv4first');

import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import path from 'path';
import dotenv from 'dotenv';
import { authRouter } from './modules/auth.js';
import { listingRouter } from './modules/listings.js';
import { spatialRouter } from './modules/spatial.js';
import { uploadRouter } from './modules/uploads.js';
import { nlpRouter } from './modules/nlp.js';
import { searchRouter } from './modules/search.js';
import { consultantRouter, analyticsRouter } from './modules/consultant.js';
import { recommendRouter } from './modules/recommend.js';
import { cvRouter } from './modules/cv.js';

import fs from 'fs';

// Automatically locate and load root .env in monorepo
let dir = process.cwd();
while (dir !== '/' && !fs.existsSync(path.join(dir, 'pnpm-workspace.yaml'))) {
  dir = path.dirname(dir);
}
const rootEnvPath = path.join(dir, '.env');
dotenv.config({ path: rootEnvPath, override: true });

const app = express();
const port = Number(process.env.PORT) || 5001;

// Middleware
app.use(
  cors({
    origin: true,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept', 'X-Requested-With', 'Range'],
    exposedHeaders: ['Content-Range', 'X-Content-Range'],
  })
);

// Explicit universal CORS & OPTIONS preflight bypass for local IP testing
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Accept, X-Requested-With, Range');
  }
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  next();
});
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Serve static uploads
const uploadDir = path.join(process.cwd(), 'uploads');
app.use('/uploads', express.static(uploadDir));

// Health check
app.get('/health', (req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'server-core (express)', timestamp: new Date() });
});

// Core Feature Routers
app.use('/api/auth', authRouter);
app.use('/api/listings', listingRouter);
app.use('/api/spatial', spatialRouter);
app.use('/api/upload', uploadRouter);

// Unified AI Feature Routers (Both /api/v1 and /api for compatibility)
app.use('/api/v1/nlp', nlpRouter);
app.use('/api/nlp', nlpRouter);

app.use('/api/v1/search', searchRouter);
app.use('/api/search', searchRouter);

app.use('/api/v1/chat', consultantRouter);
app.use('/api/chat', consultantRouter);

app.use('/api/v1/recommend', recommendRouter);
app.use('/api/recommend', recommendRouter);

app.use('/api/v1/cv', cvRouter);
app.use('/api/cv', cvRouter);

app.use('/api/v1/analytics', analyticsRouter);
app.use('/api/analytics', analyticsRouter);


// Global Error Handler
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  console.error('Unhandled Server Error:', err);
  res.status(500).json({ error: 'Internal Server Error', message: err.message });
});

app.listen(port, '0.0.0.0', () => {
  console.log(`🚀 [server-core / Express] running at http://localhost:${port}`);
});
