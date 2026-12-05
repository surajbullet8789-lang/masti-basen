import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../db';
import { handleLegacy } from '../handler';
import {
  isNativeFfmpegAvailable,
  needsServerQualityWork,
  resolveVariantDimensions,
  scheduleServerAutoQuality,
  type ServerStorageBridge,
} from './serverAutoQuality';

let databaseSnapshot: any;

beforeEach(() => {
  databaseSnapshot = JSON.parse(JSON.stringify(db.__snapshot()));
});

afterEach(() => {
  if (databaseSnapshot) {
    db.__hydrate(databaseSnapshot);
  }
});

describe('Server-side automatic video quality & HLS generation + Range streaming', () => {
  it('computes portrait and landscape dimensions without upscaling and detects pending work', () => {
    expect(resolveVariantDimensions(1080, 1920, '360p')).toEqual({ width: 360, height: 640 });
    expect(resolveVariantDimensions(1920, 1080, '720p')).toEqual({ width: 1280, height: 720 });
    expect(resolveVariantDimensions(720, 1280, '1080p')).toBeNull();

    expect(
      needsServerQualityWork({
        mediaType: 'video',
        storedName: 'vid_local.mp4',
        qualityStatus: 'pending',
      })
    ).toBe(true);

    expect(
      needsServerQualityWork({
        mediaType: 'video',
        storedName: 'external_123_clip.mp4',
        qualityStatus: 'pending',
      })
    ).toBe(false);
  });

  it('automatically generates all eligible MP4 qualities and HLS segments in background without browser open', async () => {
    const ffmpegOk = await isNativeFfmpegAvailable();
    if (!ffmpegOk) {
      return;
    }

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mastibase-aq-test-'));
    try {
      const samplePath = path.join(tmpDir, 'sample_720p.mp4');
      execFileSync('ffmpeg', [
        '-y',
        '-f',
        'lavfi',
        '-i',
        'color=c=blue:s=720x1280:d=0.6:r=24',
        '-f',
        'lavfi',
        '-i',
        'anullsrc=r=44100:cl=stereo',
        '-t',
        '0.6',
        '-c:v',
        'libx264',
        '-preset',
        'ultrafast',
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'aac',
        samplePath,
      ]);
      const sampleBytes = new Uint8Array(fs.readFileSync(samplePath));

      const created = db.addMediaFile({
        userId: 'creator_auto_test',
        originalName: 'reel_720p.mp4',
        storedName: 'reel_720p.mp4',
        mediaType: 'video',
        mimeType: 'video/mp4',
        fileSize: sampleBytes.byteLength,
        fileUrl: '/uploads/reel_720p.mp4',
        qualityStatus: 'pending',
        qualityFiles: {},
        tags: ['mastivideo'],
        folder: 'creator',
      } as any);

      const store = new Map<string, Uint8Array>();
      store.set('reel_720p.mp4', sampleBytes);

      const storage: ServerStorageBridge = {
        readUploadBuffer: async (key) => {
          const val = store.get(key);
          if (!val) throw new Error(`Missing key: ${key}`);
          return val;
        },
        saveUploadBuffer: async (key, data) => {
          const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data);
          store.set(key, bytes);
        },
        patchMediaRecord: async (mediaId, patch) => {
          const current = db.getMediaById(mediaId);
          if (!current) return null;
          const mergedPatch: Record<string, any> = { ...patch };
          if (patch.qualityFiles) mergedPatch.qualityFiles = { ...(current.qualityFiles || {}), ...patch.qualityFiles };
          if (patch.qualitySizes) mergedPatch.qualitySizes = { ...(current.qualitySizes || {}), ...patch.qualitySizes };
          if (patch.hlsFiles) mergedPatch.hlsFiles = { ...(current.hlsFiles || {}), ...patch.hlsFiles };
          return db.updateMediaFile(mediaId, mergedPatch as any) || null;
        },
      };

      const scheduled = scheduleServerAutoQuality(created.id, storage);
      expect(scheduled).toBe(true);

      // Wait for background queue to complete encoding (typically ~1.5-3s for 0.6s sample)
      const deadline = Date.now() + 25_000;
      let latest = db.getMediaById(created.id);
      while (Date.now() < deadline && latest?.qualityStatus !== 'ready') {
        await new Promise(r => setTimeout(r, 150));
        latest = db.getMediaById(created.id);
      }

      expect(latest?.qualityStatus).toBe('ready');
      expect(latest?.hlsStatus).toBe('ready');
      expect(latest?.qualityFiles?.['260p']).toBeTruthy();
      expect(latest?.qualityFiles?.['360p']).toBeTruthy();
      expect(latest?.qualityFiles?.['460p']).toBeTruthy();
      expect(latest?.qualityFiles?.['720p']).toBeTruthy();
      expect(latest?.qualityFiles?.['1080p']).toBeUndefined();
      expect(latest?.hlsFiles?.['360p']?.segments?.length).toBeGreaterThan(0);
      expect(latest?.hlsFiles?.original?.segments?.length).toBeGreaterThan(0);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }, 30_000);

  it('serves local /uploads/ files with HTTP 206 Partial Content byte-range responses', async () => {
    const uploadsDir = '/tmp/mastibase-uploads/qualities';
    fs.mkdirSync(uploadsDir, { recursive: true });
    const testFile = path.join(uploadsDir, 'range_test_360p.mp4');
    const payload = Buffer.from('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ');
    fs.writeFileSync(testFile, payload);

    try {
      const res = await handleLegacy(
        new Request('http://127.0.0.1:3000/uploads/qualities/range_test_360p.mp4', {
          headers: { Range: 'bytes=4-15' },
        })
      );

      expect(res.status).toBe(206);
      expect(res.headers.get('Accept-Ranges')).toBe('bytes');
      expect(res.headers.get('Content-Range')).toBe(`bytes 4-15/${payload.length}`);
      expect(res.headers.get('Content-Length')).toBe('12');
      const body = await res.text();
      expect(body).toBe('456789ABCDEF');
    } finally {
      fs.rmSync(testFile, { force: true });
    }
  });
});
