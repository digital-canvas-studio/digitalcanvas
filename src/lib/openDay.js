// 이 날짜부터 3D프린터·레이저각인기 금요일 예약을 일반 사용자에게 연다. 주말은 계속 관리자 전용.
// 주의: 백엔드(server.js MAKER_FRIDAY_OPEN_FROM)와 항상 동일하게 유지할 것.
export const MAKER_FRIDAY_OPEN_FROM = '2027-01-01';

// 관공서 공휴일(대체공휴일 포함). 이 중 평일(월~금)인 날은 관리자 외 예약을 막는다.
// 출처: 우주항공청 2027년 월력요항(2026-06-29 발표). 매년 6월쯤 다음 해 월력요항이 나오면 추가하고,
// 임시공휴일(선거일 등)이 지정되면 바로 추가한다.
// 주의: 백엔드(server.js KR_HOLIDAYS)와 항상 동일하게 유지할 것.
export const KR_HOLIDAYS = new Set([
  '2026-12-25', // 금 기독탄신일
  '2027-01-01', // 금 신정
  '2027-02-06', // 토 설날 연휴
  '2027-02-07', // 일 설날
  '2027-02-08', // 월 설날 연휴
  '2027-02-09', // 화 대체공휴일(설날)
  '2027-03-01', // 월 3·1절
  '2027-05-01', // 토 노동절
  '2027-05-03', // 월 대체공휴일(노동절)
  '2027-05-05', // 수 어린이날
  '2027-05-13', // 목 부처님오신날
  '2027-06-06', // 일 현충일(대체공휴일 없음)
  '2027-07-17', // 토 제헌절
  '2027-07-19', // 월 대체공휴일(제헌절)
  '2027-08-15', // 일 광복절
  '2027-08-16', // 월 대체공휴일(광복절)
  '2027-09-14', // 화 추석 연휴
  '2027-09-15', // 수 추석
  '2027-09-16', // 목 추석 연휴
  '2027-10-03', // 일 개천절
  '2027-10-04', // 월 대체공휴일(개천절)
  '2027-10-09', // 토 한글날
  '2027-10-11', // 월 대체공휴일(한글날)
  '2027-12-25', // 토 기독탄신일
  '2027-12-27', // 월 대체공휴일(기독탄신일)
]);

// 첫 화면 「빈 시간」 판에 쓰는 자리. label은 예약 자료의 spaces 값과 같아야 한다.
export const ROWS = [
  { label: '3D프린터01', maker: true },
  { label: '3D프린터02', maker: true },
  { label: '레이저각인기', maker: true },
  { label: '이메리얼룸01' },
  { label: '이메리얼룸02' },
  { label: '창작방앗간' },
  { label: '공존' },
];
export const OPEN_HOUR = 10;
export const CLOSE_HOUR = 17;

const WEEK = '일월화수목금토';
// 보는 사람의 시간대와 상관없이 한국 날짜 · 시각으로 센다
const kst = (d) => new Date(d.getTime() + 9 * 3600 * 1000);
export const ymd = (d) => kst(d).toISOString().slice(0, 10);
const hourOf = (d) => kst(d).getUTCHours() + kst(d).getUTCMinutes() / 60;
const dayStart = (key) => Date.parse(`${key}T00:00:00+09:00`);
const addDay = (key, n) => ymd(new Date(dayStart(key) + n * 86400000));
const dow = (key) => new Date(`${key}T00:00:00Z`).getUTCDay();

const isWeekend = (key) => dow(key) === 0 || dow(key) === 6;
export const isOpenDay = (key) => !isWeekend(key) && !KR_HOLIDAYS.has(key);
const isMakerDay = (key) => isOpenDay(key) && (dow(key) !== 5 || key >= MAKER_FRIDAY_OPEN_FROM);
// 오늘이 쉬는 날이면 다음 운영일, 여는 날이면 오늘
export const nextOpenDay = (now = new Date()) => {
  let key = ymd(now);
  while (!isOpenDay(key)) key = addDay(key, 1);
  return key;
};
export const dayLabel = (key) => `${Number(key.slice(5, 7))}월 ${Number(key.slice(8, 10))}일 ${WEEK[dow(key)]}요일`;

// 그날 운영 시간(10시~17시)과 겹치는 부분만 [시작, 끝] 시각으로. 겹치지 않으면 null
const hoursOn = (r, key) => {
  const at = (v) => (new Date(v).getTime() - dayStart(key)) / 3600000;
  const a = Math.max(OPEN_HOUR, at(r.start));
  const b = Math.min(CLOSE_HOUR, at(r.end));
  return b > a ? [a, b] : null;
};
// 예전 예약은 장비 이름이 equipment 칸에 따로 들어 있다(예약 달력도 둘을 함께 읽는다)
const labelsOf = (r) => [...(r.spaces || []), ...(r.equipment || [])];

const isClosure = (r) =>
  labelsOf(r).includes('휴관') || /휴관/.test(r.title || '') || /"closed"/.test(r.notes || '');

// 예약 자료(schedules)로 보여 줄 하루를 고르고 자리마다 찬 시간을 돌려준다.
// 오늘 문을 열지 않았거나 이미 닫았으면 다음 운영일을 보여 준다.
export function openDayBoard(schedules, now = new Date()) {
  // 날짜가 없거나 잘못된 자료는 어느 날 것인지 알 수 없어 뺀다
  const list = (schedules || []).filter((r) => r.start && r.end && new Date(r.start) < new Date(r.end));
  const closures = list.filter(isClosure);
  const closedAllDay = (key) =>
    closures.some((r) => {
      const h = hoursOn(r, key);
      return h && h[0] === OPEN_HOUR && h[1] === CLOSE_HOUR;
    });
  const works = (key) => isOpenDay(key) && !closedAllDay(key);
  const today = ymd(now);
  const hour = hourOf(now);
  let state = 'open';
  if (!works(today)) state = 'closed';
  else if (hour >= CLOSE_HOUR) state = 'ended';
  else if (hour < OPEN_HOUR) state = 'before';

  let key = today;
  if (state === 'closed' || state === 'ended') {
    do key = addDay(key, 1); while (!works(key));
  }
  const rows = ROWS.map((row) => {
    const usable = !row.maker || isMakerDay(key);
    const busy = list
      // 몇 시간만 쉬는 휴관은 그 시간 동안 모든 자리를 찬 것으로 본다
      .filter((r) => isClosure(r) || labelsOf(r).includes(row.label))
      .map((r) => hoursOn(r, key))
      .filter(Boolean)
      .sort((x, y) => x[0] - y[0]);
    return { ...row, usable, busy };
  });
  return { state, today, key, isToday: key === today, label: dayLabel(key), hour: key === today ? hour : null, rows };
}
