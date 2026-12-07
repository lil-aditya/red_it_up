import { context, reddit, redis } from '@devvit/web/server';
import { isT1, isT3, type T1, type T3 } from '@devvit/web/shared';
import { longDate, utcDate } from '../../shared/calendar';
import { keys, loadPuzzle } from './game';

const NIGHT = '#0B0E1AFF';

const pinText = (number: number): string =>
  [
    `🏮 **Lantern log for Wick #${number}**`,
    '',
    'Lit up tonight’s festival? Tap **Comment my result** in the game to log your score here.',
    '',
    'Talking about which lanterns to strike? Please hide it in >!spoiler tags!< so everyone gets a fair first night.',
  ].join('\n');

/** Creates (or finds) the lantern-log comment that score-only replies go under. */
export const ensurePin = async (postId: T3, number: number): Promise<T1 | null> => {
  const existing = await redis.get(keys.postPin(postId));
  if (isT1(existing)) return existing;
  let commentId: T1;
  try {
    const comment = await reddit.submitComment({ id: postId, text: pinText(number), runAs: 'APP' });
    commentId = comment.id;
    await redis.set(keys.postPin(postId), commentId);
    try {
      await comment.distinguish(true);
    } catch (error) {
      // Still usable as the reply target; it just isn't stickied.
      console.error('Could not sticky the lantern-log comment', error);
    }
  } catch (error) {
    console.error('Could not create the lantern-log comment', error);
    return null;
  }
  return commentId;
};

/** Posts the night for `date` once; later calls return the existing post. */
export const ensureDailyPost = async (
  date: string = utcDate()
): Promise<{ postId: T3; created: boolean }> => {
  const existing = await redis.get(keys.dailyPost(date));
  if (isT3(existing)) return { postId: existing, created: false };

  const locked = await redis.set(keys.dailyLock(date), '1', {
    nx: true,
    expiration: new Date(Date.now() + 120_000),
  });
  if (!locked) throw new Error(`Daily post for ${date} is already being created`);

  const puzzle = await loadPuzzle(redis, date);
  const post = await reddit.submitCustomPost({
    subredditName: context.subredditName,
    title: `Wick #${puzzle.number} · ${longDate(date)} · ${puzzle.dayName}`,
    entry: 'default',
    postData: {
      date,
      number: puzzle.number,
      dayName: puzzle.dayName,
      level: puzzle.level,
      matches: puzzle.matches,
    },
    textFallback: {
      text: `Wick #${puzzle.number}: a daily chain-reaction puzzle. Strike your matches and light as many lanterns as you can. Open this post in the Reddit app or on reddit.com to play.`,
    },
    styles: { backgroundColor: NIGHT, backgroundColorDark: NIGHT },
  });
  await Promise.all([
    redis.set(keys.dailyPost(date), post.id),
    redis.set(keys.postDate(post.id), date),
  ]);
  await ensurePin(post.id, puzzle.number);
  return { postId: post.id, created: true };
};
