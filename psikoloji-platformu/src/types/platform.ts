export type SessionMode = 'online' | 'in_person';

export interface Psychologist {
  id: string;
  name: string;
  title: string;
  specialties: string[];
  rating: number;
  reviewCount: number;
  pricePerSession: number;
  isOnlineAvailable: boolean;
  avatarUrl?: string;
}

export interface Appointment {
  id: string;
  userId: string;
  psychologistId: string;
  psychologistName: string;
  date: string;
  time: string;
  mode: SessionMode;
  notes?: string;
  status: 'scheduled' | 'completed' | 'cancelled';
}

export interface WellnessHabit {
  id: string;
  title: string;
  icon?: string;
}

export interface WellnessBoard {
  habits: WellnessHabit[];
  completedByDate: Record<string, string[]>;
}

export interface MoodEntry {
  date: string;
  score: 1 | 2 | 3 | 4 | 5;
  note?: string;
}
