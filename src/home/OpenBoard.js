import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import { openDayBoard, ymd, ROWS, OPEN_HOUR, CLOSE_HOUR } from '../lib/openDay';

const SPAN = CLOSE_HOUR - OPEN_HOUR;
const HOURS = Array.from({ length: SPAN }, (_, i) => OPEN_HOUR + i);
const pct = (hour) => `${((hour - OPEN_HOUR) / SPAN) * 100}%`;
const clock = (hour) => {
  const hh = Math.floor(hour);
  const mm = Math.round((hour - hh) * 60);
  return `${hh}:${String(mm).padStart(2, '0')}`;
};
const talk = (hour) => {
  const hh = Math.floor(hour);
  const mm = Math.round((hour - hh) * 60);
  return mm ? `${hh}시 ${mm}분` : `${hh}시`;
};

function headline(board) {
  // 예약이 하나도 없는 날은 흰 칸만 남으므로 글로 말해 준다
  const open = board.rows.filter((r) => r.usable);
  const allFree = open.every((r) => !r.busy.length);
  const who = open.length === board.rows.length ? '모든 자리가' : '여는 자리가 모두';
  const next = allFree ? `다음 운영일 ${board.label}은 ${who} 비어 있습니다.` : `다음 운영일 ${board.label}의 예약입니다.`;
  if (board.state === 'closed') return ['오늘은 쉽니다', next];
  if (board.state === 'ended') return ['오늘 운영은 끝났습니다', next];
  const tail = allFree ? ` ${who} 비어 있습니다.` : '';
  if (board.state === 'before') return ['오늘 빈 시간', `${board.label}, ${OPEN_HOUR}시에 엽니다.${tail}`];
  return ['오늘 빈 시간', `${board.label}, 지금 ${clock(board.hour)}${tail ? `.${tail}` : ''}`];
}

function rowTalk(row) {
  if (!row.usable) return `${row.label}, 이날은 열지 않습니다.`;
  if (!row.busy.length) return `${row.label}, ${OPEN_HOUR}시부터 ${CLOSE_HOUR}시까지 비어 있습니다. 예약하러 가기`;
  const busy = row.busy.map(([a, b]) => `${talk(a)}부터 ${talk(b)}까지`).join(', ');
  return `${row.label}, ${busy} 예약되어 있습니다. 예약하러 가기`;
}

// 첫 화면 「빈 시간」 판. 줄 = 자리, 칸 = 10시부터 17시. 찬 시간만 붉게 칠한다.
function OpenBoard() {
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [schedules, setSchedules] = useState([]);
  const [now, setNow] = useState(() => new Date());

  const fetchSchedules = useCallback(async () => {
    setStatus('loading');
    try {
      // 여러 날에 걸친 휴관 · 예약도 놓치지 않게 이레 전에 시작한 것부터 받는다
      const start = ymd(new Date(Date.now() - 7 * 86400000));
      const end = ymd(new Date(Date.now() + 30 * 86400000));
      // 서버가 잠들어 있으면 깨어나는 데 30초까지 걸린다
      const res = await api.get('/api/schedules', { params: { start, end }, timeout: 30000 });
      setSchedules(Array.isArray(res.data) ? res.data : []);
      setStatus('ready');
    } catch (e) {
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    fetchSchedules();
  }, [fetchSchedules]);

  // 지금 시각 표시를 1분마다 맞춘다
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(id);
  }, []);

  const board = openDayBoard(status === 'ready' ? schedules : [], now);
  let [title, note] = headline(board);
  if (status === 'loading') {
    title = '빈 시간';
    note = '예약 자료를 불러오고 있습니다. 처음에는 30초쯤 걸릴 수 있습니다.';
  } else if (status === 'error') {
    title = '빈 시간';
    note = '예약 자료를 불러오지 못했습니다.';
  }
  const showNow = status === 'ready' && board.hour != null && board.hour >= OPEN_HOUR && board.hour < CLOSE_HOUR;

  return (
    <section className={`dh-board is-${status}`} aria-labelledby="dh-board-title">
      <header className="dh-board-head">
        <h2 id="dh-board-title" className="dh-mid">{title}</h2>
        <p className="dh-board-note dh-num" aria-live="polite">{note}</p>
        {status === 'error' ? (
          <button type="button" className="dh-board-retry" onClick={fetchSchedules}>다시 불러오기</button>
        ) : status === 'ready' && (
          <p className="dh-board-key" aria-hidden="true">
            <span className="dh-board-key-busy" />예약된 시간
            <span className="dh-board-key-free" />빈 시간
          </p>
        )}
      </header>

      <div className="dh-board-body">
        <div className="dh-board-axis dh-num" aria-hidden="true">
          <span className="dh-board-label" />
          <span className="dh-board-track">
            {HOURS.map((hh) => (
              <span key={hh} className="dh-board-hour" style={{ left: pct(hh) }}>{hh}</span>
            ))}
            <span className="dh-board-hour is-last">{CLOSE_HOUR}</span>
          </span>
        </div>

        {(status === 'ready' ? board.rows : ROWS.map((r) => ({ ...r, usable: true, busy: [] }))).map((row) => (
          <Link
            key={row.label}
            to={status === 'ready' ? `/reservation?date=${board.key}` : '/reservation'}
            className={`dh-board-row${row.usable ? '' : ' is-off'}`}
            aria-label={status === 'ready' ? rowTalk(row) : `${row.label}, 예약하러 가기`}
          >
            <span className="dh-board-label">{row.label}</span>
            <span className="dh-board-track">
              {/* 아직 모르는 칸과 이미 지난 시간은 옅게 깔아 빈 시간과 가른다 */}
              {status !== 'ready' && <span className="dh-board-gone" style={{ width: '100%' }} />}
              {showNow && row.usable && <span className="dh-board-gone" style={{ width: pct(board.hour) }} />}
              {HOURS.slice(1).map((hh) => (
                <span key={hh} className="dh-board-tick" style={{ left: pct(hh) }} />
              ))}
              {status === 'ready' && !row.usable && <span className="dh-board-off">이날은 열지 않습니다</span>}
              {status === 'ready' &&
                row.usable &&
                row.busy.map(([a, b]) => (
                  <span key={`${a}-${b}`} className="dh-board-busy" style={{ left: pct(a), width: `${((b - a) / SPAN) * 100}%` }} />
                ))}
              {showNow && row.usable && <span className="dh-board-now" style={{ left: pct(board.hour) }} />}
            </span>
          </Link>
        ))}
      </div>
      <p className="dh-board-foot dh-num">운영 시간은 평일 {OPEN_HOUR}시부터 {CLOSE_HOUR}시까지입니다. 자리 줄을 누르면 예약으로 갑니다.</p>
    </section>
  );
}

export default OpenBoard;
