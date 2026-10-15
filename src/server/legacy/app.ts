import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import authRouter from './server/routes/auth.js';
import mediaRouter from './server/routes/media.js';
import keysRouter from './server/routes/keys.js';
import adminRouter from './server/routes/admin.js';
import socialRouter from './server/routes/social.js';
import videosRouter from './server/routes/videos.js';
import searchRouter from './server/routes/search.js';
import { db } from './server/db.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;
const isProd = process.env.NODE_ENV === 'production';

// Ensure uploads directory exists
const uploadsDir = path.resolve(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Global CORS Middleware - configured specifically for Masti Video app & external web/mobile integrations
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-api-key', 'X-Requested-With', 'Range', 'Accept'],
  exposedHeaders: ['Content-Range', 'Accept-Ranges', 'Content-Length', 'Content-Type']
}));

app.use(express.json({ limit: '10000mb' }));
app.use(express.urlencoded({ extended: true, limit: '10000mb' }));

const MIME_MAP: Record<string, string> = {
  // Video formats
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.ogg': 'video/ogg',
  '.ogv': 'video/ogg',
  '.mov': 'video/quicktime',
  '.mkv': 'video/x-matroska',
  '.avi': 'video/x-msvideo',
  // Image formats
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  // Audio formats
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.oga': 'audio/ogg',
  '.opus': 'audio/opus',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.flac': 'audio/flac',
  '.weba': 'audio/webm',
  '.mid': 'audio/midi',
  '.midi': 'audio/midi'
};

// High-Performance HTTP 206 Partial Content Video Streaming & Static Media Delivery
app.get('/uploads/:filename', (req, res) => {
  const filename = path.basename(req.params.filename);
  const filePath = path.join(uploadsDir, filename);

  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ success: false, error: 'Media file not found' });
  }

  const stat = fs.statSync(filePath);
  const fileSize = stat.size;
  const ext = path.extname(filename).toLowerCase();
  const contentType = MIME_MAP[ext] || 'application/octet-stream';

  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', 'public, max-age=86400');

  const range = req.headers.range;

  if (range) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;

    if (start >= fileSize || end >= fileSize || start < 0) {
      res.status(416).setHeader('Content-Range', `bytes */${fileSize}`);
      return res.end();
    }

    const chunkSize = (end - start) + 1;
    const fileStream = fs.createReadStream(filePath, { start, end });

    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Content-Type': contentType,
    });

    fileStream.pipe(res);
  } else {
    res.writeHead(200, {
      'Content-Length': fileSize,
      'Content-Type': contentType,
    });
    fs.createReadStream(filePath).pipe(res);
  }
});

// Fallback static files for uploads
app.use('/uploads', express.static(uploadsDir, {
  maxAge: '7d',
  setHeaders: (res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Accept-Ranges', 'bytes');
  }
}));

