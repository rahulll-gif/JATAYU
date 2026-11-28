import { fetchJson } from './api';
import { AIChatMessage, AIChatResponse, AIStatusResponse } from '../types';

export async function getAIStatus(provider = 'gemini'): Promise<AIStatusResponse> {
  return fetchJson<AIStatusResponse>(`/ai/status?provider=${encodeURIComponent(provider)}`);
}

export async function sendAIChat(
  messages: AIChatMessage[],
  context?: Record<string, any>,
  language?: 'en' | 'ta' | 'hi' | 'te',
  apiKey?: string,
  provider = 'gemini'
): Promise<AIChatResponse> {
  const headers: Record<string, string> = {
    'x-ai-provider': provider,
  };
  if (apiKey) {
    headers['x-gemini-api-key'] = apiKey;
  }

  return fetchJson<AIChatResponse>('/ai/chat', {
    method: 'POST',
    headers,
    body: JSON.stringify({ messages, context, language, apiKey, provider }),
  });
}
