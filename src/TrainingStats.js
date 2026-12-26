import React, { useEffect, useState } from 'react';
import api from './api';
import { countTraining, firstTrainingMonth } from './lib/trainingCount';

const label = (ym) => `${Number(ym.slice(0, 4))}년 ${Number(ym.slice(5, 7))}월`;

// 실적 화면의 「장비교육 이수자」. 고른 달 · 그해 1월부터 · 처음부터의 등록 건수와 사람 수를 보인다.
function TrainingStats({ year, month }) {
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    let alive = true;
    api
      .get('/api/trained-users')
      .then((res) => {
        if (!alive) return;
        setRows(Array.isArray(res.data) ? res.data : []);
        setStatus('ready');
      })
      .catch(() => alive && setStatus('error'));
    return () => {
      alive = false;
    };
  }, []);

  const to = `${year}-${String(month).padStart(2, '0')}`;
  const jan = `${year}-01`;
  const first = firstTrainingMonth(rows);
  const lines = [
    [`${month}월`, countTraining(rows, to, to)],
    [month === 1 ? `${year}년 1월` : `${year}년 1월 ~ ${month}월`, countTraining(rows, jan, to)],
    [first && first <= to ? `누적(${label(first)}부터)` : '누적', countTraining(rows, '', to)],
  ];

  return (
    <section className="stat-section" aria-labelledby="stat-training">
      <h2 id="stat-training" className="stat-title">장비교육 이수자</h2>
      {status === 'loading' && <p className="pages-state">이수자 자료를 불러오고 있습니다.</p>}
      {status === 'error' && <p className="pages-state">이수자 자료를 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요.</p>}
      {status === 'ready' && (
        <>
          <div className="statistics-table-container">
            <table className="statistics-table">
              <thead>
                <tr>
                  <th>기간</th>
                  <th>3D<wbr />프린터</th>
                  <th>레이저<wbr />각인기</th>
                  <th>등록 합계</th>
                  <th>이수자 수</th>
                </tr>
              </thead>
              <tbody>
                {lines.map(([name, c]) => (
                  <tr key={name}>
                    <td className="week-cell">{name}</td>
                    <td>{c.printer}건</td>
                    <td>{c.laser}건</td>
                    <td>{c.total}건</td>
                    <td className="total-cell">{c.people}명</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="stat-note">한 사람이 두 장비를 모두 이수하면 등록은 두 건, 이수자 수는 한 명입니다.</p>
        </>
      )}
    </section>
  );
}

export default TrainingStats;
