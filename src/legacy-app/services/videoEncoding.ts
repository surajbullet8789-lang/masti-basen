import { REAL_QUALITIES, qualityDimensions, type RealQuality } from '../utils/qualityPlan';

export interface QualityProgress { quality: RealQuality; percent: number }

// Imported only from upload/click handlers; no codecs or browser globals run during SSR.
export async function encodeVideoQualities(
  source: Blob,
  save: (quality: RealQuality, file: Blob) => Promise<void>,
  onProgress?: (progress: QualityProgress) => void,
  existing: string[] = [],
) {
  const { Input, BlobSource, ALL_FORMATS, Output, Mp4OutputFormat, BufferTarget, Conversion, canEncodeVideo } = await import('mediabunny');
  const probe = new Input({ source: new BlobSource(source), formats: ALL_FORMATS });
  let width: number;
  let height: number;
  try {
    const track = await probe.getPrimaryVideoTrack();
    if (!track) throw new Error('Is file mein video track nahi mila.');
    width = await track.getDisplayWidth();
    height = await track.getDisplayHeight();
  } finally { probe.dispose(); }

  const eligible = REAL_QUALITIES.filter(q => qualityDimensions(width, height, q));
  if (!eligible.length) throw new Error('Original video 260p se chhota hai; asli higher quality nahi ban sakti.');
  const missing = eligible.filter(q => !existing.includes(q));
  const firstDimensions = missing[0] ? qualityDimensions(width, height, missing[0]) : null;
  if (firstDimensions && !(await canEncodeVideo('avc', firstDimensions))) {
    const { encodeWithWasm } = await import('./wasmVideoEncoding');
    await encodeWithWasm(source, width, height, missing, save, onProgress);
    return { sourceShortSide: Math.min(width, height), qualities: eligible };
  }
  for (const quality of eligible) {
    if (existing.includes(quality)) continue;
    const dimensions = qualityDimensions(width, height, quality);
    if (!dimensions) continue;
    if (!(await canEncodeVideo('avc', dimensions))) {
      throw new Error(`${quality} banane ke liye is browser mein video encoding nahi hai. Updated Chrome/Edge mein dobara koshish karein.`);
    }
    const input = new Input({ source: new BlobSource(source), formats: ALL_FORMATS });
    try {
      const target = new BufferTarget();
      const output = new Output({ format: new Mp4OutputFormat(), target });
      const conversion = await Conversion.init({
        input, output, tracks: 'primary',
        video: { ...dimensions, fit: 'contain', codec: 'avc', forceTranscode: true, allowTransformationMetadata: false, keyFrameInterval: 2 },
        // Let the converter preserve/remux compatible audio or encode a supported MP4 codec.
      });
      if (!conversion.isValid || conversion.discardedTracks.length) {
        throw new Error('Is video ya audio ka format browser convert nahi kar sakta; original surakshit hai.');
      }
      conversion.onProgress = progress => onProgress?.({ quality, percent: Math.min(99, Math.round(progress * 100)) });
      onProgress?.({ quality, percent: 0 });
      await conversion.execute();
      if (!target.buffer) throw new Error('Quality file nahi bani.');
      const blob = new Blob([target.buffer], { type: 'video/mp4' });
      await save(quality, blob);
      onProgress?.({ quality, percent: 100 });
    } finally { input.dispose(); }
  }
  return { sourceShortSide: Math.min(width, height), qualities: eligible };
}