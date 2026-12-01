import { describe, expect, it } from 'vitest';
import app from '../app';
import { db } from '../db';
import { createRes } from '../shims/express';

const MEDIA_ID = 'med_social_persistence_test';
const VIEWER_ID = 'usr_social_viewer_test';
const CREATOR_ID = 'usr_social_creator_test';

function runAndReload(action: () => void, afterReload?: () => void) {
  const previousState = JSON.parse(JSON.stringify(db.__snapshot()));
  try {
    db.__hydrate({
      users: [
        { id: VIEWER_ID, name: 'Viewer', email: 'viewer@example.com' },
        { id: CREATOR_ID, name: 'Creator', email: 'creator@example.com' },
      ],
      media_files: [{
        id: MEDIA_ID,
        userId: CREATOR_ID,
        originalName: 'Test video',
        likesCount: 0,
        commentsCount: 0,
        sharesCount: 0,
        savesCount: 0,
      }],
      likes: [],
      saves: [],
      comments: [],
      shares: [],
      follows: [],
      notifications: [],
    });
    db.__dirty = false;

    action();

    expect(db.__dirty).toBe(true);
    const persistedState = JSON.parse(JSON.stringify(db.__snapshot()));
    db.__dirty = false;
    db.__hydrate(persistedState);
    expect(db.__dirty).toBe(false);
    if (afterReload) afterReload();
    return JSON.parse(JSON.stringify(db.__snapshot()));
  } finally {
    db.__dirty = false;
    db.__hydrate(previousState);
    db.__dirty = false;
  }
}

async function callApp(method: string, path: string, headers: Record<string, string>, body?: any) {
  const req: any = {
    method,
    url: path,
    originalUrl: path,
    path: path.split('?')[0],
    baseUrl: '',
    query: {},
    params: {},
    body: body || {},
    headers: Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])),
    protocol: 'https',
    hostname: 'test.local',
    ip: '127.0.0.1',
    get(n: string) { return this.headers[n.toLowerCase()]; },
    header(n: string) { return this.headers[n.toLowerCase()]; },
  };
  const res = createRes();
  await (app as any).handle(req, res);
  return { status: res.statusCode, body: res.body ? JSON.parse(res.body) : null };
}

