// 이름 「디지털도화서」를 직접 그린 글자.
// 모양은 로고(logo4.png)에서 나온다: 고른 굵기 · 평평한 끝 · 토막 사이 가는 틈 · 둥근 바깥 모서리.
// 한 글자는 100 × 100 칸. strokes = 가운데 줄(굵기 w로 긋는다), fills = 메운 면.
// 획이 많은 「털」은 가늘게, 획이 적은 글자는 굵게 그어 여섯이 같은 무게로 보이게 한다.

const G = 3; // 토막 사이 틈

const hbar = (x0, x1, yc) => `M${x0},${yc}H${x1}`;
const vbar = (xc, y0, y1) => `M${xc},${y0}V${y1}`;

// ㅅ · ㅈ의 두 다리. 끝을 수평으로 잘라 평평하게 맺는다.
function legs(w, xl, xr, yt, yb) {
  const cx = (xl + xr) / 2;
  const dy = yb - yt;
  let hw = w;
  for (let i = 0; i < 4; i += 1) {
    const dx = cx - hw / 2 - xl;
    hw = w * Math.sqrt(1 + (dx / dy) ** 2);
  }
  const t = hw / 2 / (cx + hw / 2 - (xl + hw));
  const ny = yt + t * dy;
  const r = (n) => Math.round(n * 100) / 100;
  return `M${r(cx - hw / 2)},${yt}H${r(cx + hw / 2)}L${xr},${yb}H${r(xr - hw)}L${r(cx)},${r(ny)}L${r(xl + hw)},${yb}H${xl}Z`;
}

function di(w) {
  const h = w / 2;
  const r = 13.5;
  return {
    ch: '디',
    w,
    strokes: [
      hbar(10, 66, 14 + h),
      `M${10 + h},${14 + w + G}V${86 - h - r}A${r},${r} 0 0 0 ${10 + h + r},${86 - h}H66`,
      vbar(90 - h, 6, 94),
    ],
  };
}

function ji(w) {
  const h = w / 2;
  return {
    ch: '지',
    w,
    strokes: [hbar(10, 68, 14 + h), vbar(90 - h, 6, 94)],
    // 꼭짓점을 윗획에 붙인다(ㅡ와 ㅅ으로 갈라져 보이지 않게)
    fills: [legs(w, 8, 70, 14 + w - 0.5, 86)],
  };
}

function teol(w) {
  const h = w / 2;
  const stem = 90 - h;
  return {
    ch: '털',
    w,
    strokes: [
      `M55,10.5H14.5V35.5A7,7 0 0 0 21.5,42.5H55`,
      hbar(19 + G, 53, 26.5),
      vbar(stem, 6, 47),
      hbar(62, stem - h - G, 26.5),
      `M10,56.5H78.5A7,7 0 0 1 85.5,63.5V73H14.5V82.5A7,7 0 0 0 21.5,89.5H90`,
    ],
  };
}

function doh(w) {
  const h = w / 2;
  const r = 13.5;
  const low = 6 + w + G + 27; // ㄷ 아래 가로획의 윗변
  return {
    ch: '도',
    w,
    strokes: [
      hbar(16, 84, 6 + h),
      `M${16 + h},${6 + w + G}V${low + h - r}A${r},${r} 0 0 0 ${16 + h + r},${low + h}H84`,
      // ㅗ의 기둥은 아래 가로획에 붙인다
      vbar(50, low + w + G, 94 - w + 0.5),
      hbar(8, 92, 94 - h),
    ],
  };
}

function hwa(w) {
  const h = w / 2;
  const cx = 31;
  const top = 6 + w + G + w + G; // 동그라미 윗변
  const d = 33; // 동그라미 바깥 지름
  const rc = d / 2 - h;
  const cy = top + d / 2;
  return {
    ch: '화',
    w,
    strokes: [
      // ㅎ의 머리는 가로로 넓힌다(ㅗ의 기둥과 다른 조각으로 보이게)
      hbar(cx - 13, cx + 13, 6 + h),
      hbar(7, 55, 6 + w + G + h),
      `M${cx},${cy - rc}A${rc},${rc} 0 1 0 ${cx},${cy + rc}A${rc},${rc} 0 1 0 ${cx},${cy - rc}Z`,
      vbar(cx, top + d + G, 94 - w + 0.5),
      hbar(7, 55, 94 - h),
      vbar(61.5 + h, 6, 94),
      hbar(61.5 + w + G, 93, 45),
    ],
  };
}

function seo(w) {
  const h = w / 2;
  const stem = 90 - h;
  return {
    ch: '서',
    w,
    strokes: [vbar(stem, 6, 94), hbar(56, stem - h - G, 50)],
    // 꼭짓점을 낮추고 두 발을 벌린다. 「지」의 ㅈ과 같은 기울기
    fills: [legs(w, 6, 63, 22, 86)],
  };
}

export const GLYPHS = [di(12), ji(11.5), teol(9), doh(11), hwa(10), seo(12)];
