// 팝업 하나를 다루는 셈: 날짜(한국 시간) · 지금 상태 · 그림 목록 · 글 나누기 · 오늘 하루 숨기기

const DAY_MS = 9 * 60 * 60 * 1000;

/** 저장된 시각 → 한국 날짜 「2026-12-09」. 비었거나 잘못된 값이면 빈 글자. */
export const kstDay = (value) => {
  const t = value ? new Date(value).getTime() : NaN;
  return Number.isNaN(t) ? '' : new Date(t + DAY_MS).toISOString().slice(0, 10);
};

// 고른 날 0시부터 마지막 날 밤 12시까지 보이게 저장한다.
export const startIso = (day) => (day ? `${day}T00:00:00+09:00` : '');
export const endIso = (day) => (day ? `${day}T23:59:59+09:00` : '');

/** 날짜 칸이 맞는지. 맞으면 빈 글자, 아니면 알려 줄 말. */
export const periodProblem = (startDay, endDay) => {
  if (!startDay && !endDay) return '';
  if (!startDay || !endDay) return '시작일과 종료일은 둘 다 넣거나 둘 다 비워 주세요.';
  if (startDay > endDay) return '종료일이 시작일보다 앞입니다.';
  return '';
};

export const STATE_LABEL = {
  on: '지금 보이는 중',
  behind: '차례 기다리는 중',
  soon: '보일 예정',
  over: '기간 끝남',
  off: '꺼 둠',
  wrong: '날짜 확인 필요',
};

const stateOf = (p, now) => {
  if (!p.isActive) return 'off';
  const s = kstDay(p.startDate);
  const e = kstDay(p.endDate);
  if (periodProblem(s, e)) return 'wrong';
  if (!s) return 'on';
  if (now < new Date(p.startDate)) return 'soon';
  return now > new Date(p.endDate) ? 'over' : 'on';
};

/** 팝업 여러 개의 상태. 서버는 켜진 것 가운데 가장 나중에 만든 하나만 보여 준다. */
export const withStates = (popups, now = new Date()) => {
  const list = popups.map((p) => ({ ...p, state: stateOf(p, now) }));
  const shown = list
    .filter((p) => p.state === 'on')
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))[0];
  return list.map((p) => (p.state === 'on' && p !== shown ? { ...p, state: 'behind' } : p));
};

/** 저장된 두 칸(imageUrl · imageUrls)을 그림 목록 하나로. 저장할 때는 다시 나눈다. */
export const imagesOf = (p) => [...new Set([p.imageUrl, ...(p.imageUrls || [])].filter(Boolean))];
export const imageFields = (list) => ({ imageUrl: list[0] || '', imageUrls: list.slice(1) });

/** 서버의 고치기는 안 보낸 날짜 · 그림을 지운다. 켜고 끌 때도 이 꼴로 모두 보낸다. */
export const fullBody = (p, change = {}) => ({
  title: p.title,
  message: p.message,
  ...imageFields(imagesOf(p)),
  isActive: p.isActive,
  startDate: p.startDate || '',
  endDate: p.endDate || '',
  ...change,
});

const HIDE_KEY = (id) => `popup_closed_${id}`;
export const hideToday = (id, now = new Date()) => localStorage.setItem(HIDE_KEY(id), kstDay(now));
export const isHiddenToday = (id, now = new Date()) => localStorage.getItem(HIDE_KEY(id)) === kstDay(now);

const URL_RE = /https?:\/\/[^\s<>()[\]{}「」『』"']+/;
const ROW_RE = /^([가-힣A-Za-z][가-힣A-Za-z/·\s]{0,9}?)\s*[::]\s*(\S.*)$/;

/** 한 줄을 글자와 고리 조각으로 나눈다. */
export const splitLinks = (line) =>
  line
    .split(new RegExp(`(${URL_RE.source})`, 'g'))
    .filter(Boolean)
    .map((t) => (new RegExp(`^${URL_RE.source}$`).test(t) ? { url: t, text: t.replace(/^https?:\/\//, '') } : { text: t }));

/**
 * 관리자가 그냥 쓴 글을 화면에 놓을 덩어리로 나눈다. 글자는 바꾸지 않는다.
 * - blocks: { type: 'text', lines } | { type: 'rows', rows: [{ label, value }] }  (「장소: …」 같은 줄은 rows)
 * - apply: 「신청」 줄에 든 첫 주소. 없으면 null
 */
export const readMessage = (message) => {
  const blocks = [];
  let apply = null;
  let gap = true;
  String(message || '')
    .replace(/[\u2028\u2029]|\r\n?/g, '\n')
    .split('\n')
    .forEach((raw) => {
      const line = raw.trim();
      if (!line) {
        gap = true;
        return;
      }
      const last = blocks[blocks.length - 1];
      const m = /^https?:/i.test(line) ? null : line.match(ROW_RE);
      if (m) {
        const label = /^(\S\s+)+\S$/.test(m[1]) ? m[1].replace(/\s+/g, '') : m[1]; // 「장  비」 → 「장비」
        const url = m[2].match(URL_RE);
        if (url && !apply && label.includes('신청')) [apply] = url;
        if (last && last.type === 'rows') last.rows.push({ label, value: m[2] });
        else blocks.push({ type: 'rows', rows: [{ label, value: m[2] }] });
      } else if (last && last.type === 'text' && !gap) last.lines.push(line);
      else blocks.push({ type: 'text', lines: [line] });
      gap = false;
    });
  return { blocks, apply };
};
