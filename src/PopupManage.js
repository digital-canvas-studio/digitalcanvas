import React, { useState, useEffect, useContext, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import AuthContext from './context/AuthContext';
import api from './api';
import { ikUrl } from './utils/ikUrl';
import PosterFrame from './pages/PosterFrame';
import SitePopup from './popup/SitePopup';
import { withStates, STATE_LABEL, kstDay, periodProblem, imagesOf, fullBody } from './popup/popupLib';
import './PopupManage.css';

const dayText = (day) => {
  const [y, m, d] = day.split('-').map(Number);
  return `${y}년 ${m}월 ${d}일`;
};
const periodText = (p) => {
  const s = kstDay(p.startDate);
  const e = kstDay(p.endDate);
  if (!s && !e) return '끌 때까지 계속 보입니다.';
  if (s && e) return `${dayText(s)}부터 ${dayText(e)}까지`;
  return s ? `${dayText(s)}부터` : `${dayText(e)}까지`;
};
const reasonOf = (p) => {
  if (p.state === 'wrong') return periodProblem(kstDay(p.startDate), kstDay(p.endDate));
  if (p.state === 'behind') return '더 나중에 만든 팝업이 먼저 보입니다.';
  return '';
};
const errorText = (err) => err?.response?.data?.error || err?.message || '서버에 닿지 못했습니다.';

// 관리자가 알고 싶은 차례
const GROUPS = [
  { key: 'now', title: '지금 누리집에 뜨는 팝업', states: ['on'], empty: '지금 누리집에 뜨는 팝업이 없습니다.' },
  { key: 'check', title: '날짜를 확인해 주세요', states: ['wrong'] },
  { key: 'next', title: '기다리는 팝업', states: ['soon', 'behind'] },
  { key: 'past', title: '끝났거나 꺼 둔 팝업', states: ['over', 'off'] },
];

function PopupManage() {
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);
  const [popups, setPopups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [previewing, setPreviewing] = useState(null);

  const fetchPopups = useCallback(async () => {
    try {
      const response = await api.get('/api/popups');
      setPopups(Array.isArray(response.data) ? response.data : []);
      setError('');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) {
      alert('로그인이 필요합니다.');
      navigate('/login');
      return;
    }
    fetchPopups();
  }, [user, navigate, fetchPopups]);

  const handleDelete = async (p) => {
    if (!window.confirm(`「${p.title}」 팝업을 지웁니다. 되돌릴 수 없습니다.`)) return;
    setBusyId(p._id);
    setNotice('');
    try {
      await api.delete(`/api/popups/${p._id}`);
      await fetchPopups();
    } catch (err) {
      setNotice(`지우지 못했습니다. ${errorText(err)}`);
    } finally {
      setBusyId(null);
    }
  };

  // 서버의 고치기는 안 보낸 날짜 · 그림을 지우므로 모두 보낸다
  const toggleActive = async (p) => {
    setBusyId(p._id);
    setNotice('');
    try {
      await api.put(`/api/popups/${p._id}`, fullBody(p, { isActive: !p.isActive }));
      await fetchPopups();
    } catch (err) {
      setNotice(`${p.isActive ? '끄지' : '켜지'} 못했습니다. ${errorText(err)}`);
    } finally {
      setBusyId(null);
    }
  };

  const list = withStates(popups);

  const row = (p, big) => {
    const thumb = imagesOf(p)[0];
    const reason = reasonOf(p);
    const busy = busyId === p._id;
    return (
      <li key={p._id} className={`pm-row is-${p.state}${big ? ' is-big' : ''}`}>
        <div className="pm-thumb">
          {thumb ? <PosterFrame src={ikUrl(thumb, { w: 400 })} /> : <span className="pm-thumb-none">그림 없음</span>}
        </div>
        <div className="pm-info">
          <h3 className="pm-title">{p.title}</h3>
          <p className="pm-state">
            <span className="pm-mark" aria-hidden="true" />
            {STATE_LABEL[p.state]}
          </p>
          {reason && <p className="pm-reason">{reason}</p>}
          <p className="pm-period dh-num">{periodText(p)}</p>
        </div>
        <div className="pm-actions">
          <button type="button" className="btn btn-secondary pm-toggle" disabled={busy} onClick={() => toggleActive(p)}>
            {busy ? '바꾸는 중' : p.isActive ? '끄기' : '켜기'}
          </button>
          <button type="button" className="pm-act" onClick={() => setPreviewing(p)}>
            미리 보기
          </button>
          <Link className="pm-act" to={`/popup/edit/${p._id}`}>
            고치기
          </Link>
          <button type="button" className="pm-act is-danger" disabled={busy} onClick={() => handleDelete(p)}>
            지우기
          </button>
        </div>
      </li>
    );
  };

  return (
    <div className="popup-manage-container pages-root">
      <div className="popup-manage-header">
        <h1>팝업 관리</h1>
        <Link className="btn" to="/popup/new">
          새 팝업 만들기
        </Link>
      </div>

      {notice && (
        <p className="pm-notice" role="alert">
          {notice}
        </p>
      )}

      {loading ? (
        <p className="pm-wait">팝업을 불러오는 중입니다.</p>
      ) : error ? (
        <div className="pm-wait" role="alert">
          <p>팝업을 불러오지 못했습니다. {error}</p>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setLoading(true);
              fetchPopups();
            }}
          >
            다시 불러오기
          </button>
        </div>
      ) : list.length === 0 ? (
        <p className="pm-wait">아직 만든 팝업이 없습니다. 「새 팝업 만들기」로 첫 팝업을 만들어 보세요.</p>
      ) : (
        GROUPS.map((g) => {
          const items = list.filter((p) => g.states.includes(p.state));
          if (!items.length && !g.empty) return null;
          return (
            <section key={g.key} className={`pm-group is-${g.key}`} aria-labelledby={`pm-${g.key}`}>
              <h2 id={`pm-${g.key}`} className="pm-group-title">
                {g.title}
                {g.key !== 'now' && <span className="pm-group-count dh-num">{items.length}</span>}
              </h2>
              {items.length ? (
                <ul className="pm-list">{items.map((p) => row(p, g.key === 'now'))}</ul>
              ) : (
                <p className="pm-none">{g.empty}</p>
              )}
            </section>
          );
        })
      )}

      {previewing && <SitePopup popup={previewing} onClose={() => setPreviewing(null)} />}
    </div>
  );
}

export default PopupManage;
