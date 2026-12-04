export type RoleCode =
  | 'SUPER_ADMIN'
  | 'CAMPUS_ADMIN'
  | 'EDUCATION_ADMIN'
  | 'CONTENT_EDITOR'
  | 'PPDB_ADMIN';

export type AccountStatus = 'ACTIVE' | 'SUSPENDED' | 'INACTIVE';

export type OperationalStatus = 'dalam_persiapan' | 'aktif' | 'nonaktif' | 'diarsipkan';

export type PublicationStatus = 'draft' | 'published';

export type AdmissionStatus =
  | 'pendaftaran_diterima'
  | 'verifikasi_dokumen'
  | 'dokumen_belum_lengkap'
  | 'jadwal_seleksi'
  | 'diterima'
  | 'daftar_ulang'
  | 'selesai'
  | 'tidak_diterima';

export type SectionType =
  | 'hero'
  | 'rich_text'
  | 'image'
  | 'video'
  | 'gallery'
  | 'feature_grid'
  | 'statistics'
  | 'timeline'
  | 'curriculum'
  | 'pricing'
  | 'faq'
  | 'contact'
  | 'cta'
  | 'campus_selector'
  | 'news_feed'
  | 'social_media_feed'
  | 'staff_profile'
  | 'principal_welcome'
  | 'achievement'
  | 'academic_calendar';

export interface OrganizationSettings {
  id: string;
  official_name: string;
  abbreviation: string;
  motto: string;
  tagline: string;
  vision: string;
  positioning: string;
  description: string;
  default_language: 'id' | 'en' | 'ar';
  supported_languages: Array<'id' | 'en' | 'ar'>;
  logo_url: string | null;
  favicon_url?: string | null;
  hero_headline: string;
  hero_subheadline: string;
  hero_mode: 'image' | 'video' | 'slideshow';
  hero_desktop_image_url: string | null;
  hero_mobile_image_url: string | null;
  hero_video_url: string | null;
  hero_overlay_opacity: number;
  publication_status: PublicationStatus;
  updated_at: string;
}

export interface ThemeSettings {
  id: string;
  scope: 'global' | 'campus';
  campus_id: string | null;
  primary_color: string;
  secondary_color: string;
  accent_color: string;
  background_color: string;
  ink_color: string;
  heading_color: string;
  surface_color: string;
  header_color: string;
  footer_color: string;
  sidebar_color: string;
  button_color: string;
  display_font: string;
  body_font: string;
  base_font_size: number;
  border_radius_style: 'sharp' | 'refined' | 'soft';
  logo_url: string | null;
  favicon_url: string | null;
  footer_logo_url?: string | null;
  hero_background_url: string | null;
  preset_name: string | null;
  theme_status: PublicationStatus;
  draft_config: Partial<ThemeSettings> | null;
  updated_at: string;
}

export interface Campus {
  id: string;
  code: string;
  slug: string;
  short_name: string;
  full_name: string;
  location_label: string;
  address: string | null;
  province: string | null;
  regency_city: string | null;
  district: string | null;
  google_maps_url: string | null;
  whatsapp_primary: string | null;
  email: string | null;
  logo_url: string | null;
  building_image_url: string | null;
  hero_image_url: string | null;
  principal_name: string | null;
  principal_photo_url: string | null;
  principal_welcome: string | null;
  description: string | null;
  history: string | null;
  vision: string | null;
  mission: string | null;
  theme_mode: 'inherit' | 'custom';
  operational_status: OperationalStatus;
  publication_status: PublicationStatus;
  sort_order: number;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface EducationLevel {
  id: string;
  code: string;
  slug: string;
  name: string;
  full_name: string;
  age_character: string;
  description: string;
  is_default: boolean;
  is_active: boolean;
  sort_order: number;
}

export interface CampusEducationUnit {
  id: string;
  campus_id: string;
  education_level_id: string;
  level_code: string;
  level_name: string;
  unit_name: string;
  slug: string;
  logo_url: string | null;
  profile_summary: string | null;
  principal_name: string | null;
  curriculum_summary: string | null;
  learning_targets: string | null;
  study_schedule: string | null;
  accreditation_label?: string | null;
  accreditation_verified?: boolean;
  full_day_enabled?: boolean;
  nap_program_enabled?: boolean;
  spmb_requirements?: string | null;
  payment_policy_note?: string | null;
  operational_status: OperationalStatus;
  publication_status: PublicationStatus;
  sort_order: number;
  archived_at: string | null;
}

export interface ContactItem {
  id: string;
  campus_id: string;
  education_unit_id: string | null;
  display_name: string;
  phone_number: string;
  whatsapp_number: string;
  position: string;
  photo_url: string | null;
  service_hours: string;
  default_message: string | null;
  is_primary: boolean;
  is_active: boolean;
  sort_order: number;
}

export interface SocialAccount {
  id: string;
  campus_id: string | null;
  education_unit_id: string | null;
  platform: 'instagram' | 'facebook' | 'youtube' | 'tiktok' | 'other';
  handle: string;
  display_label: string;
  profile_url: string;
  ownership_verified: boolean;
  is_active: boolean;
  sort_order: number;
  sync_configured: boolean;
}

export interface SocialPost {
  id: string;
  social_account_id: string | null;
  campus_id: string | null;
  education_unit_id: string | null;
  category: string;
  platform: 'instagram' | 'instagram_reels' | 'facebook' | 'youtube' | 'tiktok' | 'photo';
  post_url: string;
  title: string;
  description: string;
  thumbnail_url: string | null;
  media_type: 'photo' | 'video' | 'reel' | 'story';
  year: number;
  is_featured: boolean;
  publication_status: PublicationStatus;
  sort_order: number;
  created_at: string;
}

export interface PageSection {
  id: string;
  page_slug: string;
  campus_id: string | null;
  section_type: SectionType;
  title: string;
  subtitle: string;
  draft_payload: Record<string, unknown>;
  published_payload: Record<string, unknown> | null;
  is_visible: boolean;
  publication_status: PublicationStatus;
  sort_order: number;
  updated_at: string;
}

export interface ProgramItem {
  id: string;
  campus_id: string | null;
  education_unit_id: string | null;
  category_code: string;
  title: string;
  summary: string;
  details: string;
  is_featured: boolean;
  publication_status: PublicationStatus;
  sort_order: number;
}

export interface MediaAsset {
  id: string;
  campus_id: string | null;
  education_unit_id: string | null;
  title: string;
  description: string;
  alt_text: string;
  category: string;
  media_type: 'image' | 'video' | 'pdf' | 'logo' | 'youtube' | 'facebook';
  storage_bucket: 'sqps-public-media' | 'sqps-private-media';
  storage_path: string;
  preview_url: string | null;
  external_url: string | null;
  child_consent_verified: boolean;
  publication_status: PublicationStatus;
  sort_order: number;
  created_at: string;
}

export interface ArticleItem {
  id: string;
  campus_id: string | null;
  education_unit_id: string | null;
  category: string;
  title: string;
  slug: string;
  excerpt: string;
  content_html: string;
  featured_image_url: string | null;
  author_name: string;
  tags: string[];
  seo_title: string;
  meta_description: string;
  is_featured: boolean;
  publication_status: PublicationStatus;
  published_at: string | null;
  created_at: string;
}

export interface AnnouncementItem {
  id: string;
  campus_id: string | null;
  education_unit_id: string | null;
  title: string;
  body: string;
  priority: 'normal' | 'penting';
  publication_status: PublicationStatus;
  created_at: string;
}

export interface AcademicEvent {
  id: string;
  campus_id: string | null;
  education_unit_id: string | null;
  title: string;
  category: 'agenda_pendidikan' | 'ujian' | 'libur' | 'kegiatan_sekolah' | 'parenting' | 'ppdb' | 'khusus';
  start_date: string;
  end_date: string | null;
  description: string;
  publication_status: PublicationStatus;
}

export interface BrochureItem {
  id: string;
  campus_id: string;
  education_unit_id: string | null;
  academic_year_label: string;
  title: string;
  description: string;
  file_url: string | null;
  cover_image_url?: string | null;
  is_active: boolean;
  publication_status: PublicationStatus;
}

export interface FaqItem {
  id: string;
  campus_id: string | null;
  education_unit_id: string | null;
  question: string;
  answer: string;
  category: string;
  publication_status: PublicationStatus;
  sort_order: number;
}

export interface FeeItem {
  id: string;
  campus_id: string;
  education_unit_id: string;
  academic_year_label: string;
  fee_name: string;
  fee_category: 'entry_component' | 'monthly_spp';
  amount_idr: number | null;
  billing_cycle: 'sekali_masuk' | 'bulanan' | 'tahunan' | 'opsional';
  notes: string | null;
  discount_notes: string | null;
  scholarship_notes: string | null;
  payment_policy_note: string | null;
  publication_status: PublicationStatus;
  sort_order: number;
}

export interface AdmissionPeriod {
  id: string;
  campus_id: string;
  education_unit_id: string | null;
  academic_year_label: string;
  wave_name: string;
  start_date: string;
  end_date: string;
  quota: number;
  registered_count: number;
  requirements: string;
  selection_schedule: string;
  reregistration_schedule: string;
  is_open: boolean;
  publication_status: PublicationStatus;
}

export interface AdmissionApplication {
  id: string;
  registration_number: string;
  campus_id: string;
  education_unit_id: string;
  admission_period_id: string | null;
  academic_year_label: string;
  wave_label: string;
  student_full_name: string;
  student_gender: 'L' | 'P';
  student_birth_date: string;
  previous_school: string | null;
  parent_name: string;
  parent_phone: string;
  parent_email: string | null;
  address_summary: string | null;
  parent_consent_accepted: boolean;
  status: AdmissionStatus;
  reviewer_notes: string | null;
  documents: Array<{
    id: string;
    document_type: string;
    storage_bucket: 'sqps-private-media';
    storage_path: string;
    mime_type: string;
    file_size_bytes: number;
    verified_status: 'pending' | 'verified' | 'rejected';
  }>;
  status_history: Array<{
    from_status: AdmissionStatus | null;
    to_status: AdmissionStatus;
    note: string;
    changed_by_label: string;
    created_at: string;
  }>;
  created_at: string;
  updated_at: string;
}

export interface AdminAssignment {
  id: string;
  user_id: string;
  role_code: RoleCode;
  campus_id: string | null;
  education_unit_id: string | null;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
}

export interface AdminUserAccount {
  id: string;
  email: string;
  full_name: string;
  phone?: string | null;
  account_status: AccountStatus;
  mfa_enforced: boolean;
  assignments: AdminAssignment[];
  created_at: string;
}

export interface VerifiedAdminSession {
  user_id: string;
  email: string;
  full_name: string;
  account_status: AccountStatus;
  primary_role: RoleCode;
  is_super_admin: boolean;
  assignments: AdminAssignment[];
  allowed_campus_ids: string[];
  allowed_unit_ids: string[];
  mode: 'supabase' | 'preview';
}

export interface ContentRevision {
  id: string;
  resource_type: string;
  resource_id: string;
  campus_id: string | null;
  version_number: number;
  snapshot: Record<string, unknown>;
  change_summary: string;
  actor_email: string;
  created_at: string;
}

export interface AuditLogItem {
  id: string;
  actor_user_id: string | null;
  actor_email: string;
  actor_role: RoleCode | 'SYSTEM';
  campus_id: string | null;
  action: string;
  resource_type: string;
  resource_id: string | null;
  summary: string;
  created_at: string;
}

export interface PublicBootstrapPayload {
  mode: 'supabase' | 'preview';
  organization: OrganizationSettings;
  themes: ThemeSettings[];
  campuses: Campus[];
  education_levels: EducationLevel[];
  units: CampusEducationUnit[];
  contacts: ContactItem[];
  social_accounts: SocialAccount[];
  social_posts: SocialPost[];
  sections: PageSection[];
  programs: ProgramItem[];
  articles: ArticleItem[];
  announcements: AnnouncementItem[];
  events: AcademicEvent[];
  brochures: BrochureItem[];
  faqs: FaqItem[];
  fees: FeeItem[];
  admission_periods: AdmissionPeriod[];
}

export interface ApiHealthResponse {
  status: 'ready' | 'env_incomplete' | 'db_unreachable' | 'schema_missing';
  mode: 'supabase' | 'preview';
  timestamp: string;
  checks: {
    api: 'ok';
    env: 'complete' | 'incomplete';
    database: 'connected' | 'not_configured' | 'unreachable';
    schema: 'ready' | 'missing' | 'not_checked';
  };
}
