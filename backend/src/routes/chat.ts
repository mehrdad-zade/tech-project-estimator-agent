import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { processChat } from '../services/anthropic.service';
import type { ChatRequest } from '../types/index';

const router = Router();

const ChatMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string(),
  timestamp: z.string(),
});

const ChatRequestSchema = z.object({
  projectId: z.string(),
  messages: z.array(ChatMessageSchema).min(1),
  projectContext: z.record(z.unknown()).optional(),
  sectionInstructions: z.record(z.string()).optional(),
});

router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = ChatRequestSchema.parse(req.body);
    
    // Set headers for SSE
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const result = await processChat(body as ChatRequest, (chunk) => {
      res.write(`data: ${JSON.stringify({ type: 'chunk', text: chunk })}\n\n`);
    });

    res.write(`data: ${JSON.stringify({ type: 'done', result })}\n\n`);
    res.end();
  } catch (err) {
    console.error('[Chat Stream Error]', err);
    res.write(`data: ${JSON.stringify({ type: 'error', message: err instanceof Error ? err.message : 'Unknown error' })}\n\n`);
    res.end();
  }
});

export default router;
