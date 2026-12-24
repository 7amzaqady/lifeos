import { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2, Check, X, Minus } from 'lucide-react';
import type { AppLanguage, Habit, HabitEntry, TrackStatus, WeekStartDay } from '../../types/models';
import { getT } from '../../i18n/translations';
import { STARTER_HABITS, TASK_CATEGORIES } from '../../data/surahs';
import { formatShortWeekday, getDateRange, getWeekEnd, getWeekStart, makeSafeId } from '../../lib/dateUtils';
import { calculateHabitStreaks, calculateHabitWindowRate } from '../../lib/analytics';
import {
  EmptyState,
  Field,
  Modal,
  Panel,
  SectionTitle,
  StatusToggle3State,
  buttonPrimaryClass,
  buttonSecondaryClass,
  inputClass,
} from '../ui/Primitives';
import { ConfirmDialog } from '../Toast';

interface HabitsSectionProps {
  habits: Habit[];
  entries: HabitEntry[];
  todayKey: string;
  selectedDate: string;
  weekStart: WeekStartDay;
  lang: AppLanguage;
  onCreateHabit: (id: string, data: Record<string, unknown>) => Promise<void>;
  onUpdateHabit: (id: string, updates: Record<string, unknown>) => Promise<void>;
  onDeleteHabit: (id: string) => Promise<void>;
  onSetHabitStatus: (habitId: string, dateKey: string, status: TrackStatus) => Promise<void>;
}

