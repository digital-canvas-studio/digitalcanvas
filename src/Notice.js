import React, { useState, useEffect, useContext } from 'react';
import { Link } from 'react-router-dom';
import './pages/pages.css';
import './Notice.css';
import AuthContext from './context/AuthContext';
import api from './api';

// 가장 새 공지의 미리보기: 첫 소제목 앞까지의 인사 문단만 뽑는다
function leadText(html = '', max = 300) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const out = [];
  for (const el of doc.body.children) {
    const text = el.textContent.replace(/\s+/g, ' ').trim();
    if (/^H[1-6]$/.test(el.tagName)) {
      if (out.length) break;
    } else if (text) out.push(text);
  }
  const text = out.join(' ');
  return text.length > max ? `${text.slice(0, max).trim()}…` : text;
}

const day = (iso) => new Date(iso).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' });

function Notice() {
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lead, setLead] = useState('');
  const { token } = useContext(AuthContext);

  useEffect(() => {
    const fetchNotices = async () => {
      try {
        const response = await api.get('/api/notices');
        setNotices(response.data);
      } catch (error) {
        console.error("공지사항 목록을 불러오는 중 오류 발생:", error);
        setError(error);
      } finally {
        setLoading(false);
      }
    };
    fetchNotices();
  }, []);

  // 가장 새 공지는 앞부분을 함께 보인다(글이 한 건이어도 무슨 글인지 읽히게)
  const firstId = notices.length > 0 ? notices[0]._id : null;
  useEffect(() => {
    if (!firstId) return undefined;
    let alive = true;
    api
      .get(`/api/notices/${firstId}`)
      .then((res) => alive && setLead(leadText(res.data && res.data.content)))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [firstId]);

  if (loading) return <div className="page-container pages-root"><p className="pages-state">공지사항을 불러오고 있습니다.</p></div>;
  if (error) return <div className="page-container pages-root"><p className="pages-state">공지사항을 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요.</p></div>;

  return (
    <div className="page-container pages-root">
      <div className="page-header">
      <h1>공지사항</h1>
        {token && (
          <Link to="/notice/new" className="btn">글 등록</Link>
        )}
      </div>
      <div className="notice-list">
        {notices.length > 0 ? (
          notices.map((notice, i) => (
            <div key={notice._id} className={i === 0 ? 'notice-item is-first' : 'notice-item'}>
              <Link to={`/notice/${notice._id}`} className="notice-item-link">
                <span className="notice-date dh-num">{day(notice.createdAt)}</span>
                <span className="notice-words">
                  <span className="notice-title">
                    {notice.title}
                    {notice.status === 'draft' && (
                      <span className="pages-draft-mark">초안</span>
                    )}
                  </span>
                  {i === 0 && lead && <span className="notice-lead">{lead}</span>}
                  {i === 0 && <span className="notice-more">전체 읽기</span>}
                </span>
              </Link>
            </div>
          ))
        ) : (
          !loading && <p className="pages-state">등록된 공지사항이 없습니다.</p>
        )}
      </div>
    </div>
  );
}

export default Notice;
