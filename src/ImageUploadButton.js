import React, { useRef, useState } from 'react';
import { uploadImage } from './utils/imageUpload';

/**
 * 「파일에서 올리기」 버튼(2026-12-21) — 그림을 홈페이지 DB에 올리고 주소를 onUploaded 로 넘긴다.
 * 관리자로 로그인해 있어야 올라간다.
 */
function ImageUploadButton({ onUploaded, label = '파일에서 올리기', className = 'image-url-submit-btn' }) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);

  const handleChange = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = ''; // 같은 파일을 다시 고를 수 있게
    if (!file) return;
    setBusy(true);
    try {
      const url = await uploadImage(file);
      onUploaded(url);
    } catch (err) {
      console.error('그림 올리기 실패', err);
      const msg = (err.response && err.response.data && err.response.data.error) || err.message || '그림을 올리지 못했습니다.';
      alert(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" className={className} onClick={() => inputRef.current && inputRef.current.click()} disabled={busy}>
        {busy ? '올리는 중…' : label}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={handleChange}
        style={{ display: 'none' }}
      />
    </>
  );
}

export default ImageUploadButton;
