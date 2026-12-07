import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { ensureDailyPost } from '../core/post';

export const menu = new Hono();

menu.post('/post-today', async (c) => {
  try {
    const { postId, created } = await ensureDailyPost();
    return c.json<UiResponse>({
      showToast: created ? 'Tonight’s lanterns are up' : 'Tonight’s lanterns are already posted',
      navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${postId.slice(3)}`,
    });
  } catch (error) {
    console.error('post-today failed', error);
    return c.json<UiResponse>({ showToast: 'Could not post tonight’s lanterns' }, 400);
  }
});
