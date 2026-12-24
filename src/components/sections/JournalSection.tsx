import { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import type { AppLanguage, JournalEntry } from '../../types/models';
import { getT } from '../../i18n/translations';
import { makeSafeId } from '../../lib/dateUtils';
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

interface JournalSectionProps {
  entries: JournalEntry[];
  selectedDate: string;
  lang: AppLanguage;
  onCreate: (id: string, data: Record<string, unknown>) => Promise<void>;
  onUpdate: (id: string, updates: Record<string, unknown>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function JournalSection({
  entries,
  selectedDate,
  lang,
  onCreate,
  onUpdate,
  onDelete,
}: JournalSectionProps) {
  const t = getT(lang);
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<JournalEntry | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [dateKey, setDateKey] = useState(selectedDate);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [achievements, setAchievements] = useState('');
  const [lessonsLearned, setLessonsLearned] = useState('');
  const [reflection, setReflection] = useState('');
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries
      .filter((e) => {
        if (dateFilter && e.dateKey !== dateFilter) return false;
        if (
          q &&
          !e.title.toLowerCase().includes(q) &&
          !e.body.toLowerCase().includes(q) &&
          !(e.achievements || '').toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  }, [entries, search, dateFilter]);

  const openCreate = () => {
    setEditing(null);
    setDateKey(selectedDate);
    setTitle('');
    setBody('');
    setAchievements('');
    setLessonsLearned('');
    setReflection('');
    setModalOpen(true);
  };

  const openEdit = (entry: JournalEntry) => {
    setEditing(entry);
    setDateKey(entry.dateKey);
    setTitle(entry.title);
    setBody(entry.body);
    setAchievements(entry.achievements || '');
    setLessonsLearned(entry.lessonsLearned || '');
    setReflection(entry.reflection || '');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const payload = {
        dateKey,
        title: title.trim().slice(0, 200),
        body: body.slice(0, 10000),
        achievements: achievements.trim().slice(0, 3000),
        lessonsLearned: lessonsLearned.trim().slice(0, 3000),
        reflection: reflection.trim().slice(0, 3000),
      };
      if (editing) await onUpdate(editing.id, payload);
      else await onCreate(makeSafeId('jrn'), payload);
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionTitle
        title={t.nav.journal}
        subtitle={
          lang === 'ar'
            ? 'مذكّرات شخصية خاصة محفوظة بأمان في قاعدة بياناتك فقط.'
            : 'Private daily journal entries stored securely in your single-owner database.'
        }
        action={
          <button type="button" onClick={openCreate} className={buttonPrimaryClass}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{lang === 'ar' ? 'تدوينة جديدة' : 'New Entry'}</span>
          </button>
        }
      />

      <Panel className="grid sm:grid-cols-3 gap-3">
        <div className="relative sm:col-span-2">
          <Search className="w-4 h-4 text-ink-muted absolute top-1/2 -translate-y-1/2 start-3" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.search}
            className={`${inputClass} ps-9`}
          />
        </div>
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className={inputClass}
        />
      </Panel>

      {filtered.length === 0 ? (
        <EmptyState
          title={lang === 'ar' ? 'لا توجد تدوينات مطابقة' : 'No journal entries yet'}
          description={
            lang === 'ar'
              ? 'دوّن أفكارك وإنجازاتك والدروس التي تعلّمتها اليوم.'
              : 'Write down your thoughts, achievements, and lessons learned today.'
          }
          actionLabel={lang === 'ar' ? 'كتابة تدوينة' : 'Write Entry'}
          onAction={openCreate}
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((entry) => (
            <Panel key={entry.id} className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <p className="font-mono text-xs text-ink-muted tabular-nums">{entry.dateKey}</p>
                  <h3 className="text-lg font-semibold text-ink">{entry.title}</h3>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(entry)}
                    aria-label={t.edit}
                    className="p-2 text-ink-secondary hover:text-ink cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteId(entry.id)}
                    aria-label={t.delete}
                    className="p-2 text-ink-secondary hover:text-[var(--status-missed)] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
              {entry.body && (
                <p className="text-sm text-ink-secondary whitespace-pre-wrap leading-relaxed">
                  {entry.body}
                </p>
              )}
              {(entry.achievements || entry.lessonsLearned || entry.reflection) && (
                <div className="pt-3 border-t border-line grid sm:grid-cols-3 gap-4 text-xs text-ink-secondary">
                  {entry.achievements && (
                    <div className="space-y-1">
                      <span className="font-semibold text-ink">{lang === 'ar' ? 'الإنجازات' : 'Achievements'}</span>
                      <p className="leading-relaxed">{entry.achievements}</p>
                    </div>
                  )}
                  {entry.lessonsLearned && (
                    <div className="space-y-1">
                      <span className="font-semibold text-ink">{lang === 'ar' ? 'الدروس' : 'Lessons'}</span>
                      <p className="leading-relaxed">{entry.lessonsLearned}</p>
                    </div>
                  )}
                  {entry.reflection && (
                    <div className="space-y-1">
                      <span className="font-semibold text-ink">{lang === 'ar' ? 'تأمل' : 'Reflection'}</span>
                      <p className="leading-relaxed">{entry.reflection}</p>
                    </div>
                  )}
                </div>
              )}
            </Panel>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? (lang === 'ar' ? 'تعديل التدوينة' : 'Edit Entry') : lang === 'ar' ? 'تدوينة جديدة' : 'New Journal Entry'}
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <Field label={lang === 'ar' ? 'العنوان' : 'Title'} htmlFor="j-title">
                <input id="j-title" required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} />
              </Field>
            </div>
            <Field label={lang === 'ar' ? 'التاريخ' : 'Date'} htmlFor="j-date">
              <input id="j-date" type="date" required value={dateKey} onChange={(e) => setDateKey(e.target.value)} className={inputClass} />
            </Field>
          </div>
          <Field label={lang === 'ar' ? 'نص المذكّرة' : 'Journal Text'} htmlFor="j-body">
            <textarea id="j-body" rows={5} maxLength={10000} value={body} onChange={(e) => setBody(e.target.value)} className={inputClass} />
          </Field>
          <Field label={lang === 'ar' ? 'الإنجازات' : 'Achievements'} htmlFor="j-ach">
            <textarea id="j-ach" rows={2} maxLength={3000} value={achievements} onChange={(e) => setAchievements(e.target.value)} className={inputClass} />
          </Field>
          <Field label={lang === 'ar' ? 'الدروس المستفادة' : 'Lessons Learned'} htmlFor="j-les">
            <textarea id="j-les" rows={2} maxLength={3000} value={lessonsLearned} onChange={(e) => setLessonsLearned(e.target.value)} className={inputClass} />
          </Field>
          <Field label={lang === 'ar' ? 'تأمل شخصي (اختياري)' : 'Personal Reflection'} htmlFor="j-ref">
            <textarea id="j-ref" rows={2} maxLength={3000} value={reflection} onChange={(e) => setReflection(e.target.value)} className={inputClass} />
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
