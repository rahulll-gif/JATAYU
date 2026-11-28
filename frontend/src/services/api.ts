import { getReplayHeaders } from './replayHelper';

const API_BASE = '/api';

// Memory-only authentication token holder for API transport
let inMemoryAuthToken: string | null = null;

export function setApiAuthToken(token: string | null): void {
  inMemoryAuthToken = token;
}

export function getApiAuthToken(): string | null {
  return inMemoryAuthToken;
}

export async function fetchJson<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const url = `${API_BASE}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  const replayHeaders = getReplayHeaders();

  const authHeaders: Record<string, string> = {};
  if (inMemoryAuthToken && (!options?.headers || !('Authorization' in (options.headers as any)))) {
    authHeaders['Authorization'] = `Bearer ${inMemoryAuthToken}`;
  }

  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...replayHeaders,
      ...authHeaders,
      ...options?.headers,
    },
  });

  if (!response.ok) {
    const errorBody = await response.text();
    let errorMessage = `HTTP Error ${response.status}`;
    try {
      const parsed = JSON.parse(errorBody);
      errorMessage = parsed.error || parsed.message || errorMessage;
    } catch {
      if (errorBody) errorMessage = errorBody;
    }
    throw new Error(errorMessage);
  }

  return response.json();
}
