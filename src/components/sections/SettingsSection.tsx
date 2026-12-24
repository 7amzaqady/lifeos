import { useRef, useState } from 'react';
import { Copy, Check, Download, LogOut, Trash2, Upload } from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  AppLanguage,
  LifeOSData,
  ThemeMode,
  WeekStartDay,
} from '../../types/models';
import { getT } from '../../i18n/translations';
import { COMMON_TIMEZONES } from '../../lib/dateUtils';
import { serializeBackup, validateBackupJson, type LifeOSBackupPayload } from '../../lib/backup';
import { OWNER_UID } from '../../config/owner';
import {
  Field,
  Panel,
  SectionTitle,
  buttonPrimaryClass,
  buttonSecondaryClass,
  inputClass,
} from '../ui/Primitives';
import { ConfirmDialog } from '../Toast';

interface SettingsSectionProps {
  user: User;
  data: LifeOSData;
  lang: AppLanguage;
  theme: ThemeMode;
  timezone: string;
  showHijri: boolean;
  weekStart: WeekStartDay;
  onUpdatePrefs: (updates: {
    displayName?: string;
    timezone?: string;
    language?: AppLanguage;
    theme?: ThemeMode;
    showHijri?: boolean;
    weekStart?: WeekStartDay;
  }) => Promise<void>;
  onImportBackup: (payload: LifeOSBackupPayload) => Promise<number>;
  onDeleteAll: () => Promise<void>;
  onSignOut: () => void;
  onNotify: (kind: 'success' | 'error', msg: string) => void;
}

