import { context, reddit, redis } from '@devvit/web/server';
import { isDateString, utcDate } from '../../shared/calendar';
import { keys, type AvatarLookup, type Identity } from './game';

/** The puzzle day for the current post (falls back to today). */
export const resolveDate = async (): Promise<string> => {
  const fromPostData = context.postData?.['date'];
  if (isDateString(fromPostData)) return fromPostData;
  if (context.postId) {
    const stored = await redis.get(keys.postDate(context.postId));
    if (isDateString(stored)) return stored;
  }
  return utcDate();
};

export const identity = async (): Promise<Identity> => {
  const userId = context.userId ?? null;
  let username = context.username ?? null;
  if (userId && !username) username = (await reddit.getCurrentUsername()) ?? null;
  const guest = context.loid ? `loid:${context.loid}` : null;
  return { key: userId ?? guest, userId, username, guest };
};

export const avatarFor: AvatarLookup = async (name) => {
  const k = keys.avatar(name);
  const cached = await redis.get(k);
  if (cached !== undefined) return cached || null;
  const url = (await reddit.getSnoovatarUrl(name)) ?? '';
  await redis.set(k, url, { expiration: new Date(Date.now() + 86_400_000) });
  return url || null;
};