describe('social action persistence after reopening', () => {
  it('keeps a video like for the same user', () => {
    const state = runAndReload(() => db.toggleLike(MEDIA_ID, VIEWER_ID, 'Viewer'));
    expect(state.likes).toEqual(expect.arrayContaining([
      expect.objectContaining({ mediaId: MEDIA_ID, userId: VIEWER_ID }),
    ]));
  });

  it('keeps a comment attached to its video and user', () => {
    const state = runAndReload(() => db.addComment(MEDIA_ID, VIEWER_ID, 'Viewer', 'Keeps after reopening'));
    expect(state.comments).toEqual(expect.arrayContaining([
      expect.objectContaining({ mediaId: MEDIA_ID, userId: VIEWER_ID, text: 'Keeps after reopening' }),
    ]));
  });

  it('keeps a share record for the video', () => {
    const state = runAndReload(() => db.recordShare(MEDIA_ID, VIEWER_ID, 'direct'));
    expect(state.shares).toEqual(expect.arrayContaining([
      expect.objectContaining({ mediaId: MEDIA_ID, userId: VIEWER_ID, platform: 'direct' }),
    ]));
  });

  it('keeps a saved video in the same user bookmark list', () => {
    const state = runAndReload(() => db.toggleSave(MEDIA_ID, VIEWER_ID));
    expect(state.saves).toEqual(expect.arrayContaining([
      expect.objectContaining({ mediaId: MEDIA_ID, userId: VIEWER_ID }),
    ]));
  });

  it('keeps the follow relationship between the same two accounts', () => {
    const state = runAndReload(() => db.toggleFollow(VIEWER_ID, CREATOR_ID, 'Viewer', 'Creator'));
    expect(state.follows).toEqual(expect.arrayContaining([
      expect.objectContaining({ followerId: VIEWER_ID, followingId: CREATOR_ID }),
    ]));
  });

  it('preserves full synced profile (DP, bio, socialLinks, userId, counts) across partial re-sync and purge', () => {
    const state = runAndReload(() => {
      db.syncUserFromApp({
        userId: 'mv_user_101',
        userName: 'Suman Verma',
        userAvatar: 'https://cdn.example.com/suman-dp.jpg',
        bio: 'Daily reels & vlogs',
        socialLinks: {
          instagram: 'https://instagram.com/suman_reels',
          youtube: 'https://youtube.com/@suman_reels',
        },
        followersCount: 42,
        followingCount: 15,
      });

      // Simulate partial update (only bio changed; followers/avatar omitted)
      db.syncUserFromApp({
        userId: 'mv_user_101',
        userName: 'Suman Verma',
        bio: 'Updated creator bio',
      });

      // Run purge cleanup to prove real app users without explicit email are never deleted
      db.purgeAllFakeUsersAndMedia();
    });

    const reloaded = state.users.find((u: any) => u.id === 'mv_user_101');
    expect(reloaded).toBeDefined();
    expect(reloaded?.name).toBe('Suman Verma');
    expect((reloaded as any)?.avatarUrl).toBe('https://cdn.example.com/suman-dp.jpg');
    expect((reloaded as any)?.bio).toBe('Updated creator bio');
    expect((reloaded as any)?.socialLinks).toEqual({
      instagram: 'https://instagram.com/suman_reels',
      youtube: 'https://youtube.com/@suman_reels',
    });
    expect(reloaded?.followersCount).toBe(42);
    expect(reloaded?.followingCount).toBe(15);
  });

  it('keeps social actions from external Masti Video actors across reload and identity edit', () => {
    const state = runAndReload(
      () => {
        db.toggleLike(MEDIA_ID, 'fb_uid_rahul_99', 'Rahul');
        db.addComment(MEDIA_ID, 'fb_uid_rahul_99', 'Rahul', 'Awesome reel!');
        db.recordShare(MEDIA_ID, 'fb_uid_rahul_99', 'whatsapp');
        db.toggleSave(MEDIA_ID, 'fb_uid_rahul_99');
        db.toggleFollow('fb_uid_rahul_99', CREATOR_ID, 'Rahul', 'Creator');

        db.updateUserIdentity('fb_uid_rahul_99', {
          newUserId: 'rahul_official',
          bio: 'Verified creator',
        });

        db.purgeAllFakeUsersAndMedia();
      },
      () => {
        expect(db.resolveCanonicalUserId('fb_uid_rahul_99')).toBe('rahul_official');
        const profile = db.getUserSyncedProfile('rahul_official');
        expect(profile.user.id).toBe('rahul_official');
        expect(profile.user.bio).toBe('Verified creator');
        expect(profile.likedMediaIds).toContain(MEDIA_ID);
        expect(profile.savedMediaIds).toContain(MEDIA_ID);
        expect(profile.following).toHaveLength(1);
      }
    );

    expect(state.comments).toEqual(expect.arrayContaining([
      expect.objectContaining({ userId: 'rahul_official', text: 'Awesome reel!' }),
    ]));
  });

  it('isolates each Masti Video user separately even when using shared master x-api-key', async () => {
    const previousState = JSON.parse(JSON.stringify(db.__snapshot()));
    try {
      db.__hydrate({
        users: [
          { id: 'usr_rajkali_owner', name: 'Raj Kali Kumar', email: 'rajkalikumar8789@gmail.com', role: 'admin', apiKey: 'mb_live_master_key_test' },
          { id: CREATOR_ID, name: 'Creator', email: 'creator@example.com' },
        ],
        api_keys: [
          { id: 'key_master', userId: 'usr_rajkali_owner', keyName: 'Master', key: 'mb_live_master_key_test', createdAt: new Date().toISOString() },
        ],
        media_files: [{
          id: MEDIA_ID,
          userId: CREATOR_ID,
          originalName: 'Shared video',
          likesCount: 0,
          commentsCount: 0,
          sharesCount: 0,
          savesCount: 0,
        }],
        likes: [],
        saves: [],
        comments: [],
        shares: [],
        follows: [],
        notifications: [],
      });

      const headers = { 'x-api-key': 'mb_live_master_key_test' };

      await callApp('POST', '/api/social/user/sync', headers, {
        userId: 'user_alice',
        userName: 'Alice',
        userAvatar: 'https://cdn.example.com/alice.jpg',
        bio: 'Alice bio',
      });
      await callApp('POST', '/api/social/user/sync', headers, {
        userId: 'user_bob',
        userName: 'Bob',
        userAvatar: 'https://cdn.example.com/bob.jpg',
        bio: 'Bob bio',
      });

      await callApp('POST', '/api/social/like', headers, { mediaId: MEDIA_ID, userId: 'user_alice', userName: 'Alice' });
      await callApp('POST', '/api/social/like', headers, { mediaId: MEDIA_ID, userId: 'user_bob', userName: 'Bob' });
      await callApp('POST', '/api/social/bookmark', headers, { mediaId: MEDIA_ID, userId: 'user_alice' });
      await callApp('POST', '/api/social/follow', headers, { userId: 'user_alice', followingId: CREATOR_ID });
      await callApp('POST', '/api/social/comment', headers, { mediaId: MEDIA_ID, userId: 'user_bob', userName: 'Bob', text: 'Nice from Bob' });

      const aliceProfile = db.getUserSyncedProfile('user_alice');
      const bobProfile = db.getUserSyncedProfile('user_bob');
      const ownerProfile = db.getUserSyncedProfile('usr_rajkali_owner');

      expect(aliceProfile.user.name).toBe('Alice');
      expect(aliceProfile.user.bio).toBe('Alice bio');
      expect(aliceProfile.likedMediaIds).toEqual([MEDIA_ID]);
      expect(aliceProfile.savedMediaIds).toEqual([MEDIA_ID]);
      expect(aliceProfile.following).toHaveLength(1);

      expect(bobProfile.user.name).toBe('Bob');
      expect(bobProfile.user.bio).toBe('Bob bio');
      expect(bobProfile.likedMediaIds).toEqual([MEDIA_ID]);
      expect(bobProfile.savedMediaIds).toEqual([]);
      expect(bobProfile.following).toHaveLength(0);

      expect(ownerProfile.likedMediaIds).toEqual([]);
      expect(ownerProfile.savedMediaIds).toEqual([]);
      expect(ownerProfile.following).toEqual([]);
      expect(db.getMediaLikes(MEDIA_ID)).toHaveLength(2);
    } finally {
      db.__dirty = false;
      db.__hydrate(previousState);
      db.__dirty = false;
    }
  });
});