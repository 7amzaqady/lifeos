import { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, CopyPlus, Repeat } from 'lucide-react';
import type {
  AppLanguage,
  Priority,
  RecurrenceRule,
  Task,
  TaskTemplate,
  TrackStatus,
} from '../../types/models';
import { getT } from '../../i18n/translations';
import { TASK_CATEGORIES } from '../../data/surahs';
import { makeSafeId } from '../../lib/dateUtils';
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

interface TasksSectionProps {
  tasks: Task[];
  templates: TaskTemplate[];
  selectedDate: string;
  lang: AppLanguage;
  onCreateTask: (id: string, data: Record<string, unknown>) => Promise<void>;
  onUpdateTask: (id: string, updates: Record<string, unknown>) => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
  onCreateTemplate: (id: string, data: Record<string, unknown>) => Promise<void>;
  onDeleteTemplate: (id: string) => Promise<void>;
  onSyncRecurring: () => Promise<number>;
}

export function TasksSection({
  tasks,
  templates,
  selectedDate,
  lang,
  onCreateTask,
  onUpdateTask,
  onDeleteTask,
  onCreateTemplate,
  onDeleteTemplate,
  onSyncRecurring,
}: TasksSectionProps) {
  const t = getT(lang);
  const [tab, setTab] = useState<'tasks' | 'templates'>('tasks');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | TrackStatus>('all');
  const [sortBy, setSortBy] = useState<'dueDate' | 'priority'>('dueDate');
  const [dateScope, setDateScope] = useState<'selected' | 'all'>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [tplModalOpen, setTplModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ kind: 'task' | 'tpl'; id: string } | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('personal');
  const [dueDate, setDueDate] = useState(selectedDate);
  const [priority, setPriority] = useState<Priority>('medium');
  const [estimatedMinutes, setEstimatedMinutes] = useState('30');
  const [notes, setNotes] = useState('');
  const [recurrence, setRecurrence] = useState<RecurrenceRule>('none');
  const [saving, setSaving] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setDescription('');
    setCategory('personal');
    setDueDate(selectedDate);
    setPriority('medium');
    setEstimatedMinutes('30');
    setNotes('');
    setRecurrence('none');
    setModalOpen(true);
  };

  const openEdit = (task: Task) => {
    setEditing(task);
    setTitle(task.title);
    setDescription(task.description || '');
    setCategory(task.category);
    setDueDate(task.dueDate);
    setPriority(task.priority);
    setEstimatedMinutes(task.estimatedMinutes ? String(task.estimatedMinutes) : '');
    setNotes(task.notes || '');
    setRecurrence(task.recurrence);
    setModalOpen(true);
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const minutes = estimatedMinutes ? Math.max(0, Math.min(1440, Number(estimatedMinutes))) : undefined;
      if (editing) {
        await onUpdateTask(editing.id, {
          title: title.trim().slice(0, 200),
          description: description.trim().slice(0, 2000),
          category,
          dueDate,
          priority,
          estimatedMinutes: minutes,
          notes: notes.trim().slice(0, 2000),
          recurrence,
        });
      } else {
        const id = makeSafeId('task');
        await onCreateTask(id, {
          title: title.trim().slice(0, 200),
          description: description.trim().slice(0, 2000),
          category,
          dueDate,
          priority,
          status: 'untracked',
          estimatedMinutes: minutes,
          notes: notes.trim().slice(0, 2000),
          recurrence,
          recurrenceGroupId: recurrence !== 'none' ? id : undefined,
        });
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const minutes = estimatedMinutes ? Math.max(0, Math.min(1440, Number(estimatedMinutes))) : undefined;
      await onCreateTemplate(makeSafeId('tpl'), {
        title: title.trim().slice(0, 200),
        description: description.trim().slice(0, 2000),
        category,
        priority,
        estimatedMinutes: minutes,
        recurrence,
      });
      setTplModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleUseTemplate = async (tpl: TaskTemplate) => {
    const id = makeSafeId('task');
    await onCreateTask(id, {
      title: tpl.title,
      description: tpl.description || '',
      category: tpl.category,
      dueDate: selectedDate,
      priority: tpl.priority,
      status: 'untracked',
      estimatedMinutes: tpl.estimatedMinutes,
      recurrence: tpl.recurrence,
      recurrenceGroupId: tpl.recurrence !== 'none' ? id : undefined,
      templateId: tpl.id,
    });
    setTab('tasks');
  };

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks
      .filter((task) => {
        if (dateScope === 'selected' && task.dueDate !== selectedDate) return false;
        if (categoryFilter !== 'all' && task.category !== categoryFilter) return false;
        if (statusFilter !== 'all' && task.status !== statusFilter) return false;
        if (
          q &&
          !task.title.toLowerCase().includes(q) &&
          !(task.description || '').toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'priority') {
          const order = { high: 0, medium: 1, low: 2 };
          return order[a.priority] - order[b.priority] || a.dueDate.localeCompare(b.dueDate);
        }
        return b.dueDate.localeCompare(a.dueDate);
      });
  }, [tasks, search, categoryFilter, statusFilter, sortBy, dateScope, selectedDate]);

  const catLabel = (id: string) => {
    const found = TASK_CATEGORIES.find((c) => c.id === id);
    return found ? found[lang] : id;
  };

  return (
    <div className="space-y-6">
      <SectionTitle
        title={t.nav.tasks}
        subtitle={
          lang === 'ar'
            ? 'إدارة المهام اليومية والمتكررة والقوالب مع تمييز واضح بين المكتمل وغير المكتمل وغير المسجّل.'
            : 'Manage daily tasks, recurring occurrences, and templates with explicit 3-state tracking.'
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => onSyncRecurring()} className={buttonSecondaryClass}>
              <Repeat className="w-4 h-4" aria-hidden="true" />
              <span>{lang === 'ar' ? 'تحديث المتكررة' : 'Sync Recurring'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (tab === 'templates') {
                  setTitle('');
                  setDescription('');
                  setCategory('personal');
                  setPriority('medium');
                  setEstimatedMinutes('30');
                  setRecurrence('daily');
                  setTplModalOpen(true);
                } else {
                  openCreate();
                }
              }}
              className={buttonPrimaryClass}
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{tab === 'templates' ? (lang === 'ar' ? 'قالب جديد' : 'New Template') : (lang === 'ar' ? 'مهمة جديدة' : 'New Task')}</span>
            </button>
          </div>
        }
      />

      {/* Segmented tabs */}
      <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-surface-muted">
        <button
          type="button"
          onClick={() => setTab('tasks')}
          className={`px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            tab === 'tasks' ? 'bg-surface text-ink shadow-xs' : 'text-ink-secondary hover:text-ink'
          }`}
        >
          {t.tabs.tasks} ({tasks.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('templates')}
          className={`px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            tab === 'templates' ? 'bg-surface text-ink shadow-xs' : 'text-ink-secondary hover:text-ink'
          }`}
        >
          {t.tabs.templates} ({templates.length})
        </button>
      </div>

      {tab === 'tasks' ? (
        <>
          <Panel className="space-y-4">
            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="relative lg:col-span-2">
                <Search className="w-4 h-4 text-ink-muted absolute top-1/2 -translate-y-1/2 start-3" aria-hidden="true" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t.search}
                  className={`${inputClass} ps-9`}
                />
              </div>

              <select
                value={dateScope}
                onChange={(e) => setDateScope(e.target.value as 'selected' | 'all')}
                className={inputClass}
              >
                <option value="all">{lang === 'ar' ? 'كل التواريخ' : 'All dates'}</option>
                <option value="selected">{selectedDate}</option>
              </select>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className={inputClass}
              >
                <option value="all">{lang === 'ar' ? 'كل التصنيفات' : 'All categories'}</option>
                {TASK_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c[lang]}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | TrackStatus)}
                className={inputClass}
              >
                <option value="all">{lang === 'ar' ? 'كل الحالات' : 'All statuses'}</option>
                <option value="completed">{t.completed}</option>
                <option value="not_completed">{t.notCompleted}</option>
                <option value="untracked">{t.untracked}</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
              <span className="tabular-nums">
                {filteredTasks.length} {lang === 'ar' ? 'مهمة' : 'tasks'}
              </span>
              <div className="flex items-center gap-2">
                <span>{lang === 'ar' ? 'الترتيب:' : 'Sort:'}</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'dueDate' | 'priority')}
                  className="bg-canvas border border-line rounded-md px-2.5 py-1 text-xs text-ink"
                >
                  <option value="dueDate">{lang === 'ar' ? 'التاريخ' : 'Due Date'}</option>
                  <option value="priority">{lang === 'ar' ? 'الأولوية' : 'Priority'}</option>
                </select>
              </div>
            </div>
          </Panel>

          {filteredTasks.length === 0 ? (
            <EmptyState
              title={lang === 'ar' ? 'لا توجد مهام مطابقة' : 'No matching tasks'}
              description={
                lang === 'ar'
                  ? 'ابدأ بإضافة مهمتك الأولى أو عدّل خيارات البحث والتصفية.'
                  : 'Start by adding your first task or adjust the active filters.'
              }
              actionLabel={lang === 'ar' ? 'إضافة مهمة' : 'Add Task'}
              onAction={openCreate}
            />
          ) : (
            <Panel className="!p-0 overflow-hidden">
              <ul className="divide-y divide-line">
                {filteredTasks.map((task) => (
                  <li
                    key={task.id}
                    className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-surface-muted/40 transition-colors"
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span
                          className={`text-sm font-semibold ${
                            task.status === 'completed' ? 'line-through text-ink-muted' : 'text-ink'
                          }`}
                        >
                          {task.title}
                        </span>
                      </div>
                      <p className="text-xs text-ink-muted flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span>{catLabel(task.category)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{task.dueDate}</span>
                        <span aria-hidden="true">·</span>
                        <span>{t[task.priority]}</span>
                        {task.estimatedMinutes ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {task.estimatedMinutes} {t.minutesShort}
                            </span>
                          </>
                        ) : null}
                        {task.recurrence !== 'none' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{task.recurrence}</span>
                          </>
                        )}
                      </p>
                      {task.description && (
                        <p className="text-xs text-ink-secondary leading-relaxed line-clamp-2">
                          {task.description}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <StatusToggle3State
                        value={task.status}
                        lang={lang}
                        label={task.title}
                        onChange={(next) =>
                          onUpdateTask(task.id, {
                            status: next,
                            completedAt: next === 'completed' ? new Date().toISOString() : '',
                          })
                        }
                      />
                      <button
                        type="button"
                        onClick={() => openEdit(task)}
                        aria-label={`${t.edit} ${task.title}`}
                        className="p-2 rounded-lg text-ink-secondary hover:text-ink hover:bg-surface-muted transition-colors cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget({ kind: 'task', id: task.id })}
                        aria-label={`${t.delete} ${task.title}`}
                        className="p-2 rounded-lg text-ink-secondary hover:text-[var(--status-missed)] hover:bg-surface-muted transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </>
      ) : templates.length === 0 ? (
        <EmptyState
          title={lang === 'ar' ? 'لا توجد قوالب مهام بعد' : 'No task templates yet'}
          description={
            lang === 'ar'
              ? 'أنشئ قوالب لمهامك اليومية المتكررة لإضافتها بنقرة واحدة إلى أي يوم.'
              : 'Save reusable task templates to add them to any date with one click.'
          }
          actionLabel={lang === 'ar' ? 'إنشاء قالب' : 'Create Template'}
          onAction={() => {
            setTitle('');
            setDescription('');
            setTplModalOpen(true);
          }}
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates.map((tpl) => (
            <Panel key={tpl.id} className="flex flex-col justify-between gap-4">
              <div className="space-y-1.5">
                <h3 className="text-base font-semibold text-ink">{tpl.title}</h3>
                <p className="text-xs text-ink-muted">
                  {catLabel(tpl.category)} · {t[tpl.priority]}
                  {tpl.estimatedMinutes ? ` · ${tpl.estimatedMinutes}${t.minutesShort}` : ''}
                </p>
                {tpl.description && (
                  <p className="text-xs text-ink-secondary leading-relaxed">{tpl.description}</p>
                )}
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-line">
                <button
                  type="button"
                  onClick={() => handleUseTemplate(tpl)}
                  className={buttonPrimaryClass}
                >
                  <CopyPlus className="w-4 h-4" aria-hidden="true" />
                  <span>{lang === 'ar' ? `أضف ليوم ${selectedDate.slice(5)}` : `Add to ${selectedDate.slice(5)}`}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget({ kind: 'tpl', id: tpl.id })}
                  aria-label={t.delete}
                  className="p-2 rounded-lg text-ink-muted hover:text-[var(--status-missed)] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </Panel>
          ))}
        </div>
      )}

      {/* Task Modal */}
      <Modal
        open={modalOpen}
        title={
          editing
            ? lang === 'ar'
              ? 'تعديل المهمة'
              : 'Edit Task'
            : lang === 'ar'
            ? 'إضافة مهمة جديدة'
            : 'New Task'
        }
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSaveTask} className="space-y-4">
          <Field label={lang === 'ar' ? 'عنوان المهمة' : 'Title'} htmlFor="task-title">
            <input
              id="task-title"
              required
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label={lang === 'ar' ? 'الوصف' : 'Description'} htmlFor="task-desc">
            <textarea
              id="task-desc"
              rows={2}
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={inputClass}
            />
          </Field>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label={lang === 'ar' ? 'التصنيف' : 'Category'} htmlFor="task-cat">
              <select
                id="task-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={inputClass}
              >
                {TASK_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c[lang]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={lang === 'ar' ? 'تاريخ الاستحقاق' : 'Due Date'} htmlFor="task-due">
              <input
                id="task-due"
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label={lang === 'ar' ? 'الأولوية' : 'Priority'} htmlFor="task-priority">
              <select
                id="task-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
                className={inputClass}
              >
                <option value="low">{t.low}</option>
                <option value="medium">{t.medium}</option>
                <option value="high">{t.high}</option>
              </select>
            </Field>
            <Field label={lang === 'ar' ? 'المدة المتوقعة (دقيقة)' : 'Estimated Minutes'} htmlFor="task-min">
              <input
                id="task-min"
                type="number"
                min={0}
                max={1440}
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(e.target.value)}
                className={inputClass}
              />
            </Field>
          </div>
          <Field label={lang === 'ar' ? 'التكرار' : 'Recurrence'} htmlFor="task-rec">
            <select
              id="task-rec"
              value={recurrence}
              onChange={(e) => setRecurrence(e.target.value as RecurrenceRule)}
              className={inputClass}
            >
              <option value="none">{lang === 'ar' ? 'مرة واحدة' : 'Once'}</option>
              <option value="daily">{lang === 'ar' ? 'يوميًا' : 'Daily'}</option>
              <option value="weekdays">{lang === 'ar' ? 'أيام الأسبوع (الإثنين-الجمعة)' : 'Weekdays (Mon-Fri)'}</option>
              <option value="weekly">{lang === 'ar' ? 'أسبوعيًا' : 'Weekly'}</option>
            </select>
          </Field>
          <Field label={lang === 'ar' ? 'ملاحظات إضافية' : 'Notes'} htmlFor="task-notes">
            <textarea
              id="task-notes"
              rows={2}
              maxLength={2000}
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

      {/* Template Modal */}
      <Modal
        open={tplModalOpen}
        title={lang === 'ar' ? 'إنشاء قالب مهمة' : 'New Task Template'}
        onClose={() => setTplModalOpen(false)}
      >
        <form onSubmit={handleSaveTemplate} className="space-y-4">
          <Field label={lang === 'ar' ? 'العنوان' : 'Title'} htmlFor="tpl-title">
            <input
              id="tpl-title"
              required
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label={lang === 'ar' ? 'الوصف' : 'Description'} htmlFor="tpl-desc">
            <textarea
              id="tpl-desc"
              rows={2}
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={inputClass}
            />
          </Field>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label={lang === 'ar' ? 'التصنيف' : 'Category'} htmlFor="tpl-cat">
              <select id="tpl-cat" value={category} onChange={(e) => setCategory(e.target.value)} className={inputClass}>
                {TASK_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c[lang]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={lang === 'ar' ? 'الأولوية' : 'Priority'} htmlFor="tpl-pri">
              <select id="tpl-pri" value={priority} onChange={(e) => setPriority(e.target.value as Priority)} className={inputClass}>
                <option value="low">{t.low}</option>
                <option value="medium">{t.medium}</option>
                <option value="high">{t.high}</option>
              </select>
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setTplModalOpen(false)} className={buttonSecondaryClass}>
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
          if (deleteTarget.kind === 'task') await onDeleteTask(deleteTarget.id);
          else await onDeleteTemplate(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
