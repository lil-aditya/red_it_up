import type {
  CommentResponse,
  GameResponse,
  StrikeResponse,
  SubscribeResponse,
  SummaryResponse,
} from '../../shared/api';

const request = async <T>(path: string, init?: RequestInit): Promise<T> => {
  const res = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  if (!res.ok) {
    const body: unknown = await res.json().catch(() => null);
    const message =
      typeof body === 'object' && body !== null && 'message' in body && typeof body.message === 'string'
        ? body.message
        : `Request failed (${res.status})`;
    throw new Error(message);
  }
  // The server owns these response shapes (see src/shared/api.ts).
  const data: T = await res.json();
  return data;
};

export const fetchSummary = () => request<SummaryResponse>('/api/summary');
export const fetchGame = () => request<GameResponse>('/api/game', { method: 'POST', body: '{}' });
export const strikeMatch = (strikes: number[]) =>
  request<StrikeResponse>('/api/strike', { method: 'POST', body: JSON.stringify({ strikes }) });
export const postComment = (note: string) =>
  request<CommentResponse>('/api/comment', { method: 'POST', body: JSON.stringify({ note }) });
export const subscribe = () => request<SubscribeResponse>('/api/subscribe', { method: 'POST', body: '{}' });
