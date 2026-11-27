export type HabitType = 'build' | 'break';
export type LogStatus = 'done' | 'missed' | 'skipped';
export type Mood = 1 | 2 | 3 | 4 | 5;
export type DifficultyLevel = 1 | 2 | 3 | 4 | 5;

export interface IdentityStatement {
  id: string;
  text: string; // "Ich bin ein Mensch, der ..."
  createdAt: string;
}

export interface Profile {
  id: string;
  displayName: string;
  goal: string;
  identityStatements: IdentityStatement[];
  locale: 'de' | 'en';
  aiConsent: boolean;
  createdAt: string;
}

export interface Habit {
  id: string;
  name: string;
  type: HabitType;
  identityId: string | null;
  // Vier Gesetze
  cue: string; // Auslöser (Zeit, Ort, Anker)
  craving: string; // Warum es attraktiv ist
  response: string; // Das konkrete Verhalten
  reward: string; // Was sofort befriedigt
  twoMinuteVersion: string;
  stackAnchor: string | null; // "Nach [Gewohnheit] werde ich ..."
  implementationIntention: string | null; // "Ich werde X um Y in Z"
  scheduleDays: number[]; // 0 = Sonntag ... 6 = Samstag
  reminderTime: string | null; // "07:30"
  location: string | null;
  difficultyLevel: DifficultyLevel;
  paused: boolean;
  createdAt: string;
  archivedAt: string | null;
}

export interface HabitLog {
  id: string;
  habitId: string;
  date: string; // YYYY-MM-DD lokal
  status: LogStatus;
  note: string | null;
  mood: Mood | null;
  createdAt: string;
}

export interface CoachMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  proposal?: CoachProposal | null;
}

export interface CoachProposal {
  kind: 'create_habit' | 'update_habit' | 'pause_habit' | 'set_reminder';
  habitId?: string;
  patch?: Partial<Habit>;
  habit?: Partial<Habit>;
  reminderTime?: string;
  summary: string;
  accepted?: boolean;
}

export interface CoachMemory {
  summary: string;
  facts: string[];
  obstacles: string[];
  updatedAt: string;
}

export interface WeeklyInsight {
  id: string;
  weekStart: string;
  summary: string;
  patterns: string[];
  wins: string[];
  lever: string;
  createdAt: string;
}

export interface ScorecardEntry {
  id: string;
  date: string;
  habit: string;
  rating: '+' | '-' | '=';
}

export interface Reminder {
  id: string;
  habitId: string;
  time: string;
  notificationId: string | null;
  enabled: boolean;
}
