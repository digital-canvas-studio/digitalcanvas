import React, { useState, useContext } from 'react';
import { Link, NavLink } from 'react-router-dom';
import './Navbar.css';
import AuthContext from './context/AuthContext';

const MENU = [
  { to: '/', label: '홈', end: true },
  { to: '/space', label: '공간소개' },
  { to: '/program', label: '프로그램' },
  { to: '/notice', label: '공지사항' },
  { to: '/reservation', label: '예약/신청' },
  { to: '/location', label: '오시는 길' },
];
// 관리자로 들어왔을 때만 나오는 칸
const ADMIN_MENU = [
  { to: '/popup/manage', label: '팝업관리' },
  { to: '/statistics', label: '실적' },
];

function Navbar() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { token, logout } = useContext(AuthContext);

  const handleMenuToggle = () => {
    setIsMenuOpen(!isMenuOpen);
  };

  const closeMenu = () => {
    setIsMenuOpen(false);
  };

  const handleLogout = () => {
    logout();
    closeMenu();
  };

  const items = token ? [...MENU, ...ADMIN_MENU] : MENU;

  return (
    <nav className="dh-nav" aria-label="주 메뉴">
      <div className="dh-nav-in">
        <Link to="/" onClick={closeMenu} className="dh-nav-brand">
          <img src="/images/logo4.png" alt="" className="dh-nav-logo" width="36" height="36" />
          <span>디지털도화서</span>
        </Link>

        <button
          type="button"
          className="dh-nav-toggle"
          onClick={handleMenuToggle}
          aria-expanded={isMenuOpen}
          aria-controls="dh-nav-menu"
        >
          {isMenuOpen ? '닫기' : '메뉴'}
        </button>

        <ul id="dh-nav-menu" className={isMenuOpen ? 'dh-nav-menu is-open' : 'dh-nav-menu'}>
          {items.map((m) => (
            <li key={m.to}>
              <NavLink to={m.to} end={m.end} onClick={closeMenu}>
                {m.label}
              </NavLink>
            </li>
          ))}
          <li className="dh-nav-login">
            {token ? (
              <button type="button" onClick={handleLogout}>로그아웃</button>
            ) : (
              <Link to="/login" onClick={closeMenu}>로그인</Link>
            )}
          </li>
        </ul>
      </div>
    </nav>
  );
}

export default Navbar;
