import React, { useEffect, useRef, useState } from 'react';
import './HeritageStage.css';
import { NameGlyph, NAME_COUNT } from './NameLettering';

// 첫 판 = 국가유산 미디어아트 전시실.
// 어두운 벽에 스캔한 점으로 된 유산이 서 있고, 붉은 줄이 지나가면 점들이 다음 유산으로 건너가 다시 지어진다.
// 카메라는 고정이다. 움직이는 것은 점 하나하나뿐이다.

// 맞춤: h = 벽 높이 가운데 유산이 차지하는 몫, foot = 유산 높이 가운데 벽 바닥 아래로 잘려 나가는 몫,
//       cx = 가로 가운데 자리(넓은 화면), g = 밝기 손질, px = 점 크기(넓게 퍼져 성긴 유산만 키운다). *S = 위아래로 쌓는 좁은 화면 값.
const WORKS = [
  { key: 'dabotap', name: '다보탑', line: '경주 불국사 · 국보', h: 0.94, foot: 0.0, cx: 0.615, g: 1, hS: 0.95, footS: 0, cxS: 0.5 },
  { key: 'injeongjeon', name: '인정전', line: '창덕궁 · 국보', h: 0.96, foot: 0, cx: 0.62, g: 1.45, hS: 0.92, footS: 0, cxS: 0.5 },
  { key: 'durumi', name: '두루미', line: '천연기념물', h: 0.93, foot: 0.0, cx: 0.6, g: 1, hS: 0.8, footS: 0, cxS: 0.49 }, // 좁은 화면: 날개 끝이 화면 가장자리에 닿지 않는 크기
  { key: 'buyongjeong', name: '부용정', line: '창덕궁 후원 · 보물', h: 0.97, foot: 0, cx: 0.63, g: 1.45, hS: 0.88, footS: 0, cxS: 0.5 },
];

const T_ENTER = 2.6; // 들어올 때
const T_DWELL = 10; // 한 유산 앞에 머무는 시간
const T_CHANGE = 3.9; // 바뀜
const T_LINE = 2.6; // 줄이 바닥에서 메뉴 아래까지 가는 시간(나머지는 마지막 점이 건너가는 시간)
const BINS = 96; // 화면 높이를 나누는 칸 수(짝짓기)
const N = 131072;
const N_SMALL = 40960;
const BG = [0.043, 0.039, 0.039];
const STILL = `${process.env.PUBLIC_URL || ''}/heritage/art/dabotap-still.webp`;

// 세기 셋(개발 모드에서 주소에 ?live=1 · 2 · 3). 1 잔잔하게 · 2 살아 있게(기본) · 3 크게
//   px = 점이 결을 따라 흐르는 빠르기(화면 px/초, 고리마다 0.5 ~ 1.7배), lead = 앞선 점과 그 뒤에 남는 획의 세기,
//   vary = 고리마다 잦아들었다 빨라지는 폭, wing = 두루미 몸짓의 크기, push = 마우스에서 비켜나는 거리
const LIVE = {
  1: { px: 22, lead: 0.6, vary: 0.4, wing: 0.6, push: 0.7 },
  2: { px: 36, lead: 1.0, vary: 0.6, wing: 1.0, push: 1.0 },
  3: { px: 62, lead: 1.7, vary: 0.8, wing: 1.28, push: 1.4 },
};
const STREAK = 2.0; // 획의 밝기(앞선 점 바로 뒤)
const N_STREAK = 6; // 획: 앞선 점을 조금 앞선 시각으로 몇 번 더 그린다(좁은 화면은 3번)
const M_TRAIL = 5; // 마우스 자취로 넘기는 자리 수
const M_R = 110; // 비켜나는 둘레(px)

const VERT = `
// 한 점은 고리 위의 네 자리(앞 · 지금 · 다음 · 다다음)를 받아 그 사이를 흐른다. 값은 x12 y12 z10 밝기6
attribute vec4 aP0;
attribute vec4 aP1;
attribute vec4 aP2;
attribute vec4 aP3;
attribute vec4 aC;    // 고리 길이(0 = 그리지 않는 채움 칸), 고리 안 차례, 고리 씨앗, 고리 빠르기 × 4096
attribute vec4 aF0;   // 건너오기 전 자리(앞 유산의 점)도 같은 넷 + 고리
attribute vec4 aF1;
attribute vec4 aF2;
attribute vec4 aF3;
attribute vec4 aFC;
uniform vec3 uLo;
uniform vec3 uSpan;
uniform vec3 uLoF;
uniform vec3 uSpanF;
uniform vec3 uFit;    // 배율, 카메라 축의 화면 자리(x, y)
uniform vec3 uFitFrom;
uniform vec2 uRes;
uniform float uTop;   // 메뉴 아래 줄(아래에서 잰 px). 벽 바닥은 0
uniform float uL;     // 붉은 줄의 높이(0 = 바닥, 1 = 메뉴 아래 줄)
uniform float uRole;  // 0 = 줄이 닿으면 꺼지는 앞 유산, 1 = 줄이 지나간 자리에서 건너오는 유산, 2 = 머무는 유산
uniform float uSpeed; // 줄이 1초에 가는 높이
uniform float uPx;
uniform float uGain;
uniform float uFlow;  // 흐름 시계(초). 멈춤이면 선다
uniform vec2 uRate;   // 1초에 가는 걸음 수: 이 유산, 떠나온 유산
uniform vec2 uLive;   // 앞선 점과 획, 빠르기 흔들림
uniform vec2 uTr;     // 획을 그리는 판: 얼마나 앞선 시각인가(0 = 점 자신, 1 = 획의 끝), 밝기
uniform vec4 uDimL;   // 왼쪽 글자 덩어리: 오른쪽 끝 x, 위 끝 y, 번지는 폭, 세기
uniform vec4 uDimR;   // 오른쪽 명제표 덩어리: 왼쪽 끝 x, 위 끝 y, 번지는 폭, 세기
uniform vec3 uM[${M_TRAIL}]; // 마우스가 지나간 자리(x, y, 세기)
uniform float uMR;
uniform vec2 uBody;   // 두루미 몸짓을 먹이는가: 이 유산, 떠나온 유산
uniform vec4 uWing;   // 날개: 어깨 각 · 깃 끝 각(왼쪽), 어깨 각 · 깃 끝 각(오른쪽)
uniform vec4 uNeck;   // 목: 돌아봄, 숙임, 머리 끝이 늦는 몫
varying vec3 vCol;
varying float vSize;

float gB;    // 자리의 밝기
float gVis;  // 건너뛰는 걸음에서는 0, 그리지 않는 점은 -1
float gBase; // 이 점(정체)의 밝기
float gHead; // 앞선 점인가(세기)
float gLead; // 앞선 점과 그 뒤 몇 점의 밝기

float h2(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
vec3 dec(vec4 q, vec3 lo, vec3 sp) {
  return lo + vec3(q.x / 4095.0, q.y / 4095.0, q.z / 1023.0) * sp;
}
// 고리를 따라 흐르는 자리. 고리 안의 모든 점이 같은 걸음으로 가므로 그림은 그대로이고 점만 흐른다
vec3 flow(vec4 q0, vec4 q1, vec4 q2, vec4 q3, vec4 c, vec3 lo, vec3 sp, float rate) {
  vec3 p0 = dec(q0, lo, sp);
  vec3 p1 = dec(q1, lo, sp);
  vec3 p2 = dec(q2, lo, sp);
  vec3 p3 = dec(q3, lo, sp);
  float sd = c.z / 65535.0;
  float r1 = h2(vec2(sd * 811.0, 1.7));
  float r2 = h2(vec2(sd * 811.0, 9.2));
  float r3 = h2(vec2(sd * 811.0, 23.9));
  // 고리마다 다른 때에 잦아들었다 빨라진다(뒤로 가지는 않는다)
  float w1 = 0.21 + 0.33 * r1;
  float w2 = 0.67 + 0.5 * r2;
  // 획은 같은 점을 조금 앞선 시각까지 거슬러 그린 것이다. 길이는 화면에서 4 ~ 6px(고리마다 다름)
  float tt = uFlow - uTr.x * (4.0 + 2.0 * r1) / max(c.w / 4096.0, 0.3);
  float T = tt + uLive.y * (0.62 * sin(tt * w1 + r2 * 6.2832) / w1 + 0.3 * sin(tt * w2 + r3 * 6.2832) / w2);
  float s = rate * (c.w / 4096.0) * T + sd * 613.0;
  float u = fract(s);
  float L = max(c.x, 1.0);
  float id = mod(c.y - floor(s), L); // 자리가 아니라 흐르는 점에 붙은 번호
  // 고리의 절반쯤에는 밝은 점이 하나씩 앞서 가고 그 뒤 몇 점이 따라 밝다(09:40 판 그대로). 크기는 다른 점과 같고, 앞선 점 뒤에 가는 획이 남는다
  float per = L / max(1.0, floor(L / (9.0 + 26.0 * r3) + 0.5));
  float back = (1.0 - fract((id + 0.5) / per + r1)) * per;
  float on = step(r2, 0.5) * step(4.5, L) * (0.3 + 0.7 * r1 * r1);
  gLead = on * exp(-(back - 0.5) / (1.4 + 2.6 * r3)) * uLive.x;
  gHead = on * step(back, 1.01) * uLive.x;
  if (uTr.x > 0.0 && gHead <= 0.0) {
    gVis = -1.0;
    return vec3(0.0);
  }
  float f01 = step(0.055, distance(p0, p1));
  float f12 = step(0.055, distance(p1, p2));
  float f23 = step(0.055, distance(p2, p3));
  vec3 d = p2 - p1;
  vec3 m1 = mix(0.5 * (p2 - p0), d, f01);
  vec3 m2 = mix(0.5 * (p3 - p1), d, f23);
  float u2 = u * u;
  float u3 = u2 * u;
  vec3 p = (2.0 * u3 - 3.0 * u2 + 1.0) * p1 + (u3 - 2.0 * u2 + u) * m1 + (3.0 * u2 - 2.0 * u3) * p2 + (u3 - u2) * m2;
  gVis = (1.0 - f12) * mix(1.0, smoothstep(0.0, 0.4, u), f01) * mix(1.0, 1.0 - smoothstep(0.6, 1.0, u), f23);
  gB = mix(q1.w, q2.w, u) / 63.0;
  gBase = 0.2 + 0.95 * pow(h2(vec2(id + 0.5, sd * 977.0)), 2.2);
  return p;
}
vec3 turn(vec3 v, vec3 k, float a) {
  return v * cos(a) + cross(k, v) * sin(a) + k * dot(k, v) * (1.0 - cos(a));
}
// 두루미의 몸짓. 자리 함수라 흐르는 점에도 건너가는 점에도 똑같이 먹는다. 값은 두루미 점 자료에서 잰 것(날개 축 · 어깨 · 목)
float gBack; // 두루미의 뒤 날개인가(어깨 0, 깃 끝 1): 밝기만 조금 올린다
vec3 body(vec3 p, float on) {
  gBack = 0.0;
  if (on < 0.5) return p;
  const vec3 AX = vec3(0.747, 0.0, 0.664);   // 두 날개 끝을 잇는 가로축
  const vec3 FW = vec3(-0.664, 0.0, 0.747);  // 그 축에 가로지른 쪽(날개가 도는 굴대)
  const vec3 MID = vec3(0.028, 0.03, 2.783); // 두 어깨 사이
  // 날개: 어깨에서 0, 깃 끝에서 1. 어깨를 축으로 돌고 깃 끝은 늦게 따라온다(휨)
  float sp = dot(p - MID, AX);
  float side = sign(sp);
  float d = clamp((abs(sp) - 0.1) / 0.32, 0.0, 1.0) * (1.0 - smoothstep(0.06, 0.12, p.y));
  gBack = d * step(0.0, side);
  vec2 wg = side < 0.0 ? uWing.xy : uWing.zw;
  float a = side * (wg.x * smoothstep(0.0, 0.3, d) + (wg.y - wg.x) * d * d);
  vec3 piv = MID + AX * side * 0.1;
  p = piv + turn(p - piv, FW, a);
  // 목: 밑동에서 0, 머리에서 1. 돌아보고(세로축), 숙인다(가로축)
  float n = smoothstep(0.08, 0.36, p.y);
  vec3 nb = vec3(0.07, 0.09, 2.72);
  p = nb + turn(p - nb, vec3(0.0, 1.0, 0.0), mix(uNeck.x, uNeck.y, n) * n);
  p = nb + turn(p - nb, AX, uNeck.z * n);
  return p;
}

void main() {
  if (aC.x < 0.5) {
    gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
    gl_PointSize = 1.0;
    vCol = vec3(0.0);
    vSize = 1.0;
    return;
  }
  vec3 P = flow(aP0, aP1, aP2, aP3, aC, uLo, uSpan, uRate.x);
  if (gVis < 0.0) {
    gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
    gl_PointSize = 1.0;
    vCol = vec3(0.0);
    vSize = 1.0;
    return;
  }
  P = body(P, uBody.x);
  float vis = gVis;
  vec2 pT = uFit.yz + P.xy / P.z * uFit.x;
  float g = gB * uGain * (uTr.x > 0.0 ? uTr.y * gHead : gBase + 3.2 * gLead) * (1.0 + 0.6 * gBack);
  float sd = aC.z / 65535.0;
  float rn = h2(vec2(aC.y + 3.1, sd * 399.0));
  float rm = h2(vec2(aC.y + 7.7, sd * 157.0));

  vec2 p = pT;
  float seen = 1.0;
  vec3 col = vec3(g);
  float size = 1.0;
  if (uRole < 0.5) {
    // 앞 유산: 줄이 닿으면 꺼진다(그 자리에서 다음 유산의 점이 떠난다)
    seen = smoothstep(uL - 0.012, uL, pT.y / uTop);
  } else if (uRole < 1.5) {
    vec3 PF = body(flow(aF0, aF1, aF2, aF3, aFC, uLoF, uSpanF, uRate.y), uBody.y);
    vec2 pF = uFitFrom.yz + PF.xy / PF.z * uFitFrom.x;
    // 줄이 떠날 자리를 지난 뒤 흐른 몫. 건너가는 시간은 점마다 0.4 ~ 1.3초
    float u = clamp((uL - pF.y / uTop) / ((0.4 + 0.9 * rn * rn) * uSpeed), 0.0, 1.0);
    seen = uTr.x > 0.0 ? step(1.0, u) : step(0.00001, u); // 획은 다 건너온 점에만
    float e = u * u * u * (u * (6.0 * u - 15.0) + 10.0);
    float bump = sin(3.14159265 * u);
    // 곧게 가지 않고 점마다 다른 쪽으로 휘어 건너간다. 몇은 보는 사람 쪽으로 튀어나온다
    vec2 dv = pT - pF;
    float pop = bump * (0.04 + 0.5 * rm * rm * rm * rm);
    p = mix(pF, pT, e) + vec2(-dv.y, dv.x) * bump * (rm - 0.5) * 0.7;
    p += (p - vec2(uFit.y, uL * uTop)) * pop * 0.4;
    // 떠나는 순간에만 붉다. 건너가는 동안은 어두운 흰 점이라 두 유산이 함께 비친다
    float hot = (1.0 - smoothstep(0.12, 0.5 + 0.3 * rn, u)) * (0.45 + 0.55 * step(rm, 0.4));
    vec3 red = vec3(0.84, 0.0, 0.02) * (0.3 + 0.6 * gB) * smoothstep(0.0, 0.1, u);
    col = mix(col * mix(0.55, 1.0, smoothstep(0.55, 1.0, u)), red, hot);
    size += pop * 2.4;
  }
  // 가까이 온 마우스에서 비켜난다(지나간 자리에도 잠깐 남는다)
  for (int i = 0; i < ${M_TRAIL}; i += 1) {
    vec2 dm = p - uM[i].xy;
    float r = length(dm);
    p += dm / (r + 1.0) * uM[i].z * uMR * 0.17 * (1.0 - smoothstep(0.0, uMR, r));
  }
  // 글자 뒤쪽은 조명이 덜 닿은 것처럼 서서히 어둡다
  float inL = (1.0 - smoothstep(uDimL.x, uDimL.x + uDimL.z, p.x)) * (1.0 - smoothstep(uDimL.y, uDimL.y + uDimL.z, p.y));
  float inR = smoothstep(uDimR.x - uDimR.z, uDimR.x, p.x) * (1.0 - smoothstep(uDimR.y, uDimR.y + uDimR.z, p.y));
  col *= (1.0 - uDimL.w * inL) * (1.0 - uDimR.w * inR);
  vCol = col * seen * vis;
  gl_Position = vec4(p / uRes * 2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = uPx * size;
  vSize = gl_PointSize;
}
`;