// Helper to build API Root Discovery Payload
const getApiRootDiscovery = (req: express.Request) => {
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'ais-dev-vqsmp4cogfojsrm6tre6zu-18143192690.asia-east1.run.app';
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'https';
  const baseUrl = `${proto}://${host}`;
  const admob = db.getAdMobConfig();
  const stats = db.getStats();

  return {
    success: true,
    status: 'online',
    service: 'MastiBase Cloud Backend & Media Delivery Engine',
    version: '2.5.0',
    timestamp: new Date().toISOString(),
    config: {
      baseUrl,
      authHeader: 'x-api-key',
      apiKey: 'mb_live_aebb2e8c7b9843449bd7f4cb',
      masterAdminEmail: 'rajkalikumar8789@gmail.com'
    },
    admob: {
      isAdMobEnabled: Boolean(admob.isAdMobEnabled),
      isMonetizationEnabled: Boolean(admob.isMonetizationEnabled),
      appId: admob.appId,
      bannerAdUnitId: admob.bannerAdUnitId,
      interstitialAdUnitId: admob.interstitialAdUnitId,
      rewardedAdUnitId: admob.rewardedAdUnitId,
      nativeAdUnitId: admob.nativeAdUnitId,
      reelsAdFrequency: admob.adFrequency || 4,
      testMode: Boolean(admob.testMode)
    },
    stats: {
      totalVideos: stats.totalVideos,
      totalUsers: stats.totalUsers,
      totalLikes: stats.totalLikes,
      totalComments: stats.totalComments,
      totalShares: stats.totalShares
    },
    endpoints: {
      auth: {
        emailSync: `${baseUrl}/api/auth/email-sync`,
        firebaseLogin: `${baseUrl}/api/auth/firebase-login`,
        syncedProfile: `${baseUrl}/api/v1/social/user/:email/synced-profile`
      },
      feed: {
        videoFeed: `${baseUrl}/api/videos/feed`,
        qualities: ['1080p', '720p', '460p', '360p', '260p', 'auto']
      },
      social: {
        like: `${baseUrl}/api/v1/social/like`,
        comment: `${baseUrl}/api/v1/social/comment`,
        comments: `${baseUrl}/api/v1/social/comments/:mediaId`,
        follow: `${baseUrl}/api/v1/social/follow`,
        bookmark: `${baseUrl}/api/v1/social/bookmark`,
        bookmarks: `${baseUrl}/api/v1/social/bookmarks/:email`,
        share: `${baseUrl}/api/v1/social/share`
      },
      media: {
        upload: `${baseUrl}/api/v1/media/upload`,
        streaming: `${baseUrl}/uploads/:filename`
      },
      monetization: {
        stats: `${baseUrl}/api/v1/social/monetization/:email`,
        payout: `${baseUrl}/api/v1/social/monetization/payout`
      },
      webrtcCalling: {
        initiate: `${baseUrl}/api/v1/social/call`,
        signal: `${baseUrl}/api/v1/social/call/signal`,
        signals: `${baseUrl}/api/v1/social/call/signals/:receiverId`,
        status: `${baseUrl}/api/v1/social/call/status`
      },
      chat: {
        send: `${baseUrl}/api/v1/social/chat/send`,
        conversation: `${baseUrl}/api/v1/social/chat/conversation?user1=...&user2=...`,
        threads: `${baseUrl}/api/v1/social/chat/threads/:userId`
      },
      search: {
        query: `${baseUrl}/api/v1/search?query=...&type=all|videos|users|hashtags`
      },
      admobConfig: `${baseUrl}/api/videos/admob`
    }
  };
};

// API Routes
app.use(['/api/v1/auth', '/api/auth'], authRouter);
app.use(['/api/v1/videos', '/api/videos'], videosRouter);
app.use(['/api/v1/media', '/api/media'], mediaRouter);
app.use(['/api/v1/keys', '/api/keys'], keysRouter);
app.use(['/api/v1/admin', '/api/admin'], adminRouter);
app.use(['/api/v1/social', '/api/social', '/api/v1/users', '/api/users'], socialRouter);
app.use(['/api/v1/search', '/api/search'], searchRouter);

// AdMob standalone endpoint alias
app.get(['/api/v1/admob', '/api/admob'], (_req, res) => {
  const admob = db.getAdMobConfig();
  return res.status(200).json({
    success: true,
    data: admob,
    ...admob
  });
});

// API Root Discovery & Health Endpoints
app.get(['/api', '/api/v1', '/api/health', '/api/v1/health', '/api/status', '/api/discovery'], (req, res) => {
  res.status(200).json(getApiRootDiscovery(req));
});

// API Root interceptor for direct API requests to "/"
app.use((req, res, next) => {
  if (req.path === '/' || req.path === '') {
    const isApiRequest = Boolean(
      req.headers['x-api-key'] ||
      (req.headers.accept && req.headers.accept.includes('application/json')) ||
      req.query.format === 'json'
    );
    if (isApiRequest) {
      return res.status(200).json(getApiRootDiscovery(req));
    }
  }
  next();
});

// Setup Frontend Serving (Vite in dev, static files in prod)
async function setupFrontend() {
  if (!isProd) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`⚡ Masti Bash Cloud Media Server running at http://0.0.0.0:${PORT}`);
  });
}

setupFrontend().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
