// 학교 AI 플랫폼(ai.knuh.ac.kr 「외부 API」 연결)용 집계 전용 조회 — 2026-12-21
//
// - 응답에는 이름 · 아이디 · 연락처 · 소속 · 예약 제목을 넣지 않는다. 숫자와 시간대만 낸다.
// - 서버 환경변수 AI_STATS_KEY 가 있어야 켜진다(없으면 503). 요청은 헤더 X-AI-Key 로 같은 값을 보낸다.
// - 예약 실적 셈법은 홈페이지 「예약 실적」(/statistics) 화면과 같다(~/Tools/ditdo_stats.py 와 같은 식).
// - 읽기만 한다. DB에 쓰지 않는다.

const crypto = require('crypto');

const KST_MS = 9 * 60 * 60 * 1000;
const ROOMS = ['이메리얼룸01', '이메리얼룸02', '창작방앗간', '공존'];
const MAKER_WORDS = ['3D프린터', '3d프린터', '레이저각인기', '레이저', 'printer', 'laser', 'engraver'];
const GEAR_WORDS = ['카메라', '캠코더', '조명', '레코더', '마이크', '칠판', '노트북'];
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

const MAX_BOOKING_MONTHS = 24;
const MAX_TRAINING_MONTHS = 36;
const MAX_AVAILABILITY_DAYS = 14;

// ── 시간 도우미 (한국은 서머타임이 없어 +9시간 고정) ──
const toKst = (d) => new Date(new Date(d).getTime() + KST_MS); // UTC 필드로 읽으면 KST 값
const kstMonthKey = (d) => toKst(d).toISOString().slice(0, 7);
const kstDateKey = (d) => toKst(d).toISOString().slice(0, 10);
const kstHm = (d) => toKst(d).toISOString().slice(11, 16);
const kstNowIso = () => toKst(new Date()).toISOString().replace('Z', '+09:00');

// 'YYYY-MM' → 그 달 1일 00:00 KST 의 Date
const monthStartKst = (ym) => {
  const [y, m] = ym.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 1) - KST_MS);
};
const nextMonth = (ym) => {
  const [y, m] = ym.split('-').map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
};
const monthList = (from, to) => {
  const out = [];
  for (let ym = from; ym <= to; ym = nextMonth(ym)) out.push(ym);
  return out;
};
// 'YYYY-MM-DD' → 그날 00:00 KST 의 Date
const dayStartKst = (ymd) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d) - KST_MS);
};

const isYm = (s) => typeof s === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
const isYmd = (s) => {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};

// 홈페이지 /api/schedules 와 같은 날짜 조건(시작 시각이 Date 로도, ISO 문자열로도 저장돼 있음)
const startRangeFilter = (startDate, endDate) => ({
  $or: [
    { start: { $gte: startDate, $lte: endDate } },
    { start: { $gte: startDate.toISOString(), $lte: endDate.toISOString() } },
  ],
});

const parseNotes = (notes) => {
  try {
    const o = notes ? JSON.parse(notes) : {};
    return o && typeof o === 'object' && !Array.isArray(o) ? o : {};
  } catch (e) {
    return {};
  }
};
const nonEmptyArray = (v) => Array.isArray(v) && v.length > 0;
const hasAny = (s, words) => words.some((w) => s.includes(w));

