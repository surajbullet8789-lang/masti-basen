import { it, expect } from 'vitest';
import { buildQualityOptions } from './videoQuality';

it('advertises only saved separate quality files', () => {
  const result = buildQualityOptions('video', '', 1920, 1080, { '260p': 'qualities/test_260p.mp4', '720p': 'qualities/test_720p.mp4' });
  expect(result.qualities.map(q => q.quality)).toEqual(['auto', '720p', '260p']);
  expect(result.qualityUrls['1080p']).toBeUndefined();
  expect(result.qualityUrls['360p']).toBeUndefined();
  expect(result.qualityUrls['720p']).toBe('/api/v1/media/stream/video?quality=720p');
  expect(result.qualityUrls['260p']).toBe('/api/v1/media/stream/video?quality=260p');
});