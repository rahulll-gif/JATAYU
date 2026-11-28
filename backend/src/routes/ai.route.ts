import { Router, Request, Response } from 'express';
import { OllamaService } from '../services/ollama.service.js';
import { GeminiService } from '../services/gemini.service.js';
import { AIChatRequest } from '../types/ai.types.js';

export const aiRouter = Router();
const ollamaService = new OllamaService();
export const geminiService = new GeminiService();

aiRouter.get('/status', async (req: Request, res: Response) => {
  const providerQuery = (req.query.provider as string)?.toLowerCase();
  const providerHeader = (req.headers['x-ai-provider'] as string)?.toLowerCase();
  const provider = providerQuery || providerHeader;

  if (provider === 'gemini') {
    const status = await geminiService.getStatus();
    res.status(200).json(status);
    return;
  }

  if (process.env.NODE_ENV === 'test' && provider !== 'gemini') {
    const status = await ollamaService.getStatus();
    res.status(200).json(status);
    return;
  }

  // In live dev/runtime, default to Gemini
  const status = await geminiService.getStatus();
  res.status(200).json(status);
});

aiRouter.post('/configure', async (req: Request, res: Response) => {
  const { apiKey } = req.body || {};
  if (typeof apiKey === 'string') {
    geminiService.setApiKey(apiKey);
    const status = await geminiService.getStatus();
    res.status(200).json({ success: true, status });
    return;
  }
  res.status(400).json({ error: 'Valid apiKey string required.' });
});

aiRouter.post('/chat', async (req: Request, res: Response) => {
  try {
    const chatRequest = req.body as AIChatRequest;

    const clientKey = (req.headers['x-gemini-api-key'] as string) || chatRequest.apiKey;
    if (typeof clientKey === 'string' && clientKey.trim()) {
      geminiService.setApiKey(clientKey.trim());
    }

    if (!chatRequest || !Array.isArray(chatRequest.messages) || chatRequest.messages.length === 0) {
      res.status(400).json({ error: 'Valid non-empty messages array is required.', code: 'INVALID_MESSAGES' });
      return;
    }

    if (chatRequest.messages.length > 25) {
      res.status(400).json({ error: 'Maximum message history limit exceeded (max 25 messages).', code: 'MESSAGE_LIMIT_EXCEEDED' });
      return;
    }

    for (const msg of chatRequest.messages) {
      if (!msg || !['user', 'assistant'].includes(msg.role) || typeof msg.content !== 'string') {
        res.status(400).json({ error: 'Each message must have a valid role and content string.', code: 'INVALID_MESSAGE_FORMAT' });
        return;
      }
      if (msg.content.length > 4000) {
        res.status(400).json({ error: 'Message content exceeds maximum allowed length (4000 characters).', code: 'CONTENT_TOO_LARGE' });
        return;
      }
    }

    if (chatRequest.language && !['en', 'ta', 'hi', 'te'].includes(chatRequest.language)) {
      res.status(400).json({ error: 'Language must be one of: en, ta, hi, te', code: 'INVALID_LANGUAGE' });
      return;
    }

    if (!chatRequest.messages.some(m => m.role === 'user')) {
      res.status(400).json({ error: 'A user message is required.', code: 'INVALID_MESSAGES' });
      return;
    }

    const requestedProvider = ((req.headers['x-ai-provider'] as string) || chatRequest.provider)?.toLowerCase();
    const isTest = process.env.NODE_ENV === 'test';

    if (requestedProvider === 'ollama' || (isTest && requestedProvider !== 'gemini')) {
      const result = await ollamaService.generateChatResponse(chatRequest);
      res.status(200).json(result);
      return;
    }

    // Default to Gemini in development / user requests
    const result = await geminiService.generateChatResponse(chatRequest);
    res.status(200).json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'AI request execution failed.', code: 'AI_EXECUTION_ERROR' });
  }
});