// 예약 1건을 「예약 실적」 화면 셈법으로 센다(공간 · 장비 · 3D프린터 · 레이저).
const countBooking = (r) => {
  const c = { space: 0, equipment: 0, printer3d: 0, laser: 0 };
  const o = parseNotes(r.notes);
  const sp = Array.isArray(r.spaces) ? r.spaces.filter((x) => typeof x === 'string') : [];
  const eq = Array.isArray(r.equipment) ? r.equipment.filter((x) => typeof x === 'string') : [];

  if (nonEmptyArray(o.spaceTypes)) {
    c.space += o.spaceTypes.length;
  } else if (sp.length) {
    c.space += sp.filter((x) => !['휴관', 'closed', '메이커스페이스'].includes(x)
      && !hasAny(x, MAKER_WORDS) && !hasAny(x, GEAR_WORDS) && ROOMS.includes(x)).length;
  }

  if (nonEmptyArray(o.equipmentTypes)) {
    c.equipment += o.equipmentTypes.length;
  } else if (eq.length) {
    c.equipment += eq.filter((x) => !x.includes('3D프린터') && !x.includes('레이저각인기')).length;
  }

  const mk = Array.isArray(o.makerSpaceTypes) ? o.makerSpaceTypes.filter((x) => typeof x === 'string') : [];
  if (mk.length) {
    c.printer3d += mk.filter((x) => x.includes('3d-printer') || x.includes('printer')).length;
    c.laser += mk.filter((x) => x.includes('laser') || x.includes('engraver')).length;
  } else {
    const both = eq.concat(sp);
    c.printer3d += both.filter((x) => x.includes('3D프린터') || x.includes('3d프린터')).length;
    c.laser += both.filter((x) => x.includes('레이저각인기') || x.includes('레이저')).length;
  }
  return c;
};

// 예약 문서 목록 → 월별 집계 (예약 날짜 한국 시간 기준, from~to 달만)
const summarizeBookings = (rows, from, to) => {
  const months = monthList(from, to);
  const byMonth = Object.fromEntries(months.map((m) => [m, { space: 0, equipment: 0, printer3d: 0, laser: 0 }]));
  for (const r of rows) {
    if (!r.start) continue;
    const t = new Date(r.start);
    if (isNaN(t.getTime())) continue;
    const key = kstMonthKey(t);
    if (!byMonth[key]) continue;
    const c = countBooking(r);
    for (const k of Object.keys(c)) byMonth[key][k] += c[k];
  }
  const totals = { space: 0, equipment: 0, printer3d: 0, laser: 0, makerspace: 0, total: 0 };
  const list = months.map((m) => {
    const c = byMonth[m];
    const row = { month: m, ...c, makerspace: c.printer3d + c.laser, total: c.space + c.equipment + c.printer3d + c.laser };
    for (const k of Object.keys(totals)) totals[k] += row[k];
    return row;
  });
  return { months: list, totals };
};

// 이수자 문서 목록 → 기간 · 월별 · 누적 숫자 (같은 이름 = 한 사람, 이름은 내보내지 않음)
const kindOf = (equipmentType) => (String(equipmentType || '').startsWith('3d-printer') ? 'printer3d'
  : String(equipmentType || '') === 'laser-engraver' ? 'laser' : 'other');

const summarizeTraining = (rows, from, to) => {
  const startT = monthStartKst(from).getTime();
  const endT = monthStartKst(nextMonth(to)).getTime(); // 미포함
  const months = monthList(from, to);
  const blank = () => ({ registrations: { total: 0, printer3d: 0, laser: 0 }, people: { total: new Set(), printer3d: new Set(), laser: new Set() } });
  const period = blank();
  const byMonth = Object.fromEntries(months.map((m) => [m, blank()]));
  const cum = blank();
  let first = null;

  for (const r of rows) {
    if (!r.registeredAt) continue;
    const t = new Date(r.registeredAt).getTime();
    if (isNaN(t) || t >= endT) continue;
    const name = String(r.name || '').trim();
    const kind = kindOf(r.equipmentType);
    if (first === null || t < first) first = t;
    const add = (b) => {
      b.registrations.total += 1;
      if (kind !== 'other') b.registrations[kind] += 1;
      if (name) {
        b.people.total.add(name);
        if (kind !== 'other') b.people[kind].add(name);
      }
    };
    add(cum);
    if (t >= startT) {
      add(period);
      const mk = kstMonthKey(t);
      if (byMonth[mk]) add(byMonth[mk]);
    }
  }
  const out = (b) => {
    const both = [...b.people.printer3d].filter((n) => b.people.laser.has(n)).length;
    return {
      registrations: b.registrations,
      people: { total: b.people.total.size, printer3d: b.people.printer3d.size, laser: b.people.laser.size, both },
    };
  };
  return {
    period: out(period),
    months: months.map((m) => ({ month: m, ...out(byMonth[m]) })),
    cumulative: { through: to, firstRecordMonth: first === null ? null : kstMonthKey(first), ...out(cum) },
  };
};

