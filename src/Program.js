import React, { useState, useEffect, useContext } from 'react';
import { Link } from 'react-router-dom';
import './pages/pages.css';
import './pages/ProgramPage.css';
import AuthContext from './context/AuthContext';
import api from './api';
import { ikUrl } from './utils/ikUrl';
import { KINDS, kindOf, glueTitle, byDate } from './pages/programKind';

function Program() {
  const [programs, setPrograms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [kind, setKind] = useState('전체');
  const [wide, setWide] = useState({}); // 가로로 긴 포스터(두 칸을 쓴다)
  const { token } = useContext(AuthContext);

  useEffect(() => {
    const fetchPrograms = async () => {
      try {
        const response = await api.get('/api/programs');
        setPrograms(byDate(response.data));
      } catch (error) {
        console.error("Error fetching programs:", error);
        setError(error);
      } finally {
        setLoading(false);
      }
    };
    fetchPrograms();
  }, []);

  // 작은 그림(폭 40)으로 비율을 먼저 재 둔다. 내려 보는 중에 줄이 밀리지 않게 한다.
  useEffect(() => {
    let alive = true;
    programs.forEach((p) => {
      if (!p.thumbnailUrl) return;
      const im = new Image();
      im.onload = () => {
        if (alive && im.naturalWidth / im.naturalHeight > 1.2) setWide((prev) => ({ ...prev, [p._id]: true }));
      };
      im.src = ikUrl(p.thumbnailUrl, { w: 40 });
    });
    return () => {
      alive = false;
    };
  }, [programs]);

  if (loading) return <div className="page-container pages-root"><p className="pages-state">프로그램을 불러오고 있습니다.</p></div>;
  if (error) return <div className="page-container pages-root"><p className="pages-state">프로그램을 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요.</p></div>;

  const count = (k) => (k === '전체' ? programs.length : programs.filter((p) => kindOf(p.title) === k).length);
  const tabs = ['전체', ...KINDS].filter((k) => k === '전체' || count(k) > 0);
  const shown = kind === '전체' ? programs : programs.filter((p) => kindOf(p.title) === kind);

  return (
    <div className="page-container pages-root">
      <div className="page-header">
      <h1>프로그램</h1>
        {token && (
          <Link to="/program/new" className="btn">프로그램 등록</Link>
        )}
      </div>
      {programs.length > 0 ? (
        <>
          <div className="pg-kinds" role="group" aria-label="갈래로 걸러 보기">
            {tabs.map((k) => (
              <button
                key={k}
                type="button"
                className={k === kind ? 'pg-kind is-on' : 'pg-kind'}
                aria-pressed={k === kind}
                onClick={() => setKind(k)}
              >
                {k} <span className="dh-num">{count(k)}</span>
              </button>
            ))}
          </div>
          <div className="pg-grid">
            {shown.map(program => (
              <Link
                to={`/program/${program._id}`}
                key={program._id}
                className={wide[program._id] ? 'pg-item is-wide' : 'pg-item'}
              >
                {/* 포스터는 자르지 않고, 위에 아무것도 얹지 않는다 */}
                <span className="pg-poster">
                  <img
                    src={ikUrl(program.thumbnailUrl, { w: 800 })}
                    alt=""
                    loading="lazy"
                  />
                </span>
                <span className="pg-text">
                  {kindOf(program.title) && <span className="pg-kind-name">{kindOf(program.title)}</span>}
                  <span className="pg-title">{glueTitle(program.title)}</span>
                </span>
              </Link>
            ))}
          </div>
        </>
      ) : (
        !loading && <p className="pages-state">현재 등록된 프로그램이 없습니다.</p>
      )}
    </div>
  );
}

export default Program;
