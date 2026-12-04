-- ============================================================================
-- SQPS DIGITAL ECOSYSTEM V1.0 — CENTRALIZED MULTI-CAMPUS EDITION
-- COMPLETE IDEMPOTENT SUPABASE POSTGRESQL SETUP
-- ============================================================================
-- PENTING:
-- 1. Script ini 100% IDEMPOTENT (tidak menggunakan DROP TABLE / TRUNCATE).
-- 2. Menjalankan ulang script ini tidak akan menimpa konten atau perubahan admin.
-- 3. Gunakan project Supabase BARU khusus SQPS (jangan campur dengan PQPS/SAKITA).
-- 4. Jangan menyimpan password admin di tabel publik; gunakan Supabase Auth.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 01. ENUM / DOMAIN CHECKS & TIMESTAMP TRIGGER
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.sqps_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 02. CORE ORGANIZATION, CAMPUSES & EDUCATION UNITS
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.organization_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  singleton_key TEXT UNIQUE NOT NULL DEFAULT 'sqps_central',
  official_name TEXT NOT NULL DEFAULT 'Sekolah Qur''an Para Sahabat',
  abbreviation TEXT NOT NULL DEFAULT 'SQPS',
  motto TEXT NOT NULL DEFAULT 'Mencintai Allah dan Rasul Sekokoh Para Sahabat.',
  tagline TEXT NOT NULL DEFAULT 'Tumbuh dengan Adab, Cerdas dengan Ilmu, Mulia dengan Al-Qur''an.',
  vision TEXT NOT NULL DEFAULT 'One Education Network. Multiple Campuses. One Integrated Digital Ecosystem. One Central Management System.',
  positioning TEXT NOT NULL DEFAULT 'Premium Islamic Education Network',
  description TEXT NOT NULL DEFAULT 'Jaringan sekolah Islam berbasis Al-Qur''an yang mengintegrasikan pendidikan iman, Islam, ihsan, adab, akhlak, akademik, bahasa, teknologi, kreativitas, dan pengembangan karakter.',
  default_language TEXT NOT NULL DEFAULT 'id' CHECK (default_language IN ('id', 'en', 'ar')),
  supported_languages TEXT[] NOT NULL DEFAULT ARRAY['id', 'en', 'ar'],
  logo_url TEXT,
  favicon_url TEXT,
  hero_headline TEXT NOT NULL DEFAULT 'Membangun Generasi Qur''ani, Beradab, Cerdas, dan Siap Menghadapi Masa Depan.',
  hero_subheadline TEXT NOT NULL DEFAULT 'Pendidikan yang menumbuhkan iman, membentuk karakter, mengembangkan potensi, dan mendekatkan anak kepada Al-Qur''an.',
  hero_mode TEXT NOT NULL DEFAULT 'image' CHECK (hero_mode IN ('image', 'video', 'slideshow')),
  hero_desktop_image_url TEXT,
  hero_mobile_image_url TEXT,
  hero_video_url TEXT,
  hero_overlay_opacity NUMERIC(3,2) NOT NULL DEFAULT 0.45 CHECK (hero_overlay_opacity >= 0 AND hero_overlay_opacity <= 0.85),
  publication_status TEXT NOT NULL DEFAULT 'published' CHECK (publication_status IN ('draft', 'published')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.campuses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  slug TEXT UNIQUE NOT NULL CHECK (slug ~ '^[a-z0-9-]+$'),
  short_name TEXT NOT NULL,
  full_name TEXT NOT NULL,
  location_label TEXT NOT NULL,
  address TEXT,
  province TEXT,
  regency_city TEXT,
  district TEXT,
  google_maps_url TEXT,
  whatsapp_primary TEXT,
  email TEXT,
  logo_url TEXT,
  building_image_url TEXT,
  hero_image_url TEXT,
  principal_name TEXT,
  principal_photo_url TEXT,
  principal_welcome TEXT,
  description TEXT,
  history TEXT,
  vision TEXT,
  mission TEXT,
  theme_mode TEXT NOT NULL DEFAULT 'inherit' CHECK (theme_mode IN ('inherit', 'custom')),
  operational_status TEXT NOT NULL DEFAULT 'aktif' CHECK (operational_status IN ('dalam_persiapan', 'aktif', 'nonaktif', 'diarsipkan')),
  publication_status TEXT NOT NULL DEFAULT 'published' CHECK (publication_status IN ('draft', 'published')),
  sort_order INT NOT NULL DEFAULT 0,
  archived_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.education_levels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  slug TEXT UNIQUE NOT NULL CHECK (slug ~ '^[a-z0-9-]+$'),
  name TEXT NOT NULL,
  full_name TEXT NOT NULL,
  age_character TEXT,
  description TEXT,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.campus_education_units (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID NOT NULL REFERENCES public.campuses(id) ON DELETE RESTRICT,
  education_level_id UUID NOT NULL REFERENCES public.education_levels(id) ON DELETE RESTRICT,
  unit_name TEXT NOT NULL,
  slug TEXT NOT NULL CHECK (slug ~ '^[a-z0-9-]+$'),
  logo_url TEXT,
  profile_summary TEXT,
  principal_name TEXT,
  curriculum_summary TEXT,
  learning_targets TEXT,
  study_schedule TEXT,
  operational_status TEXT NOT NULL DEFAULT 'aktif' CHECK (operational_status IN ('dalam_persiapan', 'aktif', 'nonaktif', 'diarsipkan')),
  publication_status TEXT NOT NULL DEFAULT 'published' CHECK (publication_status IN ('draft', 'published')),
  sort_order INT NOT NULL DEFAULT 0,
  archived_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (campus_id, education_level_id),
  UNIQUE (campus_id, slug),
  UNIQUE (campus_id, id)
);

-- ----------------------------------------------------------------------------
-- 03. RBAC, PROFILES & CENTRAL ADMIN ASSIGNMENTS
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL CHECK (code IN ('SUPER_ADMIN', 'CAMPUS_ADMIN', 'EDUCATION_ADMIN', 'CONTENT_EDITOR', 'PPDB_ADMIN')),
  name TEXT NOT NULL,
  description TEXT,
  is_global BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.role_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  UNIQUE (role_id, permission_id)
);

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT,
  avatar_url TEXT,
  account_status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (account_status IN ('ACTIVE', 'SUSPENDED', 'INACTIVE')),
  mfa_enforced BOOLEAN NOT NULL DEFAULT FALSE,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.admin_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE RESTRICT,
  campus_id UUID REFERENCES public.campuses(id) ON DELETE CASCADE,
  education_unit_id UUID,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_assignment_campus_unit FOREIGN KEY (campus_id, education_unit_id)
    REFERENCES public.campus_education_units(campus_id, id) ON DELETE CASCADE
);