const FRAG = `
precision mediump float;
varying vec3 vCol;
varying float vSize;
void main() {
  // 커진 알갱이는 네모가 아니라 둥글게
  if (vSize > 2.2 && length(gl_PointCoord - 0.5) > 0.5) discard;
  gl_FragColor = vec4(vCol, 1.0);
}
`;

// 고리 번호로 정하는 값(같은 고리는 언제나 같은 씨앗 · 빠르기)
function hsh(n) {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

// 받은 점(한 점 5바이트: x 12비트 | y 12비트 | z 10비트 | 밝기 6비트, 고리 차례대로)을 그릴 줄로 편다.
// 고리 하나 = [끝 점, 점 0 … 점 L-1, 점 0, 점 1]. 그리는 칸 i는 줄의 i ~ i+3을 앞 · 지금 · 다음 · 다다음으로 읽는다.
function append(w, buf, lens, c0, c1, rateMul, salt) {
  const b = new Uint8Array(buf);
  const { lo, hi } = w.meta;
  let row = w.rows;
  let pt = w.count;
  let at = 0;
  for (let ci = c0; ci < c1; ci += 1) {
    const L = lens[ci];
    const seed = Math.floor(hsh(salt + ci) * 65535);
    const rate = Math.round((0.5 + 1.2 * Math.pow(hsh(salt + ci + 500000), 1.6)) * rateMul * 4096);
    for (let r = 0; r < L + 3; r += 1) {
      const o = (at + ((r - 1 + L) % L)) * 5;
      const k = (row + r) * 4;
      w.P[k] = b[o] | ((b[o + 1] & 15) << 8);
      w.P[k + 1] = (b[o + 1] >> 4) | (b[o + 2] << 4);
      w.P[k + 2] = b[o + 3] | ((b[o + 4] & 3) << 8);
      w.P[k + 3] = b[o + 4] >> 2;
      w.C[k] = r < L ? L : 0;
      w.C[k + 1] = r;
      w.C[k + 2] = seed;
      w.C[k + 3] = rate;
    }
    for (let j = 0; j < L; j += 1) {
      const k = (row + j + 1) * 4;
      const z = lo[2] + (w.P[k + 2] / 1023) * (hi[2] - lo[2]);
      w.sx[pt + j] = (lo[0] + (w.P[k] / 4095) * (hi[0] - lo[0])) / z;
      w.sy[pt + j] = (lo[1] + (w.P[k + 1] / 4095) * (hi[1] - lo[1])) / z;
      w.rowOf[pt + j] = row + j;
    }
    row += L + 3;
    pt += L;
    at += L;
  }
  w.rows = row;
  w.count = pt;
}

// 정해진 시각의 장면(개발 모드에서 한 순간을 찍을 때만 쓴다)
function sceneAt(t) {
  if (t < T_ENTER) return { from: 0, to: 0, enter: true, p: t / T_ENTER };
  const cycle = T_DWELL + T_CHANGE;
  const k = Math.floor((t - T_ENTER) / cycle);
  const r = t - T_ENTER - k * cycle;
  const cur = k % WORKS.length;
  if (r < T_DWELL) return { from: cur, to: cur, still: true, p: 1 };
  return { from: cur, to: (cur + 1) % WORKS.length, p: (r - T_DWELL) / T_CHANGE };
}

function HeritageStage({ sub, children }) {
  const rootRef = useRef(null);
  const wallRef = useRef(null);
  const canvasRef = useRef(null);
  const leftRef = useRef(null);
  const rightRef = useRef(null);
  const lineRef = useRef(null);
  const apiRef = useRef(null);
  const [shown, setShown] = useState(0);
  const [paused, setPaused] = useState(false);
  const [noGl, setNoGl] = useState(false);

  useEffect(() => {
    const root = rootRef.current;
    const wall = wallRef.current;
    const canvas = canvasRef.current;
    let gl = null;
    try {
      gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'high-performance' });
    } catch (err) {
      gl = null;
    }
    if (!gl) {
      // WebGL이 안 되면 다보탑 정지 그림 한 장
      setNoGl(true);
      return undefined;
    }

    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    const loc = {};
    const ATTR = ['aP0', 'aP1', 'aP2', 'aP3', 'aC', 'aF0', 'aF1', 'aF2', 'aF3', 'aFC'];
    ATTR.forEach((n) => { loc[n] = gl.getAttribLocation(prog, n); });
    ['uLo', 'uSpan', 'uLoF', 'uSpanF', 'uFit', 'uFitFrom', 'uRes', 'uTop', 'uL', 'uRole', 'uSpeed', 'uPx', 'uGain', 'uFlow', 'uRate', 'uLive', 'uTr',
      'uDimL', 'uDimR', 'uM', 'uMR', 'uBody', 'uWing', 'uNeck'].forEach((n) => {
      loc[n] = gl.getUniformLocation(prog, n);
    });

    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const small = window.innerWidth <= 768 || !!(navigator.connection && navigator.connection.saveData);
    const FULL = small ? N_SMALL : N;
    let live = LIVE[2];
    if (process.env.NODE_ENV !== 'production') {
      // 값 하나씩 바꿔 보기: ?px=50&lead=1.2 …
      const q = new URLSearchParams(window.location.search);
      live = { ...(LIVE[q.get('live')] || live) };
      Object.keys(live).forEach((k) => { if (q.get(k) !== null) live[k] = +q.get(k); });
    }
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE); // 더하기 섞기: 점이 겹친 곳이 밝아지고 속이 비쳐 보인다

    // 유산마다: 그릴 줄(P = 자리, C = 고리), 받은 점 수, 화면에 비친 테두리(자료에 적힌 유산 표면의 테두리)
    const works = WORKS.map(() => ({ meta: null, P: null, C: null, sx: null, sy: null, rowOf: null, rows: 0, count: 0, box: null, bufP: gl.createBuffer(), bufC: gl.createBuffer(), asked: false }));
    let fromData = null;
    const fromBuf = gl.createBuffer();
    let pairKey = '';
    let alive = true;
    let dirty = true;
    let wake = () => {};
    const base = `${process.env.PUBLIC_URL || ''}/heritage/art`;

    const load = async (i) => {
      const w = works[i];
      if (w.asked) return;
      w.asked = true;
      try {
        const [meta, a, c] = await Promise.all([
          fetch(`${base}/${WORKS[i].key}.json`).then((r) => r.json()),
          fetch(`${base}/${WORKS[i].key}-a.bin`).then((r) => r.arrayBuffer()),
          fetch(`${base}/${WORKS[i].key}-c.bin`).then((r) => r.arrayBuffer()),
        ]);
        if (!alive) return;
        const lens = new Uint16Array(c, 0, meta.cA + meta.cB);
        const maxRows = small ? meta.nA + 3 * meta.cA : meta.n + 3 * (meta.cA + meta.cB);
        w.meta = meta;
        w.P = new Uint16Array(maxRows * 4);
        w.C = new Uint16Array(maxRows * 4);
        w.sx = new Float32Array(FULL);
        w.sy = new Float32Array(FULL);
        w.rowOf = new Uint32Array(FULL);
        w.box = { x0: meta.box[0], x1: meta.box[1], y0: meta.box[2], y1: meta.box[3] };
        const put = () => {
          gl.bindBuffer(gl.ARRAY_BUFFER, w.bufP);
          gl.bufferData(gl.ARRAY_BUFFER, w.P.subarray(0, w.rows * 4), gl.STATIC_DRAW);
          gl.bindBuffer(gl.ARRAY_BUFFER, w.bufC);
          gl.bufferData(gl.ARRAY_BUFFER, w.C.subarray(0, w.rows * 4), gl.STATIC_DRAW);
          pairKey = '';
          dirty = true;
          wake();
        };
        // 걸음 길이가 다른 두 묶음(a · b)이 화면에서 같은 빠르기로 흐르게 고리 빠르기에 걸음 비를 곱해 둔다
        append(w, a, lens, 0, meta.cA, 1, i * 1000003);
        put();
        if (small) return;
        const b = await (await fetch(`${base}/${WORKS[i].key}-b.bin`)).arrayBuffer();
        if (!alive) return;
        append(w, b, lens, meta.cA, meta.cA + meta.cB, meta.step[0] / meta.step[1], i * 1000003);
        put();
      } catch (err) {
        w.asked = false;
      }
    };

    // 크기와 자리
    let W = 0, H = 0, dpr = 1, topY = 0, stacked = false;
    let ease = 0; // 느린 컴퓨터에서 덜 그리는 단계: 0 그대로 · 1 획을 2번만 · 2 획 없이, 해상도 1배 · 3 멈춘 그림
    let dimL = [0, 0, 1, 0], dimR = [1e6, 0, 1, 0];
    const measure = () => {
      dpr = Math.min(window.devicePixelRatio || 1, ease > 1 ? 1 : 2);
      const r = wall.getBoundingClientRect();
      W = Math.round(r.width * dpr);
      H = Math.round(r.height * dpr);
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W;
        canvas.height = H;
      }
      topY = H - 3 * dpr;
      // 위아래로 쌓는 좁은 화면이면 벽이 첫 판보다 낮다
      stacked = r.height < root.getBoundingClientRect().height - 8;
      if (stacked) {
        dimL = [0, 0, 1, 0];
        dimR = [1e6, 0, 1, 0];
      } else {
        const l = leftRef.current.getBoundingClientRect();
        const rr = rightRef.current.getBoundingClientRect();
        const fade = 150 * dpr;
        dimL = [(l.right - r.left) * dpr - fade * 0.2, (r.bottom - l.top) * dpr - fade * 0.2, fade, 0.9];
        dimR = [(rr.left - r.left) * dpr + fade * 0.2, (r.bottom - rr.top) * dpr - fade * 0.2, fade, 0.9];
      }
      pairKey = '';
      dirty = true;
    };
    const fit = (i) => {
      const c = WORKS[i];
      const { x0, x1, y0, y1 } = works[i].box;
      const h = stacked ? c.hS : c.h;
      const foot = stacked ? c.footS : c.foot;
      const cx = stacked ? c.cxS : c.cx;
      const s = (h * topY) / (y1 - y0);
      return [s, W * cx - ((x0 + x1) / 2) * s, -(y0 + foot * (y1 - y0)) * s];
    };
    // 점 하나의 밝기: 넓게 퍼진 유산일수록(점 하나가 맡는 화면이 넓을수록) 밝게
    const gain = (i) => {
      const { x0, x1, y0, y1 } = works[i].box;
      const f = fit(i);
      const area = Math.min((x1 - x0) * f[0], W * 1.2) * Math.min((y1 - y0) * f[0], H * 1.1);
      const per = area / (works[i].count * dpr * dpr);
      // 점을 적게 받는 좁은 화면에서는 한 점을 더 밝게
      return Math.min(0.95, 0.105 * Math.pow(per, 0.62)) * WORKS[i].g * (small ? 1.7 : 1);
    };
    // 1초에 가는 걸음 수: 화면에서 1초에 live.px(px)을 가게
    const rate = (i) => {
      const m = works[i].meta;
      return (live.px * dpr) / ((m.step[0] / m.axis[2]) * fit(i)[0]);
    };

    // 짝짓기: 화면 높이를 96칸으로 나눠, 다음 유산의 점마다 같은 높이 칸에 있는 지금 유산의 점 하나를 출발 자리로 준다.
    // 칸 안에서는 왼쪽부터 차례로 짝지어, 좁은 층이 넓은 처마로 옆으로 펼쳐진다.
    // 출발 자리는 그 점이 타고 있던 고리의 네 자리와 고리 값까지 함께 넘겨, 떠나는 순간까지 흐르던 그대로 이어진다.
    const pair = (a, b) => {
      const key = `${a}>${b}:${W}x${H}:${works[a].count}:${works[b].count}`;
      if (key === pairKey) return;
      pairKey = key;
      const A = works[a], B = works[b];
      const fa = fit(a), fb = fit(b);
      if (!fromData || fromData.length < B.rows * 20) fromData = new Uint16Array(B.P.length * 5);
      const give = (i, s) => {
        const o = B.rowOf[i] * 20;
        const r = A.rowOf[s] * 4;
        for (let k = 0; k < 16; k += 1) fromData[o + k] = A.P[r + k];
        for (let k = 0; k < 4; k += 1) fromData[o + 16 + k] = A.C[r + k];
      };
      const binOf = (w, f, i) => Math.max(0, Math.min(BINS - 1, Math.floor(((f[2] + w.sy[i] * f[0]) / topY) * BINS)));
      const la = Array.from({ length: BINS }, () => []);
      const lb = Array.from({ length: BINS }, () => []);
      for (let i = 0; i < A.count; i += 1) la[binOf(A, fa, i)].push(i);
      for (let i = 0; i < B.count; i += 1) lb[binOf(B, fb, i)].push(i);
      const done = new Uint8Array(BINS);
      for (let k = 0; k < BINS; k += 1) {
        if (!lb[k].length) continue;
        // 그 칸에 지금 유산의 점이 없으면 가장 가까운 칸에서
        let ka = k;
        for (let d = 1; !la[ka].length && d < BINS; d += 1) {
          if (k - d >= 0 && la[k - d].length) ka = k - d;
          else if (k + d < BINS && la[k + d].length) ka = k + d;
        }
        const src = la[ka];
        if (!src.length) continue;
        if (!done[ka]) {
          src.sort((p, q) => A.sx[p] - A.sx[q]);
          done[ka] = 1;
        }
        const dst = lb[k].sort((p, q) => B.sx[p] - B.sx[q]);
        for (let j = 0; j < dst.length; j += 1) {
          // 다음 유산이 더 많으면 지금 유산의 점을 되풀이해 쓴다
          give(dst[j], src[Math.min(src.length - 1, Math.floor(((j + 0.5) / dst.length) * src.length))]);
        }
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, fromBuf);
      gl.bufferData(gl.ARRAY_BUFFER, fromData.subarray(0, B.rows * 20), gl.DYNAMIC_DRAW);
    };

    // 마우스: 지금 자리 하나 + 지나간 자리 넷. 세기는 시간이 지나면 줄어 점이 천천히 돌아온다
    const trail = [];
    const mArr = new Float32Array(M_TRAIL * 3);
    let hover = null;
    const mouseAt = (now) => {
      mArr.fill(0);
      let n = 0;
      if (hover) {
        mArr[0] = hover.x; mArr[1] = hover.y; mArr[2] = Math.min(1, (now - hover.t0) / 0.25) * live.push;
        n = 1;
      }
      for (let k = trail.length - 1; k >= 0 && n < M_TRAIL; k -= 1) {
        const age = (now - trail[k].t) / trail[k].life;
        if (age >= 1) continue;
        mArr[n * 3] = trail[k].x; mArr[n * 3 + 1] = trail[k].y; mArr[n * 3 + 2] = trail[k].s * (1 - age) * (1 - age) * live.push;
        n += 1;
      }
      while (trail.length && (now - trail[0].t) / trail[0].life >= 1) trail.shift();
    };

    // 시계와 장면
    // st: { cur, to, phase: 'enter' | 'dwell' | 'change', t } / forced: 개발용으로 한 순간에 멈춘 장면
    const st = { cur: 0, to: 0, phase: reduce ? 'dwell' : 'enter', t: 0, want: -1 };
    let forced = null;
    let isPaused = reduce;
    let time = 0, last = 0, raf = 0, visible = true, shownNow = -1;
    if (reduce) setPaused(true);

    const scene = () => {
      if (forced) return forced;
      if (st.phase === 'enter') return { from: st.cur, to: st.cur, enter: true, p: st.t / T_ENTER };
      if (st.phase === 'change') return { from: st.cur, to: st.to, p: st.t / T_CHANGE };
      return { from: st.cur, to: st.cur, still: true, p: 1 };
    };
    const ready = (i) => works[i].count >= FULL;

    // 그릴 줄을 셰이더의 넷 자리 + 고리에 건다. 유산의 줄은 한 칸씩 밀어 읽고, 짝지은 출발 줄은 한 칸에 넷이 다 들어 있다
    const bindOwn = (names, w) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, w.bufP);
      for (let k = 0; k < 4; k += 1) {
        gl.enableVertexAttribArray(loc[names[k]]);
        gl.vertexAttribPointer(loc[names[k]], 4, gl.UNSIGNED_SHORT, false, 8, k * 8);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, w.bufC);
      gl.enableVertexAttribArray(loc[names[4]]);
      gl.vertexAttribPointer(loc[names[4]], 4, gl.UNSIGNED_SHORT, false, 8, 0);
    };
    const TO = ATTR.slice(0, 5), FROM = ATTR.slice(5);

    // 두루미의 몸짓(흐름 시계로 정해진다). 날개: 크게 한두 번 젓고 한동안 가만히 있다. 저을 때마다 크기가 다르고 두 번째는 있을 때도 없을 때도 있다
    const beat = (x) => (x <= 0 || x >= 1 ? 0 : Math.pow(Math.sin(Math.PI * Math.pow(x, 0.62)), 2)); // 빨리 올리고 천천히 내린다
    const wingAt = (t) => {
      const k = Math.floor(t / 6.8), x = t - k * 6.8;
      return (0.72 + 0.28 * hsh(k * 3 + 11)) * beat(x / 1.7) + (hsh(k * 3 + 12) < 0.7 ? (0.4 + 0.3 * hsh(k * 3 + 13)) * beat((x - 1.35) / 1.5) : 0);
    };
    // 목: 날개와 다른 박자(4.7초 · 6.1초마다)로 한쪽을 돌아본 채 머물고, 가끔 숙인다
    const holdAt = (t, T, salt, val) => {
      const k = Math.floor(t / T), x = t / T - k;
      const e = Math.min(1, x / 0.4);
      return val(hsh(k + salt - 1)) + (val(hsh(k + salt)) - val(hsh(k + salt - 1))) * e * e * (3 - 2 * e);
    };
    const bodyAt = (t) => {
      // 위아래로 쌓는 좁은 화면에서는 날개 끝이 화면 밖으로 나가지 않게 작게 젓는다
      const A = 0.95 * live.wing * (stacked ? 0.35 : 1);
      const yaw = (tt) => holdAt(tt + 2.2, 4.7, 40, (h) => (h - 0.5) * 1.3) * Math.min(1.3, live.wing);
      gl.uniform4f(loc.uWing, 0.8 * A * wingAt(t - 0.09), 0.8 * A * wingAt(t - 0.3), A * wingAt(t), A * wingAt(t - 0.24));
      gl.uniform4f(loc.uNeck, yaw(t), yaw(t - 0.3), holdAt(t + 0.9, 6.1, 80, (h) => (h > 0.6 ? (h - 0.6) * 1.1 : 0)) * Math.min(1.3, live.wing), 0);
    };

    const draw = () => {
      const sc = scene();
      const A = works[sc.from], B = works[sc.to];
      const L = sc.still ? 9 : (sc.p * T_CHANGE) / T_LINE;
      // 붉은 줄: 머무는 동안에는 메뉴 아래 자리에만 있다
      lineRef.current.style.transform = `translateY(${-(Math.min(1, L) * topY) / dpr}px)`;
      const label = sc.p > 0.4 ? sc.to : sc.from;
      if (label !== shownNow) {
        shownNow = label;
        setShown(label);
      }
      if (!A.count || !B.count) return;
      const moving = !sc.still && !sc.enter;
      if (moving) pair(sc.from, sc.to);
      const flowT = forced && forced.flow !== undefined ? forced.flow : time;
      gl.viewport(0, 0, W, H);
      gl.clearColor(BG[0], BG[1], BG[2], 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(loc.uRes, W, H);
      gl.uniform1f(loc.uTop, topY);
      gl.uniform1f(loc.uL, L);
      gl.uniform1f(loc.uSpeed, 1 / T_LINE);
      gl.uniform1f(loc.uFlow, flowT);
      gl.uniform2f(loc.uLive, live.lead, live.vary);
      gl.uniform4fv(loc.uDimL, dimL);
      gl.uniform4fv(loc.uDimR, dimR);
      mouseAt(isPaused || forced ? 1e9 : performance.now() / 1000);
      gl.uniform3fv(loc.uM, mArr);
      gl.uniform1f(loc.uMR, M_R * dpr);
      bodyAt(flowT);
      const pass = (i, role, from) => {
        const w = works[i], m = w.meta, mf = works[from].meta;
        bindOwn(TO, w);
        if (role !== 1) {
          FROM.forEach((n) => gl.disableVertexAttribArray(loc[n]));
        } else if (from === i) {
          bindOwn(FROM, w);
        } else {
          gl.bindBuffer(gl.ARRAY_BUFFER, fromBuf);
          FROM.forEach((n, k) => {
            gl.enableVertexAttribArray(loc[n]);
            gl.vertexAttribPointer(loc[n], 4, gl.UNSIGNED_SHORT, false, 40, k * 8);
          });
        }
        gl.uniform3f(loc.uLo, m.lo[0], m.lo[1], m.lo[2]);
        gl.uniform3f(loc.uSpan, m.hi[0] - m.lo[0], m.hi[1] - m.lo[1], m.hi[2] - m.lo[2]);
        gl.uniform3f(loc.uLoF, mf.lo[0], mf.lo[1], mf.lo[2]);
        gl.uniform3f(loc.uSpanF, mf.hi[0] - mf.lo[0], mf.hi[1] - mf.lo[1], mf.hi[2] - mf.lo[2]);
        gl.uniform3fv(loc.uFit, fit(i));
        gl.uniform3fv(loc.uFitFrom, fit(from));
        gl.uniform2f(loc.uRate, rate(i), rate(from));
        gl.uniform2f(loc.uBody, WORKS[i].key === 'durumi' ? 1 : 0, WORKS[from].key === 'durumi' ? 1 : 0);
        gl.uniform1f(loc.uRole, role);
        gl.uniform1f(loc.uGain, gain(i));
        gl.uniform1f(loc.uPx, Math.max(1, dpr) * (WORKS[i].px || 1));
        gl.drawArrays(gl.POINTS, 0, w.rows - 3);
      };
      // 머무는 동안은 한 번, 바뀌는 동안은 앞 유산(줄 위)과 건너오는 유산(줄 아래)을 한 번씩 그린다.
      // 그 위에 앞선 점만 조금씩 앞선 시각으로 몇 번 더 그려 가는 획을 남긴다(뒤로 갈수록 어둡다)
      const all = () => {
        if (sc.still) {
          pass(sc.to, 2, sc.to);
        } else {
          if (moving) pass(sc.from, 0, sc.from);
          pass(sc.to, 1, sc.from);
        }
      };
      gl.uniform2f(loc.uTr, 0, 0);
      all();
      const nS = [small ? 3 : N_STREAK, 2, 0, 0][ease];
      for (let k = 1; k <= nS && live.lead > 0; k += 1) {
        gl.uniform2f(loc.uTr, k / nS / live.px, STREAK * Math.pow(1 - (k - 0.5) / nS, 1.3));
        all();
      }
    };

    const startChange = (to) => {
      if (reduce || ease === 3) {
        // 움직임 줄이기 · 아주 느린 기기: 줄 없이 바로 바뀐다
        st.cur = to;
        st.phase = 'dwell';
        st.t = 0;
        return;
      }
      st.to = to;
      st.phase = 'change';
      st.t = 0;
    };
    const step = (dt) => {
      // 「멈춤」으로 머무는 동안에는 흐름 시계도 서서 점이 그 자리에 얼어붙는다
      if (!isPaused || st.phase !== 'dwell') time += dt;
      if (forced) return;
      if (st.phase === 'enter') {
        st.t += dt;
        if (st.t >= T_ENTER) { st.phase = 'dwell'; st.t = 0; }
      } else if (st.phase === 'change') {
        st.t += dt;
        if (st.t >= T_CHANGE) { st.cur = st.to; st.phase = 'dwell'; st.t = 0; }
      } else {
        // 다음 유산은 머무는 동안 미리 받는다. 못 받았으면 더 머문다.
        const auto = (st.cur + 1) % WORKS.length;
        const next = st.want >= 0 ? st.want : auto;
        if (!reduce || st.want >= 0) load(next);
        if (!isPaused) st.t += dt;
        const due = st.want >= 0 || (!isPaused && st.t >= T_DWELL);
        if (due && ready(next)) {
          st.want = -1;
          if (next !== st.cur) startChange(next);
        }
      }
    };
    const busy = () => !forced && (st.phase !== 'dwell' || !isPaused || st.want >= 0);
    // 1.5초를 재서 한 장에 평균 30ms가 넘으면(1초에 33장 아래) 한 단계 덜 그린다. 처음 2.5초는 자료를 싣는 때라 세지 않는다.
    // 가장 덜 그려도 1초에 10장이 안 되면 멈춘 그림으로 둔다(「움직임」 단추로 다시 켤 수 있다)
    let warm = 0, seen = 0, spent = 0;
    const pace = (ms) => {
      if (warm < 2500) { warm += ms; return; }
      seen += 1;
      spent += Math.min(600, ms);
      if (spent < 1500) return;
      const avg = spent / seen;
      seen = 0;
      spent = 0;
      if (ease < 2 && avg > 30) {
        ease += 1;
        warm = 2000;
        measure();
      } else if (ease === 2 && avg > 100) {
        ease = 3;
        if (st.phase === 'change') { st.cur = st.to; st.t = 0; } // 바뀌던 중이면 바로 끝낸다
        st.phase = 'dwell';
        isPaused = true;
        setPaused(true);
        dirty = true;
      }
    };
    const tick = (now) => {
      raf = 0;
      const dt = Math.min(0.05, (now - last) / 1000);
      if (busy() && ease < 3) pace(now - last);
      last = now;
      if (busy()) {
        step(dt);
        dirty = true;
      }
      if (dirty) {
        dirty = false;
        draw();
      }
      if (visible && (busy() || dirty)) raf = requestAnimationFrame(tick);
    };
    wake = () => {
      if (!raf && visible && alive) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };

    // 단추에서 부르는 문
    apiRef.current = {
      go: (i) => {
        forced = null;
        if (st.phase === 'dwell' && i === st.cur) return;
        st.want = i;
        load(i);
        wake();
      },
      pause: (v) => {
        isPaused = v;
        dirty = true;
        wake();
      },
    };

    measure();
    load(0);
    wake();
    const onResize = () => { measure(); wake(); };
    window.addEventListener('resize', onResize);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    if (ro) {
      ro.observe(wall);
      ro.observe(leftRef.current);
      ro.observe(rightRef.current);
    }
    // 화면 밖 · 탭이 가려지면 그리기를 멈춘다
    let onScreen = true;
    const io = new IntersectionObserver(([en]) => {
      onScreen = en.isIntersecting;
      visible = onScreen && !document.hidden;
      wake();
    });
    io.observe(wall);
    const onVis = () => {
      visible = onScreen && !document.hidden;
      wake();
    };
    document.addEventListener('visibilitychange', onVis);

    // 마우스가 유산 위를 지나면 그 둘레의 점만 비켜난다. 시점 · 유산 · 글자는 따라 움직이지 않는다. 손가락은 톡 친 자리에서 한 번(스크롤을 막지 않는다)
    const at = (e) => {
      const r = wall.getBoundingClientRect();
      return { x: (e.clientX - r.left) * dpr, y: (r.bottom - e.clientY) * dpr, in: e.clientY >= r.top && e.clientY <= r.bottom };
    };
    const leave = () => {
      if (hover) trail.push({ x: hover.x, y: hover.y, t: performance.now() / 1000, life: 1.6, s: 1 });
      hover = null;
    };
    const onMove = (e) => {
      if (e.pointerType !== 'mouse') return;
      const m = at(e), now = performance.now() / 1000;
      if (!m.in) { leave(); return; }
      if (!hover) hover = { x: m.x, y: m.y, t0: now, lx: m.x, ly: m.y };
      hover.x = m.x; hover.y = m.y;
      // 지나간 자리를 45px마다 하나씩 남긴다(1.4초에 걸쳐 돌아온다)
      if (Math.hypot(m.x - hover.lx, m.y - hover.ly) > 45 * dpr) {
        trail.push({ x: hover.lx, y: hover.ly, t: now, life: 1.4, s: 0.5 });
        if (trail.length > 8) trail.shift();
        hover.lx = m.x; hover.ly = m.y;
      }
    };
    const onDown = (e) => {
      if (e.pointerType === 'mouse') return;
      const m = at(e);
      if (m.in) trail.push({ x: m.x, y: m.y, t: performance.now() / 1000, life: 1.8, s: 1.2 });
    };
    root.addEventListener('pointermove', onMove, { passive: true });
    root.addEventListener('pointerdown', onDown, { passive: true });
    root.addEventListener('pointerleave', leave, { passive: true });

    if (process.env.NODE_ENV !== 'production') {
      // 정해진 순간을 찍기 위한 문(개발 모드에서만)
      const hold = (sc) => {
        forced = sc;
        load(sc.from);
        load(sc.to);
        const again = () => {
          if (!alive || forced !== sc) return;
          dirty = true;
          wake();
          if (!ready(sc.from) || !ready(sc.to)) setTimeout(again, 100);
        };
        again();
      };
      window.__stage = {
        // 같은 초면 같은 그림: 장면과 흐름 시계를 함께 정한다
        seek: (t) => hold({ ...sceneAt(t), flow: t }),
        hold: (name, t = 0) => {
          const i = Math.max(0, WORKS.findIndex((w) => w.key === name || w.name === name));
          hold({ from: i, to: i, still: true, p: 1, flow: t });
        },
        change: (a, b, p, t) => hold({ from: a, to: b, p, flow: t === undefined ? p * T_CHANGE : t }),
        play: () => { forced = null; wake(); },
        ok: () => { const sc = scene(); return ready(sc.from) && ready(sc.to); },
        info: () => {
          const ext = gl.getExtension('WEBGL_debug_renderer_info');
          return { renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER), W, H, dpr, ease, points: FULL, phase: st.phase, cur: st.cur, live, time };
        },
        // 그리기 속도: n번 그리고 끝까지 기다린 시간(ms)
        bench: (n = 60) => {
          const px = new Uint8Array(4);
          const t0 = performance.now();
          for (let i = 0; i < n; i += 1) draw();
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
          return (performance.now() - t0) / n;
        },
      };
    }

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      root.removeEventListener('pointermove', onMove);
      root.removeEventListener('pointerdown', onDown);
      root.removeEventListener('pointerleave', leave);
      document.removeEventListener('visibilitychange', onVis);
      io.disconnect();
      if (ro) ro.disconnect();
      apiRef.current = null;
      if (window.__stage) delete window.__stage;
    };
  }, []);

  // 첫 판이 보이는 동안 메뉴 줄은 어두운 바탕이다
  useEffect(() => {
    const io = new IntersectionObserver(
      ([en]) => document.body.classList.toggle('dh-stage-top', en.isIntersecting),
      { rootMargin: '-72px 0px 0px 0px' }
    );
    io.observe(rootRef.current);
    return () => {
      io.disconnect();
      document.body.classList.remove('dh-stage-top');
    };
  }, []);

  const work = WORKS[noGl ? 0 : shown];
  const togglePause = () => {
    const v = !paused;
    setPaused(v);
    if (apiRef.current) apiRef.current.pause(v);
  };

  return (
    <section className={noGl ? 'hs is-still' : 'hs'} ref={rootRef}>
      <div className="hs-wall" ref={wallRef}>
        {noGl && <img className="hs-still" src={STILL} alt="" />}
        <canvas className="hs-canvas" ref={canvasRef} aria-hidden="true" />
        <div className="hs-line" ref={lineRef} aria-hidden="true" />
      </div>
      <div className="hs-in">
        <div className="hs-left" ref={leftRef}>
          <h1 className="hs-name" aria-label="디지털도화서">
            {Array.from({ length: NAME_COUNT }, (_, i) => (
              <span key={i} className="hs-name-cell">
                <NameGlyph index={i} />
              </span>
            ))}
          </h1>
          <p className="hs-sub">{sub}</p>
          <div className="hs-go">{children}</div>
        </div>
        <div className="hs-right" ref={rightRef}>
          {/* 명제표: 전시장 작품 옆 이름표 */}
          <p className="hs-label">
            <strong>{work.name}</strong>
            <span>{work.line}</span>
          </p>
          {!noGl && (
            <div className="hs-pick" role="group" aria-label="국가유산 고르기">
              {WORKS.map((w, i) => (
                <button
                  key={w.key}
                  type="button"
                  className={i === shown ? 'is-on' : undefined}
                  aria-pressed={i === shown}
                  onClick={() => apiRef.current && apiRef.current.go(i)}
                >
                  {w.name}
                </button>
              ))}
              <button type="button" className="hs-pause" onClick={togglePause}>
                {paused ? '움직임' : '멈춤'}
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export default HeritageStage;
