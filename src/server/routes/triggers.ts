import { Hono } from 'hono';
import type { TriggerResponse } from '@devvit/web/shared';
import { ensureDailyPost } from '../core/post';

export const triggers = new Hono();

// Installing (or upgrading) the app makes sure today's post exists.
const ensureToday = async (): Promise<void> => {
  try {
    await ensureDailyPost();
  } catch (error) {
    console.error('Could not ensure today’s post', error);
  }
};

triggers.post('/on-app-install', async (c) => {
  await ensureToday();
  return c.json<TriggerResponse>({}, 200);
});

triggers.post('/on-app-upgrade', async (c) => {
  await ensureToday();
  return c.json<TriggerResponse>({}, 200);
});
