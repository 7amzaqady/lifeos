import { useMemo, useState } from 'react';
import { ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import type { AppLanguage, GoalStatus, Skill, SkillResource, SkillSession } from '../../types/models';
import { getT } from '../../i18n/translations';
import { makeSafeId } from '../../lib/dateUtils';
import { round1 } from '../../lib/analytics';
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

interface SkillsSectionProps {
  skills: Skill[];
  sessions: SkillSession[];
  selectedDate: string;
  lang: AppLanguage;
  onCreateSkill: (id: string, data: Record<string, unknown>) => Promise<void>;
  onUpdateSkill: (id: string, updates: Record<string, unknown>) => Promise<void>;
  onDeleteSkill: (id: string) => Promise<void>;
  onCreateSession: (id: string, data: Record<string, unknown>) => Promise<void>;
  onDeleteSession: (id: string) => Promise<void>;
}

export function SkillsSection({
  skills,
  sessions,
  selectedDate,
  lang,
  onCreateSkill,
  onUpdateSkill,
  onDeleteSkill,
  onCreateSession,
  onDeleteSession,
}: SkillsSectionProps) {
  const t = getT(lang);
  const [skillModal, setSkillModal] = useState(false);
  const [sesModal, setSesModal] = useState(false);
  const [editing, setEditing] = useState<Skill | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ kind: 'skill' | 'ses'; id: string } | null>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [objective, setObjective] = useState('');
  const [startDate, setStartDate] = useState(selectedDate);
  const [targetDate, setTargetDate] = useState('');
  const [progressPercent, setProgressPercent] = useState('0');
  const [status, setStatus] = useState<GoalStatus>('active');
  const [notes, setNotes] = useState('');
  const [resourcesText, setResourcesText] = useState('');

  const [sesSkillId, setSesSkillId] = useState('');
  const [sesDate, setSesDate] = useState(selectedDate);
  const [sesMinutes, setSesMinutes] = useState('45');
  const [whatLearned, setWhatLearned] = useState('');
  const [saving, setSaving] = useState(false);

  const stats = useMemo(() => {
    const activeCount = skills.filter((s) => s.status === 'active').length;
    const completedCount = skills.filter((s) => s.status === 'completed').length;
    const totalHours = round1(sessions.reduce((s, x) => s + x.durationMinutes, 0) / 60);
    const avgProgress =
      skills.length > 0
        ? Math.round(skills.reduce((s, x) => s + x.progressPercent, 0) / skills.length)
        : 0;
    return { activeCount, completedCount, totalHours, avgProgress };
  }, [skills, sessions]);

  const parseResources = (text: string): SkillResource[] => {
    return text
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, 20)
      .map((line) => {
        const parts = line.split('|').map((p) => p.trim());
        const url = parts.length > 1 ? parts[1] : parts[0];
        const label = parts.length > 1 ? parts[0] : url;
        return { label: label.slice(0, 100), url: url.slice(0, 400) };
      });
  };

  const openCreate = () => {
    setEditing(null);
    setName('');
    setCategory('');
    setDescription('');
    setObjective('');
    setStartDate(selectedDate);
    setTargetDate('');
    setProgressPercent('0');
    setStatus('active');
    setNotes('');
    setResourcesText('');
    setSkillModal(true);
  };

  const openEdit = (sk: Skill) => {
    setEditing(sk);
    setName(sk.name);
    setCategory(sk.category);
    setDescription(sk.description || '');
    setObjective(sk.objective || '');
    setStartDate(sk.startDate);
    setTargetDate(sk.targetDate || '');
    setProgressPercent(String(sk.progressPercent));
    setStatus(sk.status);
    setNotes(sk.notes || '');
    setResourcesText((sk.resources || []).map((r) => `${r.label} | ${r.url}`).join('\n'));
    setSkillModal(true);
  };

  const handleSaveSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const payload = {
        name: name.trim().slice(0, 140),
        category: (category.trim() || (lang === 'ar' ? 'عام' : 'General')).slice(0, 80),
        description: description.trim().slice(0, 1000),
        objective: objective.trim().slice(0, 500),
        startDate,
        targetDate: targetDate || '',
        progressPercent: Math.max(0, Math.min(100, Number(progressPercent) || 0)),
        status,
        notes: notes.trim().slice(0, 2000),
        resources: parseResources(resourcesText),
      };
      if (editing) await onUpdateSkill(editing.id, payload);
      else await onCreateSkill(makeSafeId('skill'), payload);
      setSkillModal(false);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSession = async (e: React.FormEvent) => {
    e.preventDefault();
    const sk = skills.find((s) => s.id === (sesSkillId || skills[0]?.id));
    if (!sk || !whatLearned.trim()) return;
    setSaving(true);
    try {
      await onCreateSession(makeSafeId('skses'), {
        skillId: sk.id,
        skillName: sk.name,
        dateKey: sesDate,
        durationMinutes: Math.max(0, Math.min(1440, Number(sesMinutes) || 0)),
        whatLearned: whatLearned.trim().slice(0, 1500),
      });
      setWhatLearned('');
      setSesModal(false);
    } finally {
      setSaving(false);
    }
  };

  const sortedSessions = useMemo(
    () => [...sessions].sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
    [sessions]
  );

  return (
    <div className="space-y-6">
      <SectionTitle
        title={t.nav.skills}
        subtitle={
          lang === 'ar'
            ? 'طوّر مهاراتك بمرور الوقت وسجّل ساعات التعلّم والموارد وما تعلّمته في كل جلسة.'
            : 'Track skills over time with objectives, resources, progress, and learning session logs.'
        }
        action={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={skills.length === 0}
              onClick={() => {
                setSesSkillId(skills[0]?.id || '');
                setSesDate(selectedDate);
                setSesModal(true);
              }}
              className={buttonSecondaryClass}
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{lang === 'ar' ? 'تسجيل جلسة تعلّم' : 'Log Learning'}</span>
            </button>
            <button type="button" onClick={openCreate} className={buttonPrimaryClass}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{lang === 'ar' ? 'مهارة جديدة' : 'New Skill'}</span>
            </button>
          </div>
        }
      />

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Panel className="space-y-1">
          <p className="text-xs text-ink-muted">{lang === 'ar' ? 'مهارات نشطة' : 'Active Skills'}</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-ink">{stats.activeCount}</p>
        </Panel>
        <Panel className="space-y-1">
          <p className="text-xs text-ink-muted">{lang === 'ar' ? 'مهارات مكتملة' : 'Completed'}</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-ink">{stats.completedCount}</p>
        </Panel>
        <Panel className="space-y-1">
          <p className="text-xs text-ink-muted">{lang === 'ar' ? 'ساعات التعلّم' : 'Learning Hours'}</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-ink">
            {stats.totalHours} {t.hoursShort}
          </p>
        </Panel>
        <Panel className="space-y-2">
          <p className="text-xs text-ink-muted">{lang === 'ar' ? 'التقدّم العام' : 'Overall Progress'}</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-ink">{stats.avgProgress}%</p>
          <ProgressBar value={stats.avgProgress} color="var(--area-skills)" height="h-1.5" />
        </Panel>
      </div>

      {skills.length === 0 ? (
        <EmptyState
          title={lang === 'ar' ? 'لم تُضف أي مهارة بعد' : 'No skills added yet'}
          description={
            lang === 'ar'
              ? 'أضف المهارات التي تعمل على تطويرها وحدّد أهدافك ومواردك.'
              : 'Add skills you want to build with objectives, resources, and session logs.'
          }
          actionLabel={lang === 'ar' ? 'إضافة مهارة' : 'Add Skill'}
          onAction={openCreate}
        />
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {skills.map((sk) => {
            const hrs = round1(
              sessions.filter((s) => s.skillId === sk.id).reduce((sum, s) => sum + s.durationMinutes, 0) / 60
            );
            return (
              <Panel key={sk.id} className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <h3 className="text-base font-semibold text-ink">{sk.name}</h3>
                    <p className="text-xs text-ink-muted">
                      {sk.category} · {sk.status} · <span className="font-mono tabular-nums">{hrs} {t.hoursShort}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(sk)}
                      aria-label={t.edit}
                      className="p-2 text-ink-secondary hover:text-ink cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ kind: 'skill', id: sk.id })}
                      aria-label={t.delete}
                      className="p-2 text-ink-secondary hover:text-[var(--status-missed)] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                {sk.objective && <p className="text-sm text-ink-secondary leading-relaxed">{sk.objective}</p>}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-ink-muted font-mono tabular-nums">
                    <span>{lang === 'ar' ? 'التقدّم' : 'Progress'}</span>
                    <span>{sk.progressPercent}%</span>
                  </div>
                  <ProgressBar value={sk.progressPercent} color="var(--area-skills)" />
                </div>
                {sk.resources && sk.resources.length > 0 && (
                  <div className="pt-2 border-t border-line flex flex-wrap gap-3">
                    {sk.resources.map((r, i) => (
                      <a
                        key={`${r.url}_${i}`}
                        href={/^https?:\/\//i.test(r.url) ? r.url : `https://${r.url}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
                      >
                        <span>{r.label}</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                )}
              </Panel>
            );
          })}
        </div>
      )}

      {sortedSessions.length > 0 && (
        <Panel className="space-y-3">
          <h2 className="text-base font-semibold text-ink">
            {lang === 'ar' ? 'أحدث جلسات التعلّم' : 'Recent Learning Activity'}
          </h2>
          <ul className="divide-y divide-line">
            {sortedSessions.slice(0, 15).map((ses) => (
              <li key={ses.id} className="py-3 flex items-start justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <p className="text-sm font-medium text-ink">
                    {ses.skillName}{' '}
                    <span className="font-mono text-xs text-ink-muted tabular-nums">
                      · {ses.dateKey} · {ses.durationMinutes} {t.minutesShort}
                    </span>
                  </p>
                  <p className="text-xs text-ink-secondary leading-relaxed">{ses.whatLearned}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteTarget({ kind: 'ses', id: ses.id })}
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
        open={skillModal}
        title={editing ? (lang === 'ar' ? 'تعديل المهارة' : 'Edit Skill') : lang === 'ar' ? 'إضافة مهارة' : 'New Skill'}
        onClose={() => setSkillModal(false)}
      >
        <form onSubmit={handleSaveSkill} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label={lang === 'ar' ? 'اسم المهارة' : 'Skill Name'} htmlFor="sk-name">
              <input id="sk-name" required maxLength={140} value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
            </Field>
            <Field label={lang === 'ar' ? 'التصنيف' : 'Category'} htmlFor="sk-cat">
              <input id="sk-cat" maxLength={80} value={category} onChange={(e) => setCategory(e.target.value)} className={inputClass} />
            </Field>
          </div>
          <Field label={lang === 'ar' ? 'الهدف التعليمي' : 'Learning Objective'} htmlFor="sk-obj">
            <input id="sk-obj" maxLength={500} value={objective} onChange={(e) => setObjective(e.target.value)} className={inputClass} />
          </Field>
          <div className="grid sm:grid-cols-3 gap-4">
            <Field label={lang === 'ar' ? 'تاريخ البدء' : 'Start Date'} htmlFor="sk-start">
              <input id="sk-start" type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputClass} />
            </Field>
            <Field label={lang === 'ar' ? 'التاريخ المستهدف' : 'Target Date'} htmlFor="sk-target">
              <input id="sk-target" type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} className={inputClass} />
            </Field>
            <Field label={lang === 'ar' ? 'التقدّم (%)' : 'Progress (%)'} htmlFor="sk-prog">
              <input id="sk-prog" type="number" min={0} max={100} value={progressPercent} onChange={(e) => setProgressPercent(e.target.value)} className={inputClass} />
            </Field>
          </div>
          <Field label={lang === 'ar' ? 'الحالة' : 'Status'} htmlFor="sk-status">
            <select id="sk-status" value={status} onChange={(e) => setStatus(e.target.value as GoalStatus)} className={inputClass}>
              <option value="active">{lang === 'ar' ? 'نشطة' : 'Active'}</option>
              <option value="completed">{t.completed}</option>
              <option value="paused">{lang === 'ar' ? 'متوقفة مؤقتًا' : 'Paused'}</option>
            </select>
          </Field>
          <Field label={lang === 'ar' ? 'موارد وروابط (سطر لكل رابط: الاسم | الرابط)' : 'Resources (one per line: Label | URL)'} htmlFor="sk-res">
            <textarea id="sk-res" rows={3} value={resourcesText} onChange={(e) => setResourcesText(e.target.value)} className={inputClass} />
          </Field>
          <Field label={lang === 'ar' ? 'ملاحظات' : 'Notes'} htmlFor="sk-notes">
            <textarea id="sk-notes" rows={2} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setSkillModal(false)} className={buttonSecondaryClass}>
              {t.cancel}
            </button>
            <button type="submit" disabled={saving} className={buttonPrimaryClass}>
              {t.save}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={sesModal}
        title={lang === 'ar' ? 'تسجيل جلسة تعلّم' : 'Log Learning Session'}
        onClose={() => setSesModal(false)}
      >
        <form onSubmit={handleSaveSession} className="space-y-4">
          <div className="grid sm:grid-cols-3 gap-4">
            <Field label={lang === 'ar' ? 'المهارة' : 'Skill'} htmlFor="skses-sk">
              <select id="skses-sk" value={sesSkillId || skills[0]?.id || ''} onChange={(e) => setSesSkillId(e.target.value)} className={inputClass}>
                {skills.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={lang === 'ar' ? 'التاريخ' : 'Date'} htmlFor="skses-date">
              <input id="skses-date" type="date" required value={sesDate} onChange={(e) => setSesDate(e.target.value)} className={inputClass} />
            </Field>
            <Field label={lang === 'ar' ? 'المدة (دقيقة)' : 'Minutes'} htmlFor="skses-min">
              <input id="skses-min" type="number" min={0} max={1440} required value={sesMinutes} onChange={(e) => setSesMinutes(e.target.value)} className={inputClass} />
            </Field>
          </div>
          <Field label={lang === 'ar' ? 'ماذا تعلّمت؟' : 'What did you learn?'} htmlFor="skses-learn">
            <textarea id="skses-learn" required rows={3} maxLength={1500} value={whatLearned} onChange={(e) => setWhatLearned(e.target.value)} className={inputClass} />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setSesModal(false)} className={buttonSecondaryClass}>
              {t.cancel}
            </button>
            <button type="submit" disabled={saving} className={buttonPrimaryClass}>
              {t.save}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t.confirmDeleteTitle}
        description={t.confirmDeleteDesc}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          if (deleteTarget.kind === 'skill') await onDeleteSkill(deleteTarget.id);
          else await onDeleteSession(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
