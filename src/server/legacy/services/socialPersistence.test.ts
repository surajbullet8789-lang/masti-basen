import { describe, expect, it } from 'vitest';
import { db } from '../db';

const MEDIA_ID = 'med_social_persistence_test';
const VIEWER_ID = 'usr_social_viewer_test';
const CREATOR_ID = 'usr_social_creator_test';

function runAndReload(action: () => void) {
  const previousState = JSON.parse(JSON.stringify(db.__snapshot()));
  try {
    db.__hydrate({
      users: [
        { id: VIEWER_ID, name: 'Viewer' },
        { id: CREATOR_ID, name: 'Creator' },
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
    return db.__snapshot();
  } finally {
    db.__dirty = false;
    db.__hydrate(previousState);
    db.__dirty = false;
  }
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
});