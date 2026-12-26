import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import { ikUrl } from '../utils/ikUrl';
import { kindOf, glueTitle, byDate } from '../pages/programKind';
import PosterFrame from '../pages/PosterFrame';

function Poster({ program, big }) {
  return (
    <Link to={`/program/${program._id}`} className={`dh-prog${big ? ' is-big' : ''}`}>
      <PosterFrame id={program._id} src={ikUrl(program.thumbnailUrl, { w: big ? 1600 : 800 })} />
      <span className="dh-prog-text">
        <span className="dh-prog-kind">{kindOf(program.title)}</span>
        <span className="dh-prog-title">{glueTitle(program.title)}</span>
      </span>
    </Link>
  );
}

function HomePrograms() {
  const [status, setStatus] = useState('loading');
  const [programs, setPrograms] = useState([]);

  useEffect(() => {
    let alive = true;
    api
      .get('/api/programs', { timeout: 30000 })
      .then((res) => {
        if (!alive) return;
        setPrograms(Array.isArray(res.data) ? byDate(res.data).slice(0, 5) : []);
        setStatus('ready');
      })
      .catch(() => alive && setStatus('error'));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <section className="dh-section dh-progs" aria-labelledby="dh-progs-title">
      <header className="dh-section-head">
        <h2 id="dh-progs-title" className="dh-mid">프로그램</h2>
        <Link to="/program" className="dh-more">전체 보기</Link>
      </header>
      {status === 'loading' && <p className="dh-state">프로그램을 불러오고 있습니다.</p>}
      {status === 'error' && <p className="dh-state">프로그램을 불러오지 못했습니다. 전체 보기에서 다시 확인해 주세요.</p>}
      {status === 'ready' && programs.length === 0 && <p className="dh-state">등록된 프로그램이 아직 없습니다.</p>}
      {status === 'ready' && programs.length > 0 && (
        <div className="dh-progs-grid">
          {programs.map((p, i) => (
            <Poster key={p._id} program={p} big={i === 0} />
          ))}
        </div>
      )}
    </section>
  );
}

export default HomePrograms;
