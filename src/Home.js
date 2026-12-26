import React, { useState, useEffect, useContext } from 'react';
import { Link } from 'react-router-dom';
import './Home.css';
import AuthContext from './context/AuthContext';
import api from './api';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import Placeholder from '@tiptap/extension-placeholder';
import TextAlign from '@tiptap/extension-text-align';
import { ikUrl, ikRewriteHtml } from './utils/ikUrl';
import HeritageStage from './home/HeritageStage';
import OpenBoard from './home/OpenBoard';
import HomePrograms from './home/HomePrograms';
import HomeSpaces from './home/HomeSpaces';

// 자료의 고리가 누리집 안쪽 길이면 같은 창에서, 바깥 주소면 새 창에서 연다
function Go({ to, className, children }) {
  if (to && /^https?:\/\//i.test(to)) {
    return <a href={to} target="_blank" rel="noopener noreferrer" className={className}>{children}</a>;
  }
  return <Link to={to} className={className}>{children}</Link>;
}

function TiptapToolbar({ editor }) {
  if (!editor) return null;
  return (
    <div className="tiptap-toolbar">
      <button type="button" onClick={() => editor.chain().focus().toggleBold().run()} className={editor.isActive('bold') ? 'active' : ''}><b>B</b></button>
      <button type="button" onClick={() => editor.chain().focus().toggleItalic().run()} className={editor.isActive('italic') ? 'active' : ''}><i>I</i></button>
      <button type="button" onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} className={editor.isActive('heading', { level: 1 }) ? 'active' : ''}>H1</button>
      <button type="button" onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} className={editor.isActive('heading', { level: 2 }) ? 'active' : ''}>H2</button>
      <button type="button" onClick={() => editor.chain().focus().setTextAlign('left').run()} className={editor.isActive({ textAlign: 'left' }) ? 'active' : ''}>좌</button>
      <button type="button" onClick={() => editor.chain().focus().setTextAlign('center').run()} className={editor.isActive({ textAlign: 'center' }) ? 'active' : ''}>가</button>
      <button type="button" onClick={() => editor.chain().focus().setTextAlign('right').run()} className={editor.isActive({ textAlign: 'right' }) ? 'active' : ''}>우</button>
      <button type="button" onClick={() => {
        const url = window.prompt('이미지 주소(URL)를 입력하세요');
        if (url) editor.chain().focus().setImage({ src: url }).run();
      }}>이미지</button>
    </div>
  );
}

