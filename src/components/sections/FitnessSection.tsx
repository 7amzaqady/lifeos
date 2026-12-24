import { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AppLanguage, FitnessSession, WeekStartDay } from '../../types/models';
import { getT } from '../../i18n/translations';
import { ACTIVITY_TYPES } from '../../data/surahs';
import { getDateRange, getMonthKey, getMonthRange, getWeekEnd, getWeekStart, makeSafeId } from '../../lib/dateUtils';
import {
  EmptyState,
  Field,
  Modal,
  Panel,
  SectionTitle,
  buttonPrimaryClass,
  buttonSecondaryClass,
  inputClass,
} from '../ui/Primitives';
import { ConfirmDialog } from '../Toast';

interface FitnessSectionProps {
  sessions: FitnessSession[];
  selectedDate: string;
  weekStart: WeekStartDay;
  lang: AppLanguage;
  onCreate: (id: string, data: Record<string, unknown>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function FitnessSection({
  sessions,
  selectedDate,
  weekStart,
  lang,
  onCreate,
  onDelete,
}: FitnessSectionProps) {
  const t = getT(lang);
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [activityType, setActivityType] = useState(ACTIVITY_TYPES[lang][0]);
  const [dateKey, setDateKey] = useState(selectedDate);
  const [durationMinutes, setDurationMinutes] = useState('30');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const weekDays = useMemo(
    () => getDateRange(getWeekStart(selectedDate, weekStart), getWeekEnd(selectedDate, weekStart)),
    [selectedDate, weekStart]
  );
  const monthRange = useMemo(() => getMonthRange(getMonthKey(selectedDate)), [selectedDate]);

  const stats = useMemo(() => {
    const wSet = new Set(weekDays);
    const weekSessions = sessions.filter((s) => wSet.has(s.dateKey));
    const monthSessions = sessions.filter(
      (s) => s.dateKey >= monthRange.start && s.dateKey <= monthRange.end
    );
    const totalMinutes = sessions.reduce((sum, s) => sum + s.durationMinutes, 0);
    const chartData = weekDays.map((dk) => ({
      day: dk.slice(5),
      minutes: sessions
        .filter((s) => s.dateKey === dk)
        .reduce((sum, s) => sum + s.durationMinutes, 0),
    }));
    return {
      weekCount: weekSessions.length,
      monthCount: monthSessions.length,
      totalMinutes,
      chartData,
    };
  }, [sessions, weekDays, monthRange]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activityType.trim()) return;
    setSaving(true);
    try {
      await onCreate(makeSafeId('fit'), {
        dateKey,
        activityType: activityType.trim().slice(0, 100),
        durationMinutes: Math.max(0, Math.min(1440, Number(durationMinutes) || 0)),
        description: description.trim().slice(0, 500),
        notes: notes.trim().slice(0, 1500),
      });
      setDescription('');
      setNotes('');
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const sorted = useMemo(
    () => [...sessions].sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
    [sessions]
  );

  return (
    <div className="space-y-6">
      <SectionTitle
        title={t.nav.fitness}
        subtitle={
          lang === 'ar'
            ? 'متابعة بسيطة للنشاط البدني والاستمرارية والعافية العامة دون تتبّع الوزن أو السعرات.'
            : 'Practical physical activity tracking focused on movement, consistency, and well-being.'
        }
        action={
          <button
            type="button"
            onClick={() => {
              setDateKey(selectedDate);
              setModalOpen(true);
            }}
            className={buttonPrimaryClass}
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{lang === 'ar' ? 'تسجيل نشاط' : 'Log Activity'}</span>
          </button>
        }
      />

      <div className="grid sm:grid-cols-3 gap-4">
        <Panel className="space-y-1">
          <p className="text-xs text-ink-muted">{lang === 'ar' ? 'جلسات الأسبوع' : 'Weekly Sessions'}</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-ink">{stats.weekCount}</p>
        </Panel>
        <Panel className="space-y-1">
          <p className="text-xs text-ink-muted">{lang === 'ar' ? 'جلسات الشهر' : 'Monthly Sessions'}</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-ink">{stats.monthCount}</p>
        </Panel>
        <Panel className="space-y-1">
          <p className="text-xs text-ink-muted">{lang === 'ar' ? 'إجمالي المدة' : 'Total Duration'}</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-ink">
            {stats.totalMinutes} {t.minutesShort}
          </p>
        </Panel>
      </div>

      <Panel className="space-y-4">
        <h2 className="text-base font-semibold text-ink">
          {lang === 'ar' ? 'دقائق النشاط خلال الأسبوع' : 'Weekly Activity Minutes'}
        </h2>
        <div className="h-56 w-full" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={stats.chartData}>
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
              <Bar dataKey="minutes" fill="var(--area-fitness)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Panel>

      {sorted.length === 0 ? (
        <EmptyState
          title={lang === 'ar' ? 'لا توجد أنشطة مسجّلة بعد' : 'No activity sessions yet'}
          description={
            lang === 'ar'
              ? 'سجّل المشي أو التمارين المنزلية أو أي حركة يومية للحفاظ على نشاطك.'
              : 'Log a walk, home workout, or any healthy movement to track consistency.'
          }
          actionLabel={lang === 'ar' ? 'تسجيل نشاط' : 'Log Activity'}
          onAction={() => setModalOpen(true)}
        />
      ) : (
        <Panel className="!p-0 overflow-hidden">
          <ul className="divide-y divide-line">
            {sorted.map((ses) => (
              <li key={ses.id} className="p-4 sm:p-5 flex items-start justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <p className="text-sm font-semibold text-ink">{ses.activityType}</p>
                  <p className="text-xs text-ink-muted font-mono tabular-nums">
                    {ses.dateKey} · {ses.durationMinutes} {t.minutesShort}
                  </p>
                  {ses.description && <p className="text-xs text-ink-secondary">{ses.description}</p>}
                  {ses.notes && <p className="text-xs text-ink-muted">{ses.notes}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteId(ses.id)}
                  aria-label={t.delete}
                  className="p-2 text-ink-muted hover:text-[var(--status-missed)] cursor-pointer shrink-0"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <Modal
        open={modalOpen}
        title={lang === 'ar' ? 'تسجيل نشاط بدني' : 'Log Activity'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label={lang === 'ar' ? 'نوع النشاط' : 'Activity Type'} htmlFor="fit-type">
              <input
                id="fit-type"
                list="fit-type-suggestions"
                required
                maxLength={100}
                value={activityType}
                onChange={(e) => setActivityType(e.target.value)}
                className={inputClass}
              />
              <datalist id="fit-type-suggestions">
                {ACTIVITY_TYPES[lang].map((a) => (
                  <option key={a} value={a} />
                ))}
              </datalist>
            </Field>
            <Field label={lang === 'ar' ? 'التاريخ' : 'Date'} htmlFor="fit-date">
              <input
                id="fit-date"
                type="date"
                required
                value={dateKey}
                onChange={(e) => setDateKey(e.target.value)}
                className={inputClass}
              />
            </Field>
          </div>
          <Field label={lang === 'ar' ? 'المدة (دقيقة)' : 'Duration (minutes)'} htmlFor="fit-dur">
            <input
              id="fit-dur"
              type="number"
              min={0}
              max={1440}
              required
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label={lang === 'ar' ? 'وصف مختصر' : 'Description'} htmlFor="fit-desc">
            <input
              id="fit-desc"
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label={lang === 'ar' ? 'ملاحظات' : 'Notes'} htmlFor="fit-notes">
            <textarea
              id="fit-notes"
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
          if (deleteId) await onDelete(deleteId);
          setDeleteId(null);
        }}
      />
    </div>
  );
}