export function HabitsSection({
  habits,
  entries,
  todayKey,
  selectedDate,
  weekStart,
  lang,
  onCreateHabit,
  onUpdateHabit,
  onDeleteHabit,
  onSetHabitStatus,
}: HabitsSectionProps) {
  const t = getT(lang);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Habit | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [showInactive, setShowInactive] = useState(false);

  const [name, setName] = useState('');
  const [category, setCategory] = useState('personal');
  const [description, setDescription] = useState('');
  const [frequency, setFrequency] = useState<'daily' | 'weekly'>('daily');
  const [targetCount, setTargetCount] = useState('1');
  const [reminderTime, setReminderTime] = useState('');
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const weekDays = useMemo(
    () => getDateRange(getWeekStart(selectedDate, weekStart), getWeekEnd(selectedDate, weekStart)),
    [selectedDate, weekStart]
  );

  const entryMap = useMemo(() => {
    const map = new Map<string, TrackStatus>();
    for (const e of entries) {
      map.set(`${e.habitId}_${e.dateKey}`, e.status);
    }
    return map;
  }, [entries]);

  const displayedHabits = useMemo(
    () => habits.filter((h) => (showInactive ? true : h.active)),
    [habits, showInactive]
  );

  const openCreate = () => {
    setEditing(null);
    setName('');
    setCategory('personal');
    setDescription('');
    setFrequency('daily');
    setTargetCount('1');
    setReminderTime('');
    setActive(true);
    setModalOpen(true);
  };

  const openEdit = (h: Habit) => {
    setEditing(h);
    setName(h.name);
    setCategory(h.category);
    setDescription(h.description || '');
    setFrequency(h.frequency);
    setTargetCount(String(h.targetCount));
    setReminderTime(h.reminderTime || '');
    setActive(h.active);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const payload = {
        name: name.trim().slice(0, 120),
        category,
        description: description.trim().slice(0, 600),
        frequency,
        targetCount: Math.max(1, Math.min(50, Number(targetCount) || 1)),
        reminderTime: reminderTime.trim().slice(0, 10),
        active,
      };
      if (editing) {
        await onUpdateHabit(editing.id, payload);
      } else {
        await onCreateHabit(makeSafeId('habit'), payload);
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleCycleStatus = async (habitId: string, dk: string) => {
    const current = entryMap.get(`${habitId}_${dk}`) || 'untracked';
    const next: TrackStatus =
      current === 'untracked'
        ? 'completed'
        : current === 'completed'
        ? 'not_completed'
        : 'untracked';
    await onSetHabitStatus(habitId, dk, next);
  };

  const handleAddStarter = async (starter: (typeof STARTER_HABITS)[number]) => {
    await onCreateHabit(makeSafeId('habit'), {
      name: lang === 'ar' ? starter.nameAr : starter.nameEn,
      category: starter.category,
      description: '',
      frequency: starter.frequency,
      targetCount: 1,
      active: true,
    });
  };

  const catLabel = (id: string) => TASK_CATEGORIES.find((c) => c.id === id)?.[lang] || id;

  return (
    <div className="space-y-6">
      <SectionTitle
        title={t.nav.habits}
        subtitle={
          lang === 'ar'
            ? 'تتبّع العادات اليومية والأسبوعية بسجل تاريخي محفوظ دون حذف عند التعديل أو الإيقاف.'
            : 'Track daily and weekly habits with permanent history preserved when edited or paused.'
        }
        action={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowInactive((v) => !v)}
              className={buttonSecondaryClass}
            >
              {showInactive
                ? lang === 'ar'
                  ? 'إخفاء المتوقفة'
                  : 'Hide Inactive'
                : lang === 'ar'
                ? 'عرض المتوقفة'
                : 'Show Inactive'}
            </button>
            <button type="button" onClick={openCreate} className={buttonPrimaryClass}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{lang === 'ar' ? 'عادة جديدة' : 'New Habit'}</span>
            </button>
          </div>
        }
      />

      {/* Suggested Starter Habits */}
      {habits.length === 0 && (
        <Panel className="space-y-3">
          <h2 className="text-sm font-semibold text-ink">
            {lang === 'ar' ? 'عادات مقترحة للبدء' : 'Suggested Starter Habits'}
          </h2>
          <div className="flex flex-wrap gap-2">
            {STARTER_HABITS.map((s) => (
              <button
                key={s.nameEn}
                type="button"
                onClick={() => handleAddStarter(s)}
                className={buttonSecondaryClass}
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{lang === 'ar' ? s.nameAr : s.nameEn}</span>
              </button>
            ))}
          </div>
        </Panel>
      )}

      {displayedHabits.length === 0 ? (
        <EmptyState
          title={lang === 'ar' ? 'لا توجد عادات نشطة' : 'No active habits'}
          description={
            lang === 'ar'
              ? 'أضف عاداتك الخاصة أو اختر من العادات المقترحة أعلاه.'
              : 'Create a custom habit or choose one of the suggested starter habits above.'
          }
          actionLabel={lang === 'ar' ? 'إضافة عادة' : 'Add Habit'}
          onAction={openCreate}
        />
      ) : (
        <>
          {/* Daily checklist */}
          <Panel className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-ink">
                {lang === 'ar' ? `قائمة يوم ${selectedDate}` : `Checklist for ${selectedDate}`}
              </h2>
            </div>
            <ul className="divide-y divide-line">
              {displayedHabits.map((h) => {
                const status = entryMap.get(`${h.id}_${selectedDate}`) || 'untracked';
                const streak = calculateHabitStreaks(h.id, entries, todayKey);
                const weekRate = calculateHabitWindowRate(h, entries, weekDays, todayKey);
                return (
                  <li
                    key={h.id}
                    className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={`text-sm font-semibold ${h.active ? 'text-ink' : 'text-ink-muted'}`}>
                          {h.name}
                        </span>
                        {!h.active && (
                          <span className="text-xs text-ink-muted">
                            ({lang === 'ar' ? 'متوقفة' : 'Inactive'})
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-ink-muted flex flex-wrap items-center gap-x-2 gap-y-1 font-mono tabular-nums">
                        <span className="font-sans">{catLabel(h.category)}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {lang === 'ar' ? 'السلسلة الحالية' : 'Current'}: {streak.current}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {lang === 'ar' ? 'أفضل سلسلة' : 'Best'}: {streak.best}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {lang === 'ar' ? 'الأسبوع' : 'Week'}:{' '}
                          {weekRate.rate !== null ? `${weekRate.rate}%` : '—'}
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <StatusToggle3State
                        value={status}
                        lang={lang}
                        label={h.name}
                        onChange={(next) => onSetHabitStatus(h.id, selectedDate, next)}
                      />
                      <button
                        type="button"
                        onClick={() => openEdit(h)}
                        aria-label={`${t.edit} ${h.name}`}
                        className="p-2 rounded-lg text-ink-secondary hover:text-ink hover:bg-surface-muted cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteId(h.id)}
                        aria-label={`${t.delete} ${h.name}`}
                        className="p-2 rounded-lg text-ink-secondary hover:text-[var(--status-missed)] hover:bg-surface-muted cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Panel>

          {/* Weekly Calendar Grid */}
          <Panel className="space-y-4 overflow-x-auto">
            <h2 className="text-base font-semibold text-ink">
              {lang === 'ar' ? 'الجدول الأسبوعي للعادات' : 'Weekly Habit Calendar'}
            </h2>
            <table className="w-full min-w-[600px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-line text-xs text-ink-muted">
                  <th className="text-start py-2.5 pe-4 font-medium">{t.habits}</th>
                  {weekDays.map((dk) => (
                    <th key={dk} className="text-center py-2.5 px-2 font-medium">
                      <div>{formatShortWeekday(dk, lang)}</div>
                      <div className="font-mono tabular-nums">{dk.slice(8)}</div>
                    </th>
                  ))}
                  <th className="text-end py-2.5 ps-4 font-medium">
                    {lang === 'ar' ? 'الالتزام' : 'Rate'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {displayedHabits.map((h) => {
                  const rate = calculateHabitWindowRate(h, entries, weekDays, todayKey);
                  return (
                    <tr key={h.id}>
                      <td className="py-3 pe-4 font-medium text-ink">{h.name}</td>
                      {weekDays.map((dk) => {
                        const st = entryMap.get(`${h.id}_${dk}`) || 'untracked';
                        return (
                          <td key={dk} className="text-center py-2 px-1">
                            <button
                              type="button"
                              onClick={() => handleCycleStatus(h.id, dk)}
                              title={`${h.name} · ${dk}`}
                              className={`mx-auto w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                                st === 'completed'
                                  ? 'bg-[var(--status-done)] text-white'
                                  : st === 'not_completed'
                                  ? 'bg-[var(--status-missed)] text-white'
                                  : 'bg-surface-muted text-ink-muted hover:bg-surface-hover'
                              }`}
                            >
                              {st === 'completed' ? (
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : st === 'not_completed' ? (
                                <X className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                            </button>
                          </td>
                        );
                      })}
                      <td className="text-end py-3 ps-4 font-mono text-xs tabular-nums text-ink-secondary">
                        {rate.rate !== null ? `${rate.rate}%` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Panel>
        </>
      )}

      <Modal
        open={modalOpen}
        title={editing ? (lang === 'ar' ? 'تعديل العادة' : 'Edit Habit') : lang === 'ar' ? 'عادة جديدة' : 'New Habit'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Field label={lang === 'ar' ? 'اسم العادة' : 'Habit Name'} htmlFor="habit-name">
            <input
              id="habit-name"
              required
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label={lang === 'ar' ? 'الوصف' : 'Description'} htmlFor="habit-desc">
            <textarea
              id="habit-desc"
              rows={2}
              maxLength={600}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={inputClass}
            />
          </Field>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label={lang === 'ar' ? 'التصنيف' : 'Category'} htmlFor="habit-cat">
              <select id="habit-cat" value={category} onChange={(e) => setCategory(e.target.value)} className={inputClass}>
                {TASK_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c[lang]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={lang === 'ar' ? 'التكرار' : 'Frequency'} htmlFor="habit-freq">
              <select
                id="habit-freq"
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as 'daily' | 'weekly')}
                className={inputClass}
              >
                <option value="daily">{lang === 'ar' ? 'يومي' : 'Daily'}</option>
                <option value="weekly">{lang === 'ar' ? 'أسبوعي' : 'Weekly'}</option>
              </select>
            </Field>
            <Field label={lang === 'ar' ? 'الهدف' : 'Target Count'} htmlFor="habit-target">
              <input
                id="habit-target"
                type="number"
                min={1}
                max={50}
                value={targetCount}
                onChange={(e) => setTargetCount(e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label={lang === 'ar' ? 'تذكير اختياري (HH:MM)' : 'Optional Reminder'} htmlFor="habit-rem">
              <input
                id="habit-rem"
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className={inputClass}
              />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="rounded border-line"
            />
            <span>{lang === 'ar' ? 'العادة نشطة' : 'Habit is active'}</span>
          </label>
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
        description={
          lang === 'ar'
            ? 'سيتم حذف تعريف العادة مع الاحتفاظ بالسجلات التاريخية السابقة.'
            : 'This removes the habit definition while keeping past historical logs intact.'
        }
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        onCancel={() => setDeleteId(null)}
        onConfirm={async () => {
          if (deleteId) await onDeleteHabit(deleteId);
          setDeleteId(null);
        }}
      />
    </div>
  );
}
