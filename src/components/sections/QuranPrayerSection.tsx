import { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import type {
  AppLanguage,
  PrayerKey,
  PrayerLog,
  QuranLog,
  TrackStatus,
  WeekStartDay,
} from '../../types/models';
import { getT } from '../../i18n/translations';
import { SURAHS } from '../../data/surahs';
import {
  getDateRange,
  getMonthKey,
  getMonthRange,
  getWeekEnd,
  getWeekStart,
  makeSafeId,
} from '../../lib/dateUtils';
import { PRAYER_KEYS, calculatePrayerDaySummary, round1 } from '../../lib/analytics';
import {
  EmptyState,
  Field,
  Modal,
  Panel,
  ProgressBar,
  SectionTitle,
  StatusToggle3State,
  buttonPrimaryClass,
  buttonSecondaryClass,
  inputClass,
} from '../ui/Primitives';
import { ConfirmDialog } from '../Toast';

interface QuranPrayerSectionProps {
  quranLogs: QuranLog[];
  prayerLogs: PrayerLog[];
  dailyTarget: number;
  selectedDate: string;
  todayKey: string;
  weekStart: WeekStartDay;
  lang: AppLanguage;
  onUpdateTarget: (pages: number) => Promise<void>;
  onCreateQuran: (id: string, data: Record<string, unknown>) => Promise<void>;
  onDeleteQuran: (id: string) => Promise<void>;
  onUpsertPrayer: (
    dateKey: string,
    data: Pick<PrayerLog, 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha' | 'notes'>
  ) => Promise<void>;
}

export function QuranPrayerSection({
  quranLogs,
  prayerLogs,
  dailyTarget,
  selectedDate,
  todayKey,
  weekStart,
  lang,
  onUpdateTarget,
  onCreateQuran,
  onDeleteQuran,
  onUpsertPrayer,
}: QuranPrayerSectionProps) {
  const t = getT(lang);
  const [tab, setTab] = useState<'quran' | 'prayer'>('quran');
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [targetInput, setTargetInput] = useState(String(dailyTarget));

  const [dateKey, setDateKey] = useState(selectedDate);
  const [surahNumber, setSurahNumber] = useState('1');
  const [pages, setPages] = useState('4');
  const [verses, setVerses] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('20');
  const [memorizationNote, setMemorizationNote] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const weekDays = useMemo(
    () => getDateRange(getWeekStart(selectedDate, weekStart), getWeekEnd(selectedDate, weekStart)),
    [selectedDate, weekStart]
  );
  const monthRange = useMemo(() => getMonthRange(getMonthKey(selectedDate)), [selectedDate]);

  const quranStats = useMemo(() => {
    const todayPages = round1(
      quranLogs.filter((q) => q.dateKey === selectedDate).reduce((s, q) => s + q.pages, 0)
    );
    const weekSet = new Set(weekDays);
    const weekPages = round1(
      quranLogs.filter((q) => weekSet.has(q.dateKey)).reduce((s, q) => s + q.pages, 0)
    );
    const monthPages = round1(
      quranLogs
        .filter((q) => q.dateKey >= monthRange.start && q.dateKey <= monthRange.end)
        .reduce((s, q) => s + q.pages, 0)
    );
    const totalPages = round1(quranLogs.reduce((s, q) => s + q.pages, 0));
    const chartData = weekDays.map((dk) => ({
      day: dk.slice(5),
      pages: round1(quranLogs.filter((q) => q.dateKey === dk).reduce((s, q) => s + q.pages, 0)),
    }));
    return { todayPages, weekPages, monthPages, totalPages, chartData };
  }, [quranLogs, selectedDate, weekDays, monthRange]);

  const currentPrayerLog = useMemo(
    () =>
      prayerLogs.find((p) => p.dateKey === selectedDate) || {
        dateKey: selectedDate,
        fajr: 'untracked' as TrackStatus,
        dhuhr: 'untracked' as TrackStatus,
        asr: 'untracked' as TrackStatus,
        maghrib: 'untracked' as TrackStatus,
        isha: 'untracked' as TrackStatus,
        notes: '',
      },
    [prayerLogs, selectedDate]
  );

  const prayerStats = useMemo(() => {
    const calcWindow = (days: string[]) => {
      let completed = 0;
      let missed = 0;
      let untracked = 0;
      for (const dk of days) {
        if (dk > todayKey) continue;
        const found = prayerLogs.find((p) => p.dateKey === dk);
        const s = calculatePrayerDaySummary(found);
        completed += s.completed;
        missed += s.missed;
        untracked += s.untracked;
      }
      const tracked = completed + missed;
      return {
        completed,
        missed,
        untracked,
        tracked,
        rate: tracked > 0 ? Math.round((completed / tracked) * 100) : null,
      };
    };
    return {
      week: calcWindow(weekDays),
      month: calcWindow(monthRange.days),
    };
  }, [prayerLogs, weekDays, monthRange.days, todayKey]);

  const handleSaveQuran = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(surahNumber) || 1;
    const surah = SURAHS.find((s) => s.number === num) || SURAHS[0];
    setSaving(true);
    try {
      await onCreateQuran(makeSafeId('quran'), {
        dateKey,
        surahName: lang === 'ar' ? surah.ar : surah.en,
        surahNumber: surah.number,
        pages: Math.max(0, Math.min(604, Number(pages) || 0)),
        verses: verses ? Math.max(0, Math.min(6236, Number(verses))) : undefined,
        durationMinutes: Math.max(0, Math.min(1440, Number(durationMinutes) || 0)),
        memorizationNote: memorizationNote.trim().slice(0, 500),
        notes: notes.trim().slice(0, 1500),
      });
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handlePrayerChange = async (prayerKey: PrayerKey, status: TrackStatus) => {
    await onUpsertPrayer(selectedDate, {
      fajr: currentPrayerLog.fajr,
      dhuhr: currentPrayerLog.dhuhr,
      asr: currentPrayerLog.asr,
      maghrib: currentPrayerLog.maghrib,
      isha: currentPrayerLog.isha,
      notes: currentPrayerLog.notes || '',
      [prayerKey]: status,
    });
  };

  const sortedQuran = useMemo(
    () => [...quranLogs].sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
    [quranLogs]
  );

  return (
    <div className="space-y-6">
      <SectionTitle
        title={t.nav.quran_prayer}
        subtitle={
          lang === 'ar'
            ? 'مساحة هادئة وخاصة لمتابعة التلاوة والحفظ والصلوات الخمس دون افتراض أي سجل غير مُدوّن.'
            : 'A quiet, private space to log Quran reading and five daily prayers without assuming unrecorded entries.'
        }
        action={
          tab === 'quran' ? (
            <button
              type="button"
              onClick={() => {
                setDateKey(selectedDate);
                setModalOpen(true);
              }}
              className={buttonPrimaryClass}
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{lang === 'ar' ? 'تسجيل تلاوة' : 'Log Reading'}</span>
            </button>
          ) : null
        }
      />

      <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-surface-muted">
        <button
          type="button"
          onClick={() => setTab('quran')}
          className={`px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
            tab === 'quran' ? 'bg-surface text-ink shadow-xs' : 'text-ink-secondary hover:text-ink'
          }`}
        >
          {t.tabs.quran}
        </button>
        <button
          type="button"
          onClick={() => setTab('prayer')}
          className={`px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
            tab === 'prayer' ? 'bg-surface text-ink shadow-xs' : 'text-ink-secondary hover:text-ink'
          }`}
        >
          {t.tabs.prayer}
        </button>
      </div>

      {tab === 'quran' ? (
        <div className="space-y-6">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Panel className="space-y-2">
              <p className="text-xs text-ink-muted">{lang === 'ar' ? 'اليوم' : 'Today'}</p>
              <p className="font-mono text-2xl font-semibold tabular-nums text-ink">
                {quranStats.todayPages} / {dailyTarget} {t.pagesShort}
              </p>
              <ProgressBar
                value={dailyTarget > 0 ? (quranStats.todayPages / dailyTarget) * 100 : 0}
                color="var(--area-quran)"
                height="h-1.5"
              />
            </Panel>
            <Panel className="space-y-1">
              <p className="text-xs text-ink-muted">{lang === 'ar' ? 'الأسبوع' : 'This Week'}</p>
              <p className="font-mono text-2xl font-semibold tabular-nums text-ink">
                {quranStats.weekPages} {t.pagesShort}
              </p>
            </Panel>
            <Panel className="space-y-1">
              <p className="text-xs text-ink-muted">{lang === 'ar' ? 'الشهر' : 'This Month'}</p>
              <p className="font-mono text-2xl font-semibold tabular-nums text-ink">
                {quranStats.monthPages} {t.pagesShort}
              </p>
            </Panel>
            <Panel className="space-y-1">
              <p className="text-xs text-ink-muted">{lang === 'ar' ? 'الإجمالي المسجّل' : 'Total Logged'}</p>
              <p className="font-mono text-2xl font-semibold tabular-nums text-ink">
                {quranStats.totalPages} {t.pagesShort}
              </p>
            </Panel>
          </div>

          <div className="grid lg:grid-cols-3 gap-6">
            <Panel className="lg:col-span-2 space-y-4">
              <h2 className="text-base font-semibold text-ink">
                {lang === 'ar' ? 'صفحات الأسبوع' : 'Weekly Reading Pages'}
              </h2>
              <div className="h-56 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={quranStats.chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                    <XAxis dataKey="day" tick={{ fill: 'var(--text-muted)', fontSize: 12 }} />
                    <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 12 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                        borderRadius: 8,
                      }}
                    />
                    <Bar dataKey="pages" fill="var(--area-quran)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>

            <Panel className="space-y-4">
              <h2 className="text-base font-semibold text-ink">
                {lang === 'ar' ? 'الهدف اليومي' : 'Daily Target'}
              </h2>
              <p className="text-xs text-ink-secondary leading-relaxed">
                {lang === 'ar'
                  ? 'حدّد عدد الصفحات اليومي الذي يناسبك للاستمرارية الهادئة.'
                  : 'Set a sustainable daily page target that supports steady reading.'}
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onUpdateTarget(Math.max(1, Math.min(604, Number(targetInput) || 4)));
                }}
                className="flex gap-2"
              >
                <input
                  type="number"
                  min={1}
                  max={604}
                  value={targetInput}
                  onChange={(e) => setTargetInput(e.target.value)}
                  className={inputClass}
                />
                <button type="submit" className={buttonPrimaryClass}>
                  {t.save}
                </button>
              </form>
            </Panel>
          </div>

          {sortedQuran.length === 0 ? (
            <EmptyState
              title={lang === 'ar' ? 'لا توجد سجلات تلاوة بعد' : 'No Quran logs yet'}
              description={
                lang === 'ar'
                  ? 'سجّل أول جلسة تلاوة أو حفظ لتظهر إحصائياتك الأسبوعية والشهرية.'
                  : 'Record your first reading or memorization session to populate statistics.'
              }
              actionLabel={lang === 'ar' ? 'تسجيل تلاوة' : 'Log Reading'}
              onAction={() => setModalOpen(true)}
            />
          ) : (
            <Panel className="!p-0 overflow-hidden">
              <ul className="divide-y divide-line">
                {sortedQuran.map((entry) => (
                  <li key={entry.id} className="p-4 sm:p-5 flex items-start justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <p className="text-sm font-semibold text-ink">
                        {lang === 'ar' ? `سورة ${entry.surahName}` : entry.surahName}
                      </p>
                      <p className="text-xs text-ink-muted font-mono tabular-nums">
                        {entry.dateKey} · {entry.pages} {t.pagesShort}
                        {entry.verses ? ` · ${entry.verses} ${lang === 'ar' ? 'آية' : 'verses'}` : ''} ·{' '}
                        {entry.durationMinutes} {t.minutesShort}
                      </p>
                      {entry.memorizationNote && (
                        <p className="text-xs text-ink-secondary">{entry.memorizationNote}</p>
                      )}
                      {entry.notes && <p className="text-xs text-ink-muted">{entry.notes}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeleteId(entry.id)}
                      aria-label={t.delete}
                      className="p-2 rounded-lg text-ink-muted hover:text-[var(--status-missed)] cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid sm:grid-cols-2 gap-4">
            <Panel className="space-y-2">
              <p className="text-xs text-ink-muted">
                {lang === 'ar' ? 'التزام الأسبوع (المسجّل فقط)' : 'Weekly Consistency (Tracked Only)'}
              </p>
              <p className="font-mono text-2xl font-semibold tabular-nums text-ink">
                {prayerStats.week.rate !== null ? `${prayerStats.week.rate}%` : '—'}
              </p>
              <p className="text-xs text-ink-secondary tabular-nums">
                {prayerStats.week.completed} {t.completed} · {prayerStats.week.missed} {t.notCompleted} ·{' '}
                {prayerStats.week.untracked} {t.untracked}
              </p>
            </Panel>
            <Panel className="space-y-2">
              <p className="text-xs text-ink-muted">
                {lang === 'ar' ? 'التزام الشهر (المسجّل فقط)' : 'Monthly Consistency (Tracked Only)'}
              </p>
              <p className="font-mono text-2xl font-semibold tabular-nums text-ink">
                {prayerStats.month.rate !== null ? `${prayerStats.month.rate}%` : '—'}
              </p>
              <p className="text-xs text-ink-secondary tabular-nums">
                {prayerStats.month.completed} {t.completed} · {prayerStats.month.missed} {t.notCompleted} ·{' '}
                {prayerStats.month.untracked} {t.untracked}
              </p>
            </Panel>
          </div>

          <Panel className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-ink">
                {lang === 'ar' ? `صلوات يوم ${selectedDate}` : `Prayers for ${selectedDate}`}
              </h2>
              <span className="text-xs text-ink-muted">
                {lang === 'ar'
                  ? 'غير المسجّل يبقى منفصلًا ولا يُحسب مكتملًا أو فائتًا.'
                  : 'Unrecorded entries stay separate and are never assumed completed or missed.'}
              </span>
            </div>

            <ul className="divide-y divide-line">
              {PRAYER_KEYS.map((pKey) => (
                <li
                  key={pKey}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <span className="text-base font-medium text-ink">{t.prayers[pKey]}</span>
                  <StatusToggle3State
                    value={currentPrayerLog[pKey]}
                    lang={lang}
                    label={t.prayers[pKey]}
                    onChange={(next) => handlePrayerChange(pKey, next)}
                  />
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      )}

      <Modal
        open={modalOpen}
        title={lang === 'ar' ? 'تسجيل جلسة قرآن' : 'Log Quran Reading'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSaveQuran} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label={lang === 'ar' ? 'التاريخ' : 'Date'} htmlFor="q-date">
              <input
                id="q-date"
                type="date"
                required
                value={dateKey}
                onChange={(e) => setDateKey(e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label={lang === 'ar' ? 'السورة' : 'Surah'} htmlFor="q-surah">
              <select
                id="q-surah"
                value={surahNumber}
                onChange={(e) => setSurahNumber(e.target.value)}
                className={inputClass}
              >
                {SURAHS.map((s) => (
                  <option key={s.number} value={s.number}>
                    {s.number}. {lang === 'ar' ? s.ar : s.en}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={lang === 'ar' ? 'عدد الصفحات' : 'Pages'} htmlFor="q-pages">
              <input
                id="q-pages"
                type="number"
                step="0.5"
                min={0}
                max={604}
                required
                value={pages}
                onChange={(e) => setPages(e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label={lang === 'ar' ? 'عدد الآيات (اختياري)' : 'Verses (optional)'} htmlFor="q-verses">
              <input
                id="q-verses"
                type="number"
                min={0}
                max={6236}
                value={verses}
                onChange={(e) => setVerses(e.target.value)}
                className={inputClass}
              />
            </Field>
          </div>
          <Field label={lang === 'ar' ? 'المدة (دقيقة)' : 'Duration (minutes)'} htmlFor="q-dur">
            <input
              id="q-dur"
              type="number"
              min={0}
              max={1440}
              required
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label={lang === 'ar' ? 'تقدّم الحفظ (اختياري)' : 'Memorization Progress'} htmlFor="q-mem">
            <input
              id="q-mem"
              maxLength={500}
              value={memorizationNote}
              onChange={(e) => setMemorizationNote(e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label={lang === 'ar' ? 'ملاحظات شخصية' : 'Personal Notes'} htmlFor="q-notes">
            <textarea
              id="q-notes"
              rows={2}
              maxLength={1500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={inputClass}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={buttonSecondaryClass}>
              {t.cancel}
            </button>
            <button type="submit" disabled={saving} className={buttonPrimaryClass}>
              {t.save}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title={t.confirmDeleteTitle}
        description={t.confirmDeleteDesc}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        onCancel={() => setDeleteId(null)}
        onConfirm={async () => {
          if (deleteId) await onDeleteQuran(deleteId);
          setDeleteId(null);
        }}
      />
    </div>
  );
}
