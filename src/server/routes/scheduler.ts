import { Hono } from 'hono';
import { redis, type TaskResponse } from '@devvit/web/server';
import { addDays, utcDate } from '../../shared/calendar';
import { loadPuzzle } from '../core/game';
import { ensureDailyPost } from '../core/post';

export const scheduler = new Hono();

scheduler.post('/daily-post', async (c) => {
  try {
    const today = utcDate();
    await ensureDailyPost(today);
    // Warm tomorrow's board so the first player never waits on generation.
    await loadPuzzle(redis, addDays(today, 1));
  } catch (error) {
    console.error('daily-post failed', error);
  }
  return c.json<TaskResponse>({}, 200);
});