function Home() {
  const [about, setAbout] = useState({ title: '', content: '' });
  const { token } = useContext(AuthContext);
  const [popup, setPopup] = useState(null);
  const [showPopup, setShowPopup] = useState(false);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  // 임시: 관리자인 경우 true로 가정
  const isAdmin = true;

  // 카드 메시지/버튼 상태
  const [mainText, setMainText] = useState('DIGITAL CANVAS');
  const [subText, setSubText] = useState('모든 디지털 콘텐츠 작업을 한곳에서');
  const [btn1, setBtn1] = useState('공간 둘러보기');
  const [btn2, setBtn2] = useState('프로그램 보기');
  const [btn1Link, setBtn1Link] = useState('');
  const [btn2Link, setBtn2Link] = useState('');
  const [snsLink, setSnsLink] = useState('https://www.instagram.com/digitalcanvas_knuh/');
  const [editMode, setEditMode] = useState(false);

  // 임시 저장용
  const [editSub, setEditSub] = useState('');
  const [editBtn1, setEditBtn1] = useState('');
  const [editBtn2, setEditBtn2] = useState('');
  const [editBtn1Link, setEditBtn1Link] = useState('');
  const [editBtn2Link, setEditBtn2Link] = useState('');
  const [editSnsLink, setEditSnsLink] = useState('');
  const [editContent, setEditContent] = useState('');

  // 이미지 상태 추가
  const [mainImage, setMainImage] = useState('/images/main.webp');

  // Tiptap 에디터 인스턴스
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        // StarterKit에 포함된 기능 중 heading만 커스텀 설정
        heading: {
          levels: [1, 2],
        },
      }),
      Image,
      Placeholder.configure({ placeholder: '소개글을 입력하세요...' }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
    ],
    content: editContent,
    onUpdate: ({ editor }) => {
      setEditContent(editor.getHTML());
    },
    editorProps: {
      attributes: {
        class: 'edit-input edit-contentarea tiptap-content',
      },
    },
  });

  useEffect(() => {
    // 병렬로 API 호출하여 로딩 시간 단축
    Promise.all([
      fetchAbout(),
      fetchActivePopup()
    ]).catch(error => {
      console.error('Initial data fetch error:', error);
    });
  }, []);

  const fetchActivePopup = async () => {
    try {
      const response = await api.get('/api/popups/active', {
        timeout: 30000 // 30초 타임아웃
      });
      const data = response.data;
      console.log('Loaded popup:', data);
      
      // imageUrl과 imageUrls를 합치기
      if (data && data._id) {
        const allImages = [];
        if (data.imageUrl) {
          allImages.push(data.imageUrl);
        }
        if (data.imageUrls && data.imageUrls.length > 0) {
          allImages.push(...data.imageUrls);
        }
        
        // 합쳐진 이미지 배열을 imageUrls로 설정
        const mergedData = {
          ...data,
          imageUrls: allImages.length > 0 ? allImages : data.imageUrls
        };
        
        console.log('Merged images:', allImages);
        
        const hasClosedToday = localStorage.getItem(`popup_closed_${data._id}`);
        if (!hasClosedToday) {
          setPopup(mergedData);
          setShowPopup(true);
          setCurrentImageIndex(0); // 인덱스 초기화
        }
      }
    } catch (error) {
      // 팝업 로드 실패는 치명적이지 않으므로 조용히 처리
      if (error.code !== 'ECONNABORTED' && !error.message.includes('timeout')) {
        console.error('팝업 로드 실패:', error);
      }
    }
  };

  useEffect(() => {
    // about 데이터가 바뀌면 상태 반영
    if (about) {
      setMainText(about.mainText || 'DIGITAL CANVAS');
      setSubText(about.subText || '모든 디지털 콘텐츠 작업을 한곳에서');
      setBtn1(about.btn1 || '공간 둘러보기');
      setBtn2(about.btn2 || '프로그램 보기');
      setBtn1Link(about.btn1Link || '');
      setBtn2Link(about.btn2Link || '');
      setSnsLink(about.snsLink || 'https://www.instagram.com/digitalcanvas_knuh/');
      setMainImage(about.mainImage || '/images/main.webp');
    }
  }, [about]);

  const fetchAbout = async () => {
    try {
      setIsLoading(true);
      const response = await api.get('/api/abouts', {
        timeout: 30000 // 30초 타임아웃
      });
      setAbout(response.data);
    } catch (error) {
      console.error("About 데이터 로딩 실패:", error);
      // 타임아웃이나 네트워크 오류 시 기본값 설정
      if (error.code === 'ECONNABORTED' || error.message.includes('timeout')) {
        console.warn('서버 응답 시간 초과 - 기본값 사용');
      }
      if (error.response && error.response.status === 404) {
        setAbout({ title: '디지털도화서란?', content: '<p>누구나 자유롭게 창작하고, 디지털로 소통하는 열린 공간입니다.</p>' });
      } else {
        setAbout({ title: '디지털도화서란?', content: '<p>데이터를 불러오는 중 문제가 발생했습니다.</p>' });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleEdit = () => {
    setEditSub(subText);
    setEditBtn1(btn1);
    setEditBtn2(btn2);
    setEditBtn1Link(btn1Link);
    setEditBtn2Link(btn2Link);
    setEditSnsLink(snsLink);
    setEditContent(about.content || '');
    if (editor) {
      editor.commands.setContent(about.content || '');
    }
    setEditMode(true);
  };
  const handleSave = async () => {
    // 서버에 저장
    try {
      const htmlContent = editor ? editor.getHTML() : editContent;
      const payload = {
        ...about,
        mainText, // 새 첫 화면에는 나오지 않는 값. 저장된 것을 그대로 지킨다
        subText: editSub,
        btn1: editBtn1,
        btn2: editBtn2,
        btn1Link: editBtn1Link,
        btn2Link: editBtn2Link,
        snsLink: editSnsLink,
        mainImage,
        content: htmlContent,
      };
      
      const res = await api.put('/api/abouts', payload);

      setAbout(res.data);
      setEditMode(false);
    } catch (e) {
      alert('저장 중 오류 발생');
      console.error(e);
    }
  };
  const handleCancel = () => {
    setEditMode(false);
  };

  const closePopup = (dontShowToday = false) => {
    if (dontShowToday && popup) {
      localStorage.setItem(`popup_closed_${popup._id}`, 'true');
    }
    setShowPopup(false);
  };

  const programLink = btn2Link || '/program';

  return (
    <div className="dh-root">
      {/* 팝업 */}
      {showPopup && popup && (
        <div className="dh-popup-overlay" onClick={() => closePopup(false)}>
          <div className="dh-popup" role="dialog" aria-modal="true" aria-label={popup.title} onClick={(e) => e.stopPropagation()}>
            <div className="dh-popup-head">
              <h2 className="dh-popup-title">{popup.title}</h2>
              <button type="button" className="dh-popup-x" onClick={() => closePopup(false)}>닫기</button>
            </div>

            {/* 여러 그림 넘기기. 넘기는 단추는 그림 위가 아니라 아래에 둔다 */}
            {((popup.imageUrls && popup.imageUrls.length > 0) || popup.imageUrl) && (
              <div className="dh-popup-figure">
                {popup.imageUrls && popup.imageUrls.length > 0 ? (
                  <>
                    <img
                      src={ikUrl(popup.imageUrls[currentImageIndex], { w: 1600 })}
                      alt={`${popup.title} ${currentImageIndex + 1}`}
                      className="dh-popup-image"
                      onError={(e) => {
                        console.error('Image load error:', popup.imageUrls[currentImageIndex]);
                        e.target.style.display = 'none';
                      }}
                    />
                    {popup.imageUrls.length > 1 && (
                      <div className="dh-popup-turn dh-num">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCurrentImageIndex((prev) =>
                              prev === 0 ? popup.imageUrls.length - 1 : prev - 1
                            );
                          }}
                        >
                          이전
                        </button>
                        <span>{currentImageIndex + 1} / {popup.imageUrls.length}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCurrentImageIndex((prev) =>
                              prev === popup.imageUrls.length - 1 ? 0 : prev + 1
                            );
                          }}
                        >
                          다음
                        </button>
                      </div>
                    )}
                  </>
                ) : popup.imageUrl && (
                  <img src={ikUrl(popup.imageUrl, { w: 1600 })} alt={popup.title} className="dh-popup-image" />
                )}
              </div>
            )}

            <div className="dh-popup-message">{popup.message}</div>
            <div className="dh-popup-actions">
              <button type="button" onClick={() => closePopup(true)}>오늘 하루 보지 않기</button>
              <button type="button" className="is-main" onClick={() => closePopup(false)}>닫기</button>
            </div>
          </div>
        </div>
      )}

      {/* 첫 판: 국가유산 미디어아트 전시실(화면 폭 전부) */}
      <HeritageStage sub={subText}>
        <Link to="/reservation" className="is-red">예약하기</Link>
        <Go to={programLink}>{btn2}</Go>
      </HeritageStage>

      <div className="dh-wrap">
        {/* 빈 시간 판: 첫머리가 첫 화면 아래에 걸쳐 보인다 */}
        <OpenBoard />

        <HomePrograms />

        <HomeSpaces moreLabel={btn1} moreLink={btn1Link || '/space'} />

        {/* 디지털도화서란? 자료의 content를 그대로 보인다 */}
        <section className="dh-section dh-about">
          {editMode ? (
            <div className="dh-edit">
              <h2 className="dh-mid">첫 화면 편집</h2>
              <label className="dh-field">
                <span>한 줄 소개</span>
                <input className="edit-input sub" value={editSub} onChange={e => setEditSub(e.target.value)} />
              </label>
              <div className="dh-field-row">
                <label className="dh-field">
                  <span>공간 단추 글</span>
                  <input className="edit-input btn" value={editBtn1} onChange={e => setEditBtn1(e.target.value)} placeholder="공간 둘러보기 텍스트" />
                </label>
                <label className="dh-field">
                  <span>공간 단추 고리</span>
                  <input className="edit-input btn-link" value={editBtn1Link} onChange={e => setEditBtn1Link(e.target.value)} placeholder="공간 둘러보기 링크" />
                </label>
              </div>
              <div className="dh-field-row">
                <label className="dh-field">
                  <span>프로그램 단추 글</span>
                  <input className="edit-input btn" value={editBtn2} onChange={e => setEditBtn2(e.target.value)} placeholder="프로그램 보기 텍스트" />
                </label>
                <label className="dh-field">
                  <span>프로그램 단추 고리</span>
                  <input className="edit-input btn-link" value={editBtn2Link} onChange={e => setEditBtn2Link(e.target.value)} placeholder="프로그램 보기 링크" />
                </label>
              </div>
              <label className="dh-field">
                <span>SNS 고리</span>
                <input className="edit-input btn-link" value={editSnsLink} onChange={e => setEditSnsLink(e.target.value)} placeholder="SNS 링크 (인스타그램 등)" />
              </label>
              <div className="dh-field">
                <span>소개 글</span>
                {editor && (
                  <div className="tiptap-editor-wrap">
                    <TiptapToolbar editor={editor} />
                    <EditorContent editor={editor} />
                  </div>
                )}
              </div>
              <div className="edit-btn-row">
                <button type="button" className="dh-btn is-red" onClick={handleSave}>저장</button>
                <button type="button" className="dh-btn" onClick={handleCancel}>취소</button>
              </div>
            </div>
          ) : (
            <>
              {isLoading ? (
                <p className="dh-state">소개 글을 불러오고 있습니다.</p>
              ) : (
                about.content && (
                  <div
                    className="dh-about-html"
                    dangerouslySetInnerHTML={{ __html: ikRewriteHtml(about.content, { w: 1600 }) }}
                  />
                )
              )}
              {/* 편집 단추: 로그인한 관리자에게만 */}
              {isAdmin && token && (
                <div className="dh-about-edit">
                  <button type="button" className="dh-btn" onClick={handleEdit}>편집</button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

export default Home;
