import React, { useEffect, useState } from 'react';
import './Footer.css';
import api from './api';

const INSTAGRAM = 'https://www.instagram.com/knuh.ditdo';

// 아래 정보(모든 쪽 공통)
function Footer() {
  const [sns, setSns] = useState(INSTAGRAM);

  useEffect(() => {
    let alive = true;
    api
      .get('/api/abouts', { timeout: 30000 })
      .then((res) => {
        if (alive && res.data && res.data.snsLink) setSns(res.data.snsLink);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  return (
    <footer className="dh-footer">
      <div className="dh-wrap">
        <div className="dh-footer-in">
          <p className="dh-footer-name">한국전통문화대학교<br />디지털도화서</p>
          <dl className="dh-footer-facts dh-num">
            <div>
              <dt>주소</dt>
              <dd>충청남도 부여군 규암면 백제문로 367-2 온지관 207호</dd>
            </div>
            <div>
              <dt>전화</dt>
              <dd><a href="tel:041-830-7189">041-830-7189</a></dd>
            </div>
            <div>
              <dt>운영</dt>
              <dd>평일 10:00-17:00 (주말 및 공휴일 휴무)</dd>
            </div>
            <div>
              <dt>소식</dt>
              <dd><a href={sns} target="_blank" rel="noopener noreferrer">인스타그램</a></dd>
            </div>
          </dl>
          <p className="dh-footer-source">국가유산 그림 출처: 국가유산청 3D 자료(경주 불국사 다보탑 · 창덕궁 인정전 · 창덕궁 부용정, 공공누리 제1유형 / 두루미)</p>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
