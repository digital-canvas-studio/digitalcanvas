import React from 'react';
import { GLYPHS } from './nameGlyphs';

// 직접 그린 이름 글자 하나. 칸(붉은 줄)은 바깥에서 긋는다.
export function NameGlyph({ index }) {
  const g = GLYPHS[index];
  return (
    <svg className="dh-glyph" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      {(g.strokes || []).map((d) => (
        <path key={d} d={d} fill="none" stroke="currentColor" strokeWidth={g.w} strokeLinecap="butt" strokeLinejoin="miter" />
      ))}
      {(g.fills || []).map((d) => (
        <path key={d} d={d} fill="currentColor" />
      ))}
    </svg>
  );
}

export const NAME_COUNT = GLYPHS.length;
