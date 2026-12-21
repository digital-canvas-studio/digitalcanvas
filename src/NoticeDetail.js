import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import './PostDetail.css'; // 기존 CSS 재활용
import api from './api';
import { ikRewriteHtml } from './utils/ikUrl';

function NoticeDetail() {
  const [notice, setNotice] = useState(null);
  const { id } = useParams();
  const navigate = useNavigate();

  useEffect(() => {
    const fetchNotice = async () => {
      try {
        const response = await api.get(`/api/notices/${id}`);
        setNotice(response.data);
      } catch (error) {
        console.error("Error fetching notice:", error);
        alert("공지사항을 불러오는 데 실패했습니다.");
        navigate('/notice');
      }
    };
    fetchNotice();
  }, [id, navigate]);

  const handleDelete = async () => {
    if (window.confirm('정말로 이 공지사항을 삭제하시겠습니까?')) {
      try {
        await api.delete(`/api/notices/${id}`);
        alert('공지사항이 삭제되었습니다.');
        navigate('/notice');
      } catch (error) {
        console.error("Error deleting notice:", error);
        alert("삭제에 실패했습니다.");
      }
    }
  };

  if (!notice) {
    return <div className="page-container">Loading...</div>;
  }

  const formattedDate = new Date(notice.createdAt).toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div className="page-container post-detail-container">
      <h1 className="post-title">{notice.title}</h1>
      <p className="post-date">{formattedDate}</p>
      {notice.status === 'draft' && (
        <p style={{ padding: '8px 12px', border: '1px solid currentColor', borderRadius: 6, opacity: 0.8 }}>
          초안입니다. 아직 홈페이지에 공개되지 않았습니다. 「수정」에서 「홈페이지에 게시」를 켜고 저장하면 공개됩니다.
        </p>
      )}
      <div 
        className="post-content"
        dangerouslySetInnerHTML={{ __html: ikRewriteHtml(notice.content, { w: 1600 }) }}
      />
      <div className="post-actions">
        <Link to="/notice" className="btn">목록으로</Link>
        <Link to={`/notice/${id}/edit`} className="btn btn-secondary">수정</Link>
        <button onClick={handleDelete} className="btn btn-danger">삭제</button>
      </div>
    </div>
  );
}

export default NoticeDetail; 