import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import './pages/pages.css';
import './Space.css';
import api from './api';
import { ikUrl } from './utils/ikUrl';
import { SPACE_ORDER, SPACE_TEXT, SPACE_FOCUS } from './pages/spaceFacts';

// 정해 둔 차례대로, 목록에 없는 이름은 뒤에 붙인다
const rank = (title) => {
  const i = SPACE_ORDER.indexOf(title);
  return i < 0 ? SPACE_ORDER.length : i;
};

function Space() {
  const [spaces, setSpaces] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchSpaces = async () => {
      try {
        const response = await api.get('/api/spaces');
        setSpaces(response.data);
      } catch (err) {
        console.error("Error fetching spaces:", err);
        setError(err);
      } finally {
        setLoading(false);
      }
    };

    fetchSpaces();
  }, []);

  if (loading) return <div className="page-container pages-root"><p className="pages-state">공간을 불러오고 있습니다.</p></div>;
  if (error) return <div className="page-container pages-root"><p className="pages-state">공간을 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요.</p></div>;

  const sorted = [...spaces].sort((a, b) => rank(a.title) - rank(b.title));

  return (
    <div className="page-container pages-root">
      <div className="page-header">
        <h1>공간 소개</h1>
        <Link to="/reservation" className="btn">공간 · 장비 예약하기</Link>
      </div>
      <ul className="sp-list">
        {sorted.map(space => (
          <li key={space._id}>
            <Link to={`/space/${space._id}`} className="sp-item">
              <span className="sp-words">
                <span className="sp-name">{space.title}</span>
                {SPACE_TEXT[space.title] && <span className="sp-text">{SPACE_TEXT[space.title]}</span>}
                <span className="sp-more">자세히 보기</span>
              </span>
              {/* 사진은 크게, 다섯 장 모두 같은 크기로. 위에 글자를 얹지 않는다 */}
              <span className="sp-photo">
                <img src={ikUrl(space.thumbnailUrl, { w: 1600 })} alt={`${space.title} 사진`} loading="lazy" style={{ objectPosition: SPACE_FOCUS[space.title] }} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default Space;