const requireAiKey = (req, res, next) => {
  const expected = process.env.AI_STATS_KEY;
  if (!expected) {
    return res.status(503).json({ error: 'AI 집계 조회가 꺼져 있습니다(서버 키 미설정).' });
  }
  const got = String(req.get('X-AI-Key') || '');
  const a = crypto.createHash('sha256').update(got).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  if (!crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ error: '인증 실패' });
  }
  next();
};

const currentKstMonth = () => kstMonthKey(new Date());
const currentKstDate = () => kstDateKey(new Date());

const monthsBetween = (from, to) => monthList(from, to).length;

// deps: { Schedule, TrainedUser, koreanNames, extractResourceValues, KR_HOLIDAYS, MAKER_FRIDAY_OPEN_FROM, checkMongoConnection }
function mountAiStats(app, deps) {
  const { Schedule, TrainedUser, koreanNames, extractResourceValues, KR_HOLIDAYS, MAKER_FRIDAY_OPEN_FROM } = deps;
  const ready = deps.checkMongoConnection || ((req, res, next) => next());
  const noStore = (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); };
  const guard = [noStore, requireAiKey, ready];

  // 1) 예약 실적: /api/ai/booking-stats?from=YYYY-MM&to=YYYY-MM
  app.get('/api/ai/booking-stats', guard, async (req, res) => {
    try {
      const nowM = currentKstMonth();
      const to = req.query.to || nowM;
      const from = req.query.from || `${to.slice(0, 4)}-01`;
      if (!isYm(from) || !isYm(to) || from > to) {
        return res.status(400).json({ error: 'from · to 는 YYYY-MM 형식이고 from ≤ to 여야 합니다.' });
      }
      if (monthsBetween(from, to) > MAX_BOOKING_MONTHS) {
        return res.status(400).json({ error: `한 번에 ${MAX_BOOKING_MONTHS}개월까지 조회합니다.` });
      }
      const s = monthStartKst(from);
      const e = new Date(monthStartKst(nextMonth(to)).getTime() - 1000);
      const rows = await Schedule.find(startRangeFilter(s, e))
        .select('start spaces equipment notes -_id').lean();
      const { months, totals } = summarizeBookings(rows, from, to);
      res.json({
        source: '디지털도화서 홈페이지 예약 시스템',
        basis: '홈페이지 「예약 실적」 화면과 같은 셈법: 예약 1건 안의 공간 · 장비 · 3D프린터 · 레이저 항목을 각각 1건으로 센다. 예약 날짜(한국 시간) 기준. 취소 상태도 화면과 같이 포함.',
        generatedAt: kstNowIso(),
        period: { from, to },
        provisional: to >= nowM ? `잠정: ${nowM}은 진행 중인 달이라 집계 시각까지의 숫자` : '끝난 달 집계: 진행 중인 달 없음(보고서의 확정 실적은 최종 결재본 기준)',
        months,
        totals,
      });
    } catch (err) {
      console.error('[ai/booking-stats]', err.message);
      res.status(500).json({ error: '집계 중 오류' });
    }
  });

  // 2) 장비교육 이수: /api/ai/training-stats?from=YYYY-MM&to=YYYY-MM
  app.get('/api/ai/training-stats', guard, async (req, res) => {
    try {
      const nowM = currentKstMonth();
      const to = req.query.to || nowM;
      const from = req.query.from || `${to.slice(0, 4)}-01`;
      if (!isYm(from) || !isYm(to) || from > to) {
        return res.status(400).json({ error: 'from · to 는 YYYY-MM 형식이고 from ≤ to 여야 합니다.' });
      }
      if (monthsBetween(from, to) > MAX_TRAINING_MONTHS) {
        return res.status(400).json({ error: `한 번에 ${MAX_TRAINING_MONTHS}개월까지 조회합니다.` });
      }
      // 등록 날짜가 Date 로도 문자열로도 저장돼 있어 DB 날짜 조건 대신 전부 읽고 여기서 거른다(수백 건 규모).
      const rows = await TrainedUser.find({})
        .select('name equipmentType registeredAt -_id').lean();
      const summary = summarizeTraining(rows, from, to);
      res.json({
        source: '디지털도화서 홈페이지 장비교육 이수자 등록',
        basis: '이수 등록 건수 = 장비별 등록 1건(3D프린터01 · 02는 따로 셈). 실인원 = 같은 이름을 한 사람으로 셈. 삭제된 등록은 빠짐. 등록 날짜(한국 시간) 기준, 월 단위로만 조회.',
        generatedAt: kstNowIso(),
        period: { from, to },
        provisional: to >= nowM ? `잠정: ${nowM}은 진행 중인 달이라 집계 시각까지의 숫자` : '끝난 달 집계: 진행 중인 달 없음(보고서의 확정 실적은 최종 결재본 기준)',
        ...summary,
      });
    } catch (err) {
      console.error('[ai/training-stats]', err.message);
      res.status(500).json({ error: '집계 중 오류' });
    }
  });

  // 3) 예약 현황(빈 시간 판단용): /api/ai/availability?from=YYYY-MM-DD&days=N
  app.get('/api/ai/availability', guard, async (req, res) => {
    try {
      const from = req.query.from || currentKstDate();
      const days = req.query.days === undefined ? 7 : Number(req.query.days);
      if (!isYmd(from) || !Number.isInteger(days) || days < 1 || days > MAX_AVAILABILITY_DAYS) {
        return res.status(400).json({ error: `from 은 YYYY-MM-DD, days 는 1~${MAX_AVAILABILITY_DAYS} 정수여야 합니다.` });
      }
      const s = dayStartKst(from);
      const e = new Date(s.getTime() + days * 86400000 - 1000);
      const rows = await Schedule.find({ ...startRangeFilter(s, e), status: 'confirmed' })
        .select('start end spaces equipment notes -_id').lean();

      const dates = [];
      for (let i = 0; i < days; i++) dates.push(kstDateKey(new Date(s.getTime() + i * 86400000)));
      const byDate = Object.fromEntries(dates.map((d) => [d, {}]));
      for (const r of rows) {
        if (!r.start || !r.end) continue;
        const st = new Date(r.start); const en = new Date(r.end);
        if (isNaN(st.getTime()) || isNaN(en.getTime())) continue;
        const dk = kstDateKey(st);
        if (!byDate[dk]) continue;
        const values = [...new Set(extractResourceValues(r))];
        for (const v of values) {
          const label = koreanNames[v] || (v === 'closed' ? '휴관' : v);
          (byDate[dk][label] = byDate[dk][label] || []).push({ start: kstHm(st), end: kstHm(en) });
        }
      }

      const result = dates.map((d) => {
        const dow = new Date(`${d}T00:00:00Z`).getUTCDay();
        const weekend = dow === 0 || dow === 6;
        const weekdayHoliday = !weekend && KR_HOLIDAYS.has(d);
        const makerClosedFriday = dow === 5 && d < MAKER_FRIDAY_OPEN_FROM;
        const booked = byDate[d];
        for (const k of Object.keys(booked)) booked[k].sort((a, b) => a.start.localeCompare(b.start));
        return {
          date: d,
          weekday: WEEKDAYS[dow],
          generalBooking: weekdayHoliday ? '불가(평일 공휴일 휴관)' : '가능',
          makerspaceBooking: weekdayHoliday ? '불가(평일 공휴일 휴관)'
            : weekend ? '관리자만(주말)'
              : makerClosedFriday ? `관리자만(금요일 점검, ${MAKER_FRIDAY_OPEN_FROM}부터 금요일 예약 가능)` : '가능',
          closed: booked['휴관'] || [],
          booked,
        };
      });

      res.json({
        source: '디지털도화서 홈페이지 예약 시스템',
        basis: '확정된 예약의 시간대만 낸다(누가 · 무엇 때문에 예약했는지는 없음). 예약 가능 시간은 10:00~17:00, 30분 단위. 3D프린터는 1회 최대 4시간, 레이저각인기는 1회 최대 2시간. 실제 예약은 홈페이지에서 한다.',
        generatedAt: kstNowIso(),
        resources: Object.values(koreanNames),
        dates: result,
      });
    } catch (err) {
      console.error('[ai/availability]', err.message);
      res.status(500).json({ error: '조회 중 오류' });
    }
  });
}

// ── 공지 초안(2026-12-21) ──
// 학교 AI 플랫폼은 공지를 「초안(status: 'draft')」으로만 만든다. 수정 · 삭제 · 게시는 못 한다.
// 초안은 관리자에게만 보이고, 관리자가 홈페이지 공지 수정 화면에서 「홈페이지에 게시」를 켜야 공개된다.
const MAX_TITLE = 200;
const MAX_CONTENT = 20000;
const MAX_PENDING_DRAFTS = 10;
const SITE = 'https://knuh-ditdo.kr';

const escapeHtml = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

// 평문 → 안전한 HTML: 한 줄 = 한 문단(<p>). 홈페이지 공지 편집기는 줄바꿈(<br>)을 지우므로 문단으로만 나눈다.
// 태그는 모두 글자로 바뀐다(공지 상세가 HTML을 그대로 그리기 때문).
const textToHtml = (text) => String(text)
  .replace(/\r\n?/g, '\n')
  .split('\n')
  .map((line) => line.trim())
  .filter(Boolean)
  .map((line) => `<p>${escapeHtml(line)}</p>`)
  .join('');

function mountAiNotices(app, { Notice, checkMongoConnection }) {
  const ready = checkMongoConnection || ((req, res, next) => next());
  const noStore = (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); };
  const guard = [noStore, requireAiKey, ready];

  // 최근 공지 목록(제목 · 날짜 · 상태만): 겹치는 공지가 있는지 볼 때
  app.get('/api/ai/notices', guard, async (req, res) => {
    try {
      const rows = await Notice.find().select('title createdAt status').sort({ createdAt: -1 }).limit(20).lean();
      res.json({
        source: '디지털도화서 홈페이지 공지사항',
        generatedAt: kstNowIso(),
        notices: rows.map((n) => ({
          id: String(n._id),
          title: n.title,
          date: n.createdAt ? kstDateKey(n.createdAt) : null,
          status: n.status === 'draft' ? '초안(비공개)' : '게시됨',
        })),
      });
    } catch (err) {
      console.error('[ai/notices GET]', err.message);
      res.status(500).json({ error: '조회 중 오류' });
    }
  });

  // 공지 초안 만들기: { title, content(평문, 빈 줄로 문단 구분) }
  app.post('/api/ai/notices', guard, async (req, res) => {
    try {
      const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
      const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
      if (!title || !content) {
        return res.status(400).json({ error: 'title · content(문자열)가 모두 필요합니다.' });
      }
      if (title.length > MAX_TITLE || content.length > MAX_CONTENT) {
        return res.status(400).json({ error: `제목은 ${MAX_TITLE}자, 본문은 ${MAX_CONTENT}자까지입니다.` });
      }
      const pending = await Notice.countDocuments({ status: 'draft' });
      if (pending >= MAX_PENDING_DRAFTS) {
        return res.status(429).json({ error: `게시 안 된 초안이 ${pending}개 쌓여 있습니다. 홈페이지에서 먼저 정리해 주세요.` });
      }
      const saved = await new Notice({
        title,
        content: textToHtml(content),
        author: '디지털도화서',
        createdAt: new Date(),
        category: 'general',
        status: 'draft',
      }).save();
      const id = String(saved._id);
      res.status(201).json({
        id,
        status: '초안(비공개)',
        editUrl: `${SITE}/notice/${id}/edit`,
        message: '홈페이지에 초안으로 저장했습니다. 관리자가 로그인한 뒤 위 주소에서 내용을 확인하고 「홈페이지에 게시」를 켜야 공개됩니다.',
      });
    } catch (err) {
      console.error('[ai/notices POST]', err.message);
      res.status(500).json({ error: '저장 중 오류' });
    }
  });
}

module.exports = mountAiStats;
module.exports.mountAiNotices = mountAiNotices;
module.exports._test = { countBooking, summarizeBookings, summarizeTraining, monthStartKst, nextMonth, isYm, isYmd, kstMonthKey };
