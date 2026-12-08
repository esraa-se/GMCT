'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLanguage } from './LanguageProvider';

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userName, setUserName] = useState('');
  const pathname = usePathname();
  const { isEn, toggleLang } = useLanguage();
  const isHome = pathname === '/';
  const isAuth = pathname === '/login' || pathname === '/register';

  const navItems = isEn
    ? [
        { href: '/', label: 'Home', active: isHome },
        { href: '/about', label: 'About Us', active: pathname === '/about' },
        { href: '/works', label: 'Our Work', active: pathname === '/works' },
        { href: '/faq', label: 'FAQ', active: pathname === '/faq' },
        { href: '/contact', label: 'Contact', active: pathname === '/contact' },
      ]
    : [
        { href: '/', label: 'الرئيسية', active: isHome },
        { href: '/about', label: 'من نحن', active: pathname === '/about' },
        { href: '/works', label: 'أعمالنا', active: pathname === '/works' },
        { href: '/faq', label: 'الأسئلة الشائعة', active: pathname === '/faq' },
        { href: '/contact', label: 'تواصل معنا', active: pathname === '/contact' },
      ];

  useEffect(() => {
    const syncFixedNav = () => setScrolled(window.scrollY > 12);
    syncFixedNav();
    window.addEventListener('scroll', syncFixedNav, { passive: true });
    return () => window.removeEventListener('scroll', syncFixedNav);
  }, []);

  useEffect(() => {
    const syncUser = () => {
      try {
        const raw = window.localStorage.getItem('gmct_auth_user');
        const parsed = raw ? JSON.parse(raw) : null;
        setUserName(parsed?.name || '');
      } catch (_) {
        setUserName('');
      }
    };
    syncUser();
    window.addEventListener('gmct-auth-change', syncUser);
    window.addEventListener('storage', syncUser);
    return () => {
      window.removeEventListener('gmct-auth-change', syncUser);
      window.removeEventListener('storage', syncUser);
    };
  }, [pathname]);

  // Close drawer on route change or Escape
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) {
      document.body.classList.remove('nav-drawer-open');
      return undefined;
    }
    document.body.classList.add('nav-drawer-open');
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth > 960) setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);
    return () => {
      document.body.classList.remove('nav-drawer-open');
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
    };
  }, [mobileOpen]);

  return (
    <>
      <div className={`nav-fixed${scrolled ? ' scrolled' : ''}`} id="gmctFixedNav">
        <nav className="nav" aria-label={isEn ? 'Main Navigation' : 'القائمة الرئيسية'}>
          <Link href="/" className="brand" aria-label="GMC Technology">
            <img src="/gmct-logo.png" alt="GMC Technology" />
          </Link>

          <div className="nav-links">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={item.active ? 'nav-active' : undefined}
              >
                {item.label}
              </Link>
            ))}
          </div>

          <div className="nav-end">
            <button
              type="button"
              className="nav-pill-btn nav-lang-btn"
              onClick={toggleLang}
              aria-label={isEn ? 'Switch to Arabic' : 'Switch to English'}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <path d="M2 12h20" />
                <path d="M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20Z" />
              </svg>
              <span>{isEn ? 'AR' : 'EN'}</span>
            </button>

            <Link
              href="/login"
              className={`nav-pill-btn nav-pill-btn--account${isAuth ? ' is-auth-active' : ''}`}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="8.2" r="3.6" />
                <path d="M4.8 20c.6-3.6 3.6-5.8 7.2-5.8s6.6 2.2 7.2 5.8" />
              </svg>
              <span>{userName || (isEn ? 'Account' : 'حسابي')}</span>
              {userName && <i className="nav-auth-dot" aria-hidden="true" />}
            </Link>

            <button
              type="button"
              className={`nav-burger${mobileOpen ? ' is-open' : ''}`}
              aria-label={
                mobileOpen
                  ? isEn
                    ? 'Close menu'
                    : 'إغلاق القائمة'
                  : isEn
                    ? 'Open menu'
                    : 'فتح القائمة'
              }
              aria-expanded={mobileOpen}
              aria-controls="gmctMobileDrawer"
              onClick={() => setMobileOpen((v) => !v)}
            >
              <span />
              <span />
              <span />
            </button>
          </div>
        </nav>
      </div>

      {/* Mobile & Tablet Drawer */}
      <div
        className={`nav-backdrop${mobileOpen ? ' is-open' : ''}`}
        aria-hidden="true"
        onClick={() => setMobileOpen(false)}
      />
      <aside
        id="gmctMobileDrawer"
        className={`mobile-drawer${mobileOpen ? ' is-open' : ''}`}
        aria-label={isEn ? 'Mobile Menu' : 'قائمة الجوال'}
        aria-hidden={!mobileOpen}
      >
        <div className="mobile-drawer-links">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`mobile-drawer-link${item.active ? ' is-active' : ''}`}
              onClick={() => setMobileOpen(false)}
            >
              <span>{item.label}</span>
            </Link>
          ))}
        </div>

        <div className="mobile-drawer-foot">
          <Link
            href="/login"
            className="btn btn-primary mobile-drawer-cta"
            onClick={() => setMobileOpen(false)}
          >
            {userName || (isEn ? 'Client Account' : 'حسابي')}
          </Link>
          <button
            type="button"
            className="btn btn-outline mobile-drawer-lang"
            onClick={() => {
              toggleLang();
              setMobileOpen(false);
            }}
          >
            {isEn ? 'العربية (AR)' : 'English (EN)'}
          </button>
        </div>
      </aside>
    </>
  );
}
