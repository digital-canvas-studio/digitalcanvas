// 홈페이지 그림 저장소(2026-12-21)
// 공지 · 프로그램 · 공간 · 팝업 그림을 홈페이지 DB(images 컬렉션)에 둔다.
// 예전에는 노드트리 ImageKit 계정에 올렸는데, 디지털도화서와 노드트리를 나누려고 옮겼다.
//
// - POST /api/images            관리자만. 본문 = 그림 파일 그대로(Content-Type image/*). → { id, path }
// - PUT  /api/images/:id/small  관리자만. 목록 · 썸네일용 작은 판(없으면 큰 판을 씀).
// - GET  /api/images/:id        누구나. ?size=s 이면 작은 판. 한 번 올린 그림은 바뀌지 않으므로 오래 캐시.
//
// 화면 쪽(src/utils/imageUpload.js)이 올리기 전에 긴 변 1600px로 줄이고 작은 판(가로 800px)을 만든다.
const crypto = require('crypto');
const express = require('express');

const MAX_BYTES = 4 * 1024 * 1024; // 줄인 뒤 크기 기준. GIF 움짤도 이 안에서만.

// 파일 앞부분으로 실제 형식을 판정한다(Content-Type 머리글은 믿지 않음). SVG는 받지 않는다(스크립트가 들 수 있음).
function sniffImageType(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.slice(0, 4).toString('ascii') === 'GIF8') return 'image/gif';
  if (buf.slice(0, 4).toString('ascii') === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  return null;
}

const toInt = (v) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) && n > 0 && n < 100000 ? n : undefined;
};

function mountImages(app, { mongoose, requireAdmin, checkMongoConnection }) {
  const imageSchema = new mongoose.Schema({
    data: Buffer,
    contentType: String,
    size: Number,
    small: Buffer,
    smallType: String,
    width: Number,
    height: Number,
    name: String, // 올린 파일 이름(참고용)
    source: String, // 'upload' 또는 옮겨 온 곳(예: 'imagekit:/디지털도화서/main.png')
    sha256: { type: String, index: true },
    createdAt: { type: Date, default: Date.now },
  });
  const SiteImage = mongoose.models.SiteImage || mongoose.model('SiteImage', imageSchema, 'images');

  // 관리자 확인을 먼저 하고, 통과한 요청만 본문을 읽는다.
  const rawBody = express.raw({ type: () => true, limit: MAX_BYTES });
  const isObjectId = (id) => /^[a-f0-9]{24}$/i.test(String(id || ''));

  app.post('/api/images', checkMongoConnection, requireAdmin, rawBody, async (req, res) => {
    try {
      const buf = req.body;
      const type = sniffImageType(buf);
      if (!type) return res.status(415).json({ error: 'JPG · PNG · WEBP · GIF 그림만 올릴 수 있습니다.' });
      const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
      const same = await SiteImage.findOne({ sha256 }).select('_id smallType');
      // 같은 그림이 이미 있으면 그것을 쓴다. 작은 판이 빠져 있으면 화면이 다시 채우도록 hasSmall 을 알린다.
      if (same) return res.json({ id: String(same._id), path: `/api/images/${same._id}`, existed: true, hasSmall: !!same.smallType });
      const doc = new SiteImage({
        data: buf,
        contentType: type,
        size: buf.length,
        width: toInt(req.query.w),
        height: toInt(req.query.h),
        name: String(req.query.name || '').slice(0, 200),
        source: 'upload',
        sha256,
      });
      await doc.save();
      res.status(201).json({ id: String(doc._id), path: `/api/images/${doc._id}`, hasSmall: false });
    } catch (e) {
      console.error('[images] 올리기 실패', e.message);
      res.status(500).json({ error: '그림을 저장하지 못했습니다.' });
    }
  });

  app.put('/api/images/:id/small', checkMongoConnection, requireAdmin, rawBody, async (req, res) => {
    try {
      if (!isObjectId(req.params.id)) return res.status(404).json({ error: '그림을 찾을 수 없습니다.' });
      const type = sniffImageType(req.body);
      if (!type) return res.status(415).json({ error: 'JPG · PNG · WEBP · GIF 그림만 올릴 수 있습니다.' });
      const doc = await SiteImage.findById(req.params.id).select('_id smallType');
      if (!doc) return res.status(404).json({ error: '그림을 찾을 수 없습니다.' });
      // 작은 판은 한 번만 저장(1년 캐시된 작은 판과 내용이 어긋나지 않게 덮어쓰지 않음).
      if (doc.smallType) return res.json({ ok: true, existed: true });
      await SiteImage.findByIdAndUpdate(req.params.id, { $set: { small: req.body, smallType: type } });
      res.json({ ok: true });
    } catch (e) {
      console.error('[images] 작은 판 저장 실패', e.message);
      res.status(500).json({ error: '작은 판을 저장하지 못했습니다.' });
    }
  });

  app.get('/api/images/:id', checkMongoConnection, async (req, res) => {
    try {
      const { id } = req.params;
      if (!isObjectId(id)) return res.status(404).end();
      const wantSmall = req.query.size === 's';
      const doc = await SiteImage.findById(id).select(wantSmall ? 'small smallType data contentType' : 'data contentType');
      if (!doc || !doc.data) return res.status(404).end();
      const useSmall = !!(wantSmall && doc.small && doc.small.length);
      // 큰 판은 바뀌지 않으므로 1년 캐시. 작은 판을 달라는데 아직 없으면 큰 판을 주되 짧게만 캐시
      // (나중에 작은 판이 저장되면 그것을 받게).
      const fallback = wantSmall && !useSmall;
      const etag = `"${id}-${useSmall ? 's' : 'f'}"`;
      if (req.headers['if-none-match'] === etag) return res.status(304).end();
      const body = useSmall ? doc.small : doc.data;
      res.set({
        'Content-Type': useSmall ? doc.smallType : doc.contentType,
        'Content-Length': String(body.length),
        'Cache-Control': fallback ? 'public, max-age=300' : 'public, max-age=31536000, immutable',
        ETag: etag,
        'X-Content-Type-Options': 'nosniff',
        'Cross-Origin-Resource-Policy': 'cross-origin',
      });
      res.end(Buffer.from(body));
    } catch (e) {
      console.error('[images] 읽기 실패', e.message);
      res.status(500).end();
    }
  });

  // 본문이 너무 크면 express.raw 가 413 을 던진다 → 알아들을 말로.
  app.use('/api/images', (err, req, res, next) => {
    if (err && err.type === 'entity.too.large') {
      return res.status(413).json({ error: '그림이 너무 큽니다(4MB 이하).' });
    }
    next(err);
  });

  return SiteImage;
}

module.exports = mountImages;
module.exports.sniffImageType = sniffImageType;
