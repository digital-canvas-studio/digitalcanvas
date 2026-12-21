/**
 * 홈페이지 그림 올리기(2026-12-21)
 * 그림은 홈페이지 DB(서버 /api/images)에 저장한다. 노드트리 ImageKit 계정과 나누려고 바꿈.
 *
 * 올리기 전에 브라우저에서:
 * - 긴 변 1600px 이하로 줄인다(예전 ImageKit 표시 크기 w-1600 과 같음).
 * - 목록 · 썸네일용 작은 판(가로 800px 이하)을 따로 만든다.
 * - WEBP로 저장(지원 안 하는 브라우저는 투명하면 PNG, 아니면 JPG).
 * - GIF 움짤은 줄이면 멈추므로 그대로 올린다(4MB 이하).
 */
import api from '../api';

const FULL_MAX = 1600;
const SMALL_MAX_W = 800;
const MAX_BYTES = 4 * 1024 * 1024;

async function loadBitmap(file) {
  if (window.createImageBitmap) {
    try {
      return await createImageBitmap(file); // 휴대폰 사진의 회전 정보는 최신 브라우저가 반영
    } catch (e) {
      /* 아래 방법으로 */
    }
  }
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('그림을 읽지 못했습니다.')); };
    img.src = url;
  });
}

function hasAlpha(ctx, w, h) {
  const { data } = ctx.getImageData(0, 0, w, h);
  for (let i = 3; i < data.length; i += 4) if (data[i] < 255) return true;
  return false;
}

function toBlob(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

async function encode(canvas, transparent) {
  const webp = await toBlob(canvas, 'image/webp', 0.86);
  if (webp && webp.type === 'image/webp') return webp;
  return transparent ? toBlob(canvas, 'image/png') : toBlob(canvas, 'image/jpeg', 0.88);
}

function draw(src, w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, w, h);
  return { canvas, ctx };
}

/** 파일 → { full, small, width, height } */
export async function prepareImage(file) {
  if (!file || !/^image\//.test(file.type)) throw new Error('그림 파일만 올릴 수 있습니다.');
  if (file.type === 'image/gif') {
    if (file.size > MAX_BYTES) throw new Error('GIF는 4MB 이하만 올릴 수 있습니다.');
    return { full: file, small: null };
  }
  const bmp = await loadBitmap(file);
  const sw = bmp.width;
  const sh = bmp.height;
  const k = Math.min(1, FULL_MAX / Math.max(sw, sh));
  const w = Math.round(sw * k);
  const h = Math.round(sh * k);
  const { canvas, ctx } = draw(bmp, w, h);
  const transparent = hasAlpha(ctx, w, h);
  const full = await encode(canvas, transparent);
  let small = null;
  if (w > SMALL_MAX_W) {
    const sk = SMALL_MAX_W / w;
    const s = draw(canvas, SMALL_MAX_W, Math.round(h * sk));
    small = await encode(s.canvas, transparent);
  }
  if (bmp.close) bmp.close();
  if (!full || full.size > MAX_BYTES) throw new Error('줄인 뒤에도 4MB가 넘습니다.');
  return { full, small, width: w, height: h };
}

/** 파일을 줄여 올리고, 본문 · 썸네일 칸에 넣을 주소를 돌려준다. */
export async function uploadImage(file) {
  const { full, small, width, height } = await prepareImage(file);
  const q = new URLSearchParams({ name: (file.name || '').slice(0, 200) });
  if (width) q.set('w', String(width));
  if (height) q.set('h', String(height));
  const { data } = await api.post(`/api/images?${q}`, full, { headers: { 'Content-Type': full.type || 'application/octet-stream' } });
  if (small && !data.hasSmall) { // 새 그림이거나, 같은 그림이 있는데 작은 판이 빠진 때
    try {
      await api.put(`/api/images/${data.id}/small`, small, { headers: { 'Content-Type': small.type } });
    } catch (e) {
      console.warn('작은 판을 올리지 못했습니다(큰 판으로 보임).', e);
    }
  }
  return `${api.defaults.baseURL}${data.path}`;
}
