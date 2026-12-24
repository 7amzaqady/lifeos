import { useState } from 'react';
import { Copy, Check, LogOut, Moon, Sun, Globe, ShieldAlert, KeyRound } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AppLanguage, ThemeMode } from '../types/models';
import { getT } from '../i18n/translations';
import { buttonPrimaryClass, buttonSecondaryClass } from './ui/Primitives';
import authSanctuaryImg from '../assets/images/lifeos_auth_sanctuary_1798105914998.jpg';

interface AuthGateProps {
  mode: 'signed_out' | 'setup_required' | 'access_denied' | 'email_unverified';
  user: User | null;
  lang: AppLanguage;
  theme: ThemeMode;
  signingIn: boolean;
  authError: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onToggleTheme: () => void;
  onToggleLang: () => void;
}

const AUTH_IMAGE = authSanctuaryImg;

export function AuthGate({
  mode,
  user,
  lang,
  theme,
  signingIn,
  authError,
  onSignIn,
  onSignOut,
  onToggleTheme,
  onToggleLang,
}: AuthGateProps) {
  const t = getT(lang);
  const [copied, setCopied] = useState(false);

  const handleCopyUid = async () => {
    if (!user?.uid) return;
    try {
      await navigator.clipboard.writeText(user.uid);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback copy
      const el = document.createElement('textarea');
      el.value = user.uid;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between gap-4">
        <span className="font-display text-lg font-semibold tracking-tight text-ink whitespace-nowrap shrink-0">
          {t.appName}
        </span>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleLang}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-line bg-surface text-ink-secondary hover:text-ink hover:bg-surface-muted transition-colors cursor-pointer whitespace-nowrap"
          >
            <Globe className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.langSwitch}</span>
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'light' ? t.themeDark : t.themeLight}
            className="p-2 rounded-lg border border-line bg-surface text-ink-secondary hover:text-ink hover:bg-surface-muted transition-colors cursor-pointer"
          >
            {theme === 'light' ? (
              <Moon className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Sun className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-6 pb-10 flex items-center">
        <div className="w-full grid lg:grid-cols-12 gap-8 items-stretch bg-surface border border-line rounded-2xl overflow-hidden">
          <div className="lg:col-span-7 p-8 sm:p-12 flex flex-col justify-center space-y-6">
            {mode === 'signed_out' && (
              <>
                <div className="space-y-3">
                  <p className="text-xs font-medium text-accent">{t.privateNote}</p>
                  <h1 className="text-3xl sm:text-4xl font-semibold text-ink leading-tight">
                    {t.authTitle}
                  </h1>
                  <p className="text-base text-ink-secondary leading-relaxed max-w-xl">
                    {t.authDesc}
                  </p>
                </div>

                {authError && (
                  <p className="text-sm text-[var(--status-missed)] bg-surface-muted border border-line rounded-lg px-4 py-3">
                    {authError}
                  </p>
                )}

                <div className="pt-2 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={onSignIn}
                    disabled={signingIn}
                    className={buttonPrimaryClass}
                  >
                    <span>{signingIn ? t.signingIn : t.signInWithGoogle}</span>
                  </button>
                </div>

                <div className="pt-4 border-t border-line flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-ink-muted">
                  {[t.quran, t.prayer, t.study, t.habits, t.fitness, t.skills].map((item, idx) => (
                    <span key={item} className="inline-flex items-center gap-3 whitespace-nowrap">
                      {idx > 0 && <span aria-hidden="true">·</span>}
                      <span>{item}</span>
                    </span>
                  ))}
                </div>
              </>
            )}

            {mode === 'setup_required' && (
              <div className="space-y-5">
                <div className="inline-flex items-center gap-2 text-sm font-medium text-accent">
                  <KeyRound className="w-4 h-4" aria-hidden="true" />
                  <span>{t.setupRequiredTitle}</span>
                </div>
                <p className="text-sm text-ink-secondary leading-relaxed">{t.setupRequiredDesc}</p>

                <div className="space-y-2 p-4 rounded-xl bg-surface-muted border border-line">
                  <span className="text-xs font-medium text-ink-muted">{t.yourUidLabel}</span>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <code
                      dir="ltr"
                      className="flex-1 text-sm font-mono tabular-nums bg-surface border border-line rounded-lg px-3 py-2 text-ink break-all"
                    >
                      {user?.uid}
                    </code>
                    <button
                      type="button"
                      onClick={handleCopyUid}
                      className={buttonPrimaryClass}
                    >
                      {copied ? (
                        <Check className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Copy className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span>{copied ? t.copied : t.copyUid}</span>
                    </button>
                  </div>
                  {user?.email && (
                    <p dir="ltr" className="text-xs text-ink-muted font-mono">
                      {user.email}
                    </p>
                  )}
                </div>

                <ol className="space-y-2 text-sm text-ink-secondary leading-relaxed" dir="auto">
                  <li>{t.setupStep1}</li>
                  <li>{t.setupStep2}</li>
                  <li>{t.setupStep3}</li>
                </ol>

                <p className="text-xs text-[var(--status-warn)]">{t.setupBlockedNote}</p>

                <div className="pt-2">
                  <button type="button" onClick={onSignOut} className={buttonSecondaryClass}>
                    <LogOut className="w-4 h-4" aria-hidden="true" />
                    <span>{t.signOut}</span>
                  </button>
                </div>
              </div>
            )}

            {mode === 'access_denied' && (
              <div className="space-y-5">
                <div className="inline-flex items-center gap-2 text-sm font-medium text-[var(--status-missed)]">
                  <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                  <span>{t.accessDeniedTitle}</span>
                </div>
                <p className="text-sm text-ink-secondary leading-relaxed">{t.accessDeniedDesc}</p>
                {user?.email && (
                  <p dir="ltr" className="text-xs font-mono text-ink-muted">
                    {user.email}
                  </p>
                )}
                <button type="button" onClick={onSignOut} className={buttonSecondaryClass}>
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  <span>{t.signOut}</span>
                </button>
              </div>
            )}

            {mode === 'email_unverified' && (
              <div className="space-y-5">
                <div className="inline-flex items-center gap-2 text-sm font-medium text-[var(--status-warn)]">
                  <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                  <span>{t.verifyEmailTitle}</span>
                </div>
                <p className="text-sm text-ink-secondary leading-relaxed">{t.verifyEmailDesc}</p>
                <button type="button" onClick={onSignOut} className={buttonSecondaryClass}>
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  <span>{t.signOut}</span>
                </button>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 relative min-h-[260px] lg:min-h-[540px] bg-surface-muted overflow-hidden">
            <img
              src={AUTH_IMAGE}
              alt="Quiet morning study desk with an open linen journal and arched window"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent pointer-events-none" />
            <div className="absolute bottom-5 inset-x-5 text-white text-xs opacity-90">
              <span>{t.appSubtitle}</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
