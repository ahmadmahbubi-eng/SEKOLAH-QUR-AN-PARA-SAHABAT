-- ============================================================================
-- SQPS DIGITAL ECOSYSTEM V2.0 — OFFICIAL BRANDING, FEES & 10-UNIT STRUCTURE
-- SAFE, NON-DESTRUCTIVE, 100% IDEMPOTENT ADDITIVE MIGRATION
-- ============================================================================
-- PETUNJUK EKSEKUSI:
-- 1. Jalankan di Supabase SQL Editor pada project SQPS aktif Anda.
-- 2. Script ini TIDAK menjalankan DROP TABLE, TRUNCATE, atau DELETE data asli.
-- 3. Akun Super Admin asli dan password Anda TIDAK akan diubah atau disentuh.
-- 4. Perubahan konten admin yang sudah ada TIDAK akan ditimpa.
-- ============================================================================

-- 01. Extended Dynamic Theme Columns (theme_settings)
ALTER TABLE public.theme_settings
  ADD COLUMN IF NOT EXISTS secondary_color TEXT NOT NULL DEFAULT '#008D43',
  ADD COLUMN IF NOT EXISTS heading_color TEXT NOT NULL DEFAULT '#003D25',
  ADD COLUMN IF NOT EXISTS header_color TEXT NOT NULL DEFAULT '#FFFFFF',
  ADD COLUMN IF NOT EXISTS footer_color TEXT NOT NULL DEFAULT '#003D25',
  ADD COLUMN IF NOT EXISTS sidebar_color TEXT NOT NULL DEFAULT '#FFFFFF',
  ADD COLUMN IF NOT EXISTS button_color TEXT NOT NULL DEFAULT '#008D43',
  ADD COLUMN IF NOT EXISTS logo_url TEXT,
  ADD COLUMN IF NOT EXISTS favicon_url TEXT,
  ADD COLUMN IF NOT EXISTS footer_logo_url TEXT,
  ADD COLUMN IF NOT EXISTS hero_background_url TEXT,
  ADD COLUMN IF NOT EXISTS preset_name TEXT DEFAULT 'SQPS V2.0 Resmi',
  ADD COLUMN IF NOT EXISTS theme_status TEXT NOT NULL DEFAULT 'published',
  ADD COLUMN IF NOT EXISTS draft_config JSONB;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'theme_settings_theme_status_check'
  ) THEN
    ALTER TABLE public.theme_settings
      ADD CONSTRAINT theme_settings_theme_status_check
      CHECK (theme_status IN ('draft', 'published'));
  END IF;
END $$;

-- 02. Extended Dynamic Fees Management Columns (fees)
ALTER TABLE public.fees
  ADD COLUMN IF NOT EXISTS academic_year_label TEXT NOT NULL DEFAULT '2027/2028',
  ADD COLUMN IF NOT EXISTS fee_category TEXT NOT NULL DEFAULT 'entry_component',
  ADD COLUMN IF NOT EXISTS scholarship_notes TEXT,
  ADD COLUMN IF NOT EXISTS payment_policy_note TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fees_fee_category_check'
  ) THEN
    ALTER TABLE public.fees
      ADD CONSTRAINT fees_fee_category_check
      CHECK (fee_category IN ('entry_component', 'monthly_spp'));
  END IF;
END $$;

-- 03. Extended Education Unit Columns (accreditation verification, full day, SPMB requirements)
ALTER TABLE public.campus_education_units
  ADD COLUMN IF NOT EXISTS accreditation_label TEXT,
  ADD COLUMN IF NOT EXISTS accreditation_verified BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS full_day_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS nap_program_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS spmb_requirements TEXT,
  ADD COLUMN IF NOT EXISTS payment_policy_note TEXT;

-- 04. Brochures cover_image_url & revision index
ALTER TABLE public.brochures
  ADD COLUMN IF NOT EXISTS cover_image_url TEXT;

