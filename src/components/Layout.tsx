import { Link, NavLink, Outlet } from 'react-router-dom';
import { useOnline } from '../lib/hooks';
import { IconCalendar, IconHome, IconLive, IconSearch, IconStar, IconTrophy } from './icons';

const NAV_ITEMS = [
  { to: '/', label: 'الرئيسية', icon: IconHome, end: true },
  { to: '/matches', label: 'المباريات', icon: IconCalendar, end: false },
  { to: '/live', label: 'المباشر', icon: IconLive, end: false, live: true },
  { to: '/leagues', label: 'الدوريات', icon: IconTrophy, end: false },
  { to: '/favorites', label: 'المفضلة', icon: IconStar, end: false },
];

function BrandMark() {
  return (
    <svg viewBox="0 0 48 48" width="46" height="46" aria-hidden="true" className="brand__mark">
      <defs>
        <linearGradient id="tvRed" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#8c0d19" />
          <stop offset="0.55" stopColor="#e21b2c" />
          <stop offset="1" stopColor="#ff5a3c" />
        </linearGradient>
        <linearGradient id="tvBlack" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#22232c" />
          <stop offset="1" stopColor="#08080b" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="46" height="46" rx="14" fill="url(#tvBlack)" />
      <path d="M1 30 L47 16 L47 35 Q47 47 35 47 L13 47 Q1 47 1 35 Z" fill="url(#tvRed)" opacity="0.92" />
      <circle cx="24" cy="21" r="11.5" fill="#fff" />
      <path
        d="M24 15.5 L29 19.2 L27.3 25 H20.7 L19 19.2 Z"
        fill="#101116"
      />
      <path
        d="M24 9.5 V15.5 M13.9 16.2 L19 19.2 M34.1 16.2 L29 19.2 M17 29.6 L20.7 25 M31 29.6 L27.3 25"
        stroke="#101116"
        strokeWidth="1.8"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

export default function Layout() {
  const online = useOnline();

  return (
    <div className="shell">
      <header className="topbar">
        <div className="topbar__inner">
          <Link to="/" className="brand" aria-label="TV SPORTS — الصفحة الرئيسية">
            <BrandMark />
            <span className="brand__text">
              <span className="brand__title" dir="ltr">
                TV <em>SPORTS</em>
              </span>
              <span className="brand__sub">نتائج مباشرة · بتوقيت بغداد</span>
            </span>
          </Link>
          <Link to="/search" className="icon-btn icon-btn--search" aria-label="البحث عن الأندية والبطولات">
            <IconSearch />
          </Link>
        </div>
      </header>

      <main className="content" id="main">
        {!online && (
          <div className="notice notice--offline" role="status">
            لا يوجد اتصال بالإنترنت حالياً. تحقق من الشبكة ثم أعد المحاولة.
          </div>
        )}
        <Outlet />
      </main>

      <nav className="tabbar" aria-label="التنقل الرئيسي">
        <div className="tabbar__inner">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                aria-label={item.live ? `${item.label} LIVE` : item.label}
                className={({ isActive }) => `tab${isActive ? ' tab--active' : ''}${item.live ? ' tab--live' : ''}`}
              >
                <span className="tab__icon">
                  <Icon />
                  {item.live && <span className="tab__tag" dir="ltr">LIVE</span>}
                </span>
                <span className="tab__label">{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