-- ----------------------------------------------------------------------------
-- 04. THEME, FULL VISUAL SMART CMS & NAVIGATION
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.theme_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scope TEXT NOT NULL DEFAULT 'global' CHECK (scope IN ('global', 'campus')),
  campus_id UUID REFERENCES public.campuses(id) ON DELETE CASCADE,
  primary_color TEXT NOT NULL DEFAULT '#06452D',
  accent_color TEXT NOT NULL DEFAULT '#C6A568',
  background_color TEXT NOT NULL DEFAULT '#FAF8F2',
  ink_color TEXT NOT NULL DEFAULT '#172B3A',
  surface_color TEXT NOT NULL DEFAULT '#FFFFFF',
  display_font TEXT NOT NULL DEFAULT 'Playfair Display',
  body_font TEXT NOT NULL DEFAULT 'Plus Jakarta Sans',
  base_font_size INT NOT NULL DEFAULT 16 CHECK (base_font_size BETWEEN 13 AND 20),
  border_radius_style TEXT NOT NULL DEFAULT 'refined' CHECK (border_radius_style IN ('sharp', 'refined', 'soft')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (scope, campus_id)
);

CREATE TABLE IF NOT EXISTS public.pages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID REFERENCES public.campuses(id) ON DELETE CASCADE,
  education_unit_id UUID,
  slug TEXT NOT NULL CHECK (slug ~ '^[a-z0-9/-]+$'),
  title TEXT NOT NULL,
  subtitle TEXT,
  page_type TEXT NOT NULL DEFAULT 'custom' CHECK (page_type IN ('home', 'campus_home', 'education_unit', 'about', 'ppdb', 'contact', 'custom')),
  publication_status TEXT NOT NULL DEFAULT 'draft' CHECK (publication_status IN ('draft', 'published')),
  published_at TIMESTAMPTZ,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_pages_campus_unit FOREIGN KEY (campus_id, education_unit_id)
    REFERENCES public.campus_education_units(campus_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.page_sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  page_id UUID NOT NULL REFERENCES public.pages(id) ON DELETE CASCADE,
  campus_id UUID REFERENCES public.campuses(id) ON DELETE CASCADE,
  section_type TEXT NOT NULL CHECK (section_type IN (
    'hero', 'rich_text', 'image', 'video', 'gallery', 'feature_grid',
    'statistics', 'timeline', 'curriculum', 'pricing', 'faq', 'contact',
    'cta', 'campus_selector', 'news_feed', 'social_media_feed',
    'staff_profile', 'principal_welcome', 'achievement', 'academic_calendar'
  )),
  title TEXT NOT NULL,
  subtitle TEXT,
  draft_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  published_payload JSONB,
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  publication_status TEXT NOT NULL DEFAULT 'draft' CHECK (publication_status IN ('draft', 'published')),
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.navigation (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID REFERENCES public.campuses(id) ON DELETE CASCADE,
  location TEXT NOT NULL DEFAULT 'header' CHECK (location IN ('header', 'footer')),
  label TEXT NOT NULL,
  href TEXT NOT NULL,
  is_external BOOLEAN NOT NULL DEFAULT FALSE,
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 05. EDUCATION PROGRAMS, CURRICULUM, STAFF, FACILITIES, FEES & CALENDAR
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.programs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID REFERENCES public.campuses(id) ON DELETE CASCADE,
  education_unit_id UUID,
  category_code TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT,
  details TEXT,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  publication_status TEXT NOT NULL DEFAULT 'draft' CHECK (publication_status IN ('draft', 'published')),
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_programs_campus_unit FOREIGN KEY (campus_id, education_unit_id)
    REFERENCES public.campus_education_units(campus_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.curriculum (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID NOT NULL REFERENCES public.campuses(id) ON DELETE CASCADE,
  education_unit_id UUID,
  title TEXT NOT NULL,
  pillar TEXT NOT NULL,
  description TEXT,
  target_outcome TEXT,
  publication_status TEXT NOT NULL DEFAULT 'draft' CHECK (publication_status IN ('draft', 'published')),
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_curriculum_campus_unit FOREIGN KEY (campus_id, education_unit_id)
    REFERENCES public.campus_education_units(campus_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.staff (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID NOT NULL REFERENCES public.campuses(id) ON DELETE CASCADE,
  education_unit_id UUID,
  full_name TEXT NOT NULL,
  role_title TEXT NOT NULL,
  bio TEXT,
  photo_url TEXT,
  is_leadership BOOLEAN NOT NULL DEFAULT FALSE,
  publication_status TEXT NOT NULL DEFAULT 'draft' CHECK (publication_status IN ('draft', 'published')),
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_staff_campus_unit FOREIGN KEY (campus_id, education_unit_id)
    REFERENCES public.campus_education_units(campus_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.facilities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID NOT NULL REFERENCES public.campuses(id) ON DELETE CASCADE,
  education_unit_id UUID,
  name TEXT NOT NULL,
  description TEXT,
  image_url TEXT,
  publication_status TEXT NOT NULL DEFAULT 'draft' CHECK (publication_status IN ('draft', 'published')),
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_facilities_campus_unit FOREIGN KEY (campus_id, education_unit_id)
    REFERENCES public.campus_education_units(campus_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.academic_years (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  label TEXT UNIQUE NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.fees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID NOT NULL REFERENCES public.campuses(id) ON DELETE CASCADE,
  education_unit_id UUID,
  academic_year_id UUID REFERENCES public.academic_years(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  amount_idr BIGINT CHECK (amount_idr IS NULL OR amount_idr >= 0),
  fee_notes TEXT,
  discount_notes TEXT,
  is_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  publication_status TEXT NOT NULL DEFAULT 'draft' CHECK (publication_status IN ('draft', 'published')),
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_fees_campus_unit FOREIGN KEY (campus_id, education_unit_id)
    REFERENCES public.campus_education_units(campus_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.academic_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID REFERENCES public.campuses(id) ON DELETE CASCADE,
  education_unit_id UUID,
  academic_year_id UUID REFERENCES public.academic_years(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('agenda_pendidikan', 'ujian', 'libur', 'kegiatan_sekolah', 'parenting', 'ppdb', 'khusus')),
  start_date DATE NOT NULL,
  end_date DATE,
  description TEXT,
  publication_status TEXT NOT NULL DEFAULT 'draft' CHECK (publication_status IN ('draft', 'published')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_events_campus_unit FOREIGN KEY (campus_id, education_unit_id)
    REFERENCES public.campus_education_units(campus_id, id) ON DELETE CASCADE
);

-- ----------------------------------------------------------------------------
-- 06. SMART PPDB MULTI-CAMPUS (PRIVAT & TERISOLASI PER KAMPUS)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.admission_periods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID NOT NULL REFERENCES public.campuses(id) ON DELETE CASCADE,
  education_unit_id UUID,
  academic_year_id UUID REFERENCES public.academic_years(id) ON DELETE SET NULL,
  wave_name TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  quota INT NOT NULL DEFAULT 30 CHECK (quota >= 0),
  requirements TEXT,
  selection_schedule TEXT,
  reregistration_schedule TEXT,
  is_open BOOLEAN NOT NULL DEFAULT TRUE,
  publication_status TEXT NOT NULL DEFAULT 'published' CHECK (publication_status IN ('draft', 'published')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_periods_campus_unit FOREIGN KEY (campus_id, education_unit_id)
    REFERENCES public.campus_education_units(campus_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.admission_forms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID NOT NULL REFERENCES public.campuses(id) ON DELETE CASCADE,
  education_unit_id UUID,
  form_schema JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_forms_campus_unit FOREIGN KEY (campus_id, education_unit_id)
    REFERENCES public.campus_education_units(campus_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.admission_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_number TEXT UNIQUE NOT NULL,
  verification_token_hash TEXT NOT NULL,
  campus_id UUID NOT NULL REFERENCES public.campuses(id) ON DELETE RESTRICT,
  education_unit_id UUID NOT NULL,
  admission_period_id UUID REFERENCES public.admission_periods(id) ON DELETE SET NULL,
  academic_year_label TEXT NOT NULL,
  wave_label TEXT NOT NULL,
  student_full_name TEXT NOT NULL,
  student_gender TEXT NOT NULL CHECK (student_gender IN ('L', 'P')),
  student_birth_date DATE NOT NULL,
  previous_school TEXT,
  parent_name TEXT NOT NULL,
  parent_phone TEXT NOT NULL,
  parent_email TEXT,
  address_summary TEXT,
  custom_answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  parent_consent_accepted BOOLEAN NOT NULL DEFAULT FALSE CHECK (parent_consent_accepted = TRUE),
  parent_consent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status TEXT NOT NULL DEFAULT 'pendaftaran_diterima' CHECK (status IN (
    'pendaftaran_diterima', 'verifikasi_dokumen', 'dokumen_belum_lengkap',
    'jadwal_seleksi', 'diterima', 'daftar_ulang', 'selesai', 'tidak_diterima'
  )),
  reviewer_notes TEXT,
  retention_until TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '2 years'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_applications_campus_unit FOREIGN KEY (campus_id, education_unit_id)
    REFERENCES public.campus_education_units(campus_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS public.admission_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES public.admission_applications(id) ON DELETE CASCADE,
  campus_id UUID NOT NULL REFERENCES public.campuses(id) ON DELETE RESTRICT,
  document_type TEXT NOT NULL,
  storage_bucket TEXT NOT NULL DEFAULT 'sqps-private-media' CHECK (storage_bucket = 'sqps-private-media'),
  storage_path TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size_bytes BIGINT NOT NULL CHECK (file_size_bytes > 0 AND file_size_bytes <= 10485760),
  verified_status TEXT NOT NULL DEFAULT 'pending' CHECK (verified_status IN ('pending', 'verified', 'rejected')),
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.admission_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES public.admission_applications(id) ON DELETE CASCADE,
  campus_id UUID NOT NULL REFERENCES public.campuses(id) ON DELETE RESTRICT,
  from_status TEXT,
  to_status TEXT NOT NULL,
  note TEXT,
  changed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 07. MEDIA CENTER, ALBUMS, GALLERY, NEWS, ACHIEVEMENTS, BROCHURES & FAQ
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.media_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID REFERENCES public.campuses(id) ON DELETE CASCADE,
  education_unit_id UUID,
  title TEXT NOT NULL,
  description TEXT,
  alt_text TEXT,
  category TEXT NOT NULL DEFAULT 'dokumentasi',
  media_type TEXT NOT NULL CHECK (media_type IN ('image', 'video', 'pdf', 'logo', 'youtube', 'facebook')),
  storage_bucket TEXT NOT NULL DEFAULT 'sqps-private-media' CHECK (storage_bucket IN ('sqps-public-media', 'sqps-private-media')),
  storage_path TEXT,
  external_url TEXT,
  thumbnail_url TEXT,
  mime_type TEXT,
  file_size_bytes BIGINT,
  child_consent_verified BOOLEAN NOT NULL DEFAULT FALSE,
  publication_status TEXT NOT NULL DEFAULT 'draft' CHECK (publication_status IN ('draft', 'published')),
  sort_order INT NOT NULL DEFAULT 0,
  uploaded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_media_campus_unit FOREIGN KEY (campus_id, education_unit_id)
    REFERENCES public.campus_education_units(campus_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.albums (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID REFERENCES public.campuses(id) ON DELETE CASCADE,
  education_unit_id UUID,
  title TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT,
  cover_image_url TEXT,
  publication_status TEXT NOT NULL DEFAULT 'draft' CHECK (publication_status IN ('draft', 'published')),
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_albums_campus_unit FOREIGN KEY (campus_id, education_unit_id)
    REFERENCES public.campus_education_units(campus_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.gallery_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  album_id UUID REFERENCES public.albums(id) ON DELETE SET NULL,
  campus_id UUID REFERENCES public.campuses(id) ON DELETE CASCADE,
  education_unit_id UUID,
  media_asset_id UUID REFERENCES public.media_assets(id) ON DELETE CASCADE,
  caption TEXT,
  publication_status TEXT NOT NULL DEFAULT 'draft' CHECK (publication_status IN ('draft', 'published')),
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_gphotos_campus_unit FOREIGN KEY (campus_id, education_unit_id)
    REFERENCES public.campus_education_units(campus_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.gallery_videos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID REFERENCES public.campuses(id) ON DELETE CASCADE,
  education_unit_id UUID,
  title TEXT NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('youtube', 'facebook', 'instagram', 'direct')),
  video_url TEXT NOT NULL,
  thumbnail_url TEXT,
  description TEXT,
  publication_status TEXT NOT NULL DEFAULT 'draft' CHECK (publication_status IN ('draft', 'published')),
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_gvideos_campus_unit FOREIGN KEY (campus_id, education_unit_id)
    REFERENCES public.campus_education_units(campus_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  scope TEXT NOT NULL DEFAULT 'article' CHECK (scope IN ('article', 'gallery', 'event')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.articles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID REFERENCES public.campuses(id) ON DELETE CASCADE,
  education_unit_id UUID,
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  excerpt TEXT,
  content_html TEXT NOT NULL,
  featured_image_url TEXT,
  author_name TEXT,
  tags TEXT[] NOT NULL DEFAULT '{}',
  seo_title TEXT,
  meta_description TEXT,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  publication_status TEXT NOT NULL DEFAULT 'draft' CHECK (publication_status IN ('draft', 'published')),
  published_at TIMESTAMPTZ,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_articles_campus_unit FOREIGN KEY (campus_id, education_unit_id)
    REFERENCES public.campus_education_units(campus_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID REFERENCES public.campuses(id) ON DELETE CASCADE,
  education_unit_id UUID,
  title TEXT NOT NULL,
  recipient_type TEXT NOT NULL CHECK (recipient_type IN ('siswa', 'guru', 'lembaga')),
  recipient_label TEXT,
  year INT,
  level_label TEXT,
  description TEXT,
  image_url TEXT,
  publication_status TEXT NOT NULL DEFAULT 'draft' CHECK (publication_status IN ('draft', 'published')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_achievements_campus_unit FOREIGN KEY (campus_id, education_unit_id)
    REFERENCES public.campus_education_units(campus_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID REFERENCES public.campuses(id) ON DELETE CASCADE,
  education_unit_id UUID,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('normal', 'penting')),
  expires_at TIMESTAMPTZ,
  publication_status TEXT NOT NULL DEFAULT 'draft' CHECK (publication_status IN ('draft', 'published')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_announcements_campus_unit FOREIGN KEY (campus_id, education_unit_id)
    REFERENCES public.campus_education_units(campus_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.brochures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID NOT NULL REFERENCES public.campuses(id) ON DELETE CASCADE,
  education_unit_id UUID,
  academic_year_label TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  file_url TEXT,
  cover_image_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  archived_at TIMESTAMPTZ,
  publication_status TEXT NOT NULL DEFAULT 'draft' CHECK (publication_status IN ('draft', 'published')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_brochures_campus_unit FOREIGN KEY (campus_id, education_unit_id)
    REFERENCES public.campus_education_units(campus_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.faq (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID REFERENCES public.campuses(id) ON DELETE CASCADE,
  education_unit_id UUID,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'umum',
  publication_status TEXT NOT NULL DEFAULT 'published' CHECK (publication_status IN ('draft', 'published')),
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_faq_campus_unit FOREIGN KEY (campus_id, education_unit_id)
    REFERENCES public.campus_education_units(campus_id, id) ON DELETE CASCADE
);

-- ----------------------------------------------------------------------------
-- 08. CONTACT CENTER, SEO, SOCIAL MEDIA CENTER, REVISIONS & AUDIT LOGS
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID NOT NULL REFERENCES public.campuses(id) ON DELETE CASCADE,
  education_unit_id UUID,
  display_name TEXT NOT NULL,
  phone_number TEXT NOT NULL,
  whatsapp_number TEXT NOT NULL CHECK (whatsapp_number ~ '^62[0-9]{8,15}$'),
  position TEXT DEFAULT 'Admin Kampus',
  photo_url TEXT,
  service_hours TEXT DEFAULT 'Senin–Sabtu, 08.00–15.00 WIB',
  default_message TEXT,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_contacts_campus_unit FOREIGN KEY (campus_id, education_unit_id)
    REFERENCES public.campus_education_units(campus_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.seo_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID REFERENCES public.campuses(id) ON DELETE CASCADE,
  education_unit_id UUID,
  page_path TEXT NOT NULL,
  meta_title TEXT NOT NULL,
  meta_description TEXT NOT NULL,
  og_image_url TEXT,
  canonical_url TEXT,
  noindex BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (page_path),
  CONSTRAINT fk_seo_campus_unit FOREIGN KEY (campus_id, education_unit_id)
    REFERENCES public.campus_education_units(campus_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.social_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.social_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID REFERENCES public.campuses(id) ON DELETE SET NULL,
  education_unit_id UUID,
  platform TEXT NOT NULL CHECK (platform IN ('instagram', 'facebook', 'youtube', 'tiktok', 'other')),
  handle TEXT NOT NULL,
  display_label TEXT NOT NULL,
  profile_url TEXT UNIQUE NOT NULL,
  ownership_verified BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INT NOT NULL DEFAULT 0,
  archived_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_social_acc_campus_unit FOREIGN KEY (campus_id, education_unit_id)
    REFERENCES public.campus_education_units(campus_id, id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS public.social_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  social_account_id UUID REFERENCES public.social_accounts(id) ON DELETE SET NULL,
  campus_id UUID REFERENCES public.campuses(id) ON DELETE CASCADE,
  education_unit_id UUID,
  category_id UUID REFERENCES public.social_categories(id) ON DELETE SET NULL,
  platform TEXT NOT NULL CHECK (platform IN ('instagram', 'instagram_reels', 'facebook', 'youtube', 'tiktok', 'photo')),
  post_url TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  thumbnail_url TEXT,
  media_type TEXT NOT NULL DEFAULT 'photo' CHECK (media_type IN ('photo', 'video', 'reel', 'story')),
  year INT NOT NULL DEFAULT EXTRACT(YEAR FROM NOW())::INT,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  publication_status TEXT NOT NULL DEFAULT 'draft' CHECK (publication_status IN ('draft', 'published')),
  sort_order INT NOT NULL DEFAULT 0,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_social_post_campus_unit FOREIGN KEY (campus_id, education_unit_id)
    REFERENCES public.campus_education_units(campus_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.social_sync_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  social_account_id UUID UNIQUE NOT NULL REFERENCES public.social_accounts(id) ON DELETE CASCADE,
  provider TEXT NOT NULL DEFAULT 'meta_graph_api',
  is_configured BOOLEAN NOT NULL DEFAULT FALSE,
  auto_sync_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  last_synced_at TIMESTAMPTZ,
  sync_status TEXT NOT NULL DEFAULT 'not_configured',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.content_revisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_type TEXT NOT NULL,
  resource_id UUID NOT NULL,
  campus_id UUID REFERENCES public.campuses(id) ON DELETE CASCADE,
  version_number INT NOT NULL DEFAULT 1,
  snapshot JSONB NOT NULL,
  change_summary TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_email TEXT,
  actor_role TEXT NOT NULL,
  campus_id UUID REFERENCES public.campuses(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT,
  summary TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 09. INDEXES FOR MULTI-CAMPUS PERFORMANCE
-- ----------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_campuses_slug ON public.campuses(slug);
CREATE INDEX IF NOT EXISTS idx_units_campus ON public.campus_education_units(campus_id);
CREATE INDEX IF NOT EXISTS idx_assignments_user ON public.admin_assignments(user_id, is_active);
CREATE INDEX IF NOT EXISTS idx_assignments_campus ON public.admin_assignments(campus_id, is_active);
CREATE INDEX IF NOT EXISTS idx_contacts_campus_active ON public.contacts(campus_id, is_active, sort_order);
CREATE INDEX IF NOT EXISTS idx_applications_campus_status ON public.admission_applications(campus_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_articles_campus_pub ON public.articles(campus_id, publication_status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_social_posts_campus_pub ON public.social_posts(campus_id, publication_status, sort_order);
CREATE INDEX IF NOT EXISTS idx_audit_logs_campus_time ON public.audit_logs(campus_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 10. SECURITY HELPER FUNCTIONS (VERIFIED VIA DB, NEVER USER_METADATA)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.sqps_user_is_active()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.account_status = 'ACTIVE'
  );
$$;

CREATE OR REPLACE FUNCTION public.sqps_is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.sqps_user_is_active() AND EXISTS (
    SELECT 1
    FROM public.admin_assignments aa
    JOIN public.roles r ON r.id = aa.role_id
    WHERE aa.user_id = auth.uid()
      AND aa.is_active = TRUE
      AND r.code = 'SUPER_ADMIN'
  );
$$;

CREATE OR REPLACE FUNCTION public.sqps_has_campus_access(target_campus_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.sqps_is_super_admin()
    OR (
      target_campus_id IS NOT NULL
      AND public.sqps_user_is_active()
      AND EXISTS (
        SELECT 1
        FROM public.admin_assignments aa
        JOIN public.roles r ON r.id = aa.role_id
        WHERE aa.user_id = auth.uid()
          AND aa.is_active = TRUE
          AND aa.campus_id = target_campus_id
          AND r.code IN ('CAMPUS_ADMIN', 'EDUCATION_ADMIN', 'CONTENT_EDITOR', 'PPDB_ADMIN')
      )
    );
$$;

CREATE OR REPLACE FUNCTION public.sqps_has_ppdb_access(target_campus_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.sqps_is_super_admin()
    OR (
      target_campus_id IS NOT NULL
      AND public.sqps_user_is_active()
      AND EXISTS (
        SELECT 1
        FROM public.admin_assignments aa
        JOIN public.roles r ON r.id = aa.role_id
        WHERE aa.user_id = auth.uid()
          AND aa.is_active = TRUE
          AND aa.campus_id = target_campus_id
          AND r.code IN ('CAMPUS_ADMIN', 'PPDB_ADMIN')
      )
    );
$$;

-- ----------------------------------------------------------------------------
-- 11. ENABLE ROW LEVEL SECURITY ACROSS ALL TABLES
-- ----------------------------------------------------------------------------

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOR tbl IN
    SELECT unnest(ARRAY[
      'organization_settings', 'campuses', 'education_levels', 'campus_education_units',
      'roles', 'permissions', 'role_permissions', 'profiles', 'admin_assignments',
      'theme_settings', 'pages', 'page_sections', 'navigation', 'programs',
      'curriculum', 'staff', 'facilities', 'academic_years', 'fees', 'academic_events',
      'admission_periods', 'admission_forms', 'admission_applications',
      'admission_documents', 'admission_status_history', 'media_assets', 'albums',
      'gallery_photos', 'gallery_videos', 'categories', 'articles', 'achievements',
      'announcements', 'brochures', 'faq', 'contacts', 'seo_settings',
      'social_categories', 'social_accounts', 'social_posts', 'social_sync_settings',
      'content_revisions', 'audit_logs'
    ])
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
  END LOOP;
END $$;

-- Public Read Policies (Published Content ONLY)
DROP POLICY IF EXISTS "public_read_org" ON public.organization_settings;
CREATE POLICY "public_read_org" ON public.organization_settings FOR SELECT
  USING (publication_status = 'published' OR public.sqps_is_super_admin());

DROP POLICY IF EXISTS "super_admin_write_org" ON public.organization_settings;
CREATE POLICY "super_admin_write_org" ON public.organization_settings FOR ALL
  USING (public.sqps_is_super_admin()) WITH CHECK (public.sqps_is_super_admin());

DROP POLICY IF EXISTS "public_read_campuses" ON public.campuses;
CREATE POLICY "public_read_campuses" ON public.campuses FOR SELECT
  USING (
    (publication_status = 'published' AND archived_at IS NULL)
    OR public.sqps_has_campus_access(id)
  );

DROP POLICY IF EXISTS "super_admin_insert_campuses" ON public.campuses;
CREATE POLICY "super_admin_insert_campuses" ON public.campuses FOR INSERT
  WITH CHECK (public.sqps_is_super_admin());

DROP POLICY IF EXISTS "campus_or_super_update_campuses" ON public.campuses;
CREATE POLICY "campus_or_super_update_campuses" ON public.campuses FOR UPDATE
  USING (public.sqps_has_campus_access(id))
  WITH CHECK (public.sqps_has_campus_access(id));

DROP POLICY IF EXISTS "super_admin_delete_campuses" ON public.campuses;
CREATE POLICY "super_admin_delete_campuses" ON public.campuses FOR DELETE
  USING (public.sqps_is_super_admin());

DROP POLICY IF EXISTS "public_read_education_levels" ON public.education_levels;
CREATE POLICY "public_read_education_levels" ON public.education_levels FOR SELECT
  USING (is_active = TRUE OR public.sqps_is_super_admin());

DROP POLICY IF EXISTS "super_admin_manage_education_levels" ON public.education_levels;
CREATE POLICY "super_admin_manage_education_levels" ON public.education_levels FOR ALL
  USING (public.sqps_is_super_admin()) WITH CHECK (public.sqps_is_super_admin());

DROP POLICY IF EXISTS "public_read_units" ON public.campus_education_units;
CREATE POLICY "public_read_units" ON public.campus_education_units FOR SELECT
  USING (
    (publication_status = 'published' AND archived_at IS NULL)
    OR public.sqps_has_campus_access(campus_id)
  );

DROP POLICY IF EXISTS "manage_units_scoped" ON public.campus_education_units;
CREATE POLICY "manage_units_scoped" ON public.campus_education_units FOR ALL
  USING (public.sqps_has_campus_access(campus_id))
  WITH CHECK (public.sqps_has_campus_access(campus_id));

-- Profiles & Admin Assignments (ZERO SELF-ELEVATION!)
DROP POLICY IF EXISTS "profiles_read_own_or_super" ON public.profiles;
CREATE POLICY "profiles_read_own_or_super" ON public.profiles FOR SELECT
  USING (id = auth.uid() OR public.sqps_is_super_admin());

DROP POLICY IF EXISTS "profiles_super_manage" ON public.profiles;
CREATE POLICY "profiles_super_manage" ON public.profiles FOR ALL
  USING (public.sqps_is_super_admin()) WITH CHECK (public.sqps_is_super_admin());

DROP POLICY IF EXISTS "assignments_read_own_or_super" ON public.admin_assignments;
CREATE POLICY "assignments_read_own_or_super" ON public.admin_assignments FOR SELECT
  USING (user_id = auth.uid() OR public.sqps_is_super_admin());

DROP POLICY IF EXISTS "assignments_super_only_write" ON public.admin_assignments;
CREATE POLICY "assignments_super_only_write" ON public.admin_assignments FOR ALL
  USING (public.sqps_is_super_admin()) WITH CHECK (public.sqps_is_super_admin());

DROP POLICY IF EXISTS "roles_read_authenticated" ON public.roles;
CREATE POLICY "roles_read_authenticated" ON public.roles FOR SELECT
  USING (auth.uid() IS NOT NULL);

-- Contacts (Public sees active contacts only; writes strictly campus-isolated)
DROP POLICY IF EXISTS "public_read_active_contacts" ON public.contacts;
CREATE POLICY "public_read_active_contacts" ON public.contacts FOR SELECT
  USING (is_active = TRUE OR public.sqps_has_campus_access(campus_id));

DROP POLICY IF EXISTS "scoped_manage_contacts" ON public.contacts;
CREATE POLICY "scoped_manage_contacts" ON public.contacts FOR ALL
  USING (public.sqps_has_campus_access(campus_id))
  WITH CHECK (public.sqps_has_campus_access(campus_id));

-- Social Accounts & Posts
DROP POLICY IF EXISTS "public_read_social_accounts" ON public.social_accounts;
CREATE POLICY "public_read_social_accounts" ON public.social_accounts FOR SELECT
  USING ((is_active = TRUE AND archived_at IS NULL) OR public.sqps_is_super_admin() OR public.sqps_has_campus_access(campus_id));

DROP POLICY IF EXISTS "scoped_manage_social_accounts" ON public.social_accounts;
CREATE POLICY "scoped_manage_social_accounts" ON public.social_accounts FOR ALL
  USING (public.sqps_is_super_admin() OR public.sqps_has_campus_access(campus_id))
  WITH CHECK (public.sqps_is_super_admin() OR public.sqps_has_campus_access(campus_id));

DROP POLICY IF EXISTS "public_read_social_posts" ON public.social_posts;
CREATE POLICY "public_read_social_posts" ON public.social_posts FOR SELECT
  USING (publication_status = 'published' OR public.sqps_is_super_admin() OR public.sqps_has_campus_access(campus_id));

DROP POLICY IF EXISTS "scoped_manage_social_posts" ON public.social_posts;
CREATE POLICY "scoped_manage_social_posts" ON public.social_posts FOR ALL
  USING (public.sqps_is_super_admin() OR public.sqps_has_campus_access(campus_id))
  WITH CHECK (public.sqps_is_super_admin() OR public.sqps_has_campus_access(campus_id));

-- PPDB Applications & Private Documents (NEVER public read!)
DROP POLICY IF EXISTS "ppdb_scoped_select" ON public.admission_applications;
CREATE POLICY "ppdb_scoped_select" ON public.admission_applications FOR SELECT
  USING (public.sqps_has_ppdb_access(campus_id));

DROP POLICY IF EXISTS "ppdb_scoped_update" ON public.admission_applications;
CREATE POLICY "ppdb_scoped_update" ON public.admission_applications FOR UPDATE
  USING (public.sqps_has_ppdb_access(campus_id))
  WITH CHECK (public.sqps_has_ppdb_access(campus_id));

DROP POLICY IF EXISTS "ppdb_docs_scoped_all" ON public.admission_documents;
CREATE POLICY "ppdb_docs_scoped_all" ON public.admission_documents FOR ALL
  USING (public.sqps_has_ppdb_access(campus_id))
  WITH CHECK (public.sqps_has_ppdb_access(campus_id));

DROP POLICY IF EXISTS "ppdb_history_scoped_all" ON public.admission_status_history;
CREATE POLICY "ppdb_history_scoped_all" ON public.admission_status_history FOR ALL
  USING (public.sqps_has_ppdb_access(campus_id))
  WITH CHECK (public.sqps_has_ppdb_access(campus_id));

-- Audit Logs (Read scoped, write via verified server / super admin)
DROP POLICY IF EXISTS "audit_logs_read_scoped" ON public.audit_logs;
CREATE POLICY "audit_logs_read_scoped" ON public.audit_logs FOR SELECT
  USING (public.sqps_is_super_admin() OR public.sqps_has_campus_access(campus_id));

-- Published public tables with campus isolation
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOR tbl IN
    SELECT unnest(ARRAY[
      'pages', 'page_sections', 'programs', 'curriculum', 'staff',
      'facilities', 'fees', 'academic_events', 'admission_periods',
      'media_assets', 'albums', 'gallery_photos', 'gallery_videos',
      'articles', 'achievements', 'announcements', 'brochures', 'faq'
    ])
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "pub_read_%s" ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "pub_read_%s" ON public.%I FOR SELECT USING (publication_status = ''published'' OR public.sqps_is_super_admin() OR public.sqps_has_campus_access(campus_id));',
      tbl, tbl
    );
    EXECUTE format('DROP POLICY IF EXISTS "admin_manage_%s" ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "admin_manage_%s" ON public.%I FOR ALL USING (public.sqps_is_super_admin() OR public.sqps_has_campus_access(campus_id)) WITH CHECK (public.sqps_is_super_admin() OR public.sqps_has_campus_access(campus_id));',
      tbl, tbl
    );
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 12. SUPABASE STORAGE BUCKETS & POLICIES
-- ----------------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('sqps-public-media', 'sqps-public-media', TRUE, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ('sqps-private-media', 'sqps-private-media', FALSE, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "public_read_sqps_public_media" ON storage.objects;
CREATE POLICY "public_read_sqps_public_media"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'sqps-public-media');

DROP POLICY IF EXISTS "super_admin_manage_storage" ON storage.objects;
CREATE POLICY "super_admin_manage_storage"
  ON storage.objects FOR ALL
  USING (bucket_id IN ('sqps-public-media', 'sqps-private-media') AND public.sqps_is_super_admin())
  WITH CHECK (bucket_id IN ('sqps-public-media', 'sqps-private-media') AND public.sqps_is_super_admin());

-- ----------------------------------------------------------------------------
-- 13. IDEMPOTENT SEED DATA (3 CAMPUSES, 12 UNITS, 5 CONTACTS, 5 SOCIALS)
-- ----------------------------------------------------------------------------

-- 13.1 Roles
INSERT INTO public.roles (code, name, description, is_global) VALUES
  ('SUPER_ADMIN', 'Super Admin Pusat', 'Kendali penuh seluruh ekosistem pusat dan seluruh kampus SQPS.', TRUE),
  ('CAMPUS_ADMIN', 'Admin Kampus', 'Pengelolaan penuh operasional, konten, kontak, dan PPDB pada kampus yang ditugaskan.', FALSE),
  ('EDUCATION_ADMIN', 'Admin Unit Pendidikan', 'Pengelolaan profil, kurikulum, dan agenda unit pendidikan tertentu.', FALSE),
  ('CONTENT_EDITOR', 'Editor Konten', 'Pengelolaan berita, galeri, media, dan postingan sosial sesuai penugasan.', FALSE),
  ('PPDB_ADMIN', 'Admin PPDB', 'Pengelolaan pendaftaran siswa baru, verifikasi dokumen, dan rekap PPDB sesuai penugasan.', FALSE)
ON CONFLICT (code) DO NOTHING;

-- 13.2 Granular Permissions
INSERT INTO public.permissions (code, name, category) VALUES
  ('global.manage', 'Kelola Website Pusat & Pengaturan Global', 'global'),
  ('campuses.create', 'Tambah & Arsipkan Kampus', 'campuses'),
  ('campuses.edit', 'Edit Profil Kampus', 'campuses'),
  ('units.manage', 'Kelola Unit Pendidikan', 'units'),
  ('admins.manage', 'Kelola Akun & Penugasan Admin', 'security'),
  ('cms.edit', 'Edit Konten Visual Smart CMS', 'cms'),
  ('cms.publish', 'Publikasikan Konten CMS', 'cms'),
  ('media.manage', 'Kelola Media Center', 'media'),
  ('social.manage', 'Kelola Social Media Center', 'social'),
  ('contacts.manage', 'Kelola Contact Center & WhatsApp', 'contacts'),
  ('ppdb.view', 'Lihat & Verifikasi Data PPDB', 'ppdb'),
  ('ppdb.export', 'Ekspor Data PPDB Terotorisasi', 'ppdb'),
  ('audit.view', 'Lihat Audit Aktivitas', 'security')
ON CONFLICT (code) DO NOTHING;

-- 13.3 Organization Settings
INSERT INTO public.organization_settings (singleton_key)
VALUES ('sqps_central')
ON CONFLICT (singleton_key) DO NOTHING;

-- 13.4 Global Theme Settings
INSERT INTO public.theme_settings (scope, campus_id, primary_color, accent_color, background_color, ink_color, surface_color)
VALUES ('global', NULL, '#06452D', '#C6A568', '#FAF8F2', '#172B3A', '#FFFFFF')
ON CONFLICT (scope, campus_id) DO NOTHING;

-- 13.5 Four Initial Education Levels (TK, SD, SMP, SMA)
INSERT INTO public.education_levels (code, slug, name, full_name, age_character, is_default, sort_order) VALUES
  ('TK', 'tk', 'TK', 'Taman Kanak-Kanak Qur''an', 'Ceria, hangat, ramah anak', TRUE, 1),
  ('SD', 'sd', 'SD', 'Sekolah Dasar Qur''an', 'Aktif, kreatif, menyenangkan', TRUE, 2),
  ('SMP', 'smp', 'SMP', 'Sekolah Menengah Pertama Qur''an', 'Berkarakter, dinamis, inspiratif', TRUE, 3),
  ('SMA', 'sma', 'SMA', 'Sekolah Menengah Atas Qur''an', 'Dewasa, profesional, visioner', TRUE, 4)
ON CONFLICT (code) DO NOTHING;

-- 13.6 Three Initial Campuses
INSERT INTO public.campuses (code, slug, short_name, full_name, location_label, operational_status, publication_status, sort_order) VALUES
  ('SQPS-001', 'pelayangan', 'SQPS Pelayangan', 'Sekolah Qur''an Para Sahabat Pelayangan', 'Desa Pelayangan', 'aktif', 'published', 1),
  ('SQPS-002', 'kampungbaru', 'SQPS Kampung Baru', 'Sekolah Qur''an Para Sahabat Kampung Baru', 'Kampung Baru', 'aktif', 'published', 2),
  ('SQPS-003', 'muarabulian', 'SQPS Muara Bulian', 'Sekolah Qur''an Para Sahabat Muara Bulian', 'Muara Bulian', 'aktif', 'published', 3)
ON CONFLICT (code) DO NOTHING;

-- 13.7 Twelve Initial Education Units (ALL 3 campuses x TK, SD, SMP, SMA = 12 units)
INSERT INTO public.campus_education_units (campus_id, education_level_id, unit_name, slug, operational_status, publication_status, sort_order)
SELECT
  c.id,
  el.id,
  el.name || ' ' || c.short_name,
  el.slug,
  'aktif',
  'published',
  el.sort_order
FROM public.campuses c
CROSS JOIN public.education_levels el
WHERE c.code IN ('SQPS-001', 'SQPS-002', 'SQPS-003')
  AND el.code IN ('TK', 'SD', 'SMP', 'SMA')
ON CONFLICT (campus_id, education_level_id) DO NOTHING;

-- 13.8 Five Official Contacts (NOT auth login accounts)
INSERT INTO public.contacts (campus_id, display_name, phone_number, whatsapp_number, position, is_primary, is_active, sort_order)
SELECT c.id, v.display_name, v.phone_number, v.whatsapp_number, 'Admin Kampus', v.is_primary, TRUE, v.sort_order
FROM (
  VALUES
    ('SQPS-001', 'Admin 1', '0822-9916-5290', '6282299165290', TRUE, 1),
    ('SQPS-001', 'Admin 2', '0857-6343-1971', '6285763431971', FALSE, 2),
    ('SQPS-002', 'Admin 1', '0812-6175-7985', '6281261757985', TRUE, 1),
    ('SQPS-002', 'Admin 2', '0858-4082-9386', '6285840829386', FALSE, 2),
    ('SQPS-003', 'Admin 1', '0882-6712-3258', '6288267123258', TRUE, 1)
) AS v(campus_code, display_name, phone_number, whatsapp_number, is_primary, sort_order)
JOIN public.campuses c ON c.code = v.campus_code
WHERE NOT EXISTS (
  SELECT 1 FROM public.contacts existing
  WHERE existing.campus_id = c.id AND existing.whatsapp_number = v.whatsapp_number
);

-- 13.9 Five Official Social Media References
INSERT INTO public.social_accounts (platform, handle, display_label, profile_url, ownership_verified, is_active, sort_order) VALUES
  ('instagram', '@tk_quran_parasahabat', 'TK Qur''an Para Sahabat', 'https://www.instagram.com/tk_quran_parasahabat/', FALSE, TRUE, 1),
  ('instagram', '@sd_quran_parasahabat', 'SD Qur''an Para Sahabat', 'https://www.instagram.com/sd_quran_parasahabat/', FALSE, TRUE, 2),
  ('instagram', '@parasahabatbulian', 'Para Sahabat Muara Bulian', 'https://www.instagram.com/parasahabatbulian/', FALSE, TRUE, 3),
  ('instagram', '@tksdquranparasahabat', 'TK-SD Qur''an Para Sahabat', 'https://www.instagram.com/tksdquranparasahabat/', FALSE, TRUE, 4),
  ('facebook', 'Sekolah Qur''an Para Sahabat', 'Facebook Resmi SQPS', 'https://www.facebook.com/share/1DyiPFtw8x/', FALSE, TRUE, 5)
ON CONFLICT (profile_url) DO NOTHING;

-- 13.10 Active Academic Year Seed
INSERT INTO public.academic_years (label, start_date, end_date, is_active) VALUES
  ('2026/2027', '2026-07-01', '2027-06-30', TRUE)
ON CONFLICT (label) DO NOTHING;
