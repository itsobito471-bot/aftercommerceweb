export enum StructureMode {
  LINEAR = 'LINEAR',
  FREE_FLEXIBLE = 'FREE_FLEXIBLE'
}

export enum LearningUnitType {
  VIDEO = 'VIDEO',
  NOTES = 'NOTES',
  ASSESSMENT = 'ASSESSMENT',
  ASSIGNMENT = 'ASSIGNMENT'
}

export interface VideoContentData {
  video_source_type?: 'vdocipher' | 'direct_upload';
  vdo_cipher_id?: string;
  direct_video_url?: string;
  document_id?: string;
  original_file_name?: string;
  duration_seconds?: number;
}

export interface NotesContentData {
  rich_text_content: string;
}

export interface AssessmentContentData {
  assessment_id: string;
  passing_score: number;
}

export interface AssignmentContentData {
  instructions: string;
  file_attachment_url?: string;
  document_id?: string;
  original_file_name?: string;
  file_size?: number;
  allowed_file_types?: string[];
  max_score: number;
  passing_score?: number;
  submission_deadline_days?: number;
}

export type ContentData = 
  | VideoContentData 
  | NotesContentData 
  | AssessmentContentData 
  | AssignmentContentData;

export interface LearningUnit {
  id: string;
  module_id: string;
  title: string;
  description?: string;
  type: LearningUnitType;
  content_data: ContentData;
  order_index: number;
  prerequisite_unit_id?: string | null;
}

export interface Module {
  id: string;
  course_id: string;
  title: string;
  description?: string;
  order_index: number;
  unlock_days: number;
  units?: LearningUnit[];
}

export enum CourseStatus {
  IN_PROGRESS = 'in_progress',
  PUBLISHED = 'published',
  COMING_SOON = 'coming_soon',
  PAUSED = 'paused'
}

export interface PriceLogEntry {
  _id?: string;
  regular_price: number;
  discounted_price?: number | null;
  currency?: string;
  changed_by?: any;
  changed_by_name?: string;
  changed_at: string;
  reason?: string;
}

export interface Course {
  id: string;
  _id?: string;
  title: string;
  description?: string;
  status?: CourseStatus | 'in_progress' | 'published' | 'coming_soon' | 'paused';
  category: string;
  category_id?: string;
  price: number;
  discounted_price?: number | null;
  validity_days: number;
  structure_mode: StructureMode;
  is_published: boolean;
  is_featured?: boolean;
  featured_at?: string | null;
  featured_by?: any;
  thumbnail_url?: string;
  modules?: Module[];
  issues_certificate?: boolean;
  is_certificate_enabled?: boolean;
  certificate_template_id?: string | null;
  is_locked?: boolean;
  is_enrolled?: boolean;
  lock_reason?: string | null;
  enrolled_count?: number;
  pricing?: {
    is_free?: boolean;
    regular_price?: number;
    discounted_price?: number | null;
    currency?: string;
    inr?: number;
    usd?: number;
  };
  price_history?: PriceLogEntry[];
}
