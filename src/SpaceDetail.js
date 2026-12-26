import React, { useState, useEffect, useContext } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import './pages/pages.css';
import './PostDetail.css';
import './Space.css';
import AuthContext from './context/AuthContext';
import api from './api';
import { ikUrl, ikRewriteHtml } from './utils/ikUrl';
import { SPACE_TEXT, isUnwritten } from './pages/spaceFacts';

function SpaceDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [space, setSpace] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { token } = useContext(AuthContext);

  useEffect(() => {
    const fetchSpace = async () => {
      try {
        const response = await api.get(`/api/spaces/${id}`);
        setSpace(response.data);
      } catch (error) {
        console.error("Error fetching space details:", error);
        setError(error);
      } finally {
        setLoading(false);
      }
    };
    fetchSpace();
  }, [id]);

  const handleDelete = async () => {
    if (window.confirm('정말로 이 공간 정보를 삭제하시겠습니까?')) {
      try {
        await api.delete(`/api/spaces/${id}`);
        alert('공간 정보가 삭제되었습니다.');
        navigate('/space');
      } catch (error) {
        console.error('Error deleting space:', error);
        alert('삭제에 실패했습니다.');
      }
    }
  };

  if (loading) return <div className="page-container pages-root"><p className="pages-state">공간을 불러오고 있습니다.</p></div>;
  if (error) return <div className="page-container pages-root"><p className="pages-state">공간을 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요.</p></div>;
  if (!space) return <div className="page-container pages-root"><p className="pages-state">공간 정보를 찾지 못했습니다.</p></div>

  // 본문이 아직 「작성중...」이면 그 글 대신 대표 사진만 보인다(지어내지 않는다)
  const unwritten = isUnwritten(space.content);
  // 본문 첫 줄이 위의 한 줄 소개와 같으면 되풀이하지 않는다
  const lead = SPACE_TEXT[space.title] || '';
  const plain = (t) => t.replace(/<[^>]*>|\(Room\)|\s/g, '');
  const first = (space.content || '').match(/^\s*<p>(.*?)<\/p>/);
  const body = lead && first && plain(first[1]) === plain(lead) ? space.content.slice(first[0].length) : space.content;

  return (
    <div className="page-container pages-root">
      <div className="page-header">
        <h1>{space.title}</h1>
        {token && (
          <div className="button-group">
            <Link to={`/space/${id}/edit`} className="btn">수정하기</Link>
            <button onClick={handleDelete} className="btn btn-danger">삭제하기</button>
          </div>
        )}
      </div>
      <div className="sp-detail">
        <div className="sp-detail-words">
          {lead && <p className="sp-detail-lead">{lead}</p>}
          <div className="sp-detail-go">
            <Link to="/reservation" className="btn">이 공간 예약하기</Link>
            <Link to="/space" className="btn btn-secondary">공간 목록으로</Link>
          </div>
        </div>
        {unwritten ? (
          <div className="post-content">
            {space.thumbnailUrl && <img src={ikUrl(space.thumbnailUrl, { w: 1600 })} alt={`${space.title} 사진`} />}
          </div>
        ) : (
          <div className="post-content" dangerouslySetInnerHTML={{ __html: ikRewriteHtml(body, { w: 1600 }) }} />
        )}
      </div>
    </div>
  );
}

export default SpaceDetail;
