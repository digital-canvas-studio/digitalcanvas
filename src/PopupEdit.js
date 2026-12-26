import React, { useState, useEffect, useContext, useCallback, useMemo, useRef } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import AuthContext from './context/AuthContext';
import api from './api';
import { ikUrl } from './utils/ikUrl';
import ImageUploadButton from './ImageUploadButton';
import SitePopup from './popup/SitePopup';
import { kstDay, startIso, endIso, periodProblem, imagesOf, imageFields } from './popup/popupLib';
import './PopupEdit.css';

// 미리 보기 화면 높이: 붙박인 채로 단추 줄까지 한 화면에 들어오게 창 높이를 따른다
const stageH = () => Math.max(520, Math.min(760, window.innerHeight - 180));
const errorText = (err) => err?.response?.data?.error || err?.message || '서버에 닿지 못했습니다.';

/** 쓰는 대로 바뀌는 미리 보기. 넓은 화면은 줄여서, 휴대폰은 제 크기로 보인다. */
function Preview({ draft }) {
  const boxRef = useRef(null);
  const [boxW, setBoxW] = useState(0);
  const [view, setView] = useState('wide');
  const [h, setH] = useState(stageH);

  useEffect(() => {
    const onResize = () => setH(stageH());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return undefined;
    const measure = () => setBoxW(el.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const narrow = boxW > 0 && boxW < 560; // 좁은 화면에서는 휴대폰 모습만
  const phone = narrow || view === 'phone';
  const frame = useMemo(() => (phone ? { w: 390, h } : { w: 1100, h }), [phone, h]);
  const scale = boxW ? Math.min(1, boxW / frame.w) : 1;
  const empty = !draft.title && !draft.message && !imagesOf(draft).length;

  return (
    <section className="pe-preview" aria-labelledby="pe-preview-title">
      <div className="pe-preview-head">
        <h2 id="pe-preview-title">미리 보기</h2>
        {!narrow && (
          <div className="pe-views" role="group" aria-label="미리 보기 화면 크기">
            <button type="button" aria-pressed={view === 'wide'} onClick={() => setView('wide')}>
              넓은 화면
            </button>
            <button type="button" aria-pressed={view === 'phone'} onClick={() => setView('phone')}>
              휴대폰
            </button>
          </div>
        )}
      </div>
      <div ref={boxRef} className="pe-stage" style={{ height: Math.round(frame.h * scale) }}>
        {boxW > 0 &&
          (empty ? (
            <p className="pe-stage-empty">제목과 메시지를 쓰면 방문자에게 보일 모습이 여기에 나옵니다.</p>
          ) : (
            <div className="pe-stage-fit" style={{ width: frame.w, height: frame.h, transform: `scale(${scale})` }}>
              <SitePopup popup={draft} preview frame={frame} />
            </div>
          ))}
      </div>
    </section>
  );
}

function PopupEdit() {
  const navigate = useNavigate();
  const { id } = useParams();
  const { user } = useContext(AuthContext);
  const [loading, setLoading] = useState(Boolean(id));
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [tried, setTried] = useState(false);
  const [form, setForm] = useState({ title: '', message: '', isActive: true, startDay: '', endDay: '' });
  const [images, setImages] = useState([]);
  const [newUrl, setNewUrl] = useState('');
  const [urlProblem, setUrlProblem] = useState('');

  const fetchPopup = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/api/popups/${id}`);
      setForm({
        title: data.title || '',
        message: data.message || '',
        isActive: data.isActive !== undefined ? data.isActive : true,
        startDay: kstDay(data.startDate),
        endDay: kstDay(data.endDate),
      });
      setImages(imagesOf(data));
      setLoadError('');
    } catch (err) {
      setLoadError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (!user) {
      alert('로그인이 필요합니다.');
      navigate('/login');
      return;
    }
    if (id) fetchPopup();
  }, [id, user, navigate, fetchPopup]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const addImage = (url) => setImages((prev) => (prev.includes(url) ? prev : [...prev, url]));
  const addByUrl = () => {
    const url = newUrl.trim();
    if (!/^https?:\/\/\S+$/.test(url)) {
      setUrlProblem('http 또는 https로 시작하는 그림 주소를 넣어 주세요.');
      return;
    }
    if (images.includes(url)) {
      setUrlProblem('이미 넣은 그림입니다.');
      return;
    }
    addImage(url);
    setNewUrl('');
    setUrlProblem('');
  };
  const moveImage = (i, step) =>
    setImages((prev) => {
      const j = i + step;
      if (j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  const removeImage = (i) => setImages((prev) => prev.filter((_, k) => k !== i));

  const dateProblem = periodProblem(form.startDay, form.endDay);
  const titleProblem = tried && !form.title.trim() ? '제목을 써 주세요.' : '';
  const messageProblem = tried && !form.message.trim() ? '메시지를 써 주세요.' : '';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setTried(true);
    setSaveError('');
    if (!form.title.trim() || !form.message.trim() || dateProblem) {
      setSaveError('위에 붉게 알린 칸을 고친 뒤 다시 저장해 주세요.');
      return;
    }
    const body = {
      title: form.title,
      message: form.message,
      ...imageFields(images),
      isActive: form.isActive,
      startDate: startIso(form.startDay),
      endDate: endIso(form.endDay),
    };
    setSaving(true);
    try {
      if (id) await api.put(`/api/popups/${id}`, body);
      else await api.post('/api/popups', body);
      navigate('/popup/manage');
    } catch (err) {
      setSaveError(`저장하지 못했습니다. ${errorText(err)}`);
      setSaving(false);
    }
  };

  const imageKey = images.join('\n');
  const draft = useMemo(
    () => ({ title: form.title, message: form.message, ...imageFields(imageKey ? imageKey.split('\n') : []) }),
    [form.title, form.message, imageKey]
  );

  const header = (
    <div className="popup-edit-header">
      <h1>{id ? '팝업 고치기' : '새 팝업 만들기'}</h1>
      <Link className="btn btn-secondary" to="/popup/manage">
        목록으로
      </Link>
    </div>
  );

  if (loading || loadError) {
    return (
      <div className="popup-edit-container pages-root">
        {header}
        {loading ? (
          <p className="pe-wait">팝업을 불러오는 중입니다.</p>
        ) : (
          <div className="pe-wait" role="alert">
            <p>팝업을 불러오지 못했습니다. {loadError}</p>
            <button type="button" className="btn btn-secondary" onClick={fetchPopup}>
              다시 불러오기
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="popup-edit-container pages-root">
      {header}

      <div className="pe-cols">
        <form onSubmit={handleSubmit} className="pe-form" noValidate>
          <div className="pe-field">
            <label htmlFor="pe-title">제목</label>
            <input
              type="text"
              id="pe-title"
              name="title"
              value={form.title}
              onChange={handleChange}
              aria-invalid={Boolean(titleProblem)}
              aria-describedby={titleProblem ? 'pe-title-problem' : undefined}
            />
            {titleProblem && (
              <p id="pe-title-problem" className="pe-problem">
                {titleProblem}
              </p>
            )}
          </div>

          <div className="pe-field">
            <label htmlFor="pe-message">메시지</label>
            <textarea
              id="pe-message"
              name="message"
              value={form.message}
              onChange={handleChange}
              rows="12"
              aria-invalid={Boolean(messageProblem)}
              aria-describedby={`pe-message-help${messageProblem ? ' pe-message-problem' : ''}`}
            />
            {messageProblem && (
              <p id="pe-message-problem" className="pe-problem">
                {messageProblem}
              </p>
            )}
            <p id="pe-message-help" className="pe-help">
              「장소: 온지관 207호」처럼 이름과 쌍점으로 시작하는 줄은 표로 보입니다. 「신청: 주소」를 쓰면 신청하기 단추가 생깁니다. 빈 줄을 두면 문단이
              나뉩니다.
            </p>
          </div>

          <fieldset className="pe-field pe-images">
            <legend>그림</legend>
            {images.length > 0 ? (
              <ol className="pe-image-list">
                {images.map((url, i) => (
                  <li key={url}>
                    <div className="pe-image-thumb">
                      <img src={ikUrl(url, { w: 400 })} alt="" />
                    </div>
                    <div className="pe-image-info">
                      <p className="pe-image-order dh-num">
                        {i + 1}번째{i === 0 && <strong> 대표 그림</strong>}
                      </p>
                      <p className="pe-image-url">{url.replace(/^https?:\/\//, '')}</p>
                      <div className="pe-image-acts">
                        <button type="button" onClick={() => moveImage(i, -1)} disabled={i === 0} aria-label={`${i + 1}번째 그림을 앞으로`}>
                          앞으로
                        </button>
                        <button
                          type="button"
                          onClick={() => moveImage(i, 1)}
                          disabled={i === images.length - 1}
                          aria-label={`${i + 1}번째 그림을 뒤로`}
                        >
                          뒤로
                        </button>
                        <button type="button" className="is-danger" onClick={() => removeImage(i)} aria-label={`${i + 1}번째 그림 빼기`}>
                          빼기
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="pe-help pe-image-none">그림 없이 글만 보이는 팝업입니다.</p>
            )}
            <div className="pe-image-add">
              <ImageUploadButton className="btn btn-secondary" onUploaded={addImage} />
              <div className="pe-image-url-add">
                <label htmlFor="pe-new-url">그림 주소</label>
                <div className="pe-image-url-row">
                  <input
                    type="url"
                    id="pe-new-url"
                    value={newUrl}
                    onChange={(e) => {
                      setNewUrl(e.target.value);
                      setUrlProblem('');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addByUrl();
                      }
                    }}
                    aria-describedby={urlProblem ? 'pe-url-problem' : undefined}
                  />
                  <button type="button" className="btn btn-secondary" onClick={addByUrl}>
                    주소로 넣기
                  </button>
                </div>
                {urlProblem && (
                  <p id="pe-url-problem" className="pe-problem">
                    {urlProblem}
                  </p>
                )}
              </div>
            </div>
            <p className="pe-help">첫 그림이 대표 그림입니다. 여러 장이면 방문자가 넘겨 봅니다. 그림은 잘리지 않고 통째로 보입니다.</p>
          </fieldset>

          <fieldset className="pe-field">
            <legend>보이는 기간</legend>
            <div className="pe-dates">
              <div>
                <label htmlFor="pe-start">시작일</label>
                <input type="date" id="pe-start" name="startDay" value={form.startDay} onChange={handleChange} aria-describedby="pe-date-note" />
              </div>
              <div>
                <label htmlFor="pe-end">종료일</label>
                <input type="date" id="pe-end" name="endDay" value={form.endDay} onChange={handleChange} aria-describedby="pe-date-note" />
              </div>
            </div>
            <p id="pe-date-note" className={dateProblem ? 'pe-problem' : 'pe-help'} role={dateProblem ? 'alert' : undefined}>
              {dateProblem ||
                (form.startDay ? '시작일 0시부터 종료일 밤 12시까지 보입니다.' : '끌 때까지 계속 보입니다.')}
            </p>
          </fieldset>

          <div className="pe-field">
            <label className="pe-check">
              <input type="checkbox" name="isActive" checked={form.isActive} onChange={handleChange} />
              <span>누리집에 보이기</span>
            </label>
            <p className="pe-help">끄면 기간 안이어도 보이지 않습니다. 켜진 팝업이 여럿이면 가장 나중에 만든 것 하나만 보입니다.</p>
          </div>

          <div className="pe-actions">
            {saveError && (
              <p className="pe-problem pe-save-problem" role="alert">
                {saveError}
              </p>
            )}
            <button type="submit" className="btn" disabled={saving}>
              {saving ? '저장하는 중' : '저장하기'}
            </button>
            <Link className="btn btn-secondary" to="/popup/manage">
              취소
            </Link>
          </div>
        </form>

        <Preview draft={draft} />
      </div>
    </div>
  );
}

export default PopupEdit;
