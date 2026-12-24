import { useMemo, useState } from 'react';
import { Check, Pencil, Plus, Trash2 } from 'lucide-react';
import type {
  AppLanguage,
  Goal,
  GoalHorizon,
  GoalMilestone,
  GoalStatus,
  LifeOSData,
  LinkedArea,
} from '../../types/models';
import { getT } from '../../i18n/translations';
import { TASK_CATEGORIES } from '../../data/surahs';
import { makeSafeId } from '../../lib/dateUtils';
import { calculateGoalLiveProgress } from '../../lib/analytics';
import {
  EmptyState,
  Field,
  Modal,
  Panel,
  ProgressBar,
  SectionTitle,
  buttonPrimaryClass,
  buttonSecondaryClass,
  inputClass,
} from '../ui/Primitives';
import { ConfirmDialog } from '../Toast';

interface GoalsSectionProps {
  data: LifeOSData;
  selectedDate: string;
  todayKey: string;
  lang: AppLanguage;
  onCreate: (id: string, data: Record<string, unknown>) => Promise<void>;
  onUpdate: (id: string, updates: Record<string, unknown>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function GoalsSection({
  data,
  selectedDate,
  todayKey,
  lang,
  onCreate,
  onUpdate,
  onDelete,
}: GoalsSectionProps) {
  const t = getT(lang);
  const [horizonFilter, setHorizonFilter] = useState<'all' | GoalHorizon>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Goal | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [horizon, setHorizon] = useState<GoalHorizon>('monthly');
  const [category, setCategory] = useState('personal');
  const [startDate, setStartDate] = useState(selectedDate);
  const [targetDate, setTargetDate] = useState('');
  const [progressPercent, setProgressPercent] = useState('0');
  const [status, setStatus] = useState<GoalStatus>('active');
  const [linkedArea, setLinkedArea] = useState<LinkedArea>('none');
  const [targetMetricValue, setTargetMetricValue] = useState('');
  const [milestonesText, setMilestonesText] = useState('');
  const [saving, setSaving] = useState(false);

  const horizonLabel = (h: GoalHorizon) => {
    const map = {
      daily: lang === 'ar' ? 'يومي' : 'Daily',
      weekly: lang === 'ar' ? 'أسبوعي' : 'Weekly',
      monthly: lang === 'ar' ? 'شهري' : 'Monthly',
      long_term: lang === 'ar' ? 'طويل الأمد' : 'Long-term',
    };
    return map[h];
  };

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setDescription('');
    setHorizon('monthly');
    setCategory('personal');
    setStartDate(selectedDate);
    setTargetDate('');
    setProgressPercent('0');
    setStatus('active');
    setLinkedArea('none');
    setTargetMetricValue('');
    setMilestonesText('');
    setModalOpen(true);
  };

  const openEdit = (g: Goal) => {
    setEditing(g);
    setTitle(g.title);
    setDescription(g.description || '');
    setHorizon(g.horizon);
    setCategory(g.category);
    setStartDate(g.startDate);
    setTargetDate(g.targetDate || '');
    setProgressPercent(String(g.progressPercent));
    setStatus(g.status);
    setLinkedArea(g.linkedArea);
    setTargetMetricValue(g.targetMetricValue ? String(g.targetMetricValue) : '');
    setMilestonesText((g.milestones || []).map((m) => m.title).join('\n'));
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const existingByTitle = new Map((editing?.milestones || []).map((m) => [m.title, m]));
      const milestones: GoalMilestone[] = milestonesText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 25)
        .map((line) => existingByTitle.get(line) || { id: makeSafeId('ms'), title: line.slice(0, 160), completed: false });

      const payload = {
        title: title.trim().slice(0, 200),
        description: description.trim().slice(0, 1500),
        horizon,
        category,
        startDate,
        targetDate: targetDate || '',
        progressPercent: Math.max(0, Math.min(100, Number(progressPercent) || 0)),
        status,
        linkedArea,
        targetMetricValue: targetMetricValue ? Math.max(0, Math.min(100000, Number(targetMetricValue))) : undefined,
        milestones,
      };
      if (editing) await onUpdate(editing.id, payload);
      else await onCreate(makeSafeId('goal'), payload);
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleMilestone = async (goal: Goal, milestoneId: string) => {
    const nextMilestones = goal.milestones.map((m) =>
      m.id === milestoneId ? { ...m, completed: !m.completed } : m
    );
    const done = nextMilestones.filter((m) => m.completed).length;
    const nextProgress =
      goal.linkedArea === 'none' && nextMilestones.length > 0
        ? Math.round((done / nextMilestones.length) * 100)
        : goal.progressPercent;
    await onUpdate(goal.id, {
      milestones: nextMilestones,
      progressPercent: nextProgress,
      status: nextProgress >= 100 ? 'completed' : goal.status,
    });
  };

  const filtered = useMemo(
    () =>
      data.goals.filter((g) => (horizonFilter === 'all' ? true : g.horizon === horizonFilter)),
    [data.goals, horizonFilter]
  );

  return (
    <div className="space-y-6">
      <SectionTitle
        title={t.nav.goals}
        subtitle={
          lang === 'ar'
            ? 'أهداف يومية وأسبوعية وشهرية وطويلة الأمد بمراحل قابلة للقياس وربط اختياري بالأنشطة المسجّلة.'
            : 'Daily, weekly, monthly, and long-term goals with milestones and optional activity linking.'
        }
        action={
          <button type="button" onClick={openCreate} className={buttonPrimaryClass}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{lang === 'ar' ? 'هدف جديد' : 'New Goal'}</span>
          </button>
        }
      />

      <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-surface-muted">
        {(['all', 'daily', 'weekly', 'monthly', 'long_term'] as const).map((h) => (
          <button
            key={h}
            type="button"
            onClick={() => setHorizonFilter(h)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              horizonFilter === h ? 'bg-surface text-ink shadow-xs' : 'text-ink-secondary hover:text-ink'
            }`}
          >
            {h === 'all' ? t.all : horizonLabel(h)}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={lang === 'ar' ? 'لا توجد أهداف بعد' : 'No goals yet'}
          description={
            lang === 'ar'
              ? 'حدّد هدفًا واضحًا مع خطوات فرعية أو اربطه مباشرةً بنشاطك اليومي.'
              : 'Set a clear goal with milestones or link it directly to your logged activities.'
          }
          actionLabel={lang === 'ar' ? 'إضافة هدف' : 'Add Goal'}
          onAction={openCreate}
        />
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map((g) => {
            const livePct = calculateGoalLiveProgress(g, data, todayKey);
            const shownPct = livePct !== null ? livePct : g.progressPercent;
            return (
              <Panel key={g.id} className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <h3 className="text-base font-semibold text-ink">{g.title}</h3>
                    <p className="text-xs text-ink-muted">
                      {horizonLabel(g.horizon)} · {g.category} · {g.startDate}
                      {g.targetDate ? ` → ${g.targetDate}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(g)}
                      aria-label={t.edit}
                      className="p-2 text-ink-secondary hover:text-ink cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteId(g.id)}
                      aria-label={t.delete}
                      className="p-2 text-ink-secondary hover:text-[var(--status-missed)] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                {g.description && <p className="text-sm text-ink-secondary leading-relaxed">{g.description}</p>}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-ink-muted font-mono tabular-nums">
                    <span>
                      {g.linkedArea !== 'none'
                        ? lang === 'ar'
                          ? `مرتبط بـ ${g.linkedArea}`
                          : `Linked: ${g.linkedArea}`
                        : lang === 'ar'
                        ? 'التقدّم'
                        : 'Progress'}
                    </span>
                    <span>{shownPct}%</span>
                  </div>
                  <ProgressBar value={shownPct} />
                </div>
                {g.milestones && g.milestones.length > 0 && (
                  <ul className="space-y-2 pt-2 border-t border-line">
                    {g.milestones.map((m) => (
                      <li key={m.id}>
                        <button
                          type="button"
                          onClick={() => handleToggleMilestone(g, m.id)}
                          className="w-full flex items-center gap-2.5 text-start text-sm cursor-pointer group"
                        >
                          <span
                            className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-colors ${
                              m.completed
                                ? 'bg-accent border-accent text-accent-ink'
                                : 'border-line-strong group-hover:border-accent'
                            }`}
                          >
                            {m.completed && <Check className="w-3 h-3" aria-hidden="true" />}
                          </span>
                          <span className={m.completed ? 'line-through text-ink-muted' : 'text-ink'}>
                            {m.title}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? (lang === 'ar' ? 'تعديل الهدف' : 'Edit Goal') : lang === 'ar' ? 'هدف جديد' : 'New Goal'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Field label={lang === 'ar' ? 'عنوان الهدف' : 'Title'} htmlFor="goal-title">
            <input id="goal-title" required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} />
          </Field>
          <Field label={lang === 'ar' ? 'الوصف' : 'Description'} htmlFor="goal-desc">
            <textarea id="goal-desc" rows={2} maxLength={1500} value={description} onChange={(e) => setDescription(e.target.value)} className={inputClass} />
          </Field>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label={lang === 'ar' ? 'النطاق الزمني' : 'Horizon'} htmlFor="goal-hor">
              <select id="goal-hor" value={horizon} onChange={(e) => setHorizon(e.target.value as GoalHorizon)} className={inputClass}>
                <option value="daily">{horizonLabel('daily')}</option>
                <option value="weekly">{horizonLabel('weekly')}</option>
                <option value="monthly">{horizonLabel('monthly')}</option>
                <option value="long_term">{horizonLabel('long_term')}</option>
              </select>
            </Field>
            <Field label={lang === 'ar' ? 'التصنيف' : 'Category'} htmlFor="goal-cat">
              <select id="goal-cat" value={category} onChange={(e) => setCategory(e.target.value)} className={inputClass}>
                {TASK_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c[lang]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={lang === 'ar' ? 'تاريخ البدء' : 'Start Date'} htmlFor="goal-start">
              <input id="goal-start" type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputClass} />
            </Field>
            <Field label={lang === 'ar' ? 'التاريخ المستهدف' : 'Target Date'} htmlFor="goal-target">
              <input id="goal-target" type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} className={inputClass} />
            </Field>
            <Field label={lang === 'ar' ? 'ربط تلقائي بنشاط' : 'Link to Activity'} htmlFor="goal-link">
              <select id="goal-link" value={linkedArea} onChange={(e) => setLinkedArea(e.target.value as LinkedArea)} className={inputClass}>
                <option value="none">{lang === 'ar' ? 'يدوي' : 'Manual'}</option>
                <option value="quran">{lang === 'ar' ? 'القرآن (صفحات)' : 'Quran (pages)'}</option>
                <option value="prayer">{lang === 'ar' ? 'الصلاة (عدد الصلوات)' : 'Prayer (count)'}</option>
                <option value="study">{lang === 'ar' ? 'الدراسة (ساعات)' : 'Study (hours)'}</option>
                <option value="fitness">{lang === 'ar' ? 'اللياقة (جلسات)' : 'Fitness (sessions)'}</option>
                <option value="skills">{lang === 'ar' ? 'المهارات (ساعات)' : 'Skills (hours)'}</option>
                <option value="tasks">{lang === 'ar' ? 'المهام المكتملة' : 'Completed Tasks'}</option>
              </select>
            </Field>
            {linkedArea !== 'none' ? (
              <Field label={lang === 'ar' ? 'القيمة المستهدفة' : 'Target Value'} htmlFor="goal-metric">
                <input id="goal-metric" type="number" min={1} max={100000} value={targetMetricValue} onChange={(e) => setTargetMetricValue(e.target.value)} className={inputClass} />
              </Field>
            ) : (
              <Field label={lang === 'ar' ? 'التقدّم (%)' : 'Progress (%)'} htmlFor="goal-prog">
                <input id="goal-prog" type="number" min={0} max={100} value={progressPercent} onChange={(e) => setProgressPercent(e.target.value)} className={inputClass} />
              </Field>
            )}
          </div>
          <Field label={lang === 'ar' ? 'المراحل الفرعية (سطر لكل مرحلة)' : 'Milestones (one per line)'} htmlFor="goal-ms">
            <textarea id="goal-ms" rows={3} value={milestonesText} onChange={(e) => setMilestonesText(e.target.value)} className={inputClass} />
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