CREATE INDEX IF NOT EXISTS idx_content_revisions_resource
  ON public.content_revisions (resource_type, resource_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_fees_campus_unit_year
  ON public.fees (campus_id, education_unit_id, academic_year_label);

-- 05. Ensure Academic Year 2027/2028 exists (idempotent)
INSERT INTO public.academic_years (label, start_date, end_date, is_active)
VALUES ('2027/2028', '2027-07-01', '2028-06-30', TRUE)
ON CONFLICT (label) DO NOTHING;

-- 06. Safely Archive SMP & SMA on SQPS Pelayangan (ONLY if zero admission_applications reference them)
-- SQPS Pelayangan resmi hanya menyelenggarakan TK dan SD -> total awal 3 kampus, 10 unit pendidikan.
UPDATE public.campus_education_units u
SET
  operational_status = 'diarsipkan',
  publication_status = 'draft',
  archived_at = COALESCE(u.archived_at, NOW())
FROM public.campuses c, public.education_levels l
WHERE u.campus_id = c.id
  AND u.education_level_id = l.id
  AND c.slug = 'pelayangan'
  AND UPPER(l.code) IN ('SMP', 'SMA')
  AND NOT EXISTS (
    SELECT 1 FROM public.admission_applications a WHERE a.education_unit_id = u.id
  );

-- 07. Safely Deactivate Any Leftover Simulation Accounts (NEVER touches real Super Admin or real users)
UPDATE public.profiles
SET account_status = 'INACTIVE'
WHERE email ILIKE '%.preview@sqps.local'
   OR email ILIKE '%.dev@sqps.local';

UPDATE public.admin_assignments aa
SET is_active = FALSE
FROM public.profiles p
WHERE aa.user_id = p.id
  AND (p.email ILIKE '%.preview@sqps.local' OR p.email ILIKE '%.dev@sqps.local');

-- 08. Fill Official Verified Addresses (ONLY when currently NULL/blank)
UPDATE public.campuses
SET address = 'RT 001 Desa Pelayangan, Kecamatan Muara Tembesi, Kabupaten Batang Hari, Jambi',
    province = COALESCE(province, 'Jambi'),
    regency_city = COALESCE(regency_city, 'Kabupaten Batang Hari'),
    district = COALESCE(district, 'Kecamatan Muara Tembesi')
WHERE slug = 'pelayangan' AND (address IS NULL OR TRIM(address) = '');

UPDATE public.campuses
SET address = 'RT 008 Kelurahan Kampung Baru, Kecamatan Muara Tembesi, Kabupaten Batang Hari, Jambi (Belakang Kantor Camat)',
    province = COALESCE(province, 'Jambi'),
    regency_city = COALESCE(regency_city, 'Kabupaten Batang Hari'),
    district = COALESCE(district, 'Kecamatan Muara Tembesi')
WHERE slug IN ('kampungbaru', 'kampung-baru') AND (address IS NULL OR TRIM(address) = '');

UPDATE public.campuses
SET address = 'Jl. Prof. Dr. Sri Soedewi, Kelurahan Rengas Condong, Kecamatan Muara Bulian, Kabupaten Batang Hari, Jambi (Depan RSUD Hamba Muara Bulian)',
    province = COALESCE(province, 'Jambi'),
    regency_city = COALESCE(regency_city, 'Kabupaten Batang Hari'),
    district = COALESCE(district, 'Kecamatan Muara Bulian')
WHERE slug IN ('muarabulian', 'muara-bulian') AND (address IS NULL OR TRIM(address) = '');

-- 09. Fill Official Operational Hours per Campus & Unit (ONLY when currently NULL/blank)
UPDATE public.campus_education_units u
SET study_schedule = 'Senin–Jumat: 07.30–11.00 WIB'
FROM public.campuses c, public.education_levels l
WHERE u.campus_id = c.id AND u.education_level_id = l.id
  AND c.slug = 'pelayangan' AND UPPER(l.code) = 'TK'
  AND (u.study_schedule IS NULL OR TRIM(u.study_schedule) = '');

UPDATE public.campus_education_units u
SET study_schedule = 'Kelas 1: Senin–Jumat 07.30–11.00 WIB (kelas lainnya menunggu pengisian admin)',
    accreditation_label = COALESCE(u.accreditation_label, 'Akreditasi B (Menunggu Verifikasi Admin)')
FROM public.campuses c, public.education_levels l
WHERE u.campus_id = c.id AND u.education_level_id = l.id
  AND c.slug = 'pelayangan' AND UPPER(l.code) = 'SD'
  AND (u.study_schedule IS NULL OR TRIM(u.study_schedule) = '');

UPDATE public.campus_education_units u
SET study_schedule = 'Senin–Kamis: 07.30–11.00 WIB · Jumat: 07.30–10.00 WIB'
FROM public.campuses c, public.education_levels l
WHERE u.campus_id = c.id AND u.education_level_id = l.id
  AND c.slug IN ('kampungbaru', 'kampung-baru', 'muarabulian', 'muara-bulian')
  AND UPPER(l.code) = 'TK'
  AND (u.study_schedule IS NULL OR TRIM(u.study_schedule) = '');

UPDATE public.campus_education_units u
SET study_schedule = 'Senin–Kamis: 07.30–14.00 WIB · Jumat: 07.30–11.00 WIB',
    accreditation_label = COALESCE(u.accreditation_label, 'Akreditasi B (Menunggu Verifikasi Admin)')
FROM public.campuses c, public.education_levels l
WHERE u.campus_id = c.id AND u.education_level_id = l.id
  AND c.slug IN ('kampungbaru', 'kampung-baru', 'muarabulian', 'muara-bulian')
  AND UPPER(l.code) = 'SD'
  AND (u.study_schedule IS NULL OR TRIM(u.study_schedule) = '');

-- 10. Seed Official Independent Fees TA 2027/2028 (ONLY if campus+unit has zero fee rows for 2027/2028)
DO $$
DECLARE
  v_ay_id UUID;
  v_c_pel UUID;
  v_c_kb UUID;
  v_c_mb UUID;
  v_u_pel_tk UUID;
  v_u_pel_sd UUID;
  v_u_kb_tk UUID;
  v_u_kb_sd UUID;
  v_u_mb_tk UUID;
  v_u_mb_sd UUID;
BEGIN
  SELECT id INTO v_ay_id FROM public.academic_years WHERE label = '2027/2028' LIMIT 1;
  SELECT id INTO v_c_pel FROM public.campuses WHERE slug = 'pelayangan' LIMIT 1;
  SELECT id INTO v_c_kb FROM public.campuses WHERE slug IN ('kampungbaru', 'kampung-baru') LIMIT 1;
  SELECT id INTO v_c_mb FROM public.campuses WHERE slug IN ('muarabulian', 'muara-bulian') LIMIT 1;

  IF v_c_pel IS NOT NULL THEN
    SELECT u.id INTO v_u_pel_tk FROM public.campus_education_units u JOIN public.education_levels l ON l.id = u.education_level_id WHERE u.campus_id = v_c_pel AND UPPER(l.code) = 'TK' LIMIT 1;
    SELECT u.id INTO v_u_pel_sd FROM public.campus_education_units u JOIN public.education_levels l ON l.id = u.education_level_id WHERE u.campus_id = v_c_pel AND UPPER(l.code) = 'SD' LIMIT 1;
  END IF;
  IF v_c_kb IS NOT NULL THEN
    SELECT u.id INTO v_u_kb_tk FROM public.campus_education_units u JOIN public.education_levels l ON l.id = u.education_level_id WHERE u.campus_id = v_c_kb AND UPPER(l.code) = 'TK' LIMIT 1;
    SELECT u.id INTO v_u_kb_sd FROM public.campus_education_units u JOIN public.education_levels l ON l.id = u.education_level_id WHERE u.campus_id = v_c_kb AND UPPER(l.code) = 'SD' LIMIT 1;
  END IF;
  IF v_c_mb IS NOT NULL THEN
    SELECT u.id INTO v_u_mb_tk FROM public.campus_education_units u JOIN public.education_levels l ON l.id = u.education_level_id WHERE u.campus_id = v_c_mb AND UPPER(l.code) = 'TK' LIMIT 1;
    SELECT u.id INTO v_u_mb_sd FROM public.campus_education_units u JOIN public.education_levels l ON l.id = u.education_level_id WHERE u.campus_id = v_c_mb AND UPPER(l.code) = 'SD' LIMIT 1;
  END IF;

  -- TK Pelayangan (Total masuk Rp1.300.000, SPP bulanan Rp100.000)
  IF v_u_pel_tk IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.fees WHERE campus_id = v_c_pel AND education_unit_id = v_u_pel_tk AND academic_year_label = '2027/2028') THEN
    INSERT INTO public.fees (campus_id, education_unit_id, academic_year_id, academic_year_label, title, amount_idr, fee_category, fee_notes, payment_policy_note, is_confirmed, publication_status, sort_order) VALUES
      (v_c_pel, v_u_pel_tk, v_ay_id, '2027/2028', 'Seragam 3 Stel', 500000, 'entry_component', 'Paket seragam resmi TK Qur''an Para Sahabat', 'Uang yang sudah diserahkan tidak dapat dikembalikan.', TRUE, 'published', 1),
      (v_c_pel, v_u_pel_tk, v_ay_id, '2027/2028', 'Buku Metode El Mahbub', 25000, 'entry_component', 'Buku pembelajaran Iqro'' Metode El Mahbub', NULL, TRUE, 'published', 2),
      (v_c_pel, v_u_pel_tk, v_ay_id, '2027/2028', 'SPP Bulan Pertama', 100000, 'entry_component', 'Sudah termasuk dalam total biaya masuk (tidak dihitung dua kali)', NULL, TRUE, 'published', 3),
      (v_c_pel, v_u_pel_tk, v_ay_id, '2027/2028', 'Uang Pembangunan', 675000, 'entry_component', 'Pengembangan sarana belajar TK Pelayangan', NULL, TRUE, 'published', 4),
      (v_c_pel, v_u_pel_tk, v_ay_id, '2027/2028', 'SPP Bulanan', 100000, 'monthly_spp', 'Iuran rutin bulanan TK Pelayangan', 'Uang yang sudah diserahkan tidak dapat dikembalikan.', TRUE, 'published', 5);
  END IF;

  -- SD Pelayangan (Total masuk Rp1.500.000, SPP bulanan Rp100.000)
  IF v_u_pel_sd IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.fees WHERE campus_id = v_c_pel AND education_unit_id = v_u_pel_sd AND academic_year_label = '2027/2028') THEN
    INSERT INTO public.fees (campus_id, education_unit_id, academic_year_id, academic_year_label, title, amount_idr, fee_category, fee_notes, payment_policy_note, is_confirmed, publication_status, sort_order) VALUES
      (v_c_pel, v_u_pel_sd, v_ay_id, '2027/2028', 'Seragam 3 Stel', 600000, 'entry_component', 'Paket seragam resmi SD Qur''an Para Sahabat', 'Uang yang sudah diserahkan tidak dapat dikembalikan.', TRUE, 'published', 1),
      (v_c_pel, v_u_pel_sd, v_ay_id, '2027/2028', 'Buku Metode El Mahbub', 25000, 'entry_component', 'Buku pembelajaran Metode El Mahbub', NULL, TRUE, 'published', 2),
      (v_c_pel, v_u_pel_sd, v_ay_id, '2027/2028', 'SPP Bulan Pertama', 100000, 'entry_component', 'Sudah termasuk dalam total biaya masuk (tidak dihitung dua kali)', NULL, TRUE, 'published', 3),
      (v_c_pel, v_u_pel_sd, v_ay_id, '2027/2028', 'Uang Pembangunan', 775000, 'entry_component', 'Pengembangan sarana belajar SD Pelayangan', NULL, TRUE, 'published', 4),
      (v_c_pel, v_u_pel_sd, v_ay_id, '2027/2028', 'SPP Bulanan', 100000, 'monthly_spp', 'Iuran rutin bulanan SD Pelayangan', 'Uang yang sudah diserahkan tidak dapat dikembalikan.', TRUE, 'published', 5);
  END IF;

  -- TK Kampung Baru (Independent rows, Total masuk Rp1.750.000, SPP bulanan Rp200.000)
  IF v_u_kb_tk IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.fees WHERE campus_id = v_c_kb AND education_unit_id = v_u_kb_tk AND academic_year_label = '2027/2028') THEN
    INSERT INTO public.fees (campus_id, education_unit_id, academic_year_id, academic_year_label, title, amount_idr, fee_category, fee_notes, payment_policy_note, is_confirmed, publication_status, sort_order) VALUES
      (v_c_kb, v_u_kb_tk, v_ay_id, '2027/2028', 'Biaya Pendaftaran', 50000, 'entry_component', 'Administrasi pendaftaran SPMB', 'Uang yang sudah diserahkan tidak dapat dikembalikan.', TRUE, 'published', 1),
      (v_c_kb, v_u_kb_tk, v_ay_id, '2027/2028', 'Seragam 3 Stel', 600000, 'entry_component', 'Paket seragam resmi TK Qur''an Para Sahabat', NULL, TRUE, 'published', 2),
      (v_c_kb, v_u_kb_tk, v_ay_id, '2027/2028', 'Buku Iqro'' El Mahbub', 25000, 'entry_component', 'Buku Iqro'' Metode El Mahbub', NULL, TRUE, 'published', 3),
      (v_c_kb, v_u_kb_tk, v_ay_id, '2027/2028', 'Buku Tema', 125000, 'entry_component', 'Paket buku tema pembelajaran TK', NULL, TRUE, 'published', 4),
      (v_c_kb, v_u_kb_tk, v_ay_id, '2027/2028', 'SPP Bulan Pertama', 200000, 'entry_component', 'Sudah termasuk dalam total biaya masuk (tidak dihitung dua kali)', NULL, TRUE, 'published', 5),
      (v_c_kb, v_u_kb_tk, v_ay_id, '2027/2028', 'Uang Pembangunan', 750000, 'entry_component', 'Pengembangan sarana belajar TK Kampung Baru', NULL, TRUE, 'published', 6),
      (v_c_kb, v_u_kb_tk, v_ay_id, '2027/2028', 'SPP Bulanan', 200000, 'monthly_spp', 'Iuran rutin bulanan TK Kampung Baru', 'Uang yang sudah diserahkan tidak dapat dikembalikan.', TRUE, 'published', 7);
  END IF;

  -- SD Kampung Baru (Independent rows, Total masuk Rp2.650.000, SPP bulanan Rp200.000)
  IF v_u_kb_sd IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.fees WHERE campus_id = v_c_kb AND education_unit_id = v_u_kb_sd AND academic_year_label = '2027/2028') THEN
    INSERT INTO public.fees (campus_id, education_unit_id, academic_year_id, academic_year_label, title, amount_idr, fee_category, fee_notes, payment_policy_note, is_confirmed, publication_status, sort_order) VALUES
      (v_c_kb, v_u_kb_sd, v_ay_id, '2027/2028', 'Biaya Pendaftaran', 100000, 'entry_component', 'Administrasi pendaftaran SPMB', 'Uang yang sudah diserahkan tidak dapat dikembalikan.', TRUE, 'published', 1),
      (v_c_kb, v_u_kb_sd, v_ay_id, '2027/2028', 'Seragam 3 Stel', 700000, 'entry_component', 'Paket seragam resmi SD Qur''an Para Sahabat', NULL, TRUE, 'published', 2),
      (v_c_kb, v_u_kb_sd, v_ay_id, '2027/2028', 'Buku Iqro'' El Mahbub', 30000, 'entry_component', 'Buku Iqro'' Metode El Mahbub', NULL, TRUE, 'published', 3),
      (v_c_kb, v_u_kb_sd, v_ay_id, '2027/2028', 'SPP Bulan Pertama', 200000, 'entry_component', 'Sudah termasuk dalam total biaya masuk (tidak dihitung dua kali)', NULL, TRUE, 'published', 4),
      (v_c_kb, v_u_kb_sd, v_ay_id, '2027/2028', 'Buku Hafalan', 20000, 'entry_component', 'Buku mutaba''ah & target hafalan', NULL, TRUE, 'published', 5),
      (v_c_kb, v_u_kb_sd, v_ay_id, '2027/2028', 'Uang Pembangunan', 1600000, 'entry_component', 'Pengembangan sarana belajar SD Kampung Baru', NULL, TRUE, 'published', 6),
      (v_c_kb, v_u_kb_sd, v_ay_id, '2027/2028', 'SPP Bulanan', 200000, 'monthly_spp', 'Iuran rutin bulanan SD Kampung Baru', 'Uang yang sudah diserahkan tidak dapat dikembalikan.', TRUE, 'published', 7);
  END IF;

  -- TK Muara Bulian (Independent rows, Total masuk Rp1.750.000, SPP bulanan Rp200.000)
  IF v_u_mb_tk IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.fees WHERE campus_id = v_c_mb AND education_unit_id = v_u_mb_tk AND academic_year_label = '2027/2028') THEN
    INSERT INTO public.fees (campus_id, education_unit_id, academic_year_id, academic_year_label, title, amount_idr, fee_category, fee_notes, payment_policy_note, is_confirmed, publication_status, sort_order) VALUES
      (v_c_mb, v_u_mb_tk, v_ay_id, '2027/2028', 'Biaya Pendaftaran', 50000, 'entry_component', 'Administrasi pendaftaran SPMB', 'Uang yang sudah diserahkan tidak dapat dikembalikan.', TRUE, 'published', 1),
      (v_c_mb, v_u_mb_tk, v_ay_id, '2027/2028', 'Seragam 3 Stel', 600000, 'entry_component', 'Paket seragam resmi TK Qur''an Para Sahabat', NULL, TRUE, 'published', 2),
      (v_c_mb, v_u_mb_tk, v_ay_id, '2027/2028', 'Buku Iqro'' El Mahbub', 25000, 'entry_component', 'Buku Iqro'' Metode El Mahbub', NULL, TRUE, 'published', 3),
      (v_c_mb, v_u_mb_tk, v_ay_id, '2027/2028', 'Buku Tema', 125000, 'entry_component', 'Paket buku tema pembelajaran TK', NULL, TRUE, 'published', 4),
      (v_c_mb, v_u_mb_tk, v_ay_id, '2027/2028', 'SPP Bulan Pertama', 200000, 'entry_component', 'Sudah termasuk dalam total biaya masuk (tidak dihitung dua kali)', NULL, TRUE, 'published', 5),
      (v_c_mb, v_u_mb_tk, v_ay_id, '2027/2028', 'Uang Pembangunan', 750000, 'entry_component', 'Pengembangan sarana belajar TK Muara Bulian', NULL, TRUE, 'published', 6),
      (v_c_mb, v_u_mb_tk, v_ay_id, '2027/2028', 'SPP Bulanan', 200000, 'monthly_spp', 'Iuran rutin bulanan TK Muara Bulian', 'Uang yang sudah diserahkan tidak dapat dikembalikan.', TRUE, 'published', 7);
  END IF;

  -- SD Muara Bulian (Independent rows, Total masuk Rp2.650.000, SPP bulanan Rp200.000)
  IF v_u_mb_sd IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.fees WHERE campus_id = v_c_mb AND education_unit_id = v_u_mb_sd AND academic_year_label = '2027/2028') THEN
    INSERT INTO public.fees (campus_id, education_unit_id, academic_year_id, academic_year_label, title, amount_idr, fee_category, fee_notes, payment_policy_note, is_confirmed, publication_status, sort_order) VALUES
      (v_c_mb, v_u_mb_sd, v_ay_id, '2027/2028', 'Biaya Pendaftaran', 100000, 'entry_component', 'Administrasi pendaftaran SPMB', 'Uang yang sudah diserahkan tidak dapat dikembalikan.', TRUE, 'published', 1),
      (v_c_mb, v_u_mb_sd, v_ay_id, '2027/2028', 'Seragam 3 Stel', 700000, 'entry_component', 'Paket seragam resmi SD Qur''an Para Sahabat', NULL, TRUE, 'published', 2),
      (v_c_mb, v_u_mb_sd, v_ay_id, '2027/2028', 'Buku Iqro'' El Mahbub', 30000, 'entry_component', 'Buku Iqro'' Metode El Mahbub', NULL, TRUE, 'published', 3),
      (v_c_mb, v_u_mb_sd, v_ay_id, '2027/2028', 'SPP Bulan Pertama', 200000, 'entry_component', 'Sudah termasuk dalam total biaya masuk (tidak dihitung dua kali)', NULL, TRUE, 'published', 4),
      (v_c_mb, v_u_mb_sd, v_ay_id, '2027/2028', 'Buku Hafalan', 20000, 'entry_component', 'Buku mutaba''ah & target hafalan', NULL, TRUE, 'published', 5),
      (v_c_mb, v_u_mb_sd, v_ay_id, '2027/2028', 'Uang Pembangunan', 1600000, 'entry_component', 'Pengembangan sarana belajar SD Muara Bulian', NULL, TRUE, 'published', 6),
      (v_c_mb, v_u_mb_sd, v_ay_id, '2027/2028', 'SPP Bulanan', 200000, 'monthly_spp', 'Iuran rutin bulanan SD Muara Bulian', 'Uang yang sudah diserahkan tidak dapat dikembalikan.', TRUE, 'published', 7);
  END IF;

  -- Non-destructive default official SQPS main logo where not yet customized by admin
  UPDATE public.organization_settings
  SET
    logo_url = COALESCE(NULLIF(BTRIM(logo_url), ''), '/assets/aistudio/e6e24a97-d3c0-4aee-b84e-305ee0f032c0_c54d4711.JPG'),
    favicon_url = COALESCE(NULLIF(BTRIM(favicon_url), ''), '/assets/aistudio/e6e24a97-d3c0-4aee-b84e-305ee0f032c0_c54d4711.JPG');

  UPDATE public.theme_settings
  SET
    logo_url = COALESCE(NULLIF(BTRIM(logo_url), ''), '/assets/aistudio/e6e24a97-d3c0-4aee-b84e-305ee0f032c0_c54d4711.JPG'),
    favicon_url = COALESCE(NULLIF(BTRIM(favicon_url), ''), '/assets/aistudio/e6e24a97-d3c0-4aee-b84e-305ee0f032c0_c54d4711.JPG'),
    footer_logo_url = COALESCE(NULLIF(BTRIM(footer_logo_url), ''), '/assets/aistudio/e6e24a97-d3c0-4aee-b84e-305ee0f032c0_c54d4711.JPG')
  WHERE scope = 'global';

  UPDATE public.campuses
  SET
    logo_url = COALESCE(NULLIF(BTRIM(logo_url), ''), '/assets/aistudio/e6e24a97-d3c0-4aee-b84e-305ee0f032c0_c54d4711.JPG');
END $$;

