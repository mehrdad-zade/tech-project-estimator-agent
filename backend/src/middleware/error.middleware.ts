import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';

export function errorMiddleware(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  console.error('[Error]', err);

  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Validation error',
      details: err.flatten(),
    });
    return;
  }

  if (err instanceof Error) {
    const azureErr = err as NodeJS.ErrnoException & { statusCode?: number; code?: string; details?: any };
    const status = azureErr.code === 'BlobNotFound' ? 404
      : azureErr.statusCode === 403 ? 403
      : azureErr.statusCode === 400 ? 400
      : 500;
    res.status(status).json({ 
      error: err.message, 
      code: azureErr.code,
      statusCode: azureErr.statusCode,
      details: azureErr.details || err.stack
    });
    return;
  }

  res.status(500).json({ error: 'Internal server error' });
}
