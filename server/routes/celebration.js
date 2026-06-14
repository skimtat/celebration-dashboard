const express = require('express');
const path = require('path');
const fs = require('fs');
const heicConvert = require('heic-convert');
const sharp = require('sharp');

const router = express.Router();

const FACTS_FILE = path.join(__dirname, '../data/facts.json');

const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif']);
const VIDEO_EXTS = new Set(['.mp4', '.mov', '.webm', '.m4v']);
const MIME_MAP = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp',
  '.heic': 'image/jpeg', '.heif': 'image/jpeg',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.m4v': 'video/mp4', '.mov': 'video/mp4',
};
const RESIZE_MAX_W = 1920;
const RESIZE_MAX_H = 1080;

function photosDir() {
  return process.env.PHOTOS_DIR ? path.resolve(process.env.PHOTOS_DIR) : null;
}

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

async function resolveHeic(filePath, filename, cacheDir) {
  ensureDir(cacheDir);
  const cacheName = filename.replace(/\.(heic|heif)$/i, '.jpg');
  const cachePath = path.join(cacheDir, cacheName);
  if (fs.existsSync(cachePath)) return cachePath;

  const inputBuffer = fs.readFileSync(filePath);
  // Some iCloud HEICs are actually JPEGs — detect by magic bytes
  if (inputBuffer[0] === 0xFF && inputBuffer[1] === 0xD8 && inputBuffer[2] === 0xFF) {
    fs.writeFileSync(cachePath, inputBuffer);
    return cachePath;
  }
  const outputBuffer = await heicConvert({ buffer: inputBuffer, format: 'JPEG', quality: 0.88 });
  fs.writeFileSync(cachePath, Buffer.from(outputBuffer));
  return cachePath;
}

async function resolveResized(sourcePath, cacheKey, cacheDir) {
  ensureDir(cacheDir);
  const cacheName = cacheKey.replace(/\.[^.]+$/, '.jpg');
  const cachePath = path.join(cacheDir, cacheName);
  if (fs.existsSync(cachePath)) return cachePath;

  await sharp(sourcePath)
    .rotate() // apply EXIF orientation before stripping metadata
    .resize(RESIZE_MAX_W, RESIZE_MAX_H, { fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 85, progressive: true })
    .toFile(cachePath);

  return cachePath;
}

// Serve fun facts — reads from file each request so edits take effect immediately
router.get('/facts', (req, res) => {
  try {
    const raw = fs.readFileSync(FACTS_FILE, 'utf8');
    res.json(JSON.parse(raw));
  } catch (err) {
    res.status(500).json({ error: 'Could not read facts.json', detail: err.message });
  }
});

// List photos and videos
router.get('/photos', (req, res) => {
  const dir = photosDir();
  if (!dir) return res.json([]);

  try {
    const files = fs.readdirSync(dir).filter(f => {
      if (f.startsWith('.')) return false;
      const ext = path.extname(f).toLowerCase();
      return IMAGE_EXTS.has(ext) || VIDEO_EXTS.has(ext);
    });

    const items = files.map(f => {
      const ext = path.extname(f).toLowerCase();
      return {
        name: f,
        url: `/api/celebration/photo/${encodeURIComponent(f)}`,
        isVideo: VIDEO_EXTS.has(ext),
      };
    });

    res.json(items);
  } catch {
    res.json([]);
  }
});

// Serve an individual photo or video with HEIC conversion, resize, and range support
router.get('/photo/:filename', async (req, res) => {
  const dir = photosDir();
  if (!dir) return res.status(404).send('Not configured');

  const filename = decodeURIComponent(req.params.filename);
  const filePath = path.resolve(dir, filename);
  if (!filePath.startsWith(dir)) return res.status(403).send('Forbidden');
  if (!fs.existsSync(filePath)) return res.status(404).send('Not found');

  const ext = path.extname(filename).toLowerCase();
  const mimeType = MIME_MAP[ext] || 'application/octet-stream';
  const heicCacheDir   = path.join(dir, '.heic-cache');
  const resizeCacheDir = path.join(dir, '.resize-cache');

  try {
    let servePath = filePath;

    if (ext === '.heic' || ext === '.heif') {
      servePath = await resolveHeic(filePath, filename, heicCacheDir);
    }

    if (!VIDEO_EXTS.has(ext) && ext !== '.gif') {
      servePath = await resolveResized(servePath, filename, resizeCacheDir);
    }

    const stat = fs.statSync(servePath);
    const fileSize = stat.size;
    const range = req.headers.range;

    if (range) {
      const [startStr, endStr] = range.replace(/bytes=/, '').split('-');
      const start = parseInt(startStr, 10);
      const end = endStr ? parseInt(endStr, 10) : fileSize - 1;
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': end - start + 1,
        'Content-Type': mimeType,
      });
      fs.createReadStream(servePath, { start, end }).pipe(res);
    } else {
      res.writeHead(200, {
        'Content-Length': fileSize,
        'Content-Type': mimeType,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'public, max-age=3600',
      });
      fs.createReadStream(servePath).pipe(res);
    }
  } catch (err) {
    console.error('[celebration] File serve error:', filename, err.message);
    res.status(500).send('Failed to serve file');
  }
});

module.exports = router;
