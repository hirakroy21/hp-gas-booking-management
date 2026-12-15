import React, { useState } from 'react';
import { UserPlus, Trash2, ShieldCheck, KeyRound, CheckCircle2, AlertCircle } from 'lucide-react';
import type { AuthorizedUserRecord, LanguageMode } from '../types';
import {
  BOOTSTRAPPED_OWNER_EMAIL,
  firebaseConfigMeta,
} from '../lib/firebase';
import { SHOP_AUTH_DOMAIN } from '../lib/dateUtils';
import {
  createAndAuthorizeStaffLogin,
  grantAuthorizedUid,
  revokeAuthorizedUser,
} from '../services/gasService';
import { t } from '../lib/i18n';

interface AuthorizedSetupViewProps {
  lang: LanguageMode;
  currentUid: string;
  authorizedUsers: AuthorizedUserRecord[];
}

export const AuthorizedSetupView: React.FC<AuthorizedSetupViewProps> = ({
  lang,
  currentUid,
  authorizedUsers,
}) => {
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [creating, setCreating] = useState(false);

  const [manualUid, setManualUid] = useState('');
  const [manualLoginId, setManualLoginId] = useState('');
  const [manualName, setManualName] = useState('');
  const [approvingUid, setApprovingUid] = useState(false);

  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleCreateLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setCreating(true);
    try {
      await createAndAuthorizeStaffLogin(loginId, password, displayName);
      setFeedback({
        type: 'ok',
        text: `Authorized login "${loginId.trim()}" created successfully. They can now sign in with their User ID / Mobile Number and Password on any phone or computer.`,
      });
      setLoginId('');
      setPassword('');
      setDisplayName('');
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setFeedback({
          type: 'err',
          text: `Email/Password sign-in is not yet enabled in Firebase Console for project "${firebaseConfigMeta.projectId}". Follow Step 1 below to enable Email/Password first.`,
        });
      } else if (code === 'auth/email-already-in-use') {
        setFeedback({
          type: 'err',
          text: 'This User ID / Mobile Number already exists in Firebase Authentication. Use the "Approve Existing Firebase UID" form below to authorize them.',
        });
      } else {
        const msg = err instanceof Error ? err.message : String(err);
        setFeedback({ type: 'err', text: msg.replace(/^VALIDATION:\s*/, '') });
      }
    } finally {
      setCreating(false);
    }
  };

  const handleApproveUid = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setApprovingUid(true);
    try {
      await grantAuthorizedUid(manualUid, manualLoginId, manualName);
      setFeedback({
        type: 'ok',
        text: `User UID "${manualUid.trim()}" added to the authorized shop access list.`,
      });
      setManualUid('');
      setManualLoginId('');
      setManualName('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setFeedback({ type: 'err', text: msg.replace(/^VALIDATION:\s*/, '') });
    } finally {
      setApprovingUid(false);
    }
  };

  const handleRevoke = async (record: AuthorizedUserRecord) => {
    if (record.uid === currentUid) {
      setFeedback({
        type: 'err',
        text: 'You cannot revoke your own active session.',
      });
      return;
    }
    setFeedback(null);
    try {
      await revokeAuthorizedUser(record.uid);
      setFeedback({
        type: 'ok',
        text: `Revoked shop access for ${record.displayName}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : String(err),
      });
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#003B73] text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">{t('navSetup', lang)}</h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              {lang === 'bn'
                ? 'সকল অনুমোদিত ব্যবহারকারীর সমান অধিকার রয়েছে (কোনো আলাদা অ্যাডমিন/অপারেটর রোল নেই)। পাসওয়ার্ড কখনোই Firestore-এ সংরক্ষণ করা হয় না।'
                : 'All authorized users share equal shop access (no Admin/Operator split). Passwords are stored exclusively by Firebase Authentication — never in Firestore.'}
            </p>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`p-4 rounded-xl border text-sm flex items-start gap-2.5 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Create New User ID / Mobile + Password Login */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-[#003B73]" />
            <h2 className="text-base font-bold text-slate-900">
              {lang === 'bn'
                ? 'নতুন ইউজার আইডি / মোবাইল লগ ইন তৈরি করুন'
                : 'Create User ID / Mobile Login'}
            </h2>
          </div>
          <p className="text-xs text-slate-600">
            {lang === 'bn'
              ? 'Firebase Console-এ Email/Password চালু করার পর এখান থেকেই শপের মোবাইল বা কম্পিউটারের জন্য নতুন লগ ইন তৈরি করা যাবে।'
              : 'Once Email/Password is enabled in Firebase Console, create shop logins here without signing out.'}
          </p>

          <form onSubmit={handleCreateLogin} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {lang === 'bn' ? 'ব্যবহারকারীর নাম' : 'User Name'}
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Shop Counter Phone"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('userIdOrMobile', lang)}
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                placeholder="e.g. 9876543210 or shop1"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('password', lang)} (min 6 chars)
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={creating}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#003B73] hover:bg-[#002d59] disabled:opacity-60 text-white text-sm font-semibold"
            >
              {creating ? 'Creating...' : 'Create Authorized Login'}
            </button>
          </form>
        </section>

        {/* Approve Existing Firebase UID */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-emerald-700" />
            <h2 className="text-base font-bold text-slate-900">
              {lang === 'bn'
                ? 'বিদ্যমান Firebase UID অনুমোদন করুন'
                : 'Approve Existing Firebase User UID'}
            </h2>
          </div>
          <p className="text-xs text-slate-600">
            {lang === 'bn'
              ? 'যদি কেউ Firebase Console থেকে বা Google দিয়ে লগ ইন করে UID দেখায়, এখানে সেই UID যোগ করুন।'
              : 'If you added a user in Firebase Console or they signed in with Google and received a UID, enter it here to grant equal shop access.'}
          </p>

          <form onSubmit={handleApproveUid} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Firebase User UID
              </label>
              <input
                type="text"
                required
                value={manualUid}
                onChange={(e) => setManualUid(e.target.value)}
                placeholder="Paste Firebase UID"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                User ID / Mobile / Email Label
              </label>
              <input
                type="text"
                required
                value={manualLoginId}
                onChange={(e) => setManualLoginId(e.target.value)}
                placeholder="e.g. 9876543210 or staff@gmail.com"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Display Name
              </label>
              <input
                type="text"
                required
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                placeholder="e.g. Delivery Staff Phone"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={approvingUid}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold"
            >
              {approvingUid ? 'Authorizing...' : 'Approve User UID'}
            </button>
          </form>
        </section>
      </div>

      {/* Authorized Users List */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-base font-bold text-slate-900">
            {lang === 'bn' ? 'অনুমোদিত ব্যবহারকারীর তালিকা' : 'Authorized Shop Users'}
          </h2>
        </div>
        <div className="divide-y divide-slate-200 text-sm">
          <div className="px-5 py-3.5 flex items-center justify-between gap-3 bg-slate-50/70">
            <div>
              <p className="font-semibold text-slate-900">Primary Shop Account</p>
              <p className="text-xs font-mono text-slate-600">{BOOTSTRAPPED_OWNER_EMAIL}</p>
            </div>
            <span className="text-xs font-semibold text-emerald-700">Always Authorized</span>
          </div>

          {authorizedUsers.map((u) => (
            <div key={u.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold text-slate-900 truncate">{u.displayName}</p>
                <p className="text-xs font-mono text-slate-600 truncate">
                  {u.loginId} · UID: {u.uid}
                </p>
              </div>
              {u.uid !== currentUid && (
                <button
                  type="button"
                  onClick={() => handleRevoke(u)}
                  className="min-h-[38px] px-3 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-700 text-xs font-semibold flex items-center gap-1.5 shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Revoke</span>
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Complete Firebase Setup Instructions */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-3">
        <h2 className="text-base font-bold text-slate-900">
          Firebase Configuration &amp; Email/Password Login Setup Instructions
        </h2>
        <div className="text-xs sm:text-sm text-slate-700 space-y-2.5 leading-relaxed">
          <p>
            <strong>Connected Firebase Project:</strong>{' '}
            <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded">
              {firebaseConfigMeta.projectId}
            </code>{' '}
            · <strong>Firestore Database ID:</strong>{' '}
            <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded">
              {firebaseConfigMeta.firestoreDatabaseId}
            </code>
          </p>
          <ol className="list-decimal list-inside space-y-2">
            <li>
              <strong>Enable User ID / Mobile + Password Sign-In:</strong> Open Firebase Console →
              select project <code className="font-mono">{firebaseConfigMeta.projectId}</code> →{' '}
              <strong>Authentication → Sign-in method → Email/Password</strong> → turn on{' '}
              <strong>Enable</strong> (leave Email link disabled) → Save.
            </li>
            <li>
              <strong>How User ID &amp; Mobile Numbers Map Securely:</strong> When a user enters a
              User ID or Mobile Number (for example <code className="font-mono">9876543210</code> or{' '}
              <code className="font-mono">shop1</code>), the app maps it to{' '}
              <code className="font-mono">9876543210@{SHOP_AUTH_DOMAIN}</code> in Firebase
              Authentication so no OTP is needed and passwords are never stored in Firestore.
            </li>
            <li>
              <strong>Zero Public Access &amp; Data Persistence:</strong> Firestore security rules
              block all unauthenticated reads/writes and require authorized UID membership. Existing
              customer and booking documents in Firestore are never deleted when redeploying the web
              app.
            </li>
          </ol>
        </div>
      </section>
    </div>
  );
};
