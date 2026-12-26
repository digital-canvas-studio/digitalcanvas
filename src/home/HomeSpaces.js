import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import { ikUrl } from '../utils/ikUrl';
import { SPACE_FOCUS } from '../pages/spaceFacts';

// 풀이 글은 자료에 있는 말만 쓴다
const SPACES = [
  { title: '이메리얼룸01', text: '상상(Imagine)이 현실(Real)이 되는 공간' },
  { title: '이메리얼룸02', text: '상상(Imagine)이 현실(Real)이 되는 공간' },
  { title: '창작방앗간', text: '창의성과 아이디어가 모여 작품이 흐르는 공간' },
  { title: '공존', text: '다양한 분야의 사람들이 모여 서로 공존하는 공간' },
  { title: '메이커스페이스', text: '3D프린터와 레이저각인기를 쓰는 공간' },
];

function HomeSpaces({ moreLabel, moreLink }) {
  const [found, setFound] = useState({});
  const [active, setActive] = useState(0);

  useEffect(() => {
    let alive = true;
    api
      .get('/api/spaces', { timeout: 30000 })
      .then((res) => {
        if (!alive || !Array.isArray(res.data)) return;
        const map = {};
        res.data.forEach((s) => {
          map[s.title] = s;
        });
        setFound(map);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const items = SPACES.map((s) => ({ ...s, ...(found[s.title] || {}), text: s.text }));
  const to = (s) => (s._id ? `/space/${s._id}` : '/space');
  const now = items[active];

  return (
    <section className="dh-section dh-spaces" aria-labelledby="dh-spaces-title">
      <header className="dh-section-head">
        <h2 id="dh-spaces-title" className="dh-mid">공간</h2>
        <Link to={moreLink || '/space'} className="dh-more">{moreLabel || '공간 둘러보기'}</Link>
      </header>

      {/* 넓은 화면: 이름 목록이 크게, 가리키거나 누른 이름의 사진이 옆에 바뀐다 */}
      <div className="dh-spaces-wide">
        <ul className="dh-spaces-list">
          {items.map((s, i) => (
            <li key={s.title} className={i === active ? 'is-active' : ''}>
              <Link
                to={to(s)}
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onClick={(e) => {
                  // 손가락으로 누르면 먼저 사진이 바뀌고, 한 번 더 누르면 그 공간 쪽으로 간다
                  if (i !== active) {
                    e.preventDefault();
                    setActive(i);
                  }
                }}
              >
                <span className="dh-spaces-name">{s.title}</span>
                <span className="dh-spaces-text">{s.text}</span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="dh-spaces-photo">
          {now.thumbnailUrl ? <img key={now.title} src={ikUrl(now.thumbnailUrl, { w: 1600 })} alt={`${now.title} 사진`} style={{ objectPosition: SPACE_FOCUS[now.title] }} /> : null}
        </div>
      </div>

      {/* 휴대폰: 사진과 이름을 차례로 */}
      <ul className="dh-spaces-stack">
        {items.map((s) => (
          <li key={s.title}>
            <Link to={to(s)}>
              <span className="dh-spaces-photo">
                {s.thumbnailUrl ? <img src={ikUrl(s.thumbnailUrl, { w: 800 })} alt="" loading="lazy" style={{ objectPosition: SPACE_FOCUS[s.title] }} /> : null}
              </span>
              <span className="dh-spaces-name">{s.title}</span>
              <span className="dh-spaces-text">{s.text}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default HomeSpaces;
