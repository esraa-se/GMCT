'use client';

import Link from 'next/link';
import Navbar from './Navbar';
import FooterSection from './Footer';
import { useRevealAndLenis } from '../lib/useRevealAndLenis';
import { useLanguage } from './LanguageProvider';

const AUTH_BENEFITS_AR = [
  'متابعة مراحل تنفيذ مشروعك والنسخ التجريبية أولًا بأول.',
  'الاطلاع على العروض الفنية والفواتير وملفات التسليم.',
  'التواصل المباشر مع فريق الدعم الفني وحجز المعاينات.',
];

const AUTH_BENEFITS_EN = [
  'Track every development milestone and staging preview live.',
  'Access proposals, invoices, and delivery assets in one place.',
  'Direct support tickets and demo scheduling with our team.',
];

/** Shared cosmic dark-glass wrapper for /login and /register pages. */
export default function AuthShell({ mode, badge, title, accentTitle, subtitle, children }) {
  useRevealAndLenis();
  const { isEn } = useLanguage();
  const benefits = isEn ? AUTH_BENEFITS_EN : AUTH_BENEFITS_AR;

  return (
    <>
      <div className="about-static-bg" aria-hidden="true">
        <img src="/about-earth-bg.png" alt="" />
        <div className="about-static-aurora about-static-aurora--cyan" />
        <div className="about-static-aurora about-static-aurora--violet" />
        <div className="about-static-scrim" />
      </div>
      <Navbar />

      <div className="page" id="top">
        <main className="stitch-main au-main">
          <div className="au-grid">
            <aside className="au-intro" data-reveal style={{ '--rd': '20ms' }}>
              <span className="st-badge">{badge}</span>
              <h1 className="au-title">
                {title} <em>{accentTitle}</em>
              </h1>
              <p className="au-sub">{subtitle}</p>

              <div className="au-benefits">
                {benefits.map((item) => (
                  <div key={item} className="au-benefit-item">
                    <span className="au-benefit-check" aria-hidden="true">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </span>
                    <span>{item}</span>
                  </div>
                ))}
              </div>

              <div className="au-intro-links">
                <Link href="/contact" className="au-text-link">
                  {isEn ? 'Need help with your account? Contact us →' : 'تحتاج مساعدة في الحساب؟ تواصل معنا ←'}
                </Link>
              </div>
            </aside>

            <section className="au-card" data-reveal style={{ '--rd': '80ms' }}>
              <div className="au-tabs" role="tablist" aria-label={isEn ? 'Authentication mode' : 'اختر نوع الدخول'}>
                <Link
                  href="/login"
                  role="tab"
                  aria-selected={mode === 'login'}
                  className={`au-tab${mode === 'login' ? ' active' : ''}`}
                >
                  {isEn ? 'Sign In' : 'تسجيل الدخول'}
                </Link>
                <Link
                  href="/register"
                  role="tab"
                  aria-selected={mode === 'register'}
                  className={`au-tab${mode === 'register' ? ' active' : ''}`}
                >
                  {isEn ? 'Create Account' : 'حساب جديد'}
                </Link>
              </div>

              {children}
            </section>
          </div>
        </main>

        <FooterSection
          eyebrow={isEn ? 'GMC Technology Client Portal' : 'بوابة عملاء GMC Technology'}
          title={isEn ? 'Your Project in One Place.' : 'مشروعك في مكان واحد.'}
          subtitle={
            isEn
              ? 'We give you transparent tracking from initial idea to launch and continuous support.'
              : 'نوفّر لك تجربة متابعة واضحة من أول فكرة وحتى التسليم والدعم المستمر.'
          }
        />
      </div>
    </>
  );
}
