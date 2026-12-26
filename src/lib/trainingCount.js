// 장비교육 이수자 수(실적 화면). 서버 backend/aiStats.js 의 summarizeTraining 과 같은 셈법이다.
// 등록 건수는 사람 × 장비, 이수자 수는 같은 이름을 한 사람으로 센다. 달은 한국 시간으로 가른다. 이름은 화면에 내지 않는다.
const KST_MS = 9 * 60 * 60 * 1000;
export const monthKey = (t) => new Date(new Date(t).getTime() + KST_MS).toISOString().slice(0, 7);

const isPrinter = (type) => String(type || '').startsWith('3d-printer');
const isLaser = (type) => type === 'laser-engraver';

// rows: 이수자 목록, from · to: 'YYYY-MM'(두 달 모두 들어간다. from 이 없으면 처음부터)
export function countTraining(rows, from, to) {
  const names = new Set();
  const c = { printer: 0, laser: 0, total: 0 };
  rows.forEach((r) => {
    if (!r.registeredAt || Number.isNaN(new Date(r.registeredAt).getTime())) return;
    const m = monthKey(r.registeredAt);
    if ((from && m < from) || m > to) return;
    c.total += 1;
    if (isPrinter(r.equipmentType)) c.printer += 1;
    if (isLaser(r.equipmentType)) c.laser += 1;
    const name = String(r.name || '').trim();
    if (name) names.add(name);
  });
  return { ...c, people: names.size };
}

export function firstTrainingMonth(rows) {
  return rows
    .filter((r) => r.registeredAt && !Number.isNaN(new Date(r.registeredAt).getTime()))
    .map((r) => monthKey(r.registeredAt))
    .sort()[0] || '';
}
