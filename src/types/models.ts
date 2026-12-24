export type TrackStatus = 'completed' | 'not_completed' | 'untracked';
export type Priority = 'low' | 'medium' | 'high';
export type RecurrenceRule = 'none' | 'daily' | 'weekdays' | 'weekly';
export type AppLanguage = 'ar' | 'en';
export type ThemeMode = 'light' | 'dark';
export type WeekStartDay = 'monday' | 'saturday' | 'sunday';
export type GoalHorizon = 'daily' | 'weekly' | 'monthly' | 'long_term';
export type GoalStatus = 'active' | 'completed' | 'paused';
export type LinkedArea = 'none' | 'quran' | 'prayer' | 'study' | 'fitness' | 'skills' | 'tasks';
export type PrayerKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export type NavSection =
  | 'dashboard'
  | 'tasks'
  | 'habits'
  | 'quran_prayer'
  | 'study'
  | 'fitness'
  | 'skills'
  | 'goals'
  | 'analytics'
  | 'journal'
  | 'settings';

export interface BaseRecord {
  id: string;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserProfile {
  ownerId: string;
  displayName: string;
  email?: string;
  timezone: string;
  language: AppLanguage;
  theme: ThemeMode;
  showHijri: boolean;
  weekStart: WeekStartDay;
  quranDailyTarget: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DailyLog extends BaseRecord {
  dateKey: string;
  focusTaskIds: string[];
  focusTitles: string[];
  reflectionNote?: string;
}

export interface Task extends BaseRecord {
  title: string;
  description?: string;
  category: string;
  dueDate: string;
  priority: Priority;
  status: TrackStatus;
  notes?: string;
  estimatedMinutes?: number;
  recurrence: RecurrenceRule;
  recurrenceGroupId?: string;
  templateId?: string;
  completedAt?: string;
}

export interface TaskTemplate extends BaseRecord {
  title: string;
  description?: string;
  category: string;
  priority: Priority;
  estimatedMinutes?: number;
  recurrence: RecurrenceRule;
}

export interface Habit extends BaseRecord {
  name: string;
  category: string;
  description?: string;
  frequency: 'daily' | 'weekly';
  targetCount: number;
  reminderTime?: string;
  active: boolean;
}

export interface HabitEntry extends BaseRecord {
  habitId: string;
  dateKey: string;
  status: TrackStatus;
  note?: string;
}

export interface PrayerLog extends BaseRecord {
  dateKey: string;
  fajr: TrackStatus;
  dhuhr: TrackStatus;
  asr: TrackStatus;
  maghrib: TrackStatus;
  isha: TrackStatus;
  notes?: string;
}

export interface QuranLog extends BaseRecord {
  dateKey: string;
  surahName: string;
  surahNumber?: number;
  pages: number;
  verses?: number;
  durationMinutes: number;
  memorizationNote?: string;
  notes?: string;
}

export interface StudySubject extends BaseRecord {
  name: string;
  weeklyGoalHours: number;
  color: string;
  notes?: string;
}

export interface StudySession extends BaseRecord {
  dateKey: string;
  subjectId: string;
  subjectName: string;
  startTime?: string;
  durationMinutes: number;
  topic: string;
  kind: 'session' | 'assignment';
  status: TrackStatus;
  notes?: string;
}

export interface FitnessSession extends BaseRecord {
  dateKey: string;
  activityType: string;
  durationMinutes: number;
  description?: string;
  notes?: string;
}

export interface SkillResource {
  label: string;
  url: string;
}

export interface Skill extends BaseRecord {
  name: string;
  category: string;
  description?: string;
  objective?: string;
  startDate: string;
  targetDate?: string;
  progressPercent: number;
  status: GoalStatus;
  notes?: string;
  resources: SkillResource[];
}

export interface SkillSession extends BaseRecord {
  skillId: string;
  skillName: string;
  dateKey: string;
  durationMinutes: number;
  whatLearned: string;
}

export interface GoalMilestone {
  id: string;
  title: string;
  completed: boolean;
}

export interface Goal extends BaseRecord {
  title: string;
  description?: string;
  horizon: GoalHorizon;
  category: string;
  startDate: string;
  targetDate?: string;
  progressPercent: number;
  status: GoalStatus;
  linkedArea: LinkedArea;
  targetMetricValue?: number;
  milestones: GoalMilestone[];
}

export interface AreaRatings {
  quran: number;
  prayer: number;
  study: number;
  fitness: number;
  skills: number;
  habits: number;
}

export interface WeeklyReview extends BaseRecord {
  weekKey: string;
  weekEnd: string;
  achievements?: string;
  lessonsLearned?: string;
  improvements?: string;
  biggestChallenge?: string;
  nextWeekPriorities: string[];
  ratings: AreaRatings;
}

export interface MonthlyReview extends BaseRecord {
  monthKey: string;
  whatChanged?: string;
  accomplishments?: string;
  lessonsLearned?: string;
  consistentHabits?: string;
  changesForNextMonth?: string;
  nextMonthGoals?: string;
}

export interface JournalEntry extends BaseRecord {
  dateKey: string;
  title: string;
  body: string;
  achievements?: string;
  lessonsLearned?: string;
  reflection?: string;
}

export interface LifeOSData {
  profile: UserProfile | null;
  dailyLogs: DailyLog[];
  tasks: Task[];
  taskTemplates: TaskTemplate[];
  habits: Habit[];
  habitEntries: HabitEntry[];
  prayerLogs: PrayerLog[];
  quranLogs: QuranLog[];
  studySubjects: StudySubject[];
  studySessions: StudySession[];
  fitnessSessions: FitnessSession[];
  skills: Skill[];
  skillSessions: SkillSession[];
  goals: Goal[];
  weeklyReviews: WeeklyReview[];
  monthlyReviews: MonthlyReview[];
  journalEntries: JournalEntry[];
}