export function SettingsSection({
  user,
  data,
  lang,
  theme,
  timezone,
  showHijri,
  weekStart,
  onUpdatePrefs,
  onImportBackup,
  onDeleteAll,
  onSignOut,
  onNotify,
}: SettingsSectionProps) {
  const t = getT(lang);
  const fileRef = useRef<HTMLInputElement>(null);
  const [displayName, setDisplayName] = useState(data.profile?.displayName || user.displayName || '');
  const [copied, setCopied] = useState(false);
  const [wipeOpen, setWipeOpen] = useState(false);
  const [wipeConfirmText, setWipeConfirmText] = useState('');
  const [importing, setImporting] = useState(false);

  const handleCopyUid = async () => {
    try {
      await navigator.clipboard.writeText(user.uid);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleExport = () => {
    const json = serializeBackup(data);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `my-life-os-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('success', lang === 'ar' ? 'تم تصدير النسخة الاحتياطية.' : 'Backup exported.');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const text = await file.text();
      const validation = validateBackupJson(text);
      if (!validation.valid || !validation.payload) {
        onNotify('error', validation.error || t.errorGeneric);
        return;
      }
      const count = await onImportBackup(validation.payload);
      onNotify(
        'success',
        lang === 'ar' ? `تم استيراد ${count} سجل بنجاح.` : `Imported ${count} records successfully.`
      );
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <SectionTitle
        title={t.nav.settings}
        subtitle={
          lang === 'ar'
            ? 'تفضيلات الحساب والتوقيت واللغة والنسخ الاحتياطي وإدارة البيانات.'
            : 'Account info, timezone, language, theme, backup export/import, and data controls.'
        }
      />

      {/* Account Info */}
      <Panel className="space-y-4">
        <h2 className="text-base font-semibold text-ink">
          {lang === 'ar' ? 'معلومات الحساب' : 'Account Information'}
        </h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label={lang === 'ar' ? 'الاسم المعروض' : 'Display Name'} htmlFor="set-name">
            <div className="flex gap-2">
              <input
                id="set-name"
                maxLength={120}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className={inputClass}
              />
              <button
                type="button"
                onClick={() => onUpdatePrefs({ displayName: displayName.trim() || 'Owner' })}
                className={buttonPrimaryClass}
              >
                {t.save}
              </button>
            </div>
          </Field>
          <Field label={lang === 'ar' ? 'البريد الإلكتروني' : 'Email'}>
            <p dir="ltr" className="px-3.5 py-2.5 text-sm font-mono bg-surface-muted border border-line rounded-lg text-ink-secondary truncate">
              {user.email || '—'}
            </p>
          </Field>
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-ink-secondary">
            OWNER_UID ({user.uid === OWNER_UID ? (lang === 'ar' ? 'مطابق ومفعّل' : 'Verified') : 'Check'})
          </span>
          <div className="flex flex-col sm:flex-row gap-2">
            <code dir="ltr" className="flex-1 px-3.5 py-2.5 text-xs font-mono bg-surface-muted border border-line rounded-lg text-ink break-all">
              {user.uid}
            </code>
            <button type="button" onClick={handleCopyUid} className={buttonSecondaryClass}>
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? t.copied : t.copyUid}</span>
            </button>
          </div>
        </div>

        <div className="pt-2">
          <button type="button" onClick={onSignOut} className={buttonSecondaryClass}>
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>{t.signOut}</span>
          </button>
        </div>
      </Panel>

      {/* Preferences */}
      <Panel className="space-y-4">
        <h2 className="text-base font-semibold text-ink">
          {lang === 'ar' ? 'التفضيلات' : 'Preferences'}
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Field label={lang === 'ar' ? 'المنطقة الزمنية' : 'Timezone'} htmlFor="set-tz">
            <select
              id="set-tz"
              value={timezone}
              onChange={(e) => onUpdatePrefs({ timezone: e.target.value })}
              className={inputClass}
            >
              {COMMON_TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </Field>

          <Field label={lang === 'ar' ? 'اللغة' : 'Language'} htmlFor="set-lang">
            <select
              id="set-lang"
              value={lang}
              onChange={(e) => onUpdatePrefs({ language: e.target.value as AppLanguage })}
              className={inputClass}
            >
              <option value="ar">العربية (RTL)</option>
              <option value="en">English (LTR)</option>
            </select>
          </Field>

          <Field label={lang === 'ar' ? 'المظهر' : 'Theme'} htmlFor="set-theme">
            <select
              id="set-theme"
              value={theme}
              onChange={(e) => onUpdatePrefs({ theme: e.target.value as ThemeMode })}
              className={inputClass}
            >
              <option value="light">{t.themeLight}</option>
              <option value="dark">{t.themeDark}</option>
            </select>
          </Field>

          <Field label={lang === 'ar' ? 'بداية الأسبوع' : 'Week Start'} htmlFor="set-wk">
            <select
              id="set-wk"
              value={weekStart}
              onChange={(e) => onUpdatePrefs({ weekStart: e.target.value as WeekStartDay })}
              className={inputClass}
            >
              <option value="monday">{lang === 'ar' ? 'الإثنين' : 'Monday'}</option>
              <option value="saturday">{lang === 'ar' ? 'السبت' : 'Saturday'}</option>
              <option value="sunday">{lang === 'ar' ? 'الأحد' : 'Sunday'}</option>
            </select>
          </Field>
        </div>

        <label className="flex items-center gap-2 text-sm text-ink cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={showHijri}
            onChange={(e) => onUpdatePrefs({ showHijri: e.target.checked })}
            className="rounded border-line"
          />
          <span>{lang === 'ar' ? 'إظهار التاريخ الهجري بجانب الميلادي' : 'Display Hijri date alongside Gregorian'}</span>
        </label>
      </Panel>

      {/* Backup & Restore */}
      <Panel className="space-y-4">
        <h2 className="text-base font-semibold text-ink">
          {lang === 'ar' ? 'النسخ الاحتياطي والاستعادة' : 'Backup & Restore'}
        </h2>
        <p className="text-sm text-ink-secondary leading-relaxed">
          {lang === 'ar'
            ? 'صدّر جميع سجلاتك مع التواريخ التاريخية بصيغة JSON، أو استعد نسخة احتياطية صالحة.'
            : 'Export all records preserving historical date keys as JSON, or restore a valid backup file.'}
        </p>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={handleExport} className={buttonPrimaryClass}>
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>{lang === 'ar' ? 'تصدير JSON' : 'Export JSON'}</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            disabled={importing}
            onClick={() => fileRef.current?.click()}
            className={buttonSecondaryClass}
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            <span>{importing ? t.loading : lang === 'ar' ? 'استيراد JSON' : 'Import JSON'}</span>
          </button>
        </div>
      </Panel>

      {/* Danger Zone */}
      <Panel className="space-y-4 border-[var(--status-missed)]/40">
        <h2 className="text-base font-semibold text-[var(--status-missed)]">
          {lang === 'ar' ? 'حذف جميع السجلات الشخصية' : 'Delete All Personal Records'}
        </h2>
        <p className="text-sm text-ink-secondary leading-relaxed">
          {lang === 'ar'
            ? 'سيؤدي هذا الإجراء إلى حذف المهام والعادات والسجلات والمذكّرات نهائيًا. يُنصح بتصدير نسخة احتياطية أولًا.'
            : 'This permanently deletes all tasks, habits, logs, reviews, and journal entries. Export a backup first.'}
        </p>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            value={wipeConfirmText}
            onChange={(e) => setWipeConfirmText(e.target.value)}
            placeholder={lang === 'ar' ? 'اكتب DELETE للتأكيد' : 'Type DELETE to confirm'}
            className={`${inputClass} sm:max-w-xs`}
            dir="ltr"
          />
          <button
            type="button"
            disabled={wipeConfirmText !== 'DELETE'}
            onClick={() => setWipeOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-[var(--status-missed)] text-white hover:opacity-90 disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
            <span>{lang === 'ar' ? 'حذف نهائي' : 'Delete All'}</span>
          </button>
        </div>
      </Panel>

      <ConfirmDialog
        open={wipeOpen}
        title={t.confirmDeleteTitle}
        description={
          lang === 'ar'
            ? 'هل أنت متأكد تمامًا من حذف جميع سجلاتك الشخصية من قاعدة البيانات؟'
            : 'Are you absolutely sure you want to delete every personal record from Firestore?'
        }
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        onCancel={() => setWipeOpen(false)}
        onConfirm={async () => {
          setWipeOpen(false);
          setWipeConfirmText('');
          await onDeleteAll();
        }}
      />
    </div>
  );
}
