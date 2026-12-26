import React, { useState, useEffect, useContext } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import './pages/pages.css';
import './pages/ProgramPage.css';
import './PostDetail.css';
import AuthContext from './context/AuthContext';
import api from './api';
import { ikUrl, ikRewriteHtml } from './utils/ikUrl';
import { kindOf, glueTitle } from './pages/programKind';

// 본문 맨 앞 그림이 포스터와 같은 그림이면 한 번만 보인다(포스터는 옆에 따로 놓인다)
function withoutLeadPoster(html = '', poster) {
  if (!poster) return html;
  const m = html.match(/^\s*(?:<p>\s*)?<img\b[^>]*?\ssrc=(["'])(.*?)\1[^>]*>(?:\s*<\/p>)?/i);
  return m && m[2] === poster ? html.slice(m[0].length) : html;
}

function ProgramDetail() {
  const [program, setProgram] = useState(null);
  const { id } = useParams();
  const { token } = useContext(AuthContext);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchProgram = async () => {
      try {
        const response = await api.get(`/api/programs/${id}`);
        setProgram(response.data);
      } catch (error) {
        console.error("Error fetching program:", error);
        alert('프로그램 정보를 불러오는데 실패했습니다.');
        navigate('/program');
      }
    };
    fetchProgram();
  }, [id, navigate]);

  const handleDelete = async () => {
    if (window.confirm('정말로 이 프로그램을 삭제하시겠습니까?')) {
      try {
        await api.delete(`/api/programs/${id}`);
        alert('프로그램이 삭제되었습니다.');
        navigate('/program');
      } catch (error) {
        alert('삭제에 실패했습니다.');
        console.error("Error deleting program:", error);
      }
    }
  };

  if (!program) return <div className="page-container pages-root"><p className="pages-state">프로그램을 불러오고 있습니다.</p></div>;

  const kind = kindOf(program.title);
  const poster = program.thumbnailUrl;

  return (
    <div className="page-container pages-root post-detail-container">
      <div className="page-header">
        {kind && <p className="pg-head-kind">{kind}</p>}
        <h1 className="post-title pg-head-title">{glueTitle(program.title)}</h1>
      </div>
      <div className={poster ? 'pg-detail' : 'pg-detail is-alone'}>
        {poster && (
          <div className="pg-detail-poster">
            <img src={ikUrl(poster, { w: 1600 })} alt={`${program.title} 포스터`} />
          </div>
        )}
        <div
          className="post-content"
          dangerouslySetInnerHTML={{ __html: ikRewriteHtml(withoutLeadPoster(program.content, poster), { w: 1600 }) }}
        />
      </div>
      <div className="post-actions pages-actions">
        {/* 다음에 할 일: 장비교육은 이수 뒤 장비를 예약하므로 예약 쪽으로 가는 길을 함께 둔다 */}
        {kind === '장비교육' && <Link to="/reservation" className="btn">공간 · 장비 예약하기</Link>}
        <Link to="/program" className={kind === '장비교육' ? 'btn btn-secondary' : 'btn'}>목록으로</Link>
        {token && (
          <div className="pages-admin">
            <Link to={`/program/${id}/edit`} className="btn btn-secondary">수정</Link>
            <button onClick={handleDelete} className="btn btn-danger">삭제</button>
          </div>
        )}
      </div>
    </div>
  );
}

export default ProgramDetail;
