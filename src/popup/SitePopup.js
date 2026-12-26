import React, { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { imagesOf, readMessage, splitLinks } from './popupLib';
import { ikUrl } from '../utils/ikUrl';
import './SitePopup.css';

/*
 * 방문자가 보는 팝업 한 장.
 *   <SitePopup popup={popup} onClose={(hideToday) => …} />   창으로 뜬다
 *   <SitePopup popup={draft} preview />                      그 자리에 그려진다(편집 화면)
 *   <SitePopup popup={draft} preview frame={{ w: 390, h: 700 }} />  정한 크기의 화면에 뜬 모습
 * 포스터는 자르지 않는다. 첫 그림의 비율을 재서 창 크기를 거기에 맞춘다.
 */

const EDGE = 3; // 위쪽 붉은 줄
const TURN_H = 60; // 그림 넘기기 줄
const WAIT_MS = 4000; // 그림이 이보다 늦으면 글부터 보인다
const clamp = (lo, v, hi) => Math.max(lo, Math.min(v, hi));

/** 화면 크기(W×H)와 첫 그림 비율로 창의 짜임을 정한다. */
export const layoutOf = ({ W, H, ar, many }) => {
  const m = W < 700 ? 12 : 24;
  const maxH = Math.max(240, H - m * 2);
  if (!ar) return { mode: 'text', panelW: Math.min(600, W - m * 2), maxH };
  const turn = many ? TURN_H : 0;
  if (ar < 1.05 && W >= 900) {
    // 세로 포스터: 왼쪽에 포스터, 오른쪽에 글
    const textW = Math.round(clamp(360, W * 0.32, 460));
    const h = Math.floor(Math.min(maxH - EDGE, 860, (W - m * 2 - textW) / ar + turn));
    const imgH = h - turn;
    const imgW = Math.round(imgH * ar);
    return { mode: 'side', panelW: imgW + textW, panelH: h + EDGE, imgW, textW, maxH };
  }
  if (ar >= 1.05 && W >= 700) {
    // 가로 그림: 위에 그림(늘 보임), 아래 글. 그림이 화면 높이의 0.42를 넘지 않게 창 폭을 줄인다
    const panelW = Math.round(clamp(Math.min(480, W - m * 2), H * 0.42 * ar, Math.min(720, W - m * 2)));
    return { mode: 'stack', pinned: true, panelW, maxH };
  }
  return { mode: 'stack', pinned: false, panelW: Math.min(560, W - m * 2), maxH };
};

const Line = ({ text }) =>
  splitLinks(text).map((part, i) =>
    part.url ? (
      <a key={i} href={part.url} target="_blank" rel="noopener noreferrer">
        {part.text}
      </a>
    ) : (
      <React.Fragment key={i}>{part.text}</React.Fragment>
    )
  );

function SitePopup({ popup, onClose, preview = false, frame = null }) {
  const titleId = useId();
  const rootRef = useRef(null);
  const panelRef = useRef(null);
  const touchX = useRef(null);
  const [size, setSize] = useState(() =>
    frame ? { W: frame.w, H: frame.h } : { W: preview ? 0 : window.innerWidth, H: preview ? 700 : window.innerHeight }
  );
  const [ratios, setRatios] = useState({}); // 주소 → 가로/세로, 못 뜬 그림은 0
  const [late, setLate] = useState(false);
  const [index, setIndex] = useState(0);

  const title = popup?.title || '';
  const message = popup?.message || '';
  const imageKey = imagesOf(popup || {}).join('\n');
  const urls = useMemo(() => (imageKey ? imageKey.split('\n') : []), [imageKey]);
  const { blocks, apply } = useMemo(() => readMessage(message), [message]);

  // 그림 비율 재기
  useEffect(() => {
    let alive = true;
    const loaders = urls
      .filter((u) => ratios[u] === undefined)
      .map((u) => {
        const img = new Image();
        const done = (ar) => alive && setRatios((prev) => ({ ...prev, [u]: ar }));
        img.onload = () => done(img.naturalHeight ? img.naturalWidth / img.naturalHeight : 0);
        img.onerror = () => done(0);
        img.src = ikUrl(u, { w: 1600 });
        return img;
      });
    return () => {
      alive = false;
      loaders.forEach((img) => {
        img.onload = null;
        img.onerror = null;
      });
    };
    // ratios는 일부러 뺀다: 새 주소가 생길 때만 다시 잰다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urls]);

  useEffect(() => {
    setLate(false);
    const t = setTimeout(() => setLate(true), WAIT_MS);
    return () => clearTimeout(t);
  }, [imageKey]);

  const good = urls.filter((u) => ratios[u] !== 0); // 뜬 그림 + 아직 재는 그림
  const firstAr = good.length ? ratios[good[0]] : 0;
  const waiting = good.length > 0 && firstAr === undefined && !late;
  const shown = firstAr ? good.filter((u) => ratios[u]) : [];
  const many = shown.length > 1;
  const at = shown.length ? Math.min(index, shown.length - 1) : 0;

  const turn = useCallback(
    (step) => {
      if (shown.length > 1) setIndex((i) => (Math.min(i, shown.length - 1) + step + shown.length) % shown.length);
    },
    [shown.length]
  );

  // 화면 크기
  useLayoutEffect(() => {
    if (frame) {
      setSize({ W: frame.w, H: frame.h });
      return undefined;
    }
    if (preview) {
      const el = rootRef.current;
      if (!el) return undefined;
      const measure = () => setSize({ W: Math.round(el.clientWidth), H: 700 });
      measure();
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    const measure = () => setSize({ W: window.innerWidth, H: window.innerHeight });
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [preview, frame?.w, frame?.h]); // eslint-disable-line react-hooks/exhaustive-deps

  // 창의 기본: 초점 · 자판 · 뒤 화면 멈춤
  // 그림이 실려 넘기기가 바뀌어도 이 묶음이 다시 돌지 않게(다시 돌면 초점이 창 밖으로 돌아간다) 최신 값만 건넨다
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const turnRef = useRef(turn);
  turnRef.current = turn;
  useEffect(() => {
    if (preview) return undefined;
    const before = document.activeElement;
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      const panel = panelRef.current;
      if (e.key === 'Escape') {
        e.preventDefault();
        closeRef.current?.(false);
      } else if (e.key === 'ArrowLeft') turnRef.current(-1);
      else if (e.key === 'ArrowRight') turnRef.current(1);
      else if (e.key === 'Tab' && panel) {
        const stops = [...panel.querySelectorAll('a[href], button:not([disabled]), [tabindex="0"]')];
        if (!stops.length) return;
        const first = stops[0];
        const last = stops[stops.length - 1];
        const here = document.activeElement;
        if (!panel.contains(here) || here === panel) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        } else if (e.shiftKey && here === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && here === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      if (before && typeof before.focus === 'function') before.focus();
    };
  }, [preview]);

  const open = !waiting && size.W > 0;
  useEffect(() => {
    if (!preview && open) panelRef.current?.focus();
  }, [preview, open]);

  if (!popup) return null;

  const L = layoutOf({ W: size.W || 320, H: size.H, ar: firstAr || 0, many });
  const brief =
    L.mode === 'text' && blocks.length === 1 && blocks[0].type === 'text' && blocks[0].lines.length <= 2 && message.length <= 80;

  const figure = shown.length > 0 && (
    <div className="pp-figure" style={L.mode === 'side' ? { width: L.imgW } : undefined}>
      <div
        className="pp-frame"
        style={{ aspectRatio: String(firstAr) }}
        onTouchStart={(e) => {
          touchX.current = e.touches[0].clientX;
        }}
        onTouchEnd={(e) => {
          if (touchX.current === null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          touchX.current = null;
          if (Math.abs(dx) > 40) turn(dx < 0 ? 1 : -1);
        }}
      >
        <img
          key={shown[at]}
          src={ikUrl(shown[at], { w: 1600 })}
          alt={many ? `${title} 그림 ${at + 1}` : title}
          draggable="false"
          onError={() => setRatios((prev) => ({ ...prev, [shown[at]]: 0 }))}
        />
      </div>
      {many && (
        <div className="pp-turn">
          <button type="button" onClick={() => turn(-1)}>
            이전 그림
          </button>
          <span className="pp-count dh-num" aria-live="polite">
            {at + 1} / {shown.length}
          </span>
          <button type="button" onClick={() => turn(1)}>
            다음 그림
          </button>
        </div>
      )}
    </div>
  );

  const heading = (
    <h2 id={titleId} className="pp-title">
      {title}
    </h2>
  );

  const body = blocks.map((b, i) =>
    b.type === 'rows' ? (
      <dl key={i} className="pp-rows">
        {b.rows.map((r, j) => (
          <React.Fragment key={j}>
            <dt>{r.label}</dt>
            <dd>
              <Line text={r.value} />
            </dd>
          </React.Fragment>
        ))}
      </dl>
    ) : (
      <p key={i} className="pp-text">
        {b.lines.map((line, j) => (
          <React.Fragment key={j}>
            {j > 0 && <br />}
            <Line text={line} />
          </React.Fragment>
        ))}
      </p>
    )
  );

  const headPinned = L.mode !== 'stack';

  const panel = (
    <div
      ref={panelRef}
      className={`pp-panel is-${L.mode}${L.pinned ? ' is-pinned' : ''}${brief ? ' is-brief' : ''}${open ? ' is-open' : ''}`}
      style={{ width: L.panelW, height: L.panelH, maxHeight: L.maxH }}
      role={preview ? 'group' : 'dialog'}
      aria-modal={preview ? undefined : 'true'}
      aria-labelledby={titleId}
      tabIndex={-1}
    >
      <span className="pp-line" aria-hidden="true" />
      <div className="pp-sheet">
        {L.mode === 'side' && figure}
        <div className="pp-main">
          {L.mode === 'stack' && L.pinned && figure}
          {headPinned && <div className="pp-head">{heading}</div>}
          <div className="pp-scroll" tabIndex={0}>
            {L.mode === 'stack' && !L.pinned && figure}
            {!headPinned && heading}
            <div className="pp-body">{body}</div>
          </div>
          <div className="pp-foot">
            {apply && (
              <a className="pp-apply" href={apply} target="_blank" rel="noopener noreferrer">
                신청하기<span className="pp-sr"> (새 창)</span>
              </a>
            )}
            <div className="pp-foot-row">
              <button type="button" className="pp-hide" onClick={() => onClose?.(true)}>
                오늘 하루 보지 않기
              </button>
              <button type="button" className="pp-close" onClick={() => onClose?.(false)}>
                닫기
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (preview) {
    return (
      <div
        ref={rootRef}
        className="pp-root pp-preview"
        style={frame ? { width: frame.w, height: frame.h } : { height: size.H }}
      >
        {panel}
      </div>
    );
  }
  return (
    <div
      ref={rootRef}
      className="pp-root pp-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.(false);
      }}
    >
      {panel}
    </div>
  );
}

export default SitePopup;
