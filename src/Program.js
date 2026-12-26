import React, { useState, useEffect, useContext } from 'react';
import { Link } from 'react-router-dom';
import './pages/pages.css';
import './pages/ProgramPage.css';
import AuthContext from './context/AuthContext';
import api from './api';
import { ikUrl } from './utils/ikUrl';
import { KINDS, kindOf, glueTitle, byDate } from './pages/programKind';
import PosterFrame from './pages/PosterFrame';

function Program() {
  const [programs, setPrograms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [kind, setKind] = useState('전체');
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
                className="pg-item"
              >
                <PosterFrame id={program._id} src={ikUrl(program.thumbnailUrl, { w: 800 })} />
                <span className="pg-kind-name">{kindOf(program.title)}</span>
                <span className="pg-title">{glueTitle(program.title)}</span>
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
