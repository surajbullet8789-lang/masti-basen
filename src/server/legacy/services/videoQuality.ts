// @ts-nocheck
import path from 'pathe';
import fs from '../shims/fs';
import { spawn } from '../shims/child_process';
import { VideoQualityOption, VideoQualityLevel } from '@/legacy-app/types';

const UPLOADS_DIR = path.resolve('/', 'uploads');
const QUALITIES_DIR = path.join(UPLOADS_DIR, 'qualities');

if (!fs.existsSync(QUALITIES_DIR)) {
  fs.mkdirSync(QUALITIES_DIR, { recursive: true });
}

export interface QualityPreset {
  quality: VideoQualityLevel;
  height: number;
  label: string;
  resolution: string;
  bitrate: string;
}

export const QUALITY_PRESETS: QualityPreset[] = [
  { quality: '1080p', height: 1080, label: '1080p (Full HD)', resolution: '1920x1080', bitrate: '2500k' },
  { quality: '720p', height: 720, label: '720p (HD High Quality)', resolution: '1280x720', bitrate: '1200k' },
  { quality: '460p', height: 460, label: '460p (Standard / 480p)', resolution: '854x460', bitrate: '750k' },
  { quality: '360p', height: 360, label: '360p (Data Saver)', resolution: '640x360', bitrate: '450k' },
  { quality: '260p', height: 260, label: '260p (Super Saver / 240p)', resolution: '426x260', bitrate: '250k' },
];

// Active transcoding jobs tracker to avoid duplicate simultaneous ffmpeg processes
const activeJobs = new Set<string>();

/**
 * Builds the complete list of video quality options with stream URLs and aliases
 */
export function buildQualityOptions(
  mediaId: string, 
  baseUrl: string, 
  _originalWidth?: number, 
  _originalHeight?: number
): { qualities: VideoQualityOption[]; qualityUrls: Record<string, string> } {
  const qualities: VideoQualityOption[] = QUALITY_PRESETS.map(preset => ({
    quality: preset.quality,
    label: preset.label,
    resolution: preset.resolution,
    height: preset.height,
    bitrate: preset.bitrate,
    url: `${baseUrl}/api/v1/media/stream/${mediaId}?quality=${preset.quality}`
  }));

  // Add Auto quality option at the top of the list
  qualities.unshift({
    quality: 'auto',
    label: 'Auto (Recommended / Original)',
    resolution: 'Auto Adaptive',
    height: 0,
    url: `${baseUrl}/api/v1/media/stream/${mediaId}?quality=auto`
  });

  const qualityUrls: Record<string, string> = {
    '1080p': `${baseUrl}/api/v1/media/stream/${mediaId}?quality=1080p`,
    '720p': `${baseUrl}/api/v1/media/stream/${mediaId}?quality=720p`,
    '460p': `${baseUrl}/api/v1/media/stream/${mediaId}?quality=460p`,
    '480p': `${baseUrl}/api/v1/media/stream/${mediaId}?quality=460p`,
    '360p': `${baseUrl}/api/v1/media/stream/${mediaId}?quality=360p`,
    '260p': `${baseUrl}/api/v1/media/stream/${mediaId}?quality=260p`,
    '240p': `${baseUrl}/api/v1/media/stream/${mediaId}?quality=260p`,
    'high': `${baseUrl}/api/v1/media/stream/${mediaId}?quality=1080p`,
    'medium': `${baseUrl}/api/v1/media/stream/${mediaId}?quality=460p`,
    'low': `${baseUrl}/api/v1/media/stream/${mediaId}?quality=360p`,
    'auto': `${baseUrl}/api/v1/media/stream/${mediaId}?quality=auto`
  };

  return { qualities, qualityUrls };
}

/**
 * Normalize requested quality string
 */
export function normalizeQuality(raw?: string): VideoQualityLevel | 'auto' {
  if (!raw) return 'auto';
  const q = raw.toLowerCase().trim();
  if (q === 'high' || q === 'hd' || q === '1080p' || q === '1080') return '1080p';
  if (q === '720p' || q === '720') return '720p';
  if (q === 'medium' || q === 'med' || q === 'normal' || q === '460p' || q === '480p' || q === '460' || q === '480') return '460p';
  if (q === 'low' || q === 'saver' || q === 'data_saver' || q === '360p' || q === '360') return '360p';
  if (q === 'lowest' || q === 'super_saver' || q === '260p' || q === '240p' || q === '260' || q === '240') return '260p';
  return 'auto';
}

/**
 * Resolves the file path for the requested quality.
 * If the transcoded file already exists, returns it.
 * If not, triggers background transcoding with ffmpeg and returns original file path for instant playback.
 */
export function resolveQualityFile(storedName: string, rawQuality?: string): { filePath: string; isTranscoded: boolean } {
  const quality = normalizeQuality(rawQuality);
  const originalPath = path.join(UPLOADS_DIR, storedName);

  if (quality === 'auto') {
    return { filePath: originalPath, isTranscoded: false };
  }

  const preset = QUALITY_PRESETS.find(p => p.quality === quality);
  if (!preset) {
    return { filePath: originalPath, isTranscoded: false };
  }

  const ext = path.extname(storedName);
  const baseName = path.basename(storedName, ext);
  const qualityFileName = `${baseName}_${quality}.mp4`;
  const qualityFilePath = path.join(QUALITIES_DIR, qualityFileName);

  // If already transcoded, serve the optimized quality file directly
  if (fs.existsSync(qualityFilePath)) {
    try {
      const stat = fs.statSync(qualityFilePath);
      if (stat.size > 1000) {
        return { filePath: qualityFilePath, isTranscoded: true };
      }
    } catch {
      // ignore
    }
  }

  // Trigger background transcode if not already running
  if (fs.existsSync(originalPath) && !activeJobs.has(qualityFileName)) {
    transcodeVideoToQuality(originalPath, qualityFilePath, preset.height, qualityFileName);
  }

  // Instant fallback to original so user never waits for transcoding
  return { filePath: originalPath, isTranscoded: false };
}

/**
 * Transcodes a video file to a specific height using ffmpeg
 */
function transcodeVideoToQuality(
  inputPath: string, 
  outputPath: string, 
  targetHeight: number, 
  jobKey: string
): void {
  activeJobs.add(jobKey);

  const tempOutput = `${outputPath}.tmp.mp4`;

  // Scale height to targetHeight, keeping aspect ratio (even dimensions)
  const scaleFilter = `scale=-2:'min(ih,${targetHeight})'`;

  const args = [
    '-y',
    '-i', inputPath,
    '-vf', scaleFilter,
    '-c:v', 'libx264',
    '-preset', 'ultrafast',
    '-crf', '26',
    '-c:a', 'aac',
    '-b:a', '96k',
    '-movflags', '+faststart',
    tempOutput
  ];

  const proc = spawn('ffmpeg', args, { stdio: 'ignore' });

  proc.on('close', (code) => {
    activeJobs.delete(jobKey);
    if (code === 0 && fs.existsSync(tempOutput)) {
      try {
        fs.renameSync(tempOutput, outputPath);
      } catch (err) {
        console.warn('Failed to rename transcoded quality file:', err);
      }
    } else {
      if (fs.existsSync(tempOutput)) {
        try { fs.unlinkSync(tempOutput); } catch {}
      }
    }
  });

  proc.on('error', (err) => {
    activeJobs.delete(jobKey);
    console.warn('FFmpeg transcoding error:', err);
    if (fs.existsSync(tempOutput)) {
      try { fs.unlinkSync(tempOutput); } catch {}
    }
  });
}
