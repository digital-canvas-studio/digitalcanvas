import React, { useState } from 'react';
import './PosterFrame.css';

const CELL = 4 / 5; // 모든 칸의 가로 : 세로
const WIDE = 1.1; // 이보다 가로로 긴 그림(사진 · 가로 그림)만 칸에 맞춰 자른다

// 가운데를 자르면 볼 것이 빠지는 가로 그림: 글 번호 → 남길 자리
const FOCUS = {
  '6b2f450d1f4aac0444b5f7de': '80%', // 연표를 붙이는 사람
  '6b2f450c1f4aac0444b5f7d5': '62%', // 나란히 앉은 세 사람
  '690857da9a0ecd14d7689edd': '56%', // 1분의 공감 포스터
  '690858a39a0ecd14d7689ee3': '45%', // 나의 리듬, 나의 장면
  '695b737380370326be386fb8': '46%', // 레이저각인기
};

/**
 * 목록의 그림 한 칸. 그림 비율이 저마다 달라도 칸은 모두 4:5로 같다.
 * - 포스터는 자르지 않는다. 비율이 조금 달라 남는 가장자리는 그 포스터의 맨 끝 색을 이어서 채운다.
 * - 가로로 긴 그림은 칸을 꽉 채우고, 전체는 상세 화면에서 보인다.
 */
function PosterFrame({ id, src }) {
  const [ratio, setRatio] = useState(0);
  const cover = ratio > WIDE;
  const gap = !ratio || cover ? 0 : (1 - Math.min(ratio / CELL, CELL / ratio)) * 50; // 한쪽 틈(%)
  const upright = ratio < CELL; // 틈이 양옆에 생기는가, 위아래에 생기는가
  const edge = (end) =>
    upright
      ? { [end ? 'right' : 'left']: 0, top: 0, bottom: 0, width: `calc(${gap}% + 1px)`, backgroundSize: '20000% 100%', backgroundPosition: `${end ? 100 : 0}% 0` }
      : { [end ? 'bottom' : 'top']: 0, left: 0, right: 0, height: `calc(${gap}% + 1px)`, backgroundSize: '100% 20000%', backgroundPosition: `0 ${end ? 100 : 0}%` };

  return (
    <span className="pf">
      {gap > 0.1 &&
        [0, 1].map((end) => (
          <span key={end} className="pf-edge" style={{ ...edge(end), backgroundImage: `url("${src}")` }} />
        ))}
      {src ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          className={cover ? 'is-cover' : undefined}
          style={cover ? { objectPosition: `${FOCUS[id] || '50%'} 50%` } : undefined}
          onLoad={(e) => setRatio(e.target.naturalWidth / e.target.naturalHeight || 0)}
        />
      ) : null}
    </span>
  );
}

export default PosterFrame;
