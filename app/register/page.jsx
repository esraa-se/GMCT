'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import AuthShell from '../../components/AuthShell';
import { useLanguage } from '../../components/LanguageProvider';

const AUTH_STORAGE_KEY = 'gmct_auth_user';

function EyeIcon({ visible }) {
  return visible ? (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function getPasswordStrength(pw, isEn) {
  if (!pw) return { score: 0, label: '' };
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 10) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score += 1;
  const labels = isEn
    ? ['', 'Weak', 'Fair', 'Good', 'Very Strong']
    : ['', 'ضعيفة', 'متوسطة', 'جيدة', 'قوية جدًا'];
  return { score, label: labels[score] };
}

export default function RegisterPage() {
  const { isEn } = useLanguage();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [createdUser, setCreatedUser] = useState(null);

  const strength = useMemo(() => getPasswordStrength(password, isEn), [password, isEn]);

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (name.trim().length < 2) {
      setError(isEn ? 'Please enter your full name.' : 'يرجى إدخال الاسم الكامل بشكل صحيح.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError(isEn ? 'Please enter a valid email address.' : 'يرجى إدخال بريد إلكتروني صحيح.');
      return;
    }
    if (phone.trim().length < 8) {
      setError(isEn ? 'Please enter a valid phone or WhatsApp number.' : 'يرجى إدخال رقم هاتف أو واتساب صحيح.');
      return;
    }
    if (password.length < 6) {
      setError(isEn ? 'Password must be at least 6 characters.' : 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.');
      return;
    }
    if (password !== confirmPassword) {
      setError(isEn ? 'Passwords do not match.' : 'كلمتا المرور غير متطابقتين.');
      return;
    }
    if (!agreed) {
      setError(
        isEn
          ? 'Please agree to the Terms & Conditions and Privacy Policy to continue.'
          : 'يرجى الموافقة على الشروط والأحكام وسياسة الخصوصية للمتابعة.',
      );
      return;
    }

    setSubmitting(true);
    setTimeout(() => {
      const userObj = {
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        loggedInAt: new Date().toISOString(),
      };
      try {
        window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(userObj));
        window.dispatchEvent(new Event('gmct-auth-change'));
      } catch (_) {}
      setCreatedUser(userObj);
      setSubmitting(false);
    }, 350);
  };

  return (
    <AuthShell
      mode="register"
      badge={isEn ? 'New Client Account' : 'حساب عميل جديد'}
      title={isEn ? 'Create Your Account at' : 'أنشئ حسابك في'}
      accentTitle="GMC Technology"
      subtitle={
        isEn
          ? 'Start your project journey in under a minute — book a live demo or track your deliverables.'
          : 'ابدأ رحلتك معنا بخطوة سريعة — أنشئ حسابك لطلب معاينة مشروع أو متابعة أعمالك معنا.'
      }
    >
      {createdUser ? (
        <div className="au-signed-box">
          <div className="au-avatar" aria-hidden="true">
            {createdUser.name.slice(0, 1).toUpperCase()}
          </div>
          <h2>
            {isEn
              ? `Account created successfully, ${createdUser.name}`
              : `تم إنشاء حسابك بنجاح، ${createdUser.name}`}
          </h2>
          <p className="au-signed-meta" dir="ltr">
            {createdUser.email}
          </p>
          <p className="au-signed-desc">
            {isEn
              ? 'Your local account session is active. You can now send your project brief or browse our portfolio.'
              : 'تم حفظ جلسة حسابك بنجاح. يمكنك الآن البدء بإرسال تفاصيل مشروعك أو استكشاف أعمالنا.'}
          </p>
          <div className="au-signed-actions">
            <Link href="/contact" className="btn btn-primary">
              {isEn ? 'Start Your Project' : 'ابدأ مشروعك الآن'}
            </Link>
            <Link href="/login" className="btn btn-outline">
              {isEn ? 'View Account' : 'عرض صفحة الحساب'}
            </Link>
          </div>
        </div>
      ) : (
        <form className="au-form" onSubmit={handleSubmit} noValidate>
          <div className="au-form-head">
            <h2>{isEn ? 'Create Account' : 'إنشاء حساب جديد'}</h2>
            <p>{isEn ? 'Fill in your basic info in less than a minute.' : 'املأ بياناتك الأساسية في أقل من دقيقة.'}</p>
          </div>

          {error && (
            <div className="au-alert au-alert--error" role="alert">
              {error}
            </div>
          )}

          <div className="au-field">
            <label htmlFor="reg-name" className="ct-label">
              {isEn ? 'Full Name' : 'الاسم الكامل'}
            </label>
            <input
              id="reg-name"
              type="text"
              className="ct-input"
              autoComplete="name"
              placeholder={isEn ? 'e.g. Ahmed Mohamed' : 'مثال: أحمد محمد'}
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="au-row-2">
            <div className="au-field">
              <label htmlFor="reg-email" className="ct-label">
                {isEn ? 'Email Address' : 'البريد الإلكتروني'}
              </label>
              <input
                id="reg-email"
                type="email"
                className="ct-input"
                dir="ltr"
                autoComplete="email"
                placeholder="name@domain.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="au-field">
              <label htmlFor="reg-phone" className="ct-label">
                {isEn ? 'WhatsApp / Phone' : 'رقم الواتساب / الهاتف'}
              </label>
              <input
                id="reg-phone"
                type="tel"
                className="ct-input"
                dir="ltr"
                autoComplete="tel"
                placeholder="+2010..."
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="au-row-2">
            <div className="au-field">
              <label htmlFor="reg-pass" className="ct-label">
                {isEn ? 'Password' : 'كلمة المرور'}
              </label>
              <div className="au-pass-wrap">
                <input
                  id="reg-pass"
                  type={showPassword ? 'text' : 'password'}
                  className="ct-input au-pass-input"
                  dir="ltr"
                  autoComplete="new-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="au-eye-btn"
                  aria-label={
                    showPassword
                      ? isEn
                        ? 'Hide password'
                        : 'إخفاء كلمة المرور'
                      : isEn
                        ? 'Show password'
                        : 'إظهار كلمة المرور'
                  }
                  onClick={() => setShowPassword((v) => !v)}
                >
                  <EyeIcon visible={showPassword} />
                </button>
              </div>
              {password && (
                <div className="au-strength" aria-live="polite">
                  <div className="au-strength-bars">
                    {[1, 2, 3, 4].map((step) => (
                      <span
                        key={step}
                        className={`au-strength-bar${strength.score >= step ? ` level-${strength.score}` : ''}`}
                      />
                    ))}
                  </div>
                  <span className="au-strength-label">
                    {isEn ? `Password strength: ${strength.label}` : `قوة كلمة المرور: ${strength.label}`}
                  </span>
                </div>
              )}
            </div>

            <div className="au-field">
              <label htmlFor="reg-confirm" className="ct-label">
                {isEn ? 'Confirm Password' : 'تأكيد كلمة المرور'}
              </label>
              <input
                id="reg-confirm"
                type={showPassword ? 'text' : 'password'}
                className="ct-input"
                dir="ltr"
                autoComplete="new-password"
                placeholder="••••••••"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>
          </div>

          <label className="au-check">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
            />
            <span>
              {isEn ? (
                <>
                  I agree to the <Link href="/terms-conditions">Terms &amp; Conditions</Link> and{' '}
                  <Link href="/privacy-policy">Privacy Policy</Link>
                </>
              ) : (
                <>
                  أوافق على <Link href="/terms-conditions">الشروط والأحكام</Link> و{' '}
                  <Link href="/privacy-policy">سياسة الخصوصية</Link>
                </>
              )}
            </span>
          </label>

          <button type="submit" className="btn btn-primary au-submit" disabled={submitting}>
            {submitting ? (isEn ? 'Creating account…' : 'جاري إنشاء الحساب…') : isEn ? 'Create Account' : 'إنشاء الحساب'}
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12h14" />
              <path d="m12 5 7 7-7 7" />
            </svg>
          </button>

          <p className="au-switch-note">
            {isEn ? (
              <>
                Already have an account? <Link href="/login">Sign in now</Link>
              </>
            ) : (
              <>
                لديك حساب بالفعل؟ <Link href="/login">سجّل دخولك الآن</Link>
              </>
            )}
          </p>
        </form>
      )}
    </AuthShell>
  );
}
