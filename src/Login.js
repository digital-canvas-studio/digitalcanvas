import React, { useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import './pages/pages.css';
import './Login.css';
import AuthContext from './context/AuthContext';
import api from './api'; // api 모듈 임포트

function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const { login } = useContext(AuthContext);

  // 여기에 AuthContext를 사용할 것입니다. 지금은 비워둡니다.

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      // const response = await fetch('/api/login', { ... });
      const response = await api.post('/api/login', { username, password });
      
      const data = response.data;

      // 로그인 성공 - 토큰과 사용자 정보 저장
      login(data.token, data.user);
      alert('로그인 성공!');
      navigate('/');

    } catch (err) {
      console.error('Login error:', err);
      if (err.response && err.response.data && err.response.data.error) {
        setError(err.response.data.error);
      } else {
        setError('서버에 연결할 수 없습니다.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="page-container pages-root login-container">
      <div className="page-header">
        <h1>로그인</h1>
      </div>
      <form onSubmit={handleSubmit} className="login-form">
        {error && <p className="error-message" role="alert">{error}</p>}
        <div className="form-group">
          <label htmlFor="username">아이디 또는 이메일</label>
          <input
            type="text"
            id="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="아이디 또는 이메일을 입력하세요"
            required
            disabled={isLoading}
          />
        </div>
        <div className="form-group">
          <label htmlFor="password">비밀번호</label>
          <input
            type="password"
            id="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="비밀번호를 입력하세요"
            required
            disabled={isLoading}
          />
        </div>
        <button type="submit" className="btn login-button" disabled={isLoading}>
          {isLoading ? '로그인 중...' : '로그인'}
        </button>
      </form>
    </div>
  );
}

export default Login; 