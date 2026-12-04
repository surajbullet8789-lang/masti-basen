import path from 'pathe';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  '0.0.0.0',
  '127.0.0.1',
  '::1',
  '[::1]',
  'metadata.google.internal',
  'metadata',
  '169.254.169.254',
]);

function isPrivateOrLoopbackIp(hostname: string): boolean {
  const clean = hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (!clean) return true;
  if (BLOCKED_HOSTNAMES.has(clean)) return true;
  if (clean.endsWith('.local') || clean.endsWith('.internal') || clean.endsWith('.localhost')) {
    return true;
  }

  // IPv6 loopback / unique local / link-local
  if (clean.includes(':')) {
    if (clean === '::' || clean === '::1') return true;
    if (clean.startsWith('fe80:') || clean.startsWith('fc') || clean.startsWith('fd')) return true;
    if (clean.startsWith('::ffff:')) {
      const mapped = clean.slice('::ffff:'.length);
      return isPrivateOrLoopbackIp(mapped);
    }
    return false;
  }

  // IPv4 dotted quad check
  const parts = clean.split('.');
  if (parts.length === 4 && parts.every((p) => /^\d+$/.test(p))) {
    const nums = parts.map((p) => Number(p));
    if (nums.some((n) => n < 0 || n > 255)) return true;
    const [a, b] = nums;
    if (a === undefined || b === undefined) return true;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // Carrier-grade NAT
  }

  return false;
}

export function validateRemoteMediaUrl(rawInput: unknown):
  | { ok: true; url: string; filename: string; mimeType: string; isHls: boolean }
  | { ok: false; error: string } {
  if (typeof rawInput !== 'string') {
    return { ok: false, error: 'Please provide a valid video URL.' };
  }
  let candidate = rawInput.trim();
  if (!candidate) {
    return { ok: false, error: 'Video URL cannot be empty.' };
  }

  // Auto-add https:// if user entered a domain/path without scheme (avoid breaking explicit schemes like javascript:/data:)
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(candidate)) {
    if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(\/|$|\?|#)/.test(candidate)) {
      candidate = `https://${candidate}`;
    } else {
      return { ok: false, error: 'URL must start with https:// or http://' };
    }
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, error: 'Invalid video URL format.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only http:// and https:// video URLs are allowed.' };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, error: 'Video URLs with embedded credentials are not allowed.' };
  }

  if (isPrivateOrLoopbackIp(parsed.hostname)) {
    return { ok: false, error: 'Private, loopback, or local network URLs are not allowed.' };
  }

  const pathname = parsed.pathname || '';
  const rawBase = path.posix.basename(pathname);
  const decodedBase = rawBase ? decodeURIComponent(rawBase).replace(/[^a-zA-Z0-9._-]/g, '_') : '';
  const ext = path.posix.extname(decodedBase).toLowerCase();
  const isHls = ext === '.m3u8' || parsed.toString().toLowerCase().includes('.m3u8');

  let mimeType = 'video/mp4';
  if (isHls) mimeType = 'application/vnd.apple.mpegurl';
  else if (ext === '.webm') mimeType = 'video/webm';
  else if (ext === '.mov') mimeType = 'video/quicktime';
  else if (ext === '.mkv') mimeType = 'video/x-matroska';
  else if (ext === '.avi') mimeType = 'video/x-msvideo';
  else if (ext === '.ogv') mimeType = 'video/ogg';

  const filename = decodedBase && ext ? decodedBase : `imported_video${isHls ? '.m3u8' : '.mp4'}`;

  return {
    ok: true,
    url: parsed.toString(),
    filename,
    mimeType,
    isHls,
  };
}
