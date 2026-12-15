import React, { useState } from 'react';
import {
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { Eye, EyeOff, Lock, User as UserIcon, ShieldAlert, Copy, Check, LogOut, Flame } from 'lucide-react';
import { auth, googleProvider, firebaseConfigMeta } from '../lib/firebase';
import { loginIdToAuthEmail } from '../lib/dateUtils';
import { t } from '../lib/i18n';
import type { LanguageMode } from '../types';
import { HpLogo } from './HpLogo';

interface LoginScreenProps {
  lang: LanguageMode;
  setLang: (lang: LanguageMode) => void;
  unauthorizedUser: User | null;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  lang,
  setLang,
  unauthorizedUser,
}) => {
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsConsoleEmailAuth, setNeedsConsoleEmailAuth] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNeedsConsoleEmailAuth(false);

    const trimmedId = loginId.trim();
    if (!trimmedId || !password) {
      setErrorMsg(
        lang === 'bn'
          ? 'অনুগ্রহ করে ইউজার আইডি / মোবাইল নম্বর এবং পাসওয়ার্ড দিন।'
          : 'Please enter both User ID / Mobile Number and Password.'
      );
      return;
    }

    const authEmail = loginIdToAuthEmail(trimmedId);
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, authEmail, password);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setNeedsConsoleEmailAuth(true);
        setErrorMsg(
          lang === 'bn'
            ? 'Firebase Console-এ Email/Password লগ ইন এখনো চালু করা হয়নি। নিচের ধাপ অনুসরণ করুন অথবা গুগল দিয়ে লগ ইন করুন।'
            : 'Email/Password sign-in is not yet enabled in Firebase Console. Enable it below or use Google Sign-In.'
        );
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/user-not-found' ||
        code === 'auth/wrong-password'
      ) {
        setErrorMsg(
          lang === 'bn'
            ? 'ভুল ইউজার আইডি / মোবাইল নম্বর অথবা পাসওয়ার্ড।'
            : 'Invalid User ID / Mobile Number or Password.'
        );
      } else if (code === 'auth/too-many-requests') {
        setErrorMsg(
          lang === 'bn'
            ? 'অনেকবার ভুল চেষ্টা করা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।'
            : 'Too many failed attempts. Please wait a moment and try again.'
        );
      } else {
        setErrorMsg(
          err instanceof Error ? err.message : 'Unable to sign in. Please try again.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setNeedsConsoleEmailAuth(false);
    setGoogleLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code !== 'auth/popup-closed-by-user') {
        setErrorMsg(
          err instanceof Error ? err.message : 'Google Sign-In failed. Please try again.'
        );
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleCopyUid = async () => {
    if (!unauthorizedUser) return;
    try {
      await navigator.clipboard.writeText(unauthorizedUser.uid);
      setCopiedUid(true);
      setTimeout(() => setCopiedUid(false), 2000);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Bar */}
      <header className="w-full bg-white border-b border-slate-200 px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <HpLogo size="sm" />
          <span className="font-bold text-slate-900 text-base sm:text-lg tracking-tight whitespace-nowrap truncate">
            HP Gas Booking Management
          </span>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
          {(['both', 'bn', 'en'] as LanguageMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setLang(mode)}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                lang === mode
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {mode === 'both' ? 'EN + বাংলা' : mode === 'bn' ? 'বাংলা' : 'EN'}
            </button>
          ))}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Brand Context Panel */}
          <section className="lg:col-span-6 bg-[#003B73] text-white rounded-2xl p-6 sm:p-10 flex flex-col justify-between">
            <div className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center">
                  <Flame className="w-6 h-6 text-white" />
                </div>
                <div>
                  <p className="text-xs font-medium text-sky-200">
                    {t('appSubtitle', lang)}
                  </p>
                  <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                    {t('appName', lang)}
                  </h1>
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <h2 className="text-2xl sm:text-3xl font-bold leading-snug text-balance">
                  {lang === 'bn'
                    ? 'আপনার এইচপি গ্যাস শপের সম্পূর্ণ বুকিং ও ডেলিভারি পরিচালনা'
                    : lang === 'en'
                      ? 'Complete 25-day booking, delivery, and customer ledger for your HP Gas shop.'
                      : 'Complete 25-day HP Gas booking ledger / আপনার এইচপি গ্যাস শপের সম্পূর্ণ বুকিং ও ডেলিভারি পরিচালনা।'}
                </h2>
                <p className="text-sm sm:text-base text-sky-100 leading-relaxed">
                  {lang === 'bn'
                    ? 'রিয়েল-টাইম ফায়ারবেস সিঙ্ক, স্বয়ংক্রিয় ২৫ দিনের বুকিং চক্র (সবুজ ও হলুদ স্ট্যাটাস), হোম ডেলিভারি এবং গ্রাহক প্রাপ্তি ট্র্যাকিং — মোবাইল ও কম্পিউটার উভয় থেকেই।'
                    : 'Real-time Firebase cloud sync across phones, tablets, and computers with automatic 25-day Green/Yellow status updates, home delivery tracking, and printable reports.'}
                </p>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-white/15 grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-sky-200 text-xs">
                  {lang === 'bn' ? 'স্বয়ংক্রিয় বুকিং চক্র' : 'Automatic Cycle'}
                </p>
                <p className="font-semibold text-white mt-0.5 tabular-nums">
                  +25 Calendar Days (IST)
                </p>
              </div>
              <div>
                <p className="text-sky-200 text-xs">
                  {lang === 'bn' ? 'নিরাপত্তা ব্যবস্থা' : 'Access Control'}
                </p>
                <p className="font-semibold text-white mt-0.5">
                  {lang === 'bn' ? 'শুধুমাত্র অনুমোদিত শপ লগ ইন' : 'Authorized Staff Only'}
                </p>
              </div>
            </div>
          </section>

          {/* Login Form or Unauthorized Notice */}
          <section className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col justify-center">
            {unauthorizedUser ? (
              <div className="space-y-5">
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                    <ShieldAlert className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      {lang === 'bn'
                        ? 'অ্যাকাউন্ট এখনো অনুমোদিত নয়'
                        : 'Account Pending Authorization / অনুমোদন বাকি'}
                    </h2>
                    <p className="text-sm text-slate-600 mt-1">
                      {lang === 'bn'
                        ? 'আপনি সাইন ইন করেছেন, কিন্তু এই অ্যাকাউন্টটি এখনো শপের অনুমোদিত তালিকায় যুক্ত হয়নি। নিচের User UID অনুমোদিত ব্যবহারকারীকে দিন।'
                        : 'You signed in, but this account is not on the authorized HP Gas shop access list yet. Share the User UID below with an authorized shop user to approve access.'}
                    </p>
                  </div>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
                  <div className="text-xs text-slate-500">Signed-in Account</div>
                  <div className="text-sm font-semibold text-slate-900 break-all">
                    {unauthorizedUser.email || unauthorizedUser.displayName || 'Authenticated User'}
                  </div>
                  <div className="text-xs text-slate-500 pt-2">Firebase User UID</div>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 text-xs font-mono bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-800 break-all">
                      {unauthorizedUser.uid}
                    </code>
                    <button
                      type="button"
                      onClick={handleCopyUid}
                      className="min-h-[40px] px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 shrink-0"
                    >
                      {copiedUid ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                      <span>{copiedUid ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => signOut(auth)}
                  className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors flex items-center justify-center gap-2"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{t('logout', lang)}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">
                    {t('loginHeading', lang)}
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">
                    {t('loginSubheading', lang)}
                  </p>
                </div>

                {errorMsg && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 space-y-2"
                  >
                    <p className="font-medium">{errorMsg}</p>
                    {needsConsoleEmailAuth && (
                      <ol className="list-decimal list-inside text-xs text-red-700 space-y-1 pt-1">
                        <li>
                          Open Firebase Console for project{' '}
                          <code className="font-mono font-semibold">
                            {firebaseConfigMeta.projectId}
                          </code>
                          .
                        </li>
                        <li>
                          Go to <strong>Authentication → Sign-in method → Email/Password</strong> and enable it.
                        </li>
                        <li>
                          Sign in with Google below first, then create User ID / Mobile logins directly inside <strong>Authorized Users &amp; Setup</strong>.
                        </li>
                      </ol>
                    )}
                  </div>
                )}

                <form onSubmit={handlePasswordLogin} className="space-y-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="loginId"
                      className="block text-sm font-semibold text-slate-800"
                    >
                      {t('userIdOrMobile', lang)}
                    </label>
                    <div className="relative">
                      <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="loginId"
                        type="text"
                        autoComplete="username"
                        value={loginId}
                        onChange={(e) => setLoginId(e.target.value)}
                        placeholder={
                          lang === 'bn'
                            ? 'যেমন: 9876543210 অথবা shop1'
                            : 'e.g. 9876543210 or shop1'
                        }
                        className="w-full min-h-[48px] pl-10 pr-4 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#003B73]/25 focus:border-[#003B73]"
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="password"
                      className="block text-sm font-semibold text-slate-800"
                    >
                      {t('password', lang)}
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full min-h-[48px] pl-10 pr-12 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#003B73]/25 focus:border-[#003B73]"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-500 hover:text-slate-800"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || googleLoading}
                    className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#003B73] text-white text-sm font-semibold hover:bg-[#002d59] disabled:opacity-60 transition-colors"
                  >
                    {loading ? t('signingIn', lang) : t('login', lang)}
                  </button>
                </form>

                <div className="relative flex items-center py-1">
                  <div className="flex-1 border-t border-slate-200" />
                  <span className="px-3 text-xs font-medium text-slate-500">
                    {lang === 'bn' ? 'অথবা' : 'OR'}
                  </span>
                  <div className="flex-1 border-t border-slate-200" />
                </div>

                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={loading || googleLoading}
                  className="w-full min-h-[48px] px-4 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold disabled:opacity-60 transition-colors flex items-center justify-center gap-2.5"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                    />
                  </svg>
                  <span>
                    {googleLoading ? t('signingIn', lang) : t('loginWithGoogle', lang)}
                  </span>
                </button>

                <p className="text-xs text-slate-500 leading-relaxed pt-1">
                  {t('noPublicSignup', lang)}
                </p>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
};
