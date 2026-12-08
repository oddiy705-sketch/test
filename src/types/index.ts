export type UserRole = 'superadmin' | 'admin' | 'user';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface QuizFolder {
  id: string;
  name: string;
  created_at: string;
}

export interface AppUser {
  id: string;
  telegram_id: number;
  username: string | null;
  first_name: string;
  last_name: string | null;
  phone_number: string | null;
  photo_url: string | null;
  role: UserRole;
  approval_status: ApprovalStatus;
  is_banned: boolean;
  is_active: boolean;
  subscription_expires_at: string | null;
  folder_ids?: string[];
  created_at: string;
  updated_at: string;
}

export type AccessStatus =
  | 'ok'
  | 'pending_approval'
  | 'rejected'
  | 'banned'
  | 'inactive'
  | 'subscription_expired'
  | 'not_group_member';

export interface AuthResponse {
  user: AppUser;
  accessStatus: AccessStatus;
  groupChecked: boolean;
}

export interface Quiz {
  id: string;
  folder_id?: string | null;
  folder_name?: string | null;
  title: string;
  description: string;
  time_limit_minutes: number | null;
  passing_score: number;
  shuffle_options: boolean;
  is_published: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  question_count?: number;
  last_attempt?: {
    score: number;
    total_questions: number;
    score_100: number;
  } | null;
}

export interface Question {
  id: string;
  quiz_id: string;
  question_text: string;
  options: string[];
  correct_option_index?: number;
  order_index: number;
}

export interface AttemptAnswer {
  question_id: string;
  selected_index: number;
  correct_index?: number;
  is_correct: boolean;
}

export interface QuizAttempt {
  id: string;
  quiz_id: string;
  user_id: string;
  score: number;
  total_questions: number;
  answers: AttemptAnswer[];
  completed_at: string;
  quizzes?: {
    title: string;
  };
}
