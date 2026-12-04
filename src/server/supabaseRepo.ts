import crypto from 'crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  DEFAULT_OFFICIAL_THEME,
  OFFICIAL_ASSETS,
  OFFICIAL_BROCHURE_SPMB_2027,
  getOfficialUnitLogo,
} from '../lib/officialBranding.js';
import {
  createVerificationToken,
  isAllowedSocialUrl,
  isSafeAssetOrHttpUrl,
  isSafeHttpUrl,
  normalizeSlug,
  normalizeWhatsappNumber,
  sanitizeServerHtml,
  validateUploadMetadata,
  verifyTokenConstantTime,
} from './security.js';
import type {
  AcademicEvent,
  AdminAssignment,
  AdminUserAccount,
  AdmissionApplication,
  AdmissionPeriod,
  AdmissionStatus,
  AnnouncementItem,
  ArticleItem,
  AuditLogItem,
  BrochureItem,
  Campus,
  CampusEducationUnit,
  ContactItem,
  ContentRevision,
  EducationLevel,
  FaqItem,
  FeeItem,
  MediaAsset,
  OrganizationSettings,
  PageSection,
  ProgramItem,
  PublicBootstrapPayload,
  RoleCode,
  SocialAccount,
  SocialPost,
  ThemeSettings,
  VerifiedAdminSession,
} from '../types/sqps.js';

export class RepoHttpError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

function isMissingColumnError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return (
    err.code === '42703' ||
    err.code === 'PGRST204' ||
    (err.message || '').toLowerCase().includes('column')
  );
}

function hydrateThemeRow(
  row: Record<string, unknown>,
  revisionSnapshot?: Record<string, unknown> | null
): ThemeSettings {
  const isLegacyV1Default =
    row.primary_color === '#06452D' &&
    row.background_color === '#FAF8F2' &&
    !row.preset_name &&
    !revisionSnapshot;

  const snap = revisionSnapshot || {};

  const pickColor = (key: keyof typeof DEFAULT_OFFICIAL_THEME, fallback: string): string => {
    const dbVal = row[key];
    if (!isLegacyV1Default && typeof dbVal === 'string' && HEX_COLOR_RE.test(dbVal)) {
      return dbVal;
    }
    const snapVal = snap[key];
    if (typeof snapVal === 'string' && HEX_COLOR_RE.test(snapVal)) {
      return snapVal;
    }
    return fallback;
  };

  const pickStr = (key: string, fallback: string | null): string | null => {
    const dbVal = row[key];
    if (!isLegacyV1Default && typeof dbVal === 'string' && dbVal.trim()) return dbVal;
    const snapVal = snap[key];
    if (typeof snapVal === 'string' && snapVal.trim()) return snapVal;
    return fallback;
  };

  const radiusRaw =
    (!isLegacyV1Default && typeof row.border_radius_style === 'string' ? row.border_radius_style : null) ||
    (typeof snap.border_radius_style === 'string' ? snap.border_radius_style : null) ||
    DEFAULT_OFFICIAL_THEME.border_radius_style;

  const border_radius_style: ThemeSettings['border_radius_style'] =
    radiusRaw === 'sharp' || radiusRaw === 'soft' || radiusRaw === 'refined' ? radiusRaw : 'refined';

  const statusRaw =
    (typeof row.theme_status === 'string' ? row.theme_status : null) ||
    (typeof snap.theme_status === 'string' ? snap.theme_status : null) ||
    'published';

  return {
    id: String(row.id),
    scope: row.scope === 'campus' ? 'campus' : 'global',
    campus_id: row.campus_id ? String(row.campus_id) : null,
    primary_color: pickColor('primary_color', DEFAULT_OFFICIAL_THEME.primary_color),
    secondary_color: pickColor('secondary_color', DEFAULT_OFFICIAL_THEME.secondary_color),
    accent_color: pickColor('accent_color', DEFAULT_OFFICIAL_THEME.accent_color),
    background_color: pickColor('background_color', DEFAULT_OFFICIAL_THEME.background_color),
    surface_color: pickColor('surface_color', DEFAULT_OFFICIAL_THEME.surface_color),
    ink_color: pickColor('ink_color', DEFAULT_OFFICIAL_THEME.ink_color),
    heading_color: pickColor('heading_color', DEFAULT_OFFICIAL_THEME.heading_color),
    header_color: pickColor('header_color', DEFAULT_OFFICIAL_THEME.header_color),
    footer_color: pickColor('footer_color', DEFAULT_OFFICIAL_THEME.footer_color),
    sidebar_color: pickColor('sidebar_color', DEFAULT_OFFICIAL_THEME.sidebar_color),
    button_color: pickColor('button_color', DEFAULT_OFFICIAL_THEME.button_color),
    display_font: pickStr('display_font', DEFAULT_OFFICIAL_THEME.display_font) || DEFAULT_OFFICIAL_THEME.display_font,
    body_font: pickStr('body_font', DEFAULT_OFFICIAL_THEME.body_font) || DEFAULT_OFFICIAL_THEME.body_font,
    base_font_size:
      typeof row.base_font_size === 'number' && !isLegacyV1Default
        ? row.base_font_size
        : typeof snap.base_font_size === 'number'
        ? snap.base_font_size
        : DEFAULT_OFFICIAL_THEME.base_font_size,
    border_radius_style,
    logo_url: pickStr('logo_url', row.scope === 'global' ? OFFICIAL_ASSETS.mainLogo : null),
    favicon_url: pickStr('favicon_url', row.scope === 'global' ? OFFICIAL_ASSETS.mainLogo : null),
    footer_logo_url: pickStr('footer_logo_url', row.scope === 'global' ? OFFICIAL_ASSETS.mainLogo : null),
    hero_background_url: pickStr('hero_background_url', null),
    preset_name: pickStr('preset_name', DEFAULT_OFFICIAL_THEME.preset_name),
    theme_status: statusRaw === 'draft' ? 'draft' : 'published',
    draft_config:
      (row.draft_config && typeof row.draft_config === 'object'
        ? (row.draft_config as Partial<ThemeSettings>)
        : snap.draft_config && typeof snap.draft_config === 'object'
        ? (snap.draft_config as Partial<ThemeSettings>)
        : null),
    updated_at: String(row.updated_at || new Date().toISOString()),
  };
}

function mapOrganizationRow(row: Record<string, unknown> | null): OrganizationSettings {
  const now = new Date().toISOString();
  if (!row) {
    return {
      id: '00000000-0000-4000-8000-000000000001',
      official_name: "Sekolah Qur'an Para Sahabat",
      abbreviation: 'SQPS',
      motto: 'Mencintai Allah dan Rasul Sekokoh Para Sahabat.',
      tagline: 'Tumbuh dengan Adab, Cerdas dengan Ilmu, Mulia dengan Al-Qur’an.',
      vision:
        'One Education Network. Multiple Campuses. One Integrated Digital Ecosystem. One Central Management System.',
      positioning: 'Premium Islamic Education Network',
      description:
        'Jaringan sekolah Islam berbasis Al-Qur’an yang mengintegrasikan pendidikan iman, Islam, ihsan, adab, akhlak, akademik, bahasa, teknologi, kreativitas, dan pengembangan karakter.',
      default_language: 'id',
      supported_languages: ['id', 'en', 'ar'],
      logo_url: OFFICIAL_ASSETS.mainLogo,
      favicon_url: OFFICIAL_ASSETS.mainLogo,
      hero_headline: 'Membangun Generasi Qur’ani, Beradab, Cerdas, dan Siap Menghadapi Masa Depan.',
      hero_subheadline:
        'Pendidikan yang menumbuhkan iman, membentuk karakter, mengembangkan potensi, dan mendekatkan anak kepada Al-Qur’an.',
      hero_mode: 'image',
      hero_desktop_image_url: OFFICIAL_ASSETS.spmbBrochure2027,
      hero_mobile_image_url: OFFICIAL_ASSETS.spmbBrochure2027,
      hero_video_url: null,
      hero_overlay_opacity: 0.15,
      publication_status: 'published',
      updated_at: now,
    };
  }

  return {
    id: String(row.id),
    official_name: String(row.official_name || "Sekolah Qur'an Para Sahabat"),
    abbreviation: String(row.abbreviation || 'SQPS'),
    motto: String(row.motto || 'Mencintai Allah dan Rasul Sekokoh Para Sahabat.'),
    tagline: String(row.tagline || 'Tumbuh dengan Adab, Cerdas dengan Ilmu, Mulia dengan Al-Qur’an.'),
    vision: String(
      row.vision ||
        'One Education Network. Multiple Campuses. One Integrated Digital Ecosystem. One Central Management System.'
    ),
    positioning: String(row.positioning || 'Premium Islamic Education Network'),
    description: String(row.description || ''),
    default_language:
      row.default_language === 'en' || row.default_language === 'ar' ? row.default_language : 'id',
    supported_languages: Array.isArray(row.supported_languages)
      ? (row.supported_languages.map(String) as Array<'id' | 'en' | 'ar'>)
      : ['id', 'en', 'ar'],
    logo_url: row.logo_url ? String(row.logo_url) : OFFICIAL_ASSETS.mainLogo,
    favicon_url: row.favicon_url ? String(row.favicon_url) : OFFICIAL_ASSETS.mainLogo,
    hero_headline: String(
      row.hero_headline || 'Membangun Generasi Qur’ani, Beradab, Cerdas, dan Siap Menghadapi Masa Depan.'
    ),
    hero_subheadline: String(
      row.hero_subheadline ||
        'Pendidikan yang menumbuhkan iman, membentuk karakter, mengembangkan potensi, dan mendekatkan anak kepada Al-Qur’an.'
    ),
    hero_mode:
      row.hero_mode === 'video' || row.hero_mode === 'slideshow' ? row.hero_mode : 'image',
    hero_desktop_image_url: row.hero_desktop_image_url ? String(row.hero_desktop_image_url) : null,
    hero_mobile_image_url: row.hero_mobile_image_url ? String(row.hero_mobile_image_url) : null,
    hero_video_url: row.hero_video_url ? String(row.hero_video_url) : null,
    hero_overlay_opacity: typeof row.hero_overlay_opacity === 'number' ? row.hero_overlay_opacity : Number(row.hero_overlay_opacity) || 0.2,
    publication_status: row.publication_status === 'draft' ? 'draft' : 'published',
    updated_at: String(row.updated_at || now),
  };
}

function getVerifiedBrochureAddress(slug: string): string | null {
  if (slug === 'pelayangan') return OFFICIAL_BROCHURE_SPMB_2027.verifiedAddresses.pelayangan;
  if (slug === 'kampungbaru' || slug === 'kampung-baru') {
    return OFFICIAL_BROCHURE_SPMB_2027.verifiedAddresses['kampung-baru'];
  }
  if (slug === 'muarabulian' || slug === 'muara-bulian') {
    return OFFICIAL_BROCHURE_SPMB_2027.verifiedAddresses['muara-bulian'];
  }
  return null;
}

function mapCampusRow(row: Record<string, unknown>): Campus {
  const slug = String(row.slug || '');
  return {
    id: String(row.id),
    code: String(row.code || ''),
    slug,
    short_name: String(row.short_name || ''),
    full_name: String(row.full_name || ''),
    location_label: String(row.location_label || ''),
    address: row.address ? String(row.address) : getVerifiedBrochureAddress(slug),
    province: row.province ? String(row.province) : 'Jambi',
    regency_city: row.regency_city ? String(row.regency_city) : 'Kabupaten Batang Hari',
    district: row.district ? String(row.district) : null,
    google_maps_url: row.google_maps_url ? String(row.google_maps_url) : null,
    whatsapp_primary: row.whatsapp_primary ? String(row.whatsapp_primary) : null,
    email: row.email ? String(row.email) : null,
    logo_url: row.logo_url ? String(row.logo_url) : OFFICIAL_ASSETS.mainLogo,
    building_image_url: row.building_image_url ? String(row.building_image_url) : null,
    hero_image_url: row.hero_image_url ? String(row.hero_image_url) : null,
    principal_name: row.principal_name ? String(row.principal_name) : null,
    principal_photo_url: row.principal_photo_url ? String(row.principal_photo_url) : null,
    principal_welcome: row.principal_welcome ? String(row.principal_welcome) : null,
    description: row.description ? String(row.description) : null,
    history: row.history ? String(row.history) : null,
    vision: row.vision ? String(row.vision) : null,
    mission: row.mission ? String(row.mission) : null,
    theme_mode: row.theme_mode === 'custom' ? 'custom' : 'inherit',
    operational_status: (row.operational_status as Campus['operational_status']) || 'aktif',
    publication_status: row.publication_status === 'draft' ? 'draft' : 'published',
    sort_order: Number(row.sort_order || 0),
    archived_at: row.archived_at ? String(row.archived_at) : null,
    created_at: String(row.created_at || new Date().toISOString()),
    updated_at: String(row.updated_at || new Date().toISOString()),
  };
}

function mapUnitRow(row: Record<string, unknown>, levelsMap?: Map<string, EducationLevel>): CampusEducationUnit {
  const levelObj = (row.education_levels as { code?: string; name?: string } | null) || null;
  const fallbackLevel = levelsMap?.get(String(row.education_level_id));
  const levelCode = String(levelObj?.code || fallbackLevel?.code || row.slug || '').toUpperCase();
  const levelName = String(levelObj?.name || fallbackLevel?.name || levelCode);
  const officialLogo = getOfficialUnitLogo(levelCode);

  return {
    id: String(row.id),
    campus_id: String(row.campus_id),
    education_level_id: String(row.education_level_id),
    level_code: levelCode,
    level_name: levelName,
    unit_name: String(row.unit_name || ''),
    slug: String(row.slug || ''),
    logo_url: row.logo_url ? String(row.logo_url) : officialLogo.src,
    profile_summary: row.profile_summary ? String(row.profile_summary) : null,
    principal_name: row.principal_name ? String(row.principal_name) : null,
    curriculum_summary: row.curriculum_summary ? String(row.curriculum_summary) : null,
    learning_targets: row.learning_targets ? String(row.learning_targets) : null,
    study_schedule: row.study_schedule ? String(row.study_schedule) : null,
    accreditation_label: row.accreditation_label ? String(row.accreditation_label) : null,
    accreditation_verified: Boolean(row.accreditation_verified),
    full_day_enabled: Boolean(row.full_day_enabled),
    nap_program_enabled: Boolean(row.nap_program_enabled),
    spmb_requirements: row.spmb_requirements ? String(row.spmb_requirements) : null,
    payment_policy_note: row.payment_policy_note ? String(row.payment_policy_note) : null,
    operational_status: (row.operational_status as CampusEducationUnit['operational_status']) || 'aktif',
    publication_status: row.publication_status === 'draft' ? 'draft' : 'published',
    sort_order: Number(row.sort_order || 0),
    archived_at: row.archived_at ? String(row.archived_at) : null,
  };
}

export async function appendAuditToSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  action: string,
  resourceType: string,
  resourceId: string | null,
  campusId: string | null,
  summary: string
): Promise<void> {
  await supabase.from('audit_logs').insert({
    actor_user_id: session.user_id,
    actor_email: session.email,
    actor_role: session.primary_role,
    campus_id: campusId,
    action,
    resource_type: resourceType,
    resource_id: resourceId,
    summary,
  });
}

async function fetchHydratedThemes(supabase: SupabaseClient): Promise<ThemeSettings[]> {
  const [{ data: themeRows, error: themeErr }, { data: revRows }] = await Promise.all([
    supabase.from('theme_settings').select('*').order('created_at', { ascending: true }),
    supabase
      .from('content_revisions')
      .select('resource_id, snapshot, created_at')
      .eq('resource_type', 'theme_settings')
      .order('created_at', { ascending: false })
      .limit(50),
  ]);

  if (themeErr) {
    throw new RepoHttpError(502, 'DB_ERROR', `Gagal membaca pengaturan tema: ${themeErr.message}`);
  }

  const latestSnapByThemeId = new Map<string, Record<string, unknown>>();
  for (const rev of (revRows || []) as Array<Record<string, unknown>>) {
    const rid = String(rev.resource_id);
    if (!latestSnapByThemeId.has(rid) && rev.snapshot && typeof rev.snapshot === 'object') {
      latestSnapByThemeId.set(rid, rev.snapshot as Record<string, unknown>);
    }
  }

  const hydrated = ((themeRows || []) as Array<Record<string, unknown>>).map((row) =>
    hydrateThemeRow(row, latestSnapByThemeId.get(String(row.id)) || null)
  );

  if (!hydrated.some((t) => t.scope === 'global')) {
    hydrated.unshift({
      id: '00000000-0000-4000-8000-000000000099',
      scope: 'global',
      campus_id: null,
      ...DEFAULT_OFFICIAL_THEME,
      updated_at: new Date().toISOString(),
    });
  }

  return hydrated;
}

// ============================================================================
// PUBLIC BOOTSTRAP (100% LIVE SUPABASE — ZERO MOCK FALLBACK)
// ============================================================================

export async function getPublicBootstrapFromSupabase(
  supabase: SupabaseClient
): Promise<PublicBootstrapPayload> {
  const [
    orgRes,
    themes,
    campusesRes,
    levelsRes,
    unitsRes,
    contactsRes,
    socialAccRes,
    socialPostsRes,
    sectionsRes,
    programsRes,
    articlesRes,
    announcementsRes,
    eventsRes,
    brochuresRes,
    faqsRes,
    feesRes,
    periodsRes,
    appCountsRes,
  ] = await Promise.all([
    supabase.from('organization_settings').select('*').limit(1).maybeSingle(),
    fetchHydratedThemes(supabase),
    supabase
      .from('campuses')
      .select('*')
      .eq('publication_status', 'published')
      .is('archived_at', null)
      .neq('operational_status', 'diarsipkan')
      .order('sort_order', { ascending: true }),
    supabase
      .from('education_levels')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true }),
    supabase
      .from('campus_education_units')
      .select('*, education_levels(code, name)')
      .eq('publication_status', 'published')
      .is('archived_at', null)
      .neq('operational_status', 'diarsipkan')
      .order('sort_order', { ascending: true }),
    supabase
      .from('contacts')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true }),
    supabase
      .from('social_accounts')
      .select('*')
      .eq('is_active', true)
      .is('archived_at', null)
      .order('sort_order', { ascending: true }),
    supabase
      .from('social_posts')
      .select('*, social_categories(name)')
      .eq('publication_status', 'published')
      .order('sort_order', { ascending: true }),
    supabase
      .from('page_sections')
      .select('*, pages(slug)')
      .eq('is_visible', true)
      .eq('publication_status', 'published')
      .not('published_payload', 'is', null)
      .order('sort_order', { ascending: true }),
    supabase
      .from('programs')
      .select('*')
      .eq('publication_status', 'published')
      .order('sort_order', { ascending: true }),
    supabase
      .from('articles')
      .select('*, categories(name)')
      .eq('publication_status', 'published')
      .order('published_at', { ascending: false }),
    supabase
      .from('announcements')
      .select('*')
      .eq('publication_status', 'published')
      .order('created_at', { ascending: false }),
    supabase
      .from('academic_events')
      .select('*')
      .eq('publication_status', 'published')
      .order('start_date', { ascending: true }),
    supabase
      .from('brochures')
      .select('*')
      .eq('publication_status', 'published')
      .eq('is_active', true)
      .is('archived_at', null)
      .order('created_at', { ascending: false }),
    supabase
      .from('faq')
      .select('*')
      .eq('publication_status', 'published')
      .order('sort_order', { ascending: true }),
    supabase
      .from('fees')
      .select('*')
      .eq('publication_status', 'published')
      .eq('is_confirmed', true)
      .order('sort_order', { ascending: true }),
    supabase
      .from('admission_periods')
      .select('*, academic_years(label)')
      .eq('publication_status', 'published')
      .order('start_date', { ascending: true }),
    supabase.from('admission_applications').select('admission_period_id'),
  ]);

  if (campusesRes.error) {
    throw new RepoHttpError(502, 'DB_ERROR', `Gagal memuat data kampus dari Supabase: ${campusesRes.error.message}`);
  }
  if (levelsRes.error) {
    throw new RepoHttpError(502, 'DB_ERROR', `Gagal memuat data jenjang pendidikan: ${levelsRes.error.message}`);
  }

  const campuses = ((campusesRes.data || []) as Array<Record<string, unknown>>).map(mapCampusRow);
  const visibleCampusIds = new Set(campuses.map((c) => c.id));

  const education_levels: EducationLevel[] = ((levelsRes.data || []) as Array<Record<string, unknown>>).map(
    (el) => ({
      id: String(el.id),
      code: String(el.code),
      slug: String(el.slug),
      name: String(el.name),
      full_name: String(el.full_name),
      age_character: String(el.age_character || ''),
      description: String(el.description || ''),
      is_default: Boolean(el.is_default),
      is_active: Boolean(el.is_active),
      sort_order: Number(el.sort_order || 0),
    })
  );
  const levelsMap = new Map(education_levels.map((l) => [l.id, l]));

  const units = ((unitsRes.data || []) as Array<Record<string, unknown>>)
    .filter((u) => visibleCampusIds.has(String(u.campus_id)))
    .map((u) => mapUnitRow(u, levelsMap));

  const contacts: ContactItem[] = ((contactsRes.data || []) as Array<Record<string, unknown>>)
    .filter((ct) => visibleCampusIds.has(String(ct.campus_id)))
    .map((ct) => ({
      id: String(ct.id),
      campus_id: String(ct.campus_id),
      education_unit_id: ct.education_unit_id ? String(ct.education_unit_id) : null,
      display_name: String(ct.display_name),
      phone_number: String(ct.phone_number),
      whatsapp_number: String(ct.whatsapp_number),
      position: String(ct.position || 'Admin Kampus'),
      photo_url: ct.photo_url ? String(ct.photo_url) : null,
      service_hours: String(ct.service_hours || 'Senin–Sabtu, jam operasional sekolah'),
      default_message: ct.default_message ? String(ct.default_message) : null,
      is_primary: Boolean(ct.is_primary),
      is_active: Boolean(ct.is_active),
      sort_order: Number(ct.sort_order || 0),
    }));

  const social_accounts: SocialAccount[] = ((socialAccRes.data || []) as Array<Record<string, unknown>>)
    .filter((sa) => !sa.campus_id || visibleCampusIds.has(String(sa.campus_id)))
    .map((sa) => ({
      id: String(sa.id),
      campus_id: sa.campus_id ? String(sa.campus_id) : null,
      education_unit_id: sa.education_unit_id ? String(sa.education_unit_id) : null,
      platform: (sa.platform as SocialAccount['platform']) || 'instagram',
      handle: String(sa.handle),
      display_label: String(sa.display_label),
      profile_url: String(sa.profile_url),
      ownership_verified: Boolean(sa.ownership_verified),
      is_active: Boolean(sa.is_active),
      sort_order: Number(sa.sort_order || 0),
      sync_configured: false,
    }));

  const social_posts: SocialPost[] = ((socialPostsRes.data || []) as Array<Record<string, unknown>>)
    .filter((sp) => !sp.campus_id || visibleCampusIds.has(String(sp.campus_id)))
    .map((sp) => {
      const catObj = sp.social_categories as { name?: string } | null;
      return {
        id: String(sp.id),
        social_account_id: sp.social_account_id ? String(sp.social_account_id) : null,
        campus_id: sp.campus_id ? String(sp.campus_id) : null,
        education_unit_id: sp.education_unit_id ? String(sp.education_unit_id) : null,
        category: String(catObj?.name || 'Dokumentasi Kampus'),
        platform: (sp.platform as SocialPost['platform']) || 'instagram',
        post_url: String(sp.post_url),
        title: String(sp.title),
        description: String(sp.description || ''),
        thumbnail_url: sp.thumbnail_url ? String(sp.thumbnail_url) : null,
        media_type: (sp.media_type as SocialPost['media_type']) || 'photo',
        year: Number(sp.year || new Date().getFullYear()),
        is_featured: Boolean(sp.is_featured),
        publication_status: 'published',
        sort_order: Number(sp.sort_order || 0),
        created_at: String(sp.created_at || new Date().toISOString()),
      };
    });

  const sections: PageSection[] = ((sectionsRes.data || []) as Array<Record<string, unknown>>)
    .filter((s) => !s.campus_id || visibleCampusIds.has(String(s.campus_id)))
    .map((s) => {
      const pageObj = s.pages as { slug?: string } | null;
      const pubPayload = (s.published_payload as Record<string, unknown>) || {};
      return {
        id: String(s.id),
        page_slug: String(pageObj?.slug || (s.campus_id ? 'campus_home' : 'home')),
        campus_id: s.campus_id ? String(s.campus_id) : null,
        section_type: (s.section_type as PageSection['section_type']) || 'rich_text',
        title: String(s.title),
        subtitle: String(s.subtitle || ''),
        draft_payload: pubPayload,
        published_payload: pubPayload,
        is_visible: Boolean(s.is_visible),
        publication_status: 'published',
        sort_order: Number(s.sort_order || 0),
        updated_at: String(s.updated_at || new Date().toISOString()),
      };
    });

  const programs: ProgramItem[] = ((programsRes.data || []) as Array<Record<string, unknown>>)
    .filter((p) => !p.campus_id || visibleCampusIds.has(String(p.campus_id)))
    .map((p) => ({
      id: String(p.id),
      campus_id: p.campus_id ? String(p.campus_id) : null,
      education_unit_id: p.education_unit_id ? String(p.education_unit_id) : null,
      category_code: String(p.category_code || '00'),
      title: String(p.title),
      summary: String(p.summary || ''),
      details: String(p.details || p.summary || ''),
      is_featured: Boolean(p.is_featured),
      publication_status: 'published',
      sort_order: Number(p.sort_order || 0),
    }));

  const articles: ArticleItem[] = ((articlesRes.data || []) as Array<Record<string, unknown>>)
    .filter((a) => !a.campus_id || visibleCampusIds.has(String(a.campus_id)))
    .map((a) => {
      const catObj = a.categories as { name?: string } | null;
      return {
        id: String(a.id),
        campus_id: a.campus_id ? String(a.campus_id) : null,
        education_unit_id: a.education_unit_id ? String(a.education_unit_id) : null,
        category: String(catObj?.name || 'Berita Sekolah'),
        title: String(a.title),
        slug: String(a.slug),
        excerpt: String(a.excerpt || ''),
        content_html: String(a.content_html || ''),
        featured_image_url: a.featured_image_url ? String(a.featured_image_url) : null,
        author_name: String(a.author_name || 'Redaksi SQPS'),
        tags: Array.isArray(a.tags) ? a.tags.map(String) : [],
        seo_title: String(a.seo_title || a.title),
        meta_description: String(a.meta_description || a.excerpt || a.title),
        is_featured: Boolean(a.is_featured),
        publication_status: 'published',
        published_at: a.published_at ? String(a.published_at) : null,
        created_at: String(a.created_at || new Date().toISOString()),
      };
    });

  const announcements: AnnouncementItem[] = ((announcementsRes.data || []) as Array<Record<string, unknown>>)
    .filter((a) => !a.campus_id || visibleCampusIds.has(String(a.campus_id)))
    .map((a) => ({
      id: String(a.id),
      campus_id: a.campus_id ? String(a.campus_id) : null,
      education_unit_id: a.education_unit_id ? String(a.education_unit_id) : null,
      title: String(a.title),
      body: String(a.body || ''),
      priority: a.priority === 'penting' ? 'penting' : 'normal',
      publication_status: 'published',
      created_at: String(a.created_at || new Date().toISOString()),
    }));

  const events: AcademicEvent[] = ((eventsRes.data || []) as Array<Record<string, unknown>>)
    .filter((e) => !e.campus_id || visibleCampusIds.has(String(e.campus_id)))
    .map((e) => ({
      id: String(e.id),
      campus_id: e.campus_id ? String(e.campus_id) : null,
      education_unit_id: e.education_unit_id ? String(e.education_unit_id) : null,
      title: String(e.title),
      category: (e.category as AcademicEvent['category']) || 'agenda_pendidikan',
      start_date: String(e.start_date),
      end_date: e.end_date ? String(e.end_date) : null,
      description: String(e.description || ''),
      publication_status: 'published',
    }));

  const brochures: BrochureItem[] = ((brochuresRes.data || []) as Array<Record<string, unknown>>)
    .filter((b) => visibleCampusIds.has(String(b.campus_id)))
    .map((b) => ({
      id: String(b.id),
      campus_id: String(b.campus_id),
      education_unit_id: b.education_unit_id ? String(b.education_unit_id) : null,
      academic_year_label: String(b.academic_year_label || OFFICIAL_BROCHURE_SPMB_2027.academicYear),
      title: String(b.title),
      description: String(b.description || ''),
      file_url: b.file_url ? String(b.file_url) : OFFICIAL_ASSETS.spmbBrochure2027,
      cover_image_url: b.cover_image_url ? String(b.cover_image_url) : OFFICIAL_ASSETS.spmbBrochure2027,
      is_active: Boolean(b.is_active),
      publication_status: 'published',
    }));

  const faqs: FaqItem[] = ((faqsRes.data || []) as Array<Record<string, unknown>>)
    .filter((f) => !f.campus_id || visibleCampusIds.has(String(f.campus_id)))
    .map((f) => ({
      id: String(f.id),
      campus_id: f.campus_id ? String(f.campus_id) : null,
      education_unit_id: f.education_unit_id ? String(f.education_unit_id) : null,
      question: String(f.question),
      answer: String(f.answer),
      category: String(f.category || 'Umum'),
      publication_status: 'published',
      sort_order: Number(f.sort_order || 0),
    }));

  const fees: FeeItem[] = ((feesRes.data || []) as Array<Record<string, unknown>>)
    .filter((f) => visibleCampusIds.has(String(f.campus_id)))
    .map(mapFeeRow);

  const countByPeriod = new Map<string, number>();
  for (const row of (appCountsRes.data || []) as Array<{ admission_period_id?: string | null }>) {
    if (row.admission_period_id) {
      countByPeriod.set(row.admission_period_id, (countByPeriod.get(row.admission_period_id) || 0) + 1);
    }
  }

  const admission_periods: AdmissionPeriod[] = ((periodsRes.data || []) as Array<Record<string, unknown>>)
    .filter((ap) => visibleCampusIds.has(String(ap.campus_id)))
    .map((ap) => {
      const ayObj = ap.academic_years as { label?: string } | null;
      return {
        id: String(ap.id),
        campus_id: String(ap.campus_id),
        education_unit_id: ap.education_unit_id ? String(ap.education_unit_id) : null,
        academic_year_label: String(ayObj?.label || '2027/2028'),
        wave_name: String(ap.wave_name),
        start_date: String(ap.start_date),
        end_date: String(ap.end_date),
        quota: Number(ap.quota || 0),
        registered_count: countByPeriod.get(String(ap.id)) || 0,
        requirements: String(ap.requirements || ''),
        selection_schedule: String(ap.selection_schedule || ''),
        reregistration_schedule: String(ap.reregistration_schedule || ''),
        is_open: Boolean(ap.is_open),
        publication_status: 'published',
      };
    });

  return {
    mode: 'supabase',
    organization: mapOrganizationRow((orgRes.data as Record<string, unknown> | null) || null),
    themes,
    campuses,
    education_levels,
    units,
    contacts,
    social_accounts,
    social_posts,
    sections,
    programs,
    articles,
    announcements,
    events,
    brochures,
    faqs,
    fees,
    admission_periods,
  };
}

// ============================================================================
// PUBLIC PPDB APPLY & VERIFIED STATUS TRACKING (LIVE SUPABASE)
// ============================================================================

export async function submitPublicPpdbToSupabase(
  supabase: SupabaseClient,
  payload: {
    campus_id: string;
    education_unit_id: string;
    admission_period_id?: string | null;
    academic_year_label: string;
    wave_label: string;
    student_full_name: string;
    student_gender: 'L' | 'P';
    student_birth_date: string;
    previous_school?: string | null;
    parent_name: string;
    parent_phone: string;
    parent_email?: string | null;
    address_summary?: string | null;
    uploaded_documents?: Array<{
      document_type: string;
      file_name: string;
      mime_type: string;
      file_size_bytes: number;
    }>;
  }
) {
  const { data: campusRow, error: campusErr } = await supabase
    .from('campuses')
    .select('*')
    .eq('id', payload.campus_id)
    .eq('publication_status', 'published')
    .is('archived_at', null)
    .maybeSingle();

  if (campusErr || !campusRow) {
    throw new RepoHttpError(400, 'INVALID_CAMPUS', 'Kampus tujuan tidak valid atau belum aktif.');
  }

  const { data: unitRow, error: unitErr } = await supabase
    .from('campus_education_units')
    .select('*, education_levels(code, name)')
    .eq('id', payload.education_unit_id)
    .eq('campus_id', campusRow.id)
    .eq('publication_status', 'published')
    .is('archived_at', null)
    .maybeSingle();

  if (unitErr || !unitRow) {
    throw new RepoHttpError(400, 'INVALID_UNIT', 'Jenjang pendidikan tidak sesuai dengan kampus yang dipilih.');
  }

  let periodQuery = supabase
    .from('admission_periods')
    .select('*')
    .eq('campus_id', campusRow.id)
    .eq('is_open', true);
  if (payload.admission_period_id) {
    periodQuery = periodQuery.eq('id', payload.admission_period_id);
  }
  const { data: periods } = await periodQuery.limit(1);
  const period = periods && periods.length > 0 ? periods[0] : null;
  if (!period) {
    throw new RepoHttpError(400, 'PERIOD_CLOSED', 'Gelombang pendaftaran kampus ini sedang ditutup.');
  }

  const { count: currentRegCount } = await supabase
    .from('admission_applications')
    .select('id', { count: 'exact', head: true })
    .eq('admission_period_id', period.id);

  if ((currentRegCount || 0) >= Number(period.quota || 0)) {
    throw new RepoHttpError(400, 'QUOTA_FULL', 'Kuota gelombang pendaftaran telah terpenuhi.');
  }

  const validatedDocs: Array<{
    document_type: string;
    storage_bucket: 'sqps-private-media';
    storage_path: string;
    mime_type: string;
    file_size_bytes: number;
  }> = [];

  for (const doc of payload.uploaded_documents || []) {
    const check = validateUploadMetadata(doc.mime_type, doc.file_size_bytes);
    if (!check.valid) {
      throw new RepoHttpError(400, 'INVALID_DOCUMENT', check.reason || 'Dokumen tidak valid.');
    }
    const safeName = doc.file_name.replace(/[^a-zA-Z0-9._-]/g, '_');
    validatedDocs.push({
      document_type: doc.document_type,
      storage_bucket: 'sqps-private-media',
      storage_path: `ppdb/${campusRow.slug}/${crypto.randomUUID()}-${safeName}`,
      mime_type: doc.mime_type,
      file_size_bytes: doc.file_size_bytes,
    });
  }

  const { count: totalApps } = await supabase
    .from('admission_applications')
    .select('id', { count: 'exact', head: true });

  const levelObj = unitRow.education_levels as { code?: string } | null;
  const levelCode = String(levelObj?.code || unitRow.slug || 'UNIT').toUpperCase();
  const seq = String((totalApps || 0) + 1).padStart(4, '0');
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  const regNum = `PPDB-${String(campusRow.code).replace('SQPS-', '')}-${levelCode}-${new Date().getFullYear()}-${seq}${suffix}`;
  const { rawToken, tokenHash } = createVerificationToken();

  const { data: inserted, error: insertErr } = await supabase
    .from('admission_applications')
    .insert({
      registration_number: regNum,
      verification_token_hash: tokenHash,
      campus_id: campusRow.id,
      education_unit_id: unitRow.id,
      admission_period_id: period.id,
      academic_year_label: payload.academic_year_label,
      wave_label: payload.wave_label,
      student_full_name: payload.student_full_name.trim(),
      student_gender: payload.student_gender,
      student_birth_date: payload.student_birth_date,
      previous_school: payload.previous_school?.trim() || null,
      parent_name: payload.parent_name.trim(),
      parent_phone: payload.parent_phone.trim(),
      parent_email: payload.parent_email?.trim() || null,
      address_summary: payload.address_summary?.trim() || null,
      parent_consent_accepted: true,
      status: 'pendaftaran_diterima',
    })
    .select('*')
    .single();

  if (insertErr || !inserted) {
    throw new RepoHttpError(502, 'DB_ERROR', `Gagal menyimpan pendaftaran PPDB: ${insertErr?.message || 'unknown'}`);
  }

  if (validatedDocs.length > 0) {
    await supabase.from('admission_documents').insert(
      validatedDocs.map((d) => ({
        application_id: inserted.id,
        campus_id: campusRow.id,
        document_type: d.document_type,
        storage_bucket: d.storage_bucket,
        storage_path: d.storage_path,
        mime_type: d.mime_type,
        file_size_bytes: d.file_size_bytes,
        verified_status: 'pending',
      }))
    );
  }

  await supabase.from('admission_status_history').insert({
    application_id: inserted.id,
    campus_id: campusRow.id,
    from_status: null,
    to_status: 'pendaftaran_diterima',
    note: 'Pendaftaran daring berhasil diterima oleh sistem.',
  });

  const { data: contactRows } = await supabase
    .from('contacts')
    .select('*')
    .eq('campus_id', campusRow.id)
    .eq('is_active', true)
    .order('sort_order', { ascending: true });

  return {
    registration_number: String(inserted.registration_number),
    verification_code: rawToken,
    campus_name: String(campusRow.short_name),
    unit_name: String(unitRow.unit_name),
    status: String(inserted.status),
    submitted_at: String(inserted.created_at),
    campus_contacts: (contactRows || []) as ContactItem[],
  };
}

export async function lookupPublicPpdbStatusFromSupabase(
  supabase: SupabaseClient,
  registrationNumber: string,
  verificationCode: string
) {
  const { data: appRow, error } = await supabase
    .from('admission_applications')
    .select('*')
    .ilike('registration_number', registrationNumber.trim())
    .maybeSingle();

  if (error || !appRow || !verifyTokenConstantTime(verificationCode, String(appRow.verification_token_hash))) {
    throw new RepoHttpError(
      404,
      'NOT_FOUND',
      'Data pendaftaran tidak ditemukan atau kode verifikasi tidak sesuai.'
    );
  }

  const [{ data: campus }, { data: unit }, { data: history }] = await Promise.all([
    supabase.from('campuses').select('short_name').eq('id', appRow.campus_id).maybeSingle(),
    supabase.from('campus_education_units').select('unit_name').eq('id', appRow.education_unit_id).maybeSingle(),
    supabase
      .from('admission_status_history')
      .select('from_status, to_status, note, created_at, profiles(full_name)')
      .eq('application_id', appRow.id)
      .order('created_at', { ascending: false }),
  ]);

  return {
    registration_number: String(appRow.registration_number),
    student_initials: String(appRow.student_full_name)
      .split(/\s+/)
      .map((part) => `${part[0] || ''}***`)
      .join(' '),
    campus_name: campus?.short_name || '-',
    unit_name: unit?.unit_name || '-',
    academic_year_label: String(appRow.academic_year_label),
    wave_label: String(appRow.wave_label),
    status: appRow.status as AdmissionStatus,
    updated_at: String(appRow.updated_at),
    status_history: ((history || []) as Array<Record<string, unknown>>).map((h) => {
      const p = h.profiles as { full_name?: string } | null;
      return {
        from_status: (h.from_status as AdmissionStatus) || null,
        to_status: h.to_status as AdmissionStatus,
        note: String(h.note || ''),
        changed_by_label: p?.full_name || 'Sistem PPDB SQPS',
        created_at: String(h.created_at),
      };
    }),
  };
}

// ============================================================================
// ADMIN SESSION, OVERVIEW, CAMPUSES & UNITS (LIVE SUPABASE)
// ============================================================================

export async function getAllowedCampusesFromSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession
): Promise<Campus[]> {
  let query = supabase.from('campuses').select('*').order('sort_order', { ascending: true });
  if (!session.is_super_admin) {
    if (session.allowed_campus_ids.length === 0) return [];
    query = query.in('id', session.allowed_campus_ids);
  }
  const { data, error } = await query;
  if (error) {
    throw new RepoHttpError(502, 'DB_ERROR', `Gagal memuat daftar kampus: ${error.message}`);
  }
  return ((data || []) as Array<Record<string, unknown>>).map(mapCampusRow);
}

export async function getAdminOverviewFromSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  requestedCampusId: string | null,
  canAccessPpdbFn: (s: VerifiedAdminSession, campusId: string) => boolean
) {
  const [campuses, levelsRes, unitsRes, admins, appsRes, contactsRes, articlesRes, socialPostsRes, logsRes] =
    await Promise.all([
      getAllowedCampusesFromSupabase(supabase, session),
      supabase.from('education_levels').select('*').order('sort_order', { ascending: true }),
      supabase.from('campus_education_units').select('id, campus_id, education_level_id, archived_at'),
      listAdminsFromSupabase(supabase),
      supabase.from('admission_applications').select('id, campus_id, education_unit_id'),
      supabase.from('contacts').select('id, campus_id, is_active'),
      supabase.from('articles').select('id, campus_id, publication_status'),
      supabase.from('social_posts').select('id, campus_id'),
      supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(50),
    ]);

  const scopedCampusIds = requestedCampusId
    ? [requestedCampusId]
    : session.is_super_admin
    ? campuses.map((c) => c.id)
    : session.allowed_campus_ids;

  const scopedCampuses = campuses.filter((c) => scopedCampusIds.includes(c.id));
  const units = (unitsRes.data || []) as Array<{ id: string; campus_id: string; education_level_id: string; archived_at: string | null }>;
  const scopedUnits = units.filter((u) => scopedCampusIds.includes(u.campus_id));

  const apps = (appsRes.data || []) as Array<{ id: string; campus_id: string; education_unit_id: string }>;
  const scopedApps = apps.filter((a) => scopedCampusIds.includes(a.campus_id) && canAccessPpdbFn(session, a.campus_id));

  const contacts = (contactsRes.data || []) as Array<{ id: string; campus_id: string; is_active: boolean }>;
  const scopedContacts = contacts.filter((c) => scopedCampusIds.includes(c.campus_id));

  const articles = (articlesRes.data || []) as Array<{ id: string; campus_id: string | null; publication_status: string }>;
  const scopedArticles = articles.filter((a) => (a.campus_id ? scopedCampusIds.includes(a.campus_id) : session.is_super_admin));

  const socialPosts = (socialPostsRes.data || []) as Array<{ id: string; campus_id: string | null }>;
  const scopedSocialPosts = socialPosts.filter((sp) => (sp.campus_id ? scopedCampusIds.includes(sp.campus_id) : session.is_super_admin));

  const logs = ((logsRes.data || []) as Array<Record<string, unknown>>)
    .filter((l) => session.is_super_admin || (l.campus_id && scopedCampusIds.includes(String(l.campus_id))))
    .slice(0, 12)
    .map(mapAuditRow);

  const levels = (levelsRes.data || []) as Array<{ id: string; code: string }>;

  const activeAdminsCount = session.is_super_admin
    ? admins.filter((a) => a.account_status === 'ACTIVE' && a.assignments.some((asg) => asg.is_active)).length
    : admins.filter(
        (a) =>
          a.account_status === 'ACTIVE' &&
          a.assignments.some((asg) => asg.is_active && asg.campus_id && scopedCampusIds.includes(asg.campus_id))
      ).length;

  return {
    mode: 'supabase' as const,
    totals: {
      campuses: scopedCampuses.filter((c) => !c.archived_at).length,
      published_campuses: scopedCampuses.filter((c) => c.publication_status === 'published' && !c.archived_at).length,
      education_units: scopedUnits.filter((u) => !u.archived_at).length,
      active_admins: activeAdminsCount,
      ppdb_applicants: scopedApps.length,
      active_contacts: scopedContacts.filter((c) => c.is_active).length,
      published_articles: scopedArticles.filter((a) => a.publication_status === 'published').length,
      draft_articles: scopedArticles.filter((a) => a.publication_status === 'draft').length,
      social_posts: scopedSocialPosts.length,
    },
    applicants_by_campus: scopedCampuses.map((c) => ({
      campus_id: c.id,
      campus_name: c.short_name,
      count: scopedApps.filter((a) => a.campus_id === c.id).length,
    })),
    applicants_by_level: levels.map((el) => ({
      level_code: el.code,
      count: scopedApps.filter((a) => {
        const u = units.find((unit) => unit.id === a.education_unit_id);
        return u?.education_level_id === el.id;
      }).length,
    })),
    recent_audit_logs: logs,
  };
}

function mapAuditRow(row: Record<string, unknown>): AuditLogItem {
  return {
    id: String(row.id),
    actor_user_id: row.actor_user_id ? String(row.actor_user_id) : null,
    actor_email: String(row.actor_email || 'system'),
    actor_role: String(row.actor_role || 'SYSTEM') as AuditLogItem['actor_role'],
    campus_id: row.campus_id ? String(row.campus_id) : null,
    action: String(row.action),
    resource_type: String(row.resource_type),
    resource_id: row.resource_id ? String(row.resource_id) : null,
    summary: String(row.summary || ''),
    created_at: String(row.created_at || new Date().toISOString()),
  };
}

export async function listAdminCampusesFromSupabase(supabase: SupabaseClient, session: VerifiedAdminSession) {
  const [campuses, { data: levels, error: lErr }] = await Promise.all([
    getAllowedCampusesFromSupabase(supabase, session),
    supabase.from('education_levels').select('*').order('sort_order', { ascending: true }),
  ]);
  if (lErr) throw new RepoHttpError(502, 'DB_ERROR', lErr.message);
  return { campuses, education_levels: (levels || []) as EducationLevel[] };
}

export async function createCampusInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  data: {
    short_name: string;
    full_name: string;
    code: string;
    slug: string;
    location_label: string;
    address?: string | null;
    province?: string | null;
    regency_city?: string | null;
    district?: string | null;
    google_maps_url?: string | null;
    whatsapp_primary?: string | null;
    email?: string | null;
    principal_name?: string | null;
    principal_welcome?: string | null;
    description?: string | null;
    vision?: string | null;
    mission?: string | null;
    operational_status: Campus['operational_status'];
    publication_status: 'draft' | 'published';
    theme_mode: 'inherit' | 'custom';
    level_ids?: string[];
  }
) {
  const slug = normalizeSlug(data.slug);
  if (!slug) throw new RepoHttpError(400, 'INVALID_SLUG', 'Slug URL kampus tidak valid.');
  if (data.google_maps_url && !isSafeHttpUrl(data.google_maps_url)) {
    throw new RepoHttpError(400, 'INVALID_URL', 'Tautan Google Maps harus berupa URL HTTP/HTTPS yang valid.');
  }

  const { count } = await supabase.from('campuses').select('id', { count: 'exact', head: true });
  const normalizedWa = data.whatsapp_primary ? normalizeWhatsappNumber(data.whatsapp_primary) : null;

  const { data: insertedCampus, error: insertErr } = await supabase
    .from('campuses')
    .insert({
      code: data.code.trim().toUpperCase(),
      slug,
      short_name: data.short_name.trim(),
      full_name: data.full_name.trim(),
      location_label: data.location_label.trim(),
      address: data.address?.trim() || null,
      province: data.province?.trim() || null,
      regency_city: data.regency_city?.trim() || null,
      district: data.district?.trim() || null,
      google_maps_url: data.google_maps_url?.trim() || null,
      whatsapp_primary: normalizedWa,
      email: data.email?.trim() || null,
      principal_name: data.principal_name?.trim() || null,
      principal_welcome: data.principal_welcome?.trim() || null,
      description: data.description?.trim() || null,
      vision: data.vision?.trim() || null,
      mission: data.mission?.trim() || null,
      theme_mode: data.theme_mode,
      operational_status: data.operational_status,
      publication_status: data.publication_status,
      sort_order: (count || 0) + 1,
    })
    .select('*')
    .single();

  if (insertErr || !insertedCampus) {
    if (insertErr?.code === '23505') {
      throw new RepoHttpError(409, 'DUPLICATE_CAMPUS', 'Kode atau slug URL kampus sudah terdaftar.');
    }
    throw new RepoHttpError(502, 'DB_ERROR', `Gagal menambahkan kampus: ${insertErr?.message || 'unknown'}`);
  }

  const { data: allLevels } = await supabase
    .from('education_levels')
    .select('*')
    .order('sort_order', { ascending: true });

  const levels = (allLevels || []) as EducationLevel[];
  const selectedLevels =
    data.level_ids && data.level_ids.length > 0
      ? levels.filter((l) => data.level_ids!.includes(l.id))
      : levels.filter((l) => l.is_default);

  const createdUnits: CampusEducationUnit[] = [];
  if (selectedLevels.length > 0) {
    const unitRowsToInsert = selectedLevels.map((level, idx) => ({
      campus_id: insertedCampus.id,
      education_level_id: level.id,
      unit_name: `${level.name} ${insertedCampus.short_name}`,
      slug: level.slug,
      profile_summary: level.description,
      curriculum_summary: 'Mengintegrasikan pendidikan Al-Qur’an, adab, akhlak, dan akademik sesuai jenjang usia.',
      operational_status: data.operational_status,
      publication_status: data.publication_status,
      sort_order: idx + 1,
    }));
    const { data: insertedUnits } = await supabase
      .from('campus_education_units')
      .insert(unitRowsToInsert)
      .select('*, education_levels(code, name)');
    for (const u of (insertedUnits || []) as Array<Record<string, unknown>>) {
      createdUnits.push(mapUnitRow(u));
    }
  }

  const { data: activeAy } = await supabase
    .from('academic_years')
    .select('id')
    .eq('is_active', true)
    .limit(1)
    .maybeSingle();

  await supabase.from('admission_periods').insert({
    campus_id: insertedCampus.id,
    academic_year_id: activeAy?.id || null,
    wave_name: `SPMB Tahun Ajaran ${OFFICIAL_BROCHURE_SPMB_2027.academicYear}`,
    start_date: '2026-11-22',
    end_date: '2027-06-30',
    quota: 100,
    requirements: 'Mengisi formulir pendaftaran daring dan menyetujui pernyataan perlindungan data pribadi.',
    selection_schedule: 'Akan diumumkan oleh panitia SPMB kampus.',
    reregistration_schedule: 'Akan diumumkan oleh panitia SPMB kampus.',
    is_open: data.publication_status === 'published',
    publication_status: data.publication_status,
  });

  if (normalizedWa && data.whatsapp_primary) {
    await supabase.from('contacts').insert({
      campus_id: insertedCampus.id,
      display_name: 'Admin 1',
      phone_number: data.whatsapp_primary.trim(),
      whatsapp_number: normalizedWa,
      position: `Admin ${insertedCampus.short_name}`,
      service_hours: 'Senin–Sabtu, jam layanan operasional sekolah',
      is_primary: true,
      is_active: true,
      sort_order: 1,
    });
  }

  await appendAuditToSupabase(
    supabase,
    session,
    'CAMPUS_CREATED',
    'campuses',
    String(insertedCampus.id),
    String(insertedCampus.id),
    `Menambahkan kampus baru ${insertedCampus.short_name} (${insertedCampus.code}) beserta ${createdUnits.length} unit pendidikan.`
  );

  return { campus: mapCampusRow(insertedCampus as Record<string, unknown>), units: createdUnits };
}

export async function updateCampusInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  campusId: string,
  body: Partial<Campus>
) {
  if (body.google_maps_url && !isSafeHttpUrl(body.google_maps_url)) {
    throw new RepoHttpError(400, 'INVALID_URL', 'URL Google Maps tidak valid.');
  }

  const allowedFields: Array<keyof Campus> = [
    'short_name',
    'full_name',
    'location_label',
    'address',
    'province',
    'regency_city',
    'district',
    'google_maps_url',
    'email',
    'logo_url',
    'building_image_url',
    'hero_image_url',
    'principal_name',
    'principal_photo_url',
    'principal_welcome',
    'description',
    'history',
    'vision',
    'mission',
    'theme_mode',
    'operational_status',
    'publication_status',
  ];

  const patch: Record<string, unknown> = {};
  for (const key of allowedFields) {
    if (body[key] !== undefined) patch[key] = body[key];
  }
  if (session.is_super_admin && body.archived_at !== undefined) {
    patch.archived_at = body.archived_at;
  }

  const { data: updated, error } = await supabase
    .from('campuses')
    .update(patch)
    .eq('id', campusId)
    .select('*')
    .single();

  if (error || !updated) {
    throw new RepoHttpError(502, 'DB_ERROR', `Gagal memperbarui kampus: ${error?.message || 'not found'}`);
  }

  await appendAuditToSupabase(
    supabase,
    session,
    'CAMPUS_UPDATED',
    'campuses',
    campusId,
    campusId,
    `Memperbarui informasi kampus ${updated.short_name}.`
  );

  return mapCampusRow(updated as Record<string, unknown>);
}

export async function listUnitsFromSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  campusFilter: string | null
) {
  let unitQuery = supabase
    .from('campus_education_units')
    .select('*, education_levels(code, name)')
    .order('sort_order', { ascending: true });

  if (campusFilter) {
    unitQuery = unitQuery.eq('campus_id', campusFilter);
  } else if (!session.is_super_admin) {
    if (session.allowed_campus_ids.length === 0) {
      const { data: levels } = await supabase.from('education_levels').select('*').order('sort_order', { ascending: true });
      return { units: [], education_levels: (levels || []) as EducationLevel[] };
    }
    unitQuery = unitQuery.in('campus_id', session.allowed_campus_ids);
  }

  const [{ data: unitRows, error: uErr }, { data: levelRows, error: lErr }] = await Promise.all([
    unitQuery,
    supabase.from('education_levels').select('*').order('sort_order', { ascending: true }),
  ]);

  if (uErr) throw new RepoHttpError(502, 'DB_ERROR', uErr.message);
  if (lErr) throw new RepoHttpError(502, 'DB_ERROR', lErr.message);

  return {
    units: ((unitRows || []) as Array<Record<string, unknown>>).map((u) => mapUnitRow(u)),
    education_levels: (levelRows || []) as EducationLevel[],
  };
}

export async function createEducationLevelInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  payload: { code: string; name: string; full_name: string; age_character: string; description: string }
) {
  const slug = normalizeSlug(payload.code);
  const { count } = await supabase.from('education_levels').select('id', { count: 'exact', head: true });
  const { data, error } = await supabase
    .from('education_levels')
    .insert({
      code: payload.code.trim().toUpperCase(),
      slug,
      name: payload.name.trim(),
      full_name: payload.full_name.trim(),
      age_character: payload.age_character.trim(),
      description: payload.description.trim(),
      is_default: false,
      is_active: true,
      sort_order: (count || 0) + 1,
    })
    .select('*')
    .single();

  if (error || !data) {
    if (error?.code === '23505') {
      throw new RepoHttpError(409, 'DUPLICATE_LEVEL', 'Kode jenjang pendidikan sudah ada.');
    }
    throw new RepoHttpError(502, 'DB_ERROR', error?.message || 'Gagal menambah jenjang pendidikan.');
  }

  await appendAuditToSupabase(
    supabase,
    session,
    'EDUCATION_LEVEL_CREATED',
    'education_levels',
    String(data.id),
    null,
    `Menambah jenjang pendidikan baru: ${data.name}.`
  );

  return data as EducationLevel;
}

export async function createUnitInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  payload: {
    campus_id: string;
    education_level_id: string;
    operational_status: CampusEducationUnit['operational_status'];
    publication_status: 'draft' | 'published';
  }
) {
  const [{ data: campus }, { data: level }] = await Promise.all([
    supabase.from('campuses').select('id, short_name').eq('id', payload.campus_id).maybeSingle(),
    supabase.from('education_levels').select('*').eq('id', payload.education_level_id).maybeSingle(),
  ]);

  if (!campus || !level) {
    throw new RepoHttpError(404, 'NOT_FOUND', 'Kampus atau jenjang pendidikan tidak ditemukan.');
  }

  const { count } = await supabase
    .from('campus_education_units')
    .select('id', { count: 'exact', head: true })
    .eq('campus_id', campus.id);

  const { data, error } = await supabase
    .from('campus_education_units')
    .insert({
      campus_id: campus.id,
      education_level_id: level.id,
      unit_name: `${level.name} ${campus.short_name}`,
      slug: level.slug,
      profile_summary: level.description,
      curriculum_summary: 'Mengintegrasikan pendidikan Al-Qur’an, adab, akhlak, dan akademik sesuai perkembangan anak.',
      operational_status: payload.operational_status,
      publication_status: payload.publication_status,
      sort_order: (count || 0) + 1,
    })
    .select('*, education_levels(code, name)')
    .single();

  if (error || !data) {
    if (error?.code === '23505') {
      throw new RepoHttpError(409, 'DUPLICATE_UNIT', 'Jenjang tersebut sudah terdaftar pada kampus ini.');
    }
    throw new RepoHttpError(502, 'DB_ERROR', error?.message || 'Gagal menambah unit.');
  }

  const mapped = mapUnitRow(data as Record<string, unknown>);
  await appendAuditToSupabase(
    supabase,
    session,
    'UNIT_CREATED',
    'campus_education_units',
    mapped.id,
    mapped.campus_id,
    `Menambahkan unit ${mapped.unit_name}.`
  );
  return mapped;
}

export async function updateUnitInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  unitId: string,
  body: Record<string, unknown>,
  canManageCampusFn: (s: VerifiedAdminSession, campusId: string | null) => boolean
) {
  const { data: existing, error: findErr } = await supabase
    .from('campus_education_units')
    .select('id, campus_id')
    .eq('id', unitId)
    .maybeSingle();

  if (findErr || !existing) {
    throw new RepoHttpError(404, 'NOT_FOUND', 'Unit pendidikan tidak ditemukan.');
  }
  if (!canManageCampusFn(session, String(existing.campus_id))) {
    throw new RepoHttpError(403, 'FORBIDDEN_CROSS_CAMPUS', 'Anda tidak dapat mengubah unit kampus lain.');
  }
  if (body.campus_id && body.campus_id !== existing.campus_id) {
    throw new RepoHttpError(403, 'FORBIDDEN_TRANSFER', 'Pemindahan unit antar kampus tidak diizinkan.');
  }

  const editable = [
    'unit_name',
    'profile_summary',
    'principal_name',
    'curriculum_summary',
    'learning_targets',
    'study_schedule',
    'accreditation_label',
    'accreditation_verified',
    'full_day_enabled',
    'nap_program_enabled',
    'spmb_requirements',
    'payment_policy_note',
    'operational_status',
    'publication_status',
    'logo_url',
  ];
  const coreEditable = [
    'unit_name',
    'profile_summary',
    'principal_name',
    'curriculum_summary',
    'learning_targets',
    'study_schedule',
    'operational_status',
    'publication_status',
    'logo_url',
  ];
  const patch: Record<string, unknown> = {};
  for (const k of editable) {
    if (body[k] !== undefined) patch[k] = body[k];
  }

  let { data: updated, error } = await supabase
    .from('campus_education_units')
    .update(patch)
    .eq('id', unitId)
    .select('*, education_levels(code, name)')
    .single();

  if (error && isMissingColumnError(error)) {
    const corePatch: Record<string, unknown> = {};
    for (const k of coreEditable) {
      if (body[k] !== undefined) corePatch[k] = body[k];
    }
    const retry = await supabase
      .from('campus_education_units')
      .update(corePatch)
      .eq('id', unitId)
      .select('*, education_levels(code, name)')
      .single();
    updated = retry.data;
    error = retry.error;
  }

  if (error || !updated) {
    throw new RepoHttpError(502, 'DB_ERROR', error?.message || 'Gagal memperbarui unit.');
  }

  const mapped = mapUnitRow(updated as Record<string, unknown>);
  await appendAuditToSupabase(
    supabase,
    session,
    'UNIT_UPDATED',
    'campus_education_units',
    mapped.id,
    mapped.campus_id,
    `Memperbarui unit ${mapped.unit_name} (status: ${mapped.operational_status}).`
  );
  return mapped;
}

// ============================================================================
// REAL ADMIN & RBAC MANAGEMENT (SUPABASE AUTH + PROFILES + ADMIN_ASSIGNMENTS)
// ============================================================================

export async function listAdminsFromSupabase(supabase: SupabaseClient): Promise<AdminUserAccount[]> {
  const [{ data: profiles, error: pErr }, { data: assignments, error: aErr }] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, email, full_name, phone, account_status, mfa_enforced, created_at')
      .order('created_at', { ascending: true }),
    supabase
      .from('admin_assignments')
      .select('id, user_id, campus_id, education_unit_id, is_active, created_by, created_at, roles(code)')
      .order('created_at', { ascending: true }),
  ]);

  if (pErr) throw new RepoHttpError(502, 'DB_ERROR', `Gagal membaca tabel profiles: ${pErr.message}`);
  if (aErr) throw new RepoHttpError(502, 'DB_ERROR', `Gagal membaca tabel admin_assignments: ${aErr.message}`);

  const byUser = new Map<string, AdminAssignment[]>();
  for (const row of (assignments || []) as Array<Record<string, unknown>>) {
    const roleObj = row.roles as { code?: RoleCode } | null;
    if (!roleObj?.code) continue;
    const uid = String(row.user_id);
    const list = byUser.get(uid) || [];
    list.push({
      id: String(row.id),
      user_id: uid,
      role_code: roleObj.code,
      campus_id: row.campus_id ? String(row.campus_id) : null,
      education_unit_id: row.education_unit_id ? String(row.education_unit_id) : null,
      is_active: Boolean(row.is_active),
      created_by: row.created_by ? String(row.created_by) : null,
      created_at: String(row.created_at),
    });
    byUser.set(uid, list);
  }

  return ((profiles || []) as Array<Record<string, unknown>>)
    .filter((p) => {
      const email = String(p.email || '').toLowerCase();
      // Never surface leftover simulation preview emails in production Supabase mode
      return !email.endsWith('.preview@sqps.local') && !email.endsWith('.dev@sqps.local');
    })
    .map((p) => ({
      id: String(p.id),
      email: String(p.email),
      full_name: String(p.full_name),
      phone: p.phone ? String(p.phone) : null,
      account_status: (p.account_status as AdminUserAccount['account_status']) || 'ACTIVE',
      mfa_enforced: Boolean(p.mfa_enforced),
      created_at: String(p.created_at),
      assignments: byUser.get(String(p.id)) || [],
    }));
}

async function resolveRoleId(supabase: SupabaseClient, roleCode: RoleCode): Promise<string> {
  const { data: roleRow, error } = await supabase
    .from('roles')
    .select('id')
    .eq('code', roleCode)
    .maybeSingle();

  if (error || !roleRow) {
    throw new RepoHttpError(500, 'ROLE_NOT_FOUND', `Role ${roleCode} belum tersedia di tabel public.roles.`);
  }
  return String(roleRow.id);
}

async function countActiveSuperAdmins(supabase: SupabaseClient): Promise<number> {
  const admins = await listAdminsFromSupabase(supabase);
  return admins.filter(
    (a) =>
      a.account_status === 'ACTIVE' &&
      a.assignments.some((asg) => asg.is_active && asg.role_code === 'SUPER_ADMIN')
  ).length;
}

export async function createAdminInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  payload: {
    email: string;
    full_name: string;
    phone?: string | null;
    temporary_password?: string | null;
    role_code: RoleCode;
    campus_id: string | null;
    education_unit_id?: string | null;
  }
): Promise<{ admin: AdminUserAccount; invite_sent: boolean }> {
  const normalizedEmail = payload.email.trim().toLowerCase();
  if (payload.role_code !== 'SUPER_ADMIN' && !payload.campus_id) {
    throw new RepoHttpError(400, 'CAMPUS_REQUIRED', 'Role non-Super Admin wajib memiliki penugasan kampus.');
  }

  const roleId = await resolveRoleId(supabase, payload.role_code);

  // Check if profile already exists
  const { data: existingProfile } = await supabase
    .from('profiles')
    .select('id')
    .ilike('email', normalizedEmail)
    .maybeSingle();
  if (existingProfile) {
    throw new RepoHttpError(409, 'DUPLICATE_EMAIL', 'Email admin sudah terdaftar di sistem.');
  }

  let createdAuthUserId: string | null = null;
  let inviteSent = false;

  if (payload.temporary_password && payload.temporary_password.trim().length >= 8) {
    const { data: createdAuth, error: authErr } = await supabase.auth.admin.createUser({
      email: normalizedEmail,
      password: payload.temporary_password.trim(),
      email_confirm: true,
      user_metadata: { full_name: payload.full_name.trim() },
    });
    if (authErr || !createdAuth.user) {
      throw new RepoHttpError(
        400,
        'AUTH_CREATE_FAILED',
        `Gagal membuat akun Supabase Auth: ${authErr?.message || 'unknown'}`
      );
    }
    createdAuthUserId = createdAuth.user.id;
  } else {
    const { data: invitedAuth, error: inviteErr } = await supabase.auth.admin.inviteUserByEmail(normalizedEmail, {
      data: { full_name: payload.full_name.trim() },
    });
    if (inviteErr || !invitedAuth.user) {
      throw new RepoHttpError(
        400,
        'AUTH_INVITE_FAILED',
        `Gagal mengirim undangan akun Supabase Auth: ${inviteErr?.message || 'Isi password sementara minimal 8 karakter jika SMTP belum aktif.'}`
      );
    }
    createdAuthUserId = invitedAuth.user.id;
    inviteSent = true;
  }

  // Insert profile with strictly uppercase account_status ('ACTIVE')
  const { error: profErr } = await supabase.from('profiles').upsert(
    {
      id: createdAuthUserId,
      email: normalizedEmail,
      full_name: payload.full_name.trim(),
      phone: payload.phone?.trim() || null,
      account_status: 'ACTIVE',
      mfa_enforced: payload.role_code === 'SUPER_ADMIN',
    },
    { onConflict: 'id' }
  );

  if (profErr) {
    await supabase.auth.admin.deleteUser(createdAuthUserId).catch(() => undefined);
    throw new RepoHttpError(502, 'PROFILE_CREATE_FAILED', `Gagal membuat profil admin: ${profErr.message}`);
  }

  const { error: assignErr } = await supabase.from('admin_assignments').insert({
    user_id: createdAuthUserId,
    role_id: roleId,
    campus_id: payload.role_code === 'SUPER_ADMIN' ? null : payload.campus_id,
    education_unit_id: payload.role_code === 'SUPER_ADMIN' ? null : payload.education_unit_id || null,
    is_active: true,
    created_by: session.user_id,
  });

  if (assignErr) {
    await supabase.from('profiles').delete().eq('id', createdAuthUserId);
    await supabase.auth.admin.deleteUser(createdAuthUserId).catch(() => undefined);
    throw new RepoHttpError(502, 'ASSIGNMENT_CREATE_FAILED', `Gagal membuat penugasan role: ${assignErr.message}`);
  }

  await appendAuditToSupabase(
    supabase,
    session,
    'ADMIN_CREATED',
    'profiles',
    createdAuthUserId,
    payload.role_code === 'SUPER_ADMIN' ? null : payload.campus_id,
    `Membuat akun admin Supabase ${normalizedEmail} dengan role ${payload.role_code}.`
  );

  const allAdmins = await listAdminsFromSupabase(supabase);
  const created = allAdmins.find((a) => a.id === createdAuthUserId);
  if (!created) {
    throw new RepoHttpError(500, 'ADMIN_READBACK_FAILED', 'Akun berhasil dibuat tetapi gagal dibaca kembali.');
  }

  return { admin: created, invite_sent: inviteSent };
}

export async function updateAdminProfileInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  adminId: string,
  payload: { full_name?: string; phone?: string | null }
): Promise<AdminUserAccount> {
  const patch: Record<string, unknown> = {};
  if (typeof payload.full_name === 'string' && payload.full_name.trim().length >= 2) {
    patch.full_name = payload.full_name.trim();
  }
  if (payload.phone !== undefined) {
    patch.phone = payload.phone ? payload.phone.trim() : null;
  }

  const { error } = await supabase.from('profiles').update(patch).eq('id', adminId);
  if (error) throw new RepoHttpError(502, 'DB_ERROR', `Gagal memperbarui profil admin: ${error.message}`);

  if (patch.full_name) {
    await supabase.auth.admin
      .updateUserById(adminId, { user_metadata: { full_name: patch.full_name } })
      .catch(() => undefined);
  }

  await appendAuditToSupabase(
    supabase,
    session,
    'ADMIN_PROFILE_UPDATED',
    'profiles',
    adminId,
    null,
    `Memperbarui data profil admin (${String(patch.full_name || adminId)}).`
  );

  const admins = await listAdminsFromSupabase(supabase);
  const target = admins.find((a) => a.id === adminId);
  if (!target) throw new RepoHttpError(404, 'NOT_FOUND', 'Akun admin tidak ditemukan.');
  return target;
}

export async function updateAdminStatusInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  adminId: string,
  newStatus: 'ACTIVE' | 'SUSPENDED' | 'INACTIVE'
): Promise<AdminUserAccount> {
  if (adminId === session.user_id && newStatus !== 'ACTIVE') {
    throw new RepoHttpError(400, 'SELF_ACTION_BLOCKED', 'Super Admin tidak dapat menonaktifkan akun sendiri.');
  }

  const admins = await listAdminsFromSupabase(supabase);
  const target = admins.find((a) => a.id === adminId);
  if (!target) throw new RepoHttpError(404, 'NOT_FOUND', 'Akun admin tidak ditemukan.');

  const isTargetSuperAdmin = target.assignments.some((a) => a.is_active && a.role_code === 'SUPER_ADMIN');
  if (isTargetSuperAdmin && newStatus !== 'ACTIVE') {
    const activeSupers = await countActiveSuperAdmins(supabase);
    if (activeSupers <= 1) {
      throw new RepoHttpError(
        400,
        'LAST_SUPER_ADMIN_PROTECTED',
        'Super Admin aktif terakhir tidak dapat dinonaktifkan untuk mencegah terkuncinya sistem.'
      );
    }
  }

  const { error } = await supabase.from('profiles').update({ account_status: newStatus }).eq('id', adminId);
  if (error) throw new RepoHttpError(502, 'DB_ERROR', error.message);

  // Sync ban status in Supabase Auth when suspended/inactive
  await supabase.auth.admin
    .updateUserById(adminId, {
      ban_duration: newStatus === 'ACTIVE' ? 'none' : '876000h',
    })
    .catch(() => undefined);

  await appendAuditToSupabase(
    supabase,
    session,
    'ADMIN_STATUS_CHANGED',
    'profiles',
    adminId,
    null,
    `Mengubah status akun ${target.email} menjadi ${newStatus}.`
  );

  return { ...target, account_status: newStatus };
}

export async function resetAdminPasswordInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  adminId: string,
  newPassword?: string
): Promise<{ method: 'password_updated' | 'recovery_email_sent'; email: string }> {
  const { data: profile, error: pErr } = await supabase
    .from('profiles')
    .select('id, email')
    .eq('id', adminId)
    .maybeSingle();

  if (pErr || !profile) {
    throw new RepoHttpError(404, 'NOT_FOUND', 'Akun admin tidak ditemukan.');
  }

  if (newPassword && newPassword.trim().length >= 8) {
    const { error } = await supabase.auth.admin.updateUserById(adminId, {
      password: newPassword.trim(),
    });
    if (error) {
      throw new RepoHttpError(400, 'PASSWORD_RESET_FAILED', `Gagal mengatur ulang password: ${error.message}`);
    }
    await appendAuditToSupabase(
      supabase,
      session,
      'ADMIN_PASSWORD_RESET',
      'profiles',
      adminId,
      null,
      `Mengatur ulang password sementara akun ${profile.email} melalui dashboard Super Admin.`
    );
    return { method: 'password_updated', email: String(profile.email) };
  }

  const { error } = await supabase.auth.resetPasswordForEmail(String(profile.email));
  if (error) {
    throw new RepoHttpError(400, 'RECOVERY_EMAIL_FAILED', `Gagal mengirim email reset password: ${error.message}`);
  }
  await appendAuditToSupabase(
    supabase,
    session,
    'ADMIN_RECOVERY_SENT',
    'profiles',
    adminId,
    null,
    `Mengirim tautan reset password ke ${profile.email}.`
  );
  return { method: 'recovery_email_sent', email: String(profile.email) };
}

export async function addAdminAssignmentInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  adminId: string,
  payload: { role_code: RoleCode; campus_id: string | null; education_unit_id?: string | null }
): Promise<AdminUserAccount> {
  if (payload.role_code !== 'SUPER_ADMIN' && !payload.campus_id) {
    throw new RepoHttpError(400, 'CAMPUS_REQUIRED', 'Role non-Super Admin wajib memiliki penugasan kampus.');
  }
  const roleId = await resolveRoleId(supabase, payload.role_code);
  const { data: inserted, error } = await supabase
    .from('admin_assignments')
    .insert({
      user_id: adminId,
      role_id: roleId,
      campus_id: payload.role_code === 'SUPER_ADMIN' ? null : payload.campus_id,
      education_unit_id: payload.role_code === 'SUPER_ADMIN' ? null : payload.education_unit_id || null,
      is_active: true,
      created_by: session.user_id,
    })
    .select('id')
    .single();

  if (error || !inserted) {
    throw new RepoHttpError(502, 'DB_ERROR', `Gagal menambahkan penugasan: ${error?.message || 'unknown'}`);
  }

  await appendAuditToSupabase(
    supabase,
    session,
    'ASSIGNMENT_ADDED',
    'admin_assignments',
    String(inserted.id),
    payload.role_code === 'SUPER_ADMIN' ? null : payload.campus_id,
    `Menambahkan penugasan ${payload.role_code} untuk akun ${adminId}.`
  );

  const admins = await listAdminsFromSupabase(supabase);
  const target = admins.find((a) => a.id === adminId);
  if (!target) throw new RepoHttpError(404, 'NOT_FOUND', 'Akun admin tidak ditemukan.');
  return target;
}

export async function revokeAdminAssignmentInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  assignmentId: string,
  isActive: boolean
) {
  const { data: asg, error: fErr } = await supabase
    .from('admin_assignments')
    .select('id, user_id, campus_id, education_unit_id, is_active, roles(code)')
    .eq('id', assignmentId)
    .maybeSingle();

  if (fErr || !asg) {
    throw new RepoHttpError(404, 'NOT_FOUND', 'Penugasan tidak ditemukan.');
  }

  const roleObj = asg.roles as { code?: RoleCode } | null;
  const roleCode = roleObj?.code;

  if (asg.user_id === session.user_id && roleCode === 'SUPER_ADMIN' && !isActive) {
    throw new RepoHttpError(400, 'SELF_REVOKE_BLOCKED', 'Tidak dapat mencabut penugasan Super Admin Anda sendiri.');
  }

  if (roleCode === 'SUPER_ADMIN' && !isActive) {
    const activeSupers = await countActiveSuperAdmins(supabase);
    if (activeSupers <= 1) {
      throw new RepoHttpError(
        400,
        'LAST_SUPER_ADMIN_PROTECTED',
        'Penugasan Super Admin aktif terakhir tidak dapat dicabut.'
      );
    }
  }

  const { error } = await supabase
    .from('admin_assignments')
    .update({ is_active: isActive })
    .eq('id', assignmentId);

  if (error) throw new RepoHttpError(502, 'DB_ERROR', error.message);

  await appendAuditToSupabase(
    supabase,
    session,
    isActive ? 'ASSIGNMENT_RESTORED' : 'ASSIGNMENT_REVOKED',
    'admin_assignments',
    assignmentId,
    asg.campus_id ? String(asg.campus_id) : null,
    `${isActive ? 'Mengaktifkan kembali' : 'Mencabut'} penugasan ${roleCode || 'ADMIN'}.`
  );

  return {
    id: String(asg.id),
    user_id: String(asg.user_id),
    role_code: roleCode || 'CAMPUS_ADMIN',
    campus_id: asg.campus_id ? String(asg.campus_id) : null,
    education_unit_id: asg.education_unit_id ? String(asg.education_unit_id) : null,
    is_active: isActive,
  };
}

// ============================================================================
// ORGANIZATION & DYNAMIC THEME MANAGEMENT (DRAFT / PUBLISH / RESET / HISTORY)
// ============================================================================

export async function getOrganizationAndThemesFromSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession
) {
  const [{ data: orgRow }, allThemes] = await Promise.all([
    supabase.from('organization_settings').select('*').limit(1).maybeSingle(),
    fetchHydratedThemes(supabase),
  ]);

  const scopedThemes = session.is_super_admin
    ? allThemes
    : allThemes.filter((t) => t.scope === 'global' || (t.campus_id && session.allowed_campus_ids.includes(t.campus_id)));

  return {
    organization: mapOrganizationRow((orgRow as Record<string, unknown> | null) || null),
    themes: scopedThemes,
  };
}

export async function updateOrganizationInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  body: Record<string, unknown>
): Promise<OrganizationSettings> {
  const allowed = [
    'official_name',
    'abbreviation',
    'motto',
    'tagline',
    'vision',
    'description',
    'logo_url',
    'favicon_url',
    'hero_headline',
    'hero_subheadline',
    'hero_mode',
    'hero_desktop_image_url',
    'hero_mobile_image_url',
    'hero_video_url',
    'hero_overlay_opacity',
  ];

  const patch: Record<string, unknown> = {};
  for (const key of allowed) {
    if (body[key] !== undefined) {
      if (
        (key === 'logo_url' || key === 'favicon_url' || key === 'hero_desktop_image_url' || key === 'hero_mobile_image_url' || key === 'hero_video_url') &&
        typeof body[key] === 'string' &&
        body[key] &&
        !isSafeAssetOrHttpUrl(String(body[key]))
      ) {
        throw new RepoHttpError(400, 'INVALID_URL', `URL pada kolom ${key} tidak valid.`);
      }
      patch[key] = body[key];
    }
  }

  const { data: existing } = await supabase.from('organization_settings').select('id').limit(1).maybeSingle();
  let updatedRow: Record<string, unknown> | null = null;

  if (existing?.id) {
    const { data, error } = await supabase
      .from('organization_settings')
      .update(patch)
      .eq('id', existing.id)
      .select('*')
      .single();
    if (error) throw new RepoHttpError(502, 'DB_ERROR', error.message);
    updatedRow = data as Record<string, unknown>;
  } else {
    const { data, error } = await supabase
      .from('organization_settings')
      .insert({ singleton_key: 'sqps_central', ...patch })
      .select('*')
      .single();
    if (error) throw new RepoHttpError(502, 'DB_ERROR', error.message);
    updatedRow = data as Record<string, unknown>;
  }

  await appendAuditToSupabase(
    supabase,
    session,
    'ORG_UPDATED',
    'organization_settings',
    String(updatedRow.id),
    null,
    'Memperbarui identitas & pengaturan hero website pusat SQPS.'
  );

  return mapOrganizationRow(updatedRow);
}

export async function saveThemeInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  payload: Record<string, unknown>,
  mode: 'draft' | 'publish' | 'reset'
): Promise<ThemeSettings> {
  const scope = payload.scope === 'campus' ? 'campus' : 'global';
  const campusId = scope === 'campus' && payload.campus_id ? String(payload.campus_id) : null;

  // Lookup existing row accurately (NULL campus_id must use .is('campus_id', null))
  let findQuery = supabase.from('theme_settings').select('*').eq('scope', scope);
  findQuery = campusId ? findQuery.eq('campus_id', campusId) : findQuery.is('campus_id', null);
  const { data: existingRow } = await findQuery.maybeSingle();

  const currentHydrated = existingRow
    ? hydrateThemeRow(existingRow as Record<string, unknown>)
    : {
        id: crypto.randomUUID(),
        scope: scope as 'global' | 'campus',
        campus_id: campusId,
        ...DEFAULT_OFFICIAL_THEME,
        updated_at: new Date().toISOString(),
      };

  const baseValues: ThemeSettings =
    mode === 'reset'
      ? {
          ...currentHydrated,
          ...DEFAULT_OFFICIAL_THEME,
          logo_url: scope === 'global' ? OFFICIAL_ASSETS.mainLogo : null,
          favicon_url: scope === 'global' ? OFFICIAL_ASSETS.mainLogo : null,
          theme_status: 'published',
          draft_config: null,
        }
      : { ...currentHydrated };

  if (mode !== 'reset') {
    const colorKeys = [
      'primary_color',
      'secondary_color',
      'accent_color',
      'background_color',
      'surface_color',
      'ink_color',
      'heading_color',
      'header_color',
      'footer_color',
      'sidebar_color',
      'button_color',
    ] as const;

    const incomingPartial: Partial<ThemeSettings> = {};
    for (const ck of colorKeys) {
      if (typeof payload[ck] === 'string' && HEX_COLOR_RE.test(String(payload[ck]))) {
        incomingPartial[ck] = String(payload[ck]);
      }
    }
    if (typeof payload.display_font === 'string' && payload.display_font.trim()) {
      incomingPartial.display_font = payload.display_font.trim();
    }
    if (typeof payload.body_font === 'string' && payload.body_font.trim()) {
      incomingPartial.body_font = payload.body_font.trim();
    }
    if (typeof payload.base_font_size === 'number' && payload.base_font_size >= 13 && payload.base_font_size <= 20) {
      incomingPartial.base_font_size = payload.base_font_size;
    }
    if (
      payload.border_radius_style === 'sharp' ||
      payload.border_radius_style === 'refined' ||
      payload.border_radius_style === 'soft'
    ) {
      incomingPartial.border_radius_style = payload.border_radius_style;
    }
    for (const urlKey of ['logo_url', 'favicon_url', 'footer_logo_url', 'hero_background_url'] as const) {
      if (payload[urlKey] !== undefined) {
        const val = payload[urlKey] ? String(payload[urlKey]).trim() : null;
        if (val && !isSafeAssetOrHttpUrl(val)) {
          throw new RepoHttpError(400, 'INVALID_URL', `URL ${urlKey} tidak valid.`);
        }
        incomingPartial[urlKey] = val;
      }
    }
    if (typeof payload.preset_name === 'string') {
      incomingPartial.preset_name = payload.preset_name.trim() || null;
    }

    if (mode === 'draft') {
      baseValues.theme_status = 'draft';
      baseValues.draft_config = { ...incomingPartial };
    } else {
      Object.assign(baseValues, incomingPartial);
      baseValues.theme_status = 'published';
      baseValues.draft_config = null;
    }
  }

  const coreDbPayload = {
    scope,
    campus_id: campusId,
    primary_color: baseValues.primary_color,
    accent_color: baseValues.accent_color,
    background_color: baseValues.background_color,
    ink_color: baseValues.ink_color,
    surface_color: baseValues.surface_color,
    display_font: baseValues.display_font,
    body_font: baseValues.body_font,
    base_font_size: baseValues.base_font_size,
    border_radius_style: baseValues.border_radius_style,
  };

  const extendedDbPayload = {
    ...coreDbPayload,
    secondary_color: baseValues.secondary_color,
    heading_color: baseValues.heading_color,
    header_color: baseValues.header_color,
    footer_color: baseValues.footer_color,
    sidebar_color: baseValues.sidebar_color,
    button_color: baseValues.button_color,
    logo_url: baseValues.logo_url,
    favicon_url: baseValues.favicon_url,
    footer_logo_url: baseValues.footer_logo_url || baseValues.logo_url,
    hero_background_url: baseValues.hero_background_url,
    preset_name: baseValues.preset_name,
    theme_status: baseValues.theme_status,
    draft_config: baseValues.draft_config,
  };

  let savedId = existingRow ? String(existingRow.id) : '';
  let savedRow: Record<string, unknown> | null = null;

  const trySave = async (dataObj: Record<string, unknown>) => {
    if (existingRow?.id) {
      return supabase.from('theme_settings').update(dataObj).eq('id', existingRow.id).select('*').single();
    }
    return supabase.from('theme_settings').insert(dataObj).select('*').single();
  };

  const firstAttempt = await trySave(extendedDbPayload);
  if (firstAttempt.error && isMissingColumnError(firstAttempt.error)) {
    // Graceful compatibility if user hasn't run V1.1 additive migration yet
    const fallbackAttempt = await trySave(coreDbPayload);
    if (fallbackAttempt.error || !fallbackAttempt.data) {
      throw new RepoHttpError(502, 'DB_ERROR', `Gagal menyimpan tema: ${fallbackAttempt.error?.message || 'unknown'}`);
    }
    savedRow = fallbackAttempt.data as Record<string, unknown>;
    savedId = String(savedRow.id);
  } else if (firstAttempt.error || !firstAttempt.data) {
    throw new RepoHttpError(502, 'DB_ERROR', `Gagal menyimpan tema: ${firstAttempt.error?.message || 'unknown'}`);
  } else {
    savedRow = firstAttempt.data as Record<string, unknown>;
    savedId = String(savedRow.id);
  }

  // Always persist full theme snapshot in content_revisions for history + restore + fallback hydration
  const { count: revCount } = await supabase
    .from('content_revisions')
    .select('id', { count: 'exact', head: true })
    .eq('resource_type', 'theme_settings')
    .eq('resource_id', savedId);

  const snapshotObj: Record<string, unknown> = {
    ...baseValues,
    id: savedId,
    updated_at: String(savedRow.updated_at || new Date().toISOString()),
  };

  await supabase.from('content_revisions').insert({
    resource_type: 'theme_settings',
    resource_id: savedId,
    campus_id: campusId,
    version_number: (revCount || 0) + 1,
    snapshot: snapshotObj,
    change_summary:
      mode === 'reset'
        ? `Reset tema ${scope === 'global' ? 'Global' : 'Kampus'} ke preset resmi SQPS`
        : mode === 'draft'
        ? `Simpan draft tema ${scope === 'global' ? 'Global' : 'Kampus'}`
        : `Publish tema ${scope === 'global' ? 'Global' : 'Kampus'} (${baseValues.preset_name || 'Kustom'})`,
    created_by: session.user_id,
  });

  // If publishing global logo/favicon, sync with organization_settings too
  if (scope === 'global' && mode !== 'draft') {
    const orgSync: Record<string, unknown> = {};
    if (baseValues.logo_url) orgSync.logo_url = baseValues.logo_url;
    if (baseValues.favicon_url) orgSync.favicon_url = baseValues.favicon_url;
    if (Object.keys(orgSync).length > 0) {
      await supabase.from('organization_settings').update(orgSync).eq('singleton_key', 'sqps_central');
    }
  }

  await appendAuditToSupabase(
    supabase,
    session,
    mode === 'reset' ? 'THEME_RESET' : mode === 'draft' ? 'THEME_DRAFT_SAVED' : 'THEME_PUBLISHED',
    'theme_settings',
    savedId,
    campusId,
    `${mode === 'reset' ? 'Mereset' : mode === 'draft' ? 'Menyimpan draft' : 'Memublikasikan'} tema visual (${
      scope === 'global' ? 'Global Pusat' : 'Kampus'
    }).`
  );

  return hydrateThemeRow(savedRow, snapshotObj);
}

export async function listThemeHistoryFromSupabase(
  supabase: SupabaseClient,
  campusId: string | null
): Promise<ContentRevision[]> {
  let query = supabase
    .from('content_revisions')
    .select('*, profiles(email)')
    .eq('resource_type', 'theme_settings')
    .order('created_at', { ascending: false })
    .limit(20);

  query = campusId ? query.eq('campus_id', campusId) : query.is('campus_id', null);
  const { data, error } = await query;
  if (error) throw new RepoHttpError(502, 'DB_ERROR', error.message);

  return ((data || []) as Array<Record<string, unknown>>).map((r) => {
    const p = r.profiles as { email?: string } | null;
    return {
      id: String(r.id),
      resource_type: String(r.resource_type),
      resource_id: String(r.resource_id),
      campus_id: r.campus_id ? String(r.campus_id) : null,
      version_number: Number(r.version_number || 1),
      snapshot: (r.snapshot as Record<string, unknown>) || {},
      change_summary: String(r.change_summary || ''),
      actor_email: p?.email || 'admin',
      created_at: String(r.created_at),
    };
  });
}

export async function restoreThemeRevisionInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  revisionId: string,
  canManageCampusFn: (s: VerifiedAdminSession, campusId: string | null) => boolean
): Promise<ThemeSettings> {
  const { data: rev, error } = await supabase
    .from('content_revisions')
    .select('*')
    .eq('id', revisionId)
    .eq('resource_type', 'theme_settings')
    .maybeSingle();

  if (error || !rev) {
    throw new RepoHttpError(404, 'NOT_FOUND', 'Riwayat tema tidak ditemukan.');
  }
  const campusId = rev.campus_id ? String(rev.campus_id) : null;
  if (campusId === null && !session.is_super_admin) {
    throw new RepoHttpError(403, 'FORBIDDEN', 'Hanya Super Admin yang dapat memulihkan tema global.');
  }
  if (campusId && !canManageCampusFn(session, campusId)) {
    throw new RepoHttpError(403, 'FORBIDDEN_CROSS_CAMPUS', 'Anda tidak berwenang memulihkan tema kampus lain.');
  }

  const snap = (rev.snapshot as Record<string, unknown>) || {};
  return saveThemeInSupabase(
    supabase,
    session,
    {
      ...snap,
      scope: campusId ? 'campus' : 'global',
      campus_id: campusId,
    },
    'publish'
  );
}

// ============================================================================
// VISUAL CMS SECTIONS, CONTACTS, SOCIAL, MEDIA, BROCHURES, NEWS, PROGRAMS, PPDB
// ============================================================================

async function ensureParentPageId(supabase: SupabaseClient, campusId: string | null): Promise<string> {
  let q = supabase.from('pages').select('id');
  q = campusId
    ? q.eq('campus_id', campusId).eq('page_type', 'campus_home')
    : q.is('campus_id', null).eq('slug', 'home');

  const { data: existing } = await q.limit(1).maybeSingle();
  if (existing?.id) return String(existing.id);

  const { data: created, error } = await supabase
    .from('pages')
    .insert({
      campus_id: campusId,
      slug: campusId ? `campus-${campusId.slice(0, 8)}` : 'home',
      title: campusId ? 'Halaman Utama Kampus' : 'Beranda Utama SQPS',
      page_type: campusId ? 'campus_home' : 'home',
      publication_status: 'published',
    })
    .select('id')
    .single();

  if (error || !created) {
    throw new RepoHttpError(502, 'DB_ERROR', `Gagal menyiapkan halaman CMS: ${error?.message || 'unknown'}`);
  }
  return String(created.id);
}

export async function listSectionsAndRevisionsFromSupabase(
  supabase: SupabaseClient,
  campusId: string | null
) {
  let secQ = supabase.from('page_sections').select('*, pages(slug)').order('sort_order', { ascending: true });
  secQ = campusId ? secQ.eq('campus_id', campusId) : secQ.is('campus_id', null);

  let revQ = supabase
    .from('content_revisions')
    .select('*, profiles(email)')
    .eq('resource_type', 'page_sections')
    .order('created_at', { ascending: false })
    .limit(20);
  revQ = campusId ? revQ.eq('campus_id', campusId) : revQ.is('campus_id', null);

  const [{ data: secRows, error: sErr }, { data: revRows, error: rErr }] = await Promise.all([secQ, revQ]);
  if (sErr) throw new RepoHttpError(502, 'DB_ERROR', sErr.message);
  if (rErr) throw new RepoHttpError(502, 'DB_ERROR', rErr.message);

  const sections: PageSection[] = ((secRows || []) as Array<Record<string, unknown>>).map((s) => {
    const pageObj = s.pages as { slug?: string } | null;
    return {
      id: String(s.id),
      page_slug: String(pageObj?.slug || (s.campus_id ? 'campus_home' : 'home')),
      campus_id: s.campus_id ? String(s.campus_id) : null,
      section_type: (s.section_type as PageSection['section_type']) || 'rich_text',
      title: String(s.title),
      subtitle: String(s.subtitle || ''),
      draft_payload: (s.draft_payload as Record<string, unknown>) || {},
      published_payload: (s.published_payload as Record<string, unknown>) || null,
      is_visible: Boolean(s.is_visible),
      publication_status: s.publication_status === 'published' ? 'published' : 'draft',
      sort_order: Number(s.sort_order || 0),
      updated_at: String(s.updated_at || new Date().toISOString()),
    };
  });

  const revisions: ContentRevision[] = ((revRows || []) as Array<Record<string, unknown>>).map((r) => {
    const p = r.profiles as { email?: string } | null;
    return {
      id: String(r.id),
      resource_type: String(r.resource_type),
      resource_id: String(r.resource_id),
      campus_id: r.campus_id ? String(r.campus_id) : null,
      version_number: Number(r.version_number || 1),
      snapshot: (r.snapshot as Record<string, unknown>) || {},
      change_summary: String(r.change_summary || ''),
      actor_email: p?.email || 'admin',
      created_at: String(r.created_at),
    };
  });

  return { sections, revisions };
}

export async function createSectionInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  payload: { campus_id: string | null; section_type?: string; title?: string; subtitle?: string; draft_payload?: Record<string, unknown> }
): Promise<PageSection> {
  const pageId = await ensureParentPageId(supabase, payload.campus_id);
  const rawDraft = payload.draft_payload && typeof payload.draft_payload === 'object' ? { ...payload.draft_payload } : {};
  if (typeof rawDraft.bodyHtml === 'string') {
    rawDraft.bodyHtml = sanitizeServerHtml(rawDraft.bodyHtml);
  }

  let countQ = supabase.from('page_sections').select('id', { count: 'exact', head: true });
  countQ = payload.campus_id ? countQ.eq('campus_id', payload.campus_id) : countQ.is('campus_id', null);
  const { count } = await countQ;

  const { data, error } = await supabase
    .from('page_sections')
    .insert({
      page_id: pageId,
      campus_id: payload.campus_id,
      section_type: payload.section_type || 'rich_text',
      title: String(payload.title || 'Section Baru').trim(),
      subtitle: String(payload.subtitle || '').trim(),
      draft_payload: rawDraft,
      published_payload: null,
      is_visible: true,
      publication_status: 'draft',
      sort_order: (count || 0) + 1,
    })
    .select('*, pages(slug)')
    .single();

  if (error || !data) throw new RepoHttpError(502, 'DB_ERROR', error?.message || 'Gagal menambah section.');

  await appendAuditToSupabase(
    supabase,
    session,
    'CMS_SECTION_CREATED',
    'page_sections',
    String(data.id),
    payload.campus_id,
    `Menambah section draft "${data.title}".`
  );

  const pageObj = data.pages as { slug?: string } | null;
  return {
    id: String(data.id),
    page_slug: String(pageObj?.slug || (payload.campus_id ? 'campus_home' : 'home')),
    campus_id: data.campus_id ? String(data.campus_id) : null,
    section_type: data.section_type as PageSection['section_type'],
    title: String(data.title),
    subtitle: String(data.subtitle || ''),
    draft_payload: (data.draft_payload as Record<string, unknown>) || {},
    published_payload: null,
    is_visible: Boolean(data.is_visible),
    publication_status: 'draft',
    sort_order: Number(data.sort_order || 0),
    updated_at: String(data.updated_at),
  };
}

export async function updateSectionInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  sectionId: string,
  body: Record<string, unknown>,
  canEditContentFn: (s: VerifiedAdminSession, campusId: string | null) => boolean
): Promise<PageSection> {
  const { data: existing, error: fErr } = await supabase
    .from('page_sections')
    .select('*')
    .eq('id', sectionId)
    .maybeSingle();

  if (fErr || !existing) throw new RepoHttpError(404, 'NOT_FOUND', 'Section tidak ditemukan.');
  const campusId = existing.campus_id ? String(existing.campus_id) : null;
  if (!canEditContentFn(session, campusId)) {
    throw new RepoHttpError(403, 'FORBIDDEN_CROSS_CAMPUS', 'Anda tidak berwenang mengedit section ini.');
  }

  const patch: Record<string, unknown> = {};
  if (typeof body.title === 'string') patch.title = body.title.trim();
  if (typeof body.subtitle === 'string') patch.subtitle = body.subtitle.trim();
  if (typeof body.is_visible === 'boolean') patch.is_visible = body.is_visible;
  if (typeof body.sort_order === 'number') patch.sort_order = body.sort_order;
  if (body.draft_payload && typeof body.draft_payload === 'object') {
    const sanitized = { ...(body.draft_payload as Record<string, unknown>) };
    if (typeof sanitized.bodyHtml === 'string') {
      sanitized.bodyHtml = sanitizeServerHtml(sanitized.bodyHtml);
    }
    patch.draft_payload = sanitized;
  }

  const { data: updated, error } = await supabase
    .from('page_sections')
    .update(patch)
    .eq('id', sectionId)
    .select('*, pages(slug)')
    .single();

  if (error || !updated) throw new RepoHttpError(502, 'DB_ERROR', error?.message || 'Gagal menyimpan draft section.');

  await appendAuditToSupabase(
    supabase,
    session,
    'CMS_DRAFT_SAVED',
    'page_sections',
    sectionId,
    campusId,
    `Menyimpan perubahan draft section "${updated.title}" (belum dipublikasikan).`
  );

  const pageObj = updated.pages as { slug?: string } | null;
  return {
    id: String(updated.id),
    page_slug: String(pageObj?.slug || (campusId ? 'campus_home' : 'home')),
    campus_id: campusId,
    section_type: updated.section_type as PageSection['section_type'],
    title: String(updated.title),
    subtitle: String(updated.subtitle || ''),
    draft_payload: (updated.draft_payload as Record<string, unknown>) || {},
    published_payload: (updated.published_payload as Record<string, unknown>) || null,
    is_visible: Boolean(updated.is_visible),
    publication_status: updated.publication_status === 'published' ? 'published' : 'draft',
    sort_order: Number(updated.sort_order || 0),
    updated_at: String(updated.updated_at),
  };
}

export async function publishSectionInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  sectionId: string,
  canEditContentFn: (s: VerifiedAdminSession, campusId: string | null) => boolean
): Promise<PageSection> {
  const { data: existing, error: fErr } = await supabase
    .from('page_sections')
    .select('*')
    .eq('id', sectionId)
    .maybeSingle();

  if (fErr || !existing) throw new RepoHttpError(404, 'NOT_FOUND', 'Section tidak ditemukan.');
  const campusId = existing.campus_id ? String(existing.campus_id) : null;
  if (!canEditContentFn(session, campusId)) {
    throw new RepoHttpError(403, 'FORBIDDEN_CROSS_CAMPUS', 'Anda tidak berwenang memublikasikan section ini.');
  }

  const { count } = await supabase
    .from('content_revisions')
    .select('id', { count: 'exact', head: true })
    .eq('resource_type', 'page_sections')
    .eq('resource_id', sectionId);

  await supabase.from('content_revisions').insert({
    resource_type: 'page_sections',
    resource_id: sectionId,
    campus_id: campusId,
    version_number: (count || 0) + 1,
    snapshot: {
      title: existing.title,
      subtitle: existing.subtitle,
      payload: existing.published_payload || existing.draft_payload,
    },
    change_summary: `Publikasi revisi #${(count || 0) + 1} pada "${existing.title}"`,
    created_by: session.user_id,
  });

  const { data: updated, error } = await supabase
    .from('page_sections')
    .update({
      published_payload: existing.draft_payload || {},
      publication_status: 'published',
    })
    .eq('id', sectionId)
    .select('*, pages(slug)')
    .single();

  if (error || !updated) throw new RepoHttpError(502, 'DB_ERROR', error?.message || 'Gagal memublikasikan section.');

  await appendAuditToSupabase(
    supabase,
    session,
    'CMS_SECTION_PUBLISHED',
    'page_sections',
    sectionId,
    campusId,
    `Memublikasikan section "${updated.title}" ke website publik.`
  );

  const pageObj = updated.pages as { slug?: string } | null;
  return {
    id: String(updated.id),
    page_slug: String(pageObj?.slug || (campusId ? 'campus_home' : 'home')),
    campus_id: campusId,
    section_type: updated.section_type as PageSection['section_type'],
    title: String(updated.title),
    subtitle: String(updated.subtitle || ''),
    draft_payload: (updated.draft_payload as Record<string, unknown>) || {},
    published_payload: (updated.published_payload as Record<string, unknown>) || null,
    is_visible: Boolean(updated.is_visible),
    publication_status: 'published',
    sort_order: Number(updated.sort_order || 0),
    updated_at: String(updated.updated_at),
  };
}

export async function restoreSectionRevisionInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  revisionId: string,
  canEditContentFn: (s: VerifiedAdminSession, campusId: string | null) => boolean
): Promise<PageSection> {
  const { data: rev, error } = await supabase
    .from('content_revisions')
    .select('*')
    .eq('id', revisionId)
    .maybeSingle();

  if (error || !rev) throw new RepoHttpError(404, 'NOT_FOUND', 'Revisi tidak ditemukan.');
  const campusId = rev.campus_id ? String(rev.campus_id) : null;
  if (!canEditContentFn(session, campusId)) {
    throw new RepoHttpError(403, 'FORBIDDEN', 'Anda tidak berwenang memulihkan revisi ini.');
  }

  const snap = (rev.snapshot as { title?: string; subtitle?: string; payload?: Record<string, unknown> }) || {};
  const patch: Record<string, unknown> = {};
  if (snap.title) patch.title = snap.title;
  if (snap.subtitle !== undefined) patch.subtitle = snap.subtitle;
  if (snap.payload) patch.draft_payload = snap.payload;

  const { data: updated, error: uErr } = await supabase
    .from('page_sections')
    .update(patch)
    .eq('id', rev.resource_id)
    .select('*, pages(slug)')
    .single();

  if (uErr || !updated) throw new RepoHttpError(404, 'NOT_FOUND', 'Section target tidak ditemukan.');

  await appendAuditToSupabase(
    supabase,
    session,
    'CMS_REVISION_RESTORED',
    'page_sections',
    String(updated.id),
    campusId,
    `Memulihkan revisi #${rev.version_number} ke draft section "${updated.title}".`
  );

  const pageObj = updated.pages as { slug?: string } | null;
  return {
    id: String(updated.id),
    page_slug: String(pageObj?.slug || (campusId ? 'campus_home' : 'home')),
    campus_id: campusId,
    section_type: updated.section_type as PageSection['section_type'],
    title: String(updated.title),
    subtitle: String(updated.subtitle || ''),
    draft_payload: (updated.draft_payload as Record<string, unknown>) || {},
    published_payload: (updated.published_payload as Record<string, unknown>) || null,
    is_visible: Boolean(updated.is_visible),
    publication_status: updated.publication_status === 'published' ? 'published' : 'draft',
    sort_order: Number(updated.sort_order || 0),
    updated_at: String(updated.updated_at),
  };
}

export async function deleteSectionInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  sectionId: string,
  canEditContentFn: (s: VerifiedAdminSession, campusId: string | null) => boolean
): Promise<void> {
  const { data: existing } = await supabase
    .from('page_sections')
    .select('id, campus_id, title')
    .eq('id', sectionId)
    .maybeSingle();

  if (!existing) throw new RepoHttpError(404, 'NOT_FOUND', 'Section tidak ditemukan.');
  const campusId = existing.campus_id ? String(existing.campus_id) : null;
  if (!canEditContentFn(session, campusId)) {
    throw new RepoHttpError(403, 'FORBIDDEN_CROSS_CAMPUS', 'Tidak diizinkan menghapus section kampus lain.');
  }
  const { error } = await supabase.from('page_sections').delete().eq('id', sectionId);
  if (error) throw new RepoHttpError(502, 'DB_ERROR', error.message);

  await appendAuditToSupabase(
    supabase,
    session,
    'CMS_SECTION_DELETED',
    'page_sections',
    sectionId,
    campusId,
    `Menghapus section "${existing.title}".`
  );
}

// ---- CONTACTS ----
export async function listContactsFromSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  campusFilter: string | null
): Promise<ContactItem[]> {
  let q = supabase.from('contacts').select('*').order('sort_order', { ascending: true });
  if (campusFilter) {
    q = q.eq('campus_id', campusFilter);
  } else if (!session.is_super_admin) {
    if (session.allowed_campus_ids.length === 0) return [];
    q = q.in('campus_id', session.allowed_campus_ids);
  }
  const { data, error } = await q;
  if (error) throw new RepoHttpError(502, 'DB_ERROR', error.message);
  return (data || []) as ContactItem[];
}

export async function createContactInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  payload: {
    campus_id: string;
    education_unit_id?: string | null;
    display_name: string;
    phone_number: string;
    position: string;
    service_hours: string;
    default_message?: string | null;
    is_primary: boolean;
    is_active: boolean;
  }
): Promise<ContactItem> {
  const waNormalized = normalizeWhatsappNumber(payload.phone_number);
  if (!waNormalized) {
    throw new RepoHttpError(400, 'INVALID_WHATSAPP', 'Format nomor WhatsApp tidak valid. Gunakan format Indonesia (08xx atau 628xx).');
  }
  const { count } = await supabase
    .from('contacts')
    .select('id', { count: 'exact', head: true })
    .eq('campus_id', payload.campus_id);

  const { data, error } = await supabase
    .from('contacts')
    .insert({
      campus_id: payload.campus_id,
      education_unit_id: payload.education_unit_id || null,
      display_name: payload.display_name.trim(),
      phone_number: payload.phone_number.trim(),
      whatsapp_number: waNormalized,
      position: payload.position.trim(),
      service_hours: payload.service_hours.trim(),
      default_message: payload.default_message?.trim() || null,
      is_primary: payload.is_primary,
      is_active: payload.is_active,
      sort_order: (count || 0) + 1,
    })
    .select('*')
    .single();

  if (error || !data) throw new RepoHttpError(502, 'DB_ERROR', error?.message || 'Gagal menambah kontak.');

  await appendAuditToSupabase(
    supabase,
    session,
    'CONTACT_CREATED',
    'contacts',
    String(data.id),
    payload.campus_id,
    `Menambahkan kontak ${data.display_name} (${data.phone_number}).`
  );
  return data as ContactItem;
}

export async function updateContactInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  contactId: string,
  body: Record<string, unknown>,
  canManageCampusFn: (s: VerifiedAdminSession, campusId: string | null) => boolean
): Promise<ContactItem> {
  const { data: existing } = await supabase.from('contacts').select('*').eq('id', contactId).maybeSingle();
  if (!existing) throw new RepoHttpError(404, 'NOT_FOUND', 'Kontak tidak ditemukan.');
  if (!canManageCampusFn(session, String(existing.campus_id))) {
    throw new RepoHttpError(403, 'FORBIDDEN_CROSS_CAMPUS', 'Anda tidak dapat mengubah kontak milik kampus lain.');
  }
  if (body.campus_id && body.campus_id !== existing.campus_id) {
    throw new RepoHttpError(403, 'FORBIDDEN_TRANSFER', 'Pemindahan kontak ke kampus lain ditolak.');
  }

  const patch: Record<string, unknown> = {};
  if (typeof body.phone_number === 'string') {
    const normalized = normalizeWhatsappNumber(body.phone_number);
    if (!normalized) throw new RepoHttpError(400, 'INVALID_WHATSAPP', 'Nomor WhatsApp tidak valid.');
    patch.phone_number = body.phone_number.trim();
    patch.whatsapp_number = normalized;
  }
  if (typeof body.display_name === 'string') patch.display_name = body.display_name.trim();
  if (typeof body.position === 'string') patch.position = body.position.trim();
  if (typeof body.service_hours === 'string') patch.service_hours = body.service_hours.trim();
  if (body.default_message !== undefined) patch.default_message = body.default_message;
  if (typeof body.is_primary === 'boolean') patch.is_primary = body.is_primary;
  if (typeof body.is_active === 'boolean') patch.is_active = body.is_active;

  const { data: updated, error } = await supabase
    .from('contacts')
    .update(patch)
    .eq('id', contactId)
    .select('*')
    .single();
  if (error || !updated) throw new RepoHttpError(502, 'DB_ERROR', error?.message || 'Gagal memperbarui kontak.');

  await appendAuditToSupabase(
    supabase,
    session,
    'CONTACT_UPDATED',
    'contacts',
    contactId,
    String(existing.campus_id),
    `Memperbarui kontak ${updated.display_name} (aktif: ${updated.is_active}).`
  );
  return updated as ContactItem;
}

export async function deleteContactInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  contactId: string,
  canManageCampusFn: (s: VerifiedAdminSession, campusId: string | null) => boolean
): Promise<void> {
  const { data: existing } = await supabase.from('contacts').select('id, campus_id, display_name').eq('id', contactId).maybeSingle();
  if (!existing) throw new RepoHttpError(404, 'NOT_FOUND', 'Kontak tidak ditemukan.');
  if (!canManageCampusFn(session, String(existing.campus_id))) {
    throw new RepoHttpError(403, 'FORBIDDEN_CROSS_CAMPUS', 'Anda tidak berwenang menghapus kontak kampus lain.');
  }
  const { error } = await supabase.from('contacts').delete().eq('id', contactId);
  if (error) throw new RepoHttpError(502, 'DB_ERROR', error.message);

  await appendAuditToSupabase(
    supabase,
    session,
    'CONTACT_DELETED',
    'contacts',
    contactId,
    String(existing.campus_id),
    `Menghapus kontak ${existing.display_name}.`
  );
}

// ---- SOCIAL ACCOUNTS & POSTS ----
export async function listSocialFromSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  campusFilter: string | null
) {
  const [{ data: accRows, error: aErr }, { data: postRows, error: pErr }] = await Promise.all([
    supabase.from('social_accounts').select('*').is('archived_at', null).order('sort_order', { ascending: true }),
    supabase
      .from('social_posts')
      .select('*, social_categories(name)')
      .order('created_at', { ascending: false }),
  ]);
  if (aErr) throw new RepoHttpError(502, 'DB_ERROR', aErr.message);
  if (pErr) throw new RepoHttpError(502, 'DB_ERROR', pErr.message);

  const accounts: SocialAccount[] = ((accRows || []) as Array<Record<string, unknown>>)
    .filter((sa) =>
      campusFilter
        ? sa.campus_id === campusFilter || (session.is_super_admin && sa.campus_id === null)
        : session.is_super_admin || (sa.campus_id && session.allowed_campus_ids.includes(String(sa.campus_id)))
    )
    .map((sa) => ({
      id: String(sa.id),
      campus_id: sa.campus_id ? String(sa.campus_id) : null,
      education_unit_id: sa.education_unit_id ? String(sa.education_unit_id) : null,
      platform: (sa.platform as SocialAccount['platform']) || 'instagram',
      handle: String(sa.handle),
      display_label: String(sa.display_label),
      profile_url: String(sa.profile_url),
      ownership_verified: Boolean(sa.ownership_verified),
      is_active: Boolean(sa.is_active),
      sort_order: Number(sa.sort_order || 0),
      sync_configured: false,
    }));

  const posts: SocialPost[] = ((postRows || []) as Array<Record<string, unknown>>)
    .filter((sp) =>
      campusFilter
        ? sp.campus_id === campusFilter
        : session.is_super_admin || (sp.campus_id && session.allowed_campus_ids.includes(String(sp.campus_id)))
    )
    .map((sp) => {
      const catObj = sp.social_categories as { name?: string } | null;
      return {
        id: String(sp.id),
        social_account_id: sp.social_account_id ? String(sp.social_account_id) : null,
        campus_id: sp.campus_id ? String(sp.campus_id) : null,
        education_unit_id: sp.education_unit_id ? String(sp.education_unit_id) : null,
        category: String(catObj?.name || 'Kegiatan Kampus'),
        platform: (sp.platform as SocialPost['platform']) || 'instagram',
        post_url: String(sp.post_url),
        title: String(sp.title),
        description: String(sp.description || ''),
        thumbnail_url: sp.thumbnail_url ? String(sp.thumbnail_url) : null,
        media_type: (sp.media_type as SocialPost['media_type']) || 'photo',
        year: Number(sp.year || new Date().getFullYear()),
        is_featured: Boolean(sp.is_featured),
        publication_status: sp.publication_status === 'published' ? 'published' : 'draft',
        sort_order: Number(sp.sort_order || 0),
        created_at: String(sp.created_at),
      };
    });

  return { accounts, posts };
}

export async function createSocialAccountInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  body: Record<string, unknown>
): Promise<SocialAccount> {
  const campusId = body.campus_id ? String(body.campus_id) : null;
  const profileUrl = String(body.profile_url || '').trim();
  if (!isAllowedSocialUrl(profileUrl)) {
    throw new RepoHttpError(
      400,
      'INVALID_SOCIAL_URL',
      'URL akun harus menggunakan HTTPS dari domain resmi (Instagram, Facebook, YouTube, atau TikTok).'
    );
  }
  const { count } = await supabase.from('social_accounts').select('id', { count: 'exact', head: true });
  const { data, error } = await supabase
    .from('social_accounts')
    .insert({
      campus_id: campusId,
      education_unit_id: body.education_unit_id || null,
      platform: body.platform || 'instagram',
      handle: String(body.handle || '').trim(),
      display_label: String(body.display_label || '').trim(),
      profile_url: profileUrl,
      ownership_verified: Boolean(body.ownership_verified && session.is_super_admin),
      is_active: true,
      sort_order: (count || 0) + 1,
    })
    .select('*')
    .single();

  if (error || !data) throw new RepoHttpError(502, 'DB_ERROR', error?.message || 'Gagal menambah akun media sosial.');

  await appendAuditToSupabase(
    supabase,
    session,
    'SOCIAL_ACCOUNT_ADDED',
    'social_accounts',
    String(data.id),
    campusId,
    `Menambahkan akun media sosial ${data.handle}.`
  );
  return { ...(data as unknown as SocialAccount), sync_configured: false };
}

export async function updateSocialAccountInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  accountId: string,
  body: Record<string, unknown>,
  canEditContentFn: (s: VerifiedAdminSession, campusId: string | null) => boolean
): Promise<SocialAccount> {
  const { data: acc } = await supabase.from('social_accounts').select('*').eq('id', accountId).maybeSingle();
  if (!acc) throw new RepoHttpError(404, 'NOT_FOUND', 'Akun media sosial tidak ditemukan.');
  const campusId = acc.campus_id ? String(acc.campus_id) : null;
  if (!canEditContentFn(session, campusId)) {
    throw new RepoHttpError(403, 'FORBIDDEN_CROSS_CAMPUS', 'Tidak berwenang mengubah akun media sosial ini.');
  }

  const patch: Record<string, unknown> = {};
  if (session.is_super_admin && body.campus_id !== undefined) patch.campus_id = body.campus_id || null;
  if (session.is_super_admin && typeof body.ownership_verified === 'boolean') patch.ownership_verified = body.ownership_verified;
  if (typeof body.is_active === 'boolean') patch.is_active = body.is_active;
  if (typeof body.display_label === 'string') patch.display_label = body.display_label.trim();

  const { data: updated, error } = await supabase
    .from('social_accounts')
    .update(patch)
    .eq('id', accountId)
    .select('*')
    .single();
  if (error || !updated) throw new RepoHttpError(502, 'DB_ERROR', error?.message || 'Gagal memperbarui akun media sosial.');

  await appendAuditToSupabase(
    supabase,
    session,
    'SOCIAL_ACCOUNT_UPDATED',
    'social_accounts',
    accountId,
    updated.campus_id ? String(updated.campus_id) : null,
    `Memperbarui akun media sosial ${updated.handle}.`
  );
  return { ...(updated as unknown as SocialAccount), sync_configured: false };
}

export async function createSocialPostInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  body: Record<string, unknown>
): Promise<SocialPost> {
  const campusId = body.campus_id ? String(body.campus_id) : null;
  const postUrl = String(body.post_url || '').trim();
  if (!isAllowedSocialUrl(postUrl)) {
    throw new RepoHttpError(
      400,
      'INVALID_SOCIAL_URL',
      'Tautan postingan ditolak. Hanya tautan HTTPS resmi Instagram, Facebook, YouTube, atau TikTok yang diizinkan.'
    );
  }

  const categoryName = String(body.category || 'Kegiatan Kampus').trim();
  const catSlug = normalizeSlug(categoryName) || 'kegiatan-kampus';
  let categoryId: string | null = null;
  const { data: existingCat } = await supabase.from('social_categories').select('id').eq('slug', catSlug).maybeSingle();
  if (existingCat?.id) {
    categoryId = String(existingCat.id);
  } else {
    const { data: newCat } = await supabase
      .from('social_categories')
      .insert({ slug: catSlug, name: categoryName })
      .select('id')
      .maybeSingle();
    categoryId = newCat?.id ? String(newCat.id) : null;
  }

  const { count } = await supabase.from('social_posts').select('id', { count: 'exact', head: true });
  const pubStatus = body.publication_status === 'published' ? 'published' : 'draft';

  const { data, error } = await supabase
    .from('social_posts')
    .insert({
      social_account_id: body.social_account_id || null,
      campus_id: campusId,
      education_unit_id: body.education_unit_id || null,
      category_id: categoryId,
      platform: body.platform || 'instagram',
      post_url: postUrl,
      title: String(body.title || '').trim(),
      description: String(body.description || '').trim(),
      thumbnail_url: typeof body.thumbnail_url === 'string' && body.thumbnail_url.trim() ? body.thumbnail_url.trim() : null,
      media_type: body.media_type || 'photo',
      year: Number(body.year) || new Date().getFullYear(),
      is_featured: Boolean(body.is_featured),
      publication_status: pubStatus,
      sort_order: (count || 0) + 1,
      created_by: session.user_id,
    })
    .select('*')
    .single();

  if (error || !data) throw new RepoHttpError(502, 'DB_ERROR', error?.message || 'Gagal menambah postingan sosial.');

  await appendAuditToSupabase(
    supabase,
    session,
    'SOCIAL_POST_CREATED',
    'social_posts',
    String(data.id),
    campusId,
    `Menambahkan postingan sosial "${data.title}" (${pubStatus}).`
  );

  return {
    id: String(data.id),
    social_account_id: data.social_account_id ? String(data.social_account_id) : null,
    campus_id: campusId,
    education_unit_id: data.education_unit_id ? String(data.education_unit_id) : null,
    category: categoryName,
    platform: data.platform as SocialPost['platform'],
    post_url: String(data.post_url),
    title: String(data.title),
    description: String(data.description || ''),
    thumbnail_url: data.thumbnail_url ? String(data.thumbnail_url) : null,
    media_type: data.media_type as SocialPost['media_type'],
    year: Number(data.year),
    is_featured: Boolean(data.is_featured),
    publication_status: pubStatus,
    sort_order: Number(data.sort_order || 0),
    created_at: String(data.created_at),
  };
}

// ---- DIGITAL BROCHURE CENTER ----
export async function listBrochuresFromSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  campusFilter: string | null
): Promise<BrochureItem[]> {
  let q = supabase.from('brochures').select('*').is('archived_at', null).order('created_at', { ascending: false });
  if (campusFilter) {
    q = q.eq('campus_id', campusFilter);
  } else if (!session.is_super_admin) {
    if (session.allowed_campus_ids.length === 0) return [];
    q = q.in('campus_id', session.allowed_campus_ids);
  }
  const { data, error } = await q;
  if (error) throw new RepoHttpError(502, 'DB_ERROR', error.message);
  return ((data || []) as Array<Record<string, unknown>>).map((b) => ({
    id: String(b.id),
    campus_id: String(b.campus_id),
    education_unit_id: b.education_unit_id ? String(b.education_unit_id) : null,
    academic_year_label: String(b.academic_year_label || '2027/2028'),
    title: String(b.title),
    description: String(b.description || ''),
    file_url: b.file_url ? String(b.file_url) : null,
    cover_image_url: b.cover_image_url ? String(b.cover_image_url) : null,
    is_active: Boolean(b.is_active),
    publication_status: b.publication_status === 'published' ? 'published' : 'draft',
  }));
}

export async function createBrochureInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  payload: {
    campus_id: string;
    education_unit_id?: string | null;
    academic_year_label: string;
    title: string;
    description?: string;
    file_url?: string | null;
    cover_image_url?: string | null;
    publication_status: 'draft' | 'published';
  }
): Promise<BrochureItem> {
  if (payload.file_url && !isSafeAssetOrHttpUrl(payload.file_url)) {
    throw new RepoHttpError(400, 'INVALID_URL', 'URL file brosur tidak valid.');
  }
  if (payload.cover_image_url && !isSafeAssetOrHttpUrl(payload.cover_image_url)) {
    throw new RepoHttpError(400, 'INVALID_URL', 'URL gambar sampul brosur tidak valid.');
  }

  const { data, error } = await supabase
    .from('brochures')
    .insert({
      campus_id: payload.campus_id,
      education_unit_id: payload.education_unit_id || null,
      academic_year_label: payload.academic_year_label.trim(),
      title: payload.title.trim(),
      description: (payload.description || '').trim(),
      file_url: payload.file_url?.trim() || null,
      cover_image_url: payload.cover_image_url?.trim() || payload.file_url?.trim() || null,
      is_active: true,
      publication_status: payload.publication_status,
    })
    .select('*')
    .single();

  if (error || !data) throw new RepoHttpError(502, 'DB_ERROR', error?.message || 'Gagal menambah brosur digital.');

  await appendAuditToSupabase(
    supabase,
    session,
    'BROCHURE_CREATED',
    'brochures',
    String(data.id),
    payload.campus_id,
    `Menambahkan brosur digital "${data.title}" (${data.publication_status}).`
  );

  return {
    id: String(data.id),
    campus_id: String(data.campus_id),
    education_unit_id: data.education_unit_id ? String(data.education_unit_id) : null,
    academic_year_label: String(data.academic_year_label),
    title: String(data.title),
    description: String(data.description || ''),
    file_url: data.file_url ? String(data.file_url) : null,
    cover_image_url: data.cover_image_url ? String(data.cover_image_url) : null,
    is_active: Boolean(data.is_active),
    publication_status: data.publication_status === 'published' ? 'published' : 'draft',
  };
}

export async function updateBrochureInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  brochureId: string,
  body: Record<string, unknown>,
  canEditContentFn: (s: VerifiedAdminSession, campusId: string | null) => boolean
): Promise<BrochureItem> {
  const { data: existing } = await supabase.from('brochures').select('*').eq('id', brochureId).maybeSingle();
  if (!existing) throw new RepoHttpError(404, 'NOT_FOUND', 'Brosur tidak ditemukan.');
  if (!canEditContentFn(session, String(existing.campus_id))) {
    throw new RepoHttpError(403, 'FORBIDDEN_CROSS_CAMPUS', 'Anda tidak berwenang mengubah brosur kampus lain.');
  }

  const patch: Record<string, unknown> = {};
  if (typeof body.title === 'string') patch.title = body.title.trim();
  if (typeof body.description === 'string') patch.description = body.description.trim();
  if (typeof body.academic_year_label === 'string') patch.academic_year_label = body.academic_year_label.trim();
  if (body.file_url !== undefined) {
    const val = body.file_url ? String(body.file_url).trim() : null;
    if (val && !isSafeAssetOrHttpUrl(val)) throw new RepoHttpError(400, 'INVALID_URL', 'URL file brosur tidak valid.');
    patch.file_url = val;
  }
  if (body.cover_image_url !== undefined) {
    const val = body.cover_image_url ? String(body.cover_image_url).trim() : null;
    if (val && !isSafeAssetOrHttpUrl(val)) throw new RepoHttpError(400, 'INVALID_URL', 'URL sampul brosur tidak valid.');
    patch.cover_image_url = val;
  }
  if (typeof body.is_active === 'boolean') patch.is_active = body.is_active;
  if (body.publication_status === 'draft' || body.publication_status === 'published') {
    patch.publication_status = body.publication_status;
  }

  const { data: updated, error } = await supabase
    .from('brochures')
    .update(patch)
    .eq('id', brochureId)
    .select('*')
    .single();

  if (error || !updated) throw new RepoHttpError(502, 'DB_ERROR', error?.message || 'Gagal memperbarui brosur.');

  await appendAuditToSupabase(
    supabase,
    session,
    'BROCHURE_UPDATED',
    'brochures',
    brochureId,
    String(existing.campus_id),
    `Memperbarui brosur "${updated.title}" (${updated.publication_status}).`
  );

  return {
    id: String(updated.id),
    campus_id: String(updated.campus_id),
    education_unit_id: updated.education_unit_id ? String(updated.education_unit_id) : null,
    academic_year_label: String(updated.academic_year_label),
    title: String(updated.title),
    description: String(updated.description || ''),
    file_url: updated.file_url ? String(updated.file_url) : null,
    cover_image_url: updated.cover_image_url ? String(updated.cover_image_url) : null,
    is_active: Boolean(updated.is_active),
    publication_status: updated.publication_status === 'published' ? 'published' : 'draft',
  };
}

export async function deleteBrochureInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  brochureId: string,
  canEditContentFn: (s: VerifiedAdminSession, campusId: string | null) => boolean
): Promise<void> {
  const { data: existing } = await supabase.from('brochures').select('id, campus_id, title').eq('id', brochureId).maybeSingle();
  if (!existing) throw new RepoHttpError(404, 'NOT_FOUND', 'Brosur tidak ditemukan.');
  if (!canEditContentFn(session, String(existing.campus_id))) {
    throw new RepoHttpError(403, 'FORBIDDEN_CROSS_CAMPUS', 'Anda tidak berwenang menghapus brosur kampus lain.');
  }
  const { error } = await supabase.from('brochures').delete().eq('id', brochureId);
  if (error) throw new RepoHttpError(502, 'DB_ERROR', error.message);

  await appendAuditToSupabase(
    supabase,
    session,
    'BROCHURE_DELETED',
    'brochures',
    brochureId,
    String(existing.campus_id),
    `Menghapus brosur "${existing.title}".`
  );
}

// ---- ARTICLES ----
export async function listArticlesFromSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  campusFilter: string | null
): Promise<ArticleItem[]> {
  const { data, error } = await supabase
    .from('articles')
    .select('*, categories(name)')
    .order('created_at', { ascending: false });
  if (error) throw new RepoHttpError(502, 'DB_ERROR', error.message);

  return ((data || []) as Array<Record<string, unknown>>)
    .filter((a) =>
      campusFilter
        ? a.campus_id === campusFilter
        : session.is_super_admin || (a.campus_id && session.allowed_campus_ids.includes(String(a.campus_id)))
    )
    .map((a) => {
      const catObj = a.categories as { name?: string } | null;
      return {
        id: String(a.id),
        campus_id: a.campus_id ? String(a.campus_id) : null,
        education_unit_id: a.education_unit_id ? String(a.education_unit_id) : null,
        category: String(catObj?.name || 'Berita Sekolah'),
        title: String(a.title),
        slug: String(a.slug),
        excerpt: String(a.excerpt || ''),
        content_html: String(a.content_html || ''),
        featured_image_url: a.featured_image_url ? String(a.featured_image_url) : null,
        author_name: String(a.author_name || 'Redaksi SQPS'),
        tags: Array.isArray(a.tags) ? a.tags.map(String) : [],
        seo_title: String(a.seo_title || a.title),
        meta_description: String(a.meta_description || a.excerpt || a.title),
        is_featured: Boolean(a.is_featured),
        publication_status: a.publication_status === 'published' ? 'published' : 'draft',
        published_at: a.published_at ? String(a.published_at) : null,
        created_at: String(a.created_at),
      };
    });
}

export async function createArticleInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  body: Record<string, unknown>
): Promise<ArticleItem> {
  const campusId = body.campus_id ? String(body.campus_id) : null;
  const title = String(body.title || '').trim();
  if (title.length < 5) throw new RepoHttpError(400, 'VALIDATION_ERROR', 'Judul berita minimal 5 karakter.');

  const catName = String(body.category || 'Berita Sekolah').trim();
  const catSlug = normalizeSlug(catName) || 'berita-sekolah';
  let categoryId: string | null = null;
  const { data: existingCat } = await supabase.from('categories').select('id').eq('slug', catSlug).maybeSingle();
  if (existingCat?.id) {
    categoryId = String(existingCat.id);
  } else {
    const { data: newCat } = await supabase
      .from('categories')
      .insert({ slug: catSlug, name: catName, scope: 'article' })
      .select('id')
      .maybeSingle();
    categoryId = newCat?.id ? String(newCat.id) : null;
  }

  const nowIso = new Date().toISOString();
  const pubStatus = body.publication_status === 'published' ? 'published' : 'draft';

  const { data, error } = await supabase
    .from('articles')
    .insert({
      campus_id: campusId,
      education_unit_id: body.education_unit_id || null,
      category_id: categoryId,
      title,
      slug: `${normalizeSlug(title)}-${Date.now().toString().slice(-4)}`,
      excerpt: String(body.excerpt || '').trim(),
      content_html: sanitizeServerHtml(String(body.content_html || '<p></p>')),
      featured_image_url: body.featured_image_url ? String(body.featured_image_url) : null,
      author_name: session.full_name,
      tags: Array.isArray(body.tags) ? body.tags.map(String) : [],
      seo_title: String(body.seo_title || title).trim(),
      meta_description: String(body.meta_description || body.excerpt || title).trim(),
      is_featured: Boolean(body.is_featured),
      publication_status: pubStatus,
      published_at: pubStatus === 'published' ? nowIso : null,
      created_by: session.user_id,
    })
    .select('*')
    .single();

  if (error || !data) throw new RepoHttpError(502, 'DB_ERROR', error?.message || 'Gagal menyimpan berita.');

  await appendAuditToSupabase(
    supabase,
    session,
    'ARTICLE_CREATED',
    'articles',
    String(data.id),
    campusId,
    `Membuat berita "${data.title}" (${pubStatus}).`
  );

  return {
    id: String(data.id),
    campus_id: campusId,
    education_unit_id: data.education_unit_id ? String(data.education_unit_id) : null,
    category: catName,
    title: String(data.title),
    slug: String(data.slug),
    excerpt: String(data.excerpt || ''),
    content_html: String(data.content_html || ''),
    featured_image_url: data.featured_image_url ? String(data.featured_image_url) : null,
    author_name: String(data.author_name || session.full_name),
    tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
    seo_title: String(data.seo_title || title),
    meta_description: String(data.meta_description || ''),
    is_featured: Boolean(data.is_featured),
    publication_status: pubStatus,
    published_at: data.published_at ? String(data.published_at) : null,
    created_at: String(data.created_at),
  };
}

export async function updateArticleInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  articleId: string,
  body: Record<string, unknown>,
  canEditContentFn: (s: VerifiedAdminSession, campusId: string | null) => boolean
): Promise<ArticleItem> {
  const { data: art } = await supabase.from('articles').select('*').eq('id', articleId).maybeSingle();
  if (!art) throw new RepoHttpError(404, 'NOT_FOUND', 'Berita tidak ditemukan.');
  const campusId = art.campus_id ? String(art.campus_id) : null;
  if (!canEditContentFn(session, campusId)) {
    throw new RepoHttpError(403, 'FORBIDDEN_CROSS_CAMPUS', 'Anda tidak berwenang mengubah berita kampus lain.');
  }

  const patch: Record<string, unknown> = {};
  if (typeof body.title === 'string') patch.title = body.title.trim();
  if (typeof body.excerpt === 'string') patch.excerpt = body.excerpt.trim();
  if (typeof body.content_html === 'string') patch.content_html = sanitizeServerHtml(body.content_html);
  if (body.publication_status === 'published' || body.publication_status === 'draft') {
    patch.publication_status = body.publication_status;
    if (body.publication_status === 'published' && !art.published_at) {
      patch.published_at = new Date().toISOString();
    }
  }

  const { data: updated, error } = await supabase
    .from('articles')
    .update(patch)
    .eq('id', articleId)
    .select('*, categories(name)')
    .single();
  if (error || !updated) throw new RepoHttpError(502, 'DB_ERROR', error?.message || 'Gagal memperbarui berita.');

  await appendAuditToSupabase(
    supabase,
    session,
    'ARTICLE_UPDATED',
    'articles',
    articleId,
    campusId,
    `Memperbarui berita "${updated.title}" (${updated.publication_status}).`
  );

  const catObj = updated.categories as { name?: string } | null;
  return {
    id: String(updated.id),
    campus_id: campusId,
    education_unit_id: updated.education_unit_id ? String(updated.education_unit_id) : null,
    category: String(catObj?.name || 'Berita Sekolah'),
    title: String(updated.title),
    slug: String(updated.slug),
    excerpt: String(updated.excerpt || ''),
    content_html: String(updated.content_html || ''),
    featured_image_url: updated.featured_image_url ? String(updated.featured_image_url) : null,
    author_name: String(updated.author_name || 'Redaksi SQPS'),
    tags: Array.isArray(updated.tags) ? updated.tags.map(String) : [],
    seo_title: String(updated.seo_title || updated.title),
    meta_description: String(updated.meta_description || ''),
    is_featured: Boolean(updated.is_featured),
    publication_status: updated.publication_status === 'published' ? 'published' : 'draft',
    published_at: updated.published_at ? String(updated.published_at) : null,
    created_at: String(updated.created_at),
  };
}

// ---- MEDIA ASSETS ----
export async function listMediaFromSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  campusFilter: string | null
): Promise<MediaAsset[]> {
  const { data, error } = await supabase.from('media_assets').select('*').order('created_at', { ascending: false });
  if (error) throw new RepoHttpError(502, 'DB_ERROR', error.message);

  return ((data || []) as Array<Record<string, unknown>>)
    .filter((m) =>
      campusFilter
        ? m.campus_id === campusFilter || (session.is_super_admin && m.campus_id === null)
        : session.is_super_admin || (m.campus_id && session.allowed_campus_ids.includes(String(m.campus_id)))
    )
    .map((m) => {
      const bucket = m.storage_bucket === 'sqps-public-media' ? 'sqps-public-media' : 'sqps-private-media';
      let publicUrl: string | null = m.thumbnail_url ? String(m.thumbnail_url) : null;
      if (!publicUrl && bucket === 'sqps-public-media' && m.storage_path) {
        const { data: pubData } = supabase.storage.from(bucket).getPublicUrl(String(m.storage_path));
        publicUrl = pubData.publicUrl;
      }
      return {
        id: String(m.id),
        campus_id: m.campus_id ? String(m.campus_id) : null,
        education_unit_id: m.education_unit_id ? String(m.education_unit_id) : null,
        title: String(m.title),
        description: String(m.description || ''),
        alt_text: String(m.alt_text || m.title),
        category: String(m.category || 'Dokumentasi'),
        media_type: (m.media_type as MediaAsset['media_type']) || 'image',
        storage_bucket: bucket,
        storage_path: String(m.storage_path || ''),
        preview_url: publicUrl,
        external_url: m.external_url ? String(m.external_url) : null,
        child_consent_verified: Boolean(m.child_consent_verified),
        publication_status: m.publication_status === 'published' ? 'published' : 'draft',
        sort_order: Number(m.sort_order || 0),
        created_at: String(m.created_at),
      };
    });
}

export async function createMediaWithSignedUploadInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  body: Record<string, unknown>
) {
  const campusId = body.campus_id ? String(body.campus_id) : null;
  const fileName = String(body.file_name || 'upload.jpg').replace(/[^a-zA-Z0-9._-]/g, '_');
  const mimeType = String(body.mime_type || '');
  const fileSizeBytes = Number(body.file_size_bytes || 0);
  const check = validateUploadMetadata(mimeType, fileSizeBytes);
  if (!check.valid) throw new RepoHttpError(400, 'INVALID_FILE', check.reason || 'File tidak valid.');

  const publicationStatus = body.publication_status === 'published' ? 'published' : 'draft';
  const targetBucket =
    publicationStatus === 'published' && body.child_consent_verified === true
      ? 'sqps-public-media'
      : 'sqps-private-media';

  let campusSlug = 'central';
  if (campusId) {
    const { data: c } = await supabase.from('campuses').select('slug').eq('id', campusId).maybeSingle();
    if (c?.slug) campusSlug = String(c.slug);
  }
  const storagePath = `${campusSlug}/${Date.now()}-${fileName}`;

  const { data: signedData, error: storageErr } = await supabase.storage
    .from(targetBucket)
    .createSignedUploadUrl(storagePath);

  if (storageErr || !signedData) {
    throw new RepoHttpError(
      502,
      'STORAGE_ERROR',
      `Gagal membuat signed upload URL Supabase Storage (${targetBucket}): ${storageErr?.message || 'Pastikan bucket sudah dibuat.'}`
    );
  }

  let publicPreviewUrl: string | null = null;
  if (targetBucket === 'sqps-public-media') {
    const { data: pub } = supabase.storage.from(targetBucket).getPublicUrl(storagePath);
    publicPreviewUrl = pub.publicUrl;
  }

  const { data: inserted, error: dbErr } = await supabase
    .from('media_assets')
    .insert({
      campus_id: campusId,
      education_unit_id: body.education_unit_id || null,
      title: String(body.title || fileName).trim(),
      description: String(body.description || '').trim(),
      alt_text: String(body.alt_text || body.title || fileName).trim(),
      category: String(body.category || 'Dokumentasi').trim(),
      media_type: mimeType === 'application/pdf' ? 'pdf' : mimeType.startsWith('video/') ? 'video' : 'image',
      storage_bucket: targetBucket,
      storage_path: storagePath,
      thumbnail_url: publicPreviewUrl,
      mime_type: mimeType,
      file_size_bytes: fileSizeBytes,
      child_consent_verified: Boolean(body.child_consent_verified),
      publication_status: publicationStatus,
      uploaded_by: session.user_id,
    })
    .select('*')
    .single();

  if (dbErr || !inserted) {
    throw new RepoHttpError(502, 'DB_ERROR', `Gagal mencatat metadata media: ${dbErr?.message || 'unknown'}`);
  }

  await appendAuditToSupabase(
    supabase,
    session,
    'MEDIA_UPLOADED',
    'media_assets',
    String(inserted.id),
    campusId,
    `Mengunggah media "${inserted.title}" ke bucket ${targetBucket}.`
  );

  const asset: MediaAsset = {
    id: String(inserted.id),
    campus_id: campusId,
    education_unit_id: inserted.education_unit_id ? String(inserted.education_unit_id) : null,
    title: String(inserted.title),
    description: String(inserted.description || ''),
    alt_text: String(inserted.alt_text || inserted.title),
    category: String(inserted.category || 'Dokumentasi'),
    media_type: inserted.media_type as MediaAsset['media_type'],
    storage_bucket: targetBucket,
    storage_path: storagePath,
    preview_url: publicPreviewUrl,
    external_url: null,
    child_consent_verified: Boolean(inserted.child_consent_verified),
    publication_status: publicationStatus,
    sort_order: Number(inserted.sort_order || 0),
    created_at: String(inserted.created_at),
  };

  return {
    asset,
    signed_upload_url: signedData.signedUrl,
    public_url: publicPreviewUrl,
  };
}

export async function getSignedMediaReadUrlFromSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  assetId: string,
  canManageCampusFn: (s: VerifiedAdminSession, campusId: string | null) => boolean
) {
  const { data: asset } = await supabase.from('media_assets').select('*').eq('id', assetId).maybeSingle();
  if (!asset) throw new RepoHttpError(404, 'NOT_FOUND', 'Aset media tidak ditemukan.');
  if (!canManageCampusFn(session, asset.campus_id ? String(asset.campus_id) : null)) {
    throw new RepoHttpError(403, 'FORBIDDEN_CROSS_CAMPUS', 'Signed URL ditolak: aset milik kampus lain.');
  }
  const { data, error } = await supabase.storage
    .from(String(asset.storage_bucket))
    .createSignedUrl(String(asset.storage_path), 300);
  if (error || !data) {
    throw new RepoHttpError(502, 'STORAGE_ERROR', `Gagal membuat signed read URL: ${error?.message || 'unknown'}`);
  }
  return { signed_url: data.signedUrl, expires_in_seconds: 300 };
}

// ---- PROGRAMS ----
export async function listProgramsFromSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession
): Promise<ProgramItem[]> {
  const { data, error } = await supabase.from('programs').select('*').order('sort_order', { ascending: true });
  if (error) throw new RepoHttpError(502, 'DB_ERROR', error.message);

  return ((data || []) as Array<Record<string, unknown>>)
    .filter((p) => session.is_super_admin || p.campus_id === null || session.allowed_campus_ids.includes(String(p.campus_id)))
    .map((p) => ({
      id: String(p.id),
      campus_id: p.campus_id ? String(p.campus_id) : null,
      education_unit_id: p.education_unit_id ? String(p.education_unit_id) : null,
      category_code: String(p.category_code || '00'),
      title: String(p.title),
      summary: String(p.summary || ''),
      details: String(p.details || p.summary || ''),
      is_featured: Boolean(p.is_featured),
      publication_status: p.publication_status === 'published' ? 'published' : 'draft',
      sort_order: Number(p.sort_order || 0),
    }));
}

export async function updateProgramInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  programId: string,
  body: Record<string, unknown>,
  canEditContentFn: (s: VerifiedAdminSession, campusId: string | null) => boolean
): Promise<ProgramItem> {
  const { data: prog } = await supabase.from('programs').select('*').eq('id', programId).maybeSingle();
  if (!prog) throw new RepoHttpError(404, 'NOT_FOUND', 'Program pendidikan tidak ditemukan.');
  const campusId = prog.campus_id ? String(prog.campus_id) : null;
  if (!canEditContentFn(session, campusId)) {
    throw new RepoHttpError(403, 'FORBIDDEN', 'Tidak berwenang mengubah program ini.');
  }

  const patch: Record<string, unknown> = {};
  if (body.publication_status === 'draft' || body.publication_status === 'published') {
    patch.publication_status = body.publication_status;
  }
  if (typeof body.summary === 'string') patch.summary = body.summary.trim();
  if (typeof body.title === 'string') patch.title = body.title.trim();

  const { data: updated, error } = await supabase
    .from('programs')
    .update(patch)
    .eq('id', programId)
    .select('*')
    .single();
  if (error || !updated) throw new RepoHttpError(502, 'DB_ERROR', error?.message || 'Gagal memperbarui program.');

  await appendAuditToSupabase(
    supabase,
    session,
    'PROGRAM_UPDATED',
    'programs',
    programId,
    campusId,
    `Mengubah status program "${updated.title}" menjadi ${updated.publication_status}.`
  );

  return {
    id: String(updated.id),
    campus_id: campusId,
    education_unit_id: updated.education_unit_id ? String(updated.education_unit_id) : null,
    category_code: String(updated.category_code),
    title: String(updated.title),
    summary: String(updated.summary || ''),
    details: String(updated.details || updated.summary || ''),
    is_featured: Boolean(updated.is_featured),
    publication_status: updated.publication_status === 'published' ? 'published' : 'draft',
    sort_order: Number(updated.sort_order || 0),
  };
}

// ---- PPDB ADMIN ----
export async function listAdminPpdbFromSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  campusFilter: string | null,
  canAccessPpdbFn: (s: VerifiedAdminSession, campusId: string) => boolean
): Promise<AdmissionApplication[]> {
  let q = supabase
    .from('admission_applications')
    .select('*, admission_documents(*), admission_status_history(*, profiles(full_name))')
    .order('created_at', { ascending: false });

  if (campusFilter) {
    q = q.eq('campus_id', campusFilter);
  } else if (!session.is_super_admin) {
    const allowedPpdbCampuses = Array.from(
      new Set(
        session.assignments
          .filter((a) => a.is_active && a.campus_id && (a.role_code === 'CAMPUS_ADMIN' || a.role_code === 'PPDB_ADMIN'))
          .map((a) => a.campus_id!)
      )
    );
    if (allowedPpdbCampuses.length === 0) return [];
    q = q.in('campus_id', allowedPpdbCampuses);
  }

  const { data, error } = await q;
  if (error) throw new RepoHttpError(502, 'DB_ERROR', error.message);

  return ((data || []) as Array<Record<string, unknown>>)
    .filter((row) => canAccessPpdbFn(session, String(row.campus_id)))
    .map((row) => {
      const docs = ((row.admission_documents as Array<Record<string, unknown>>) || []).map((d) => ({
        id: String(d.id),
        document_type: String(d.document_type),
        storage_bucket: 'sqps-private-media' as const,
        storage_path: String(d.storage_path),
        mime_type: String(d.mime_type),
        file_size_bytes: Number(d.file_size_bytes),
        verified_status: (d.verified_status as 'pending' | 'verified' | 'rejected') || 'pending',
      }));

      const history = ((row.admission_status_history as Array<Record<string, unknown>>) || [])
        .map((h) => {
          const p = h.profiles as { full_name?: string } | null;
          return {
            from_status: (h.from_status as AdmissionStatus) || null,
            to_status: h.to_status as AdmissionStatus,
            note: String(h.note || ''),
            changed_by_label: p?.full_name || 'Sistem PPDB SQPS',
            created_at: String(h.created_at),
          };
        })
        .sort((a, b) => b.created_at.localeCompare(a.created_at));

      return {
        id: String(row.id),
        registration_number: String(row.registration_number),
        campus_id: String(row.campus_id),
        education_unit_id: String(row.education_unit_id),
        admission_period_id: row.admission_period_id ? String(row.admission_period_id) : null,
        academic_year_label: String(row.academic_year_label),
        wave_label: String(row.wave_label),
        student_full_name: String(row.student_full_name),
        student_gender: row.student_gender === 'P' ? 'P' : 'L',
        student_birth_date: String(row.student_birth_date),
        previous_school: row.previous_school ? String(row.previous_school) : null,
        parent_name: String(row.parent_name),
        parent_phone: String(row.parent_phone),
        parent_email: row.parent_email ? String(row.parent_email) : null,
        address_summary: row.address_summary ? String(row.address_summary) : null,
        parent_consent_accepted: Boolean(row.parent_consent_accepted),
        status: row.status as AdmissionStatus,
        reviewer_notes: row.reviewer_notes ? String(row.reviewer_notes) : null,
        documents: docs,
        status_history: history,
        created_at: String(row.created_at),
        updated_at: String(row.updated_at),
      };
    });
}

export async function updateAdminPpdbStatusInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  applicationId: string,
  newStatus: AdmissionStatus,
  note: string | undefined,
  canAccessPpdbFn: (s: VerifiedAdminSession, campusId: string) => boolean
): Promise<AdmissionApplication> {
  const { data: appRow } = await supabase
    .from('admission_applications')
    .select('id, campus_id, registration_number, status, reviewer_notes')
    .eq('id', applicationId)
    .maybeSingle();

  if (!appRow) throw new RepoHttpError(404, 'NOT_FOUND', 'Data pendaftar tidak ditemukan.');
  if (!canAccessPpdbFn(session, String(appRow.campus_id))) {
    throw new RepoHttpError(403, 'FORBIDDEN_CROSS_CAMPUS', 'Anda tidak berwenang mengubah status pendaftaran kampus lain.');
  }

  const prevStatus = appRow.status as AdmissionStatus;
  const trimmedNote = note?.trim() || `Status diperbarui menjadi ${newStatus}`;

  const { error: uErr } = await supabase
    .from('admission_applications')
    .update({
      status: newStatus,
      reviewer_notes: note !== undefined ? note.trim() : appRow.reviewer_notes,
    })
    .eq('id', applicationId);

  if (uErr) throw new RepoHttpError(502, 'DB_ERROR', uErr.message);

  await supabase.from('admission_status_history').insert({
    application_id: applicationId,
    campus_id: appRow.campus_id,
    from_status: prevStatus,
    to_status: newStatus,
    note: trimmedNote,
    changed_by: session.user_id,
  });

  await appendAuditToSupabase(
    supabase,
    session,
    'PPDB_STATUS_UPDATED',
    'admission_applications',
    applicationId,
    String(appRow.campus_id),
    `Memperbarui status pendaftaran ${appRow.registration_number} dari ${prevStatus} ke ${newStatus}.`
  );

  const refreshed = await listAdminPpdbFromSupabase(supabase, session, String(appRow.campus_id), canAccessPpdbFn);
  const target = refreshed.find((a) => a.id === applicationId);
  if (!target) throw new RepoHttpError(404, 'NOT_FOUND', 'Data pendaftar tidak ditemukan setelah pembaruan.');
  return target;
}

export async function getPpdbDocumentSignedUrlFromSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  documentId: string,
  canAccessPpdbFn: (s: VerifiedAdminSession, campusId: string) => boolean
) {
  const { data: doc } = await supabase
    .from('admission_documents')
    .select('*')
    .eq('id', documentId)
    .maybeSingle();

  if (!doc) throw new RepoHttpError(404, 'NOT_FOUND', 'Dokumen pendaftaran tidak ditemukan.');
  if (!canAccessPpdbFn(session, String(doc.campus_id))) {
    throw new RepoHttpError(403, 'FORBIDDEN_CROSS_CAMPUS', 'Anda tidak berwenang membuka dokumen pendaftar kampus lain.');
  }

  const { data, error } = await supabase.storage
    .from(String(doc.storage_bucket))
    .createSignedUrl(String(doc.storage_path), 180);

  if (error || !data) {
    throw new RepoHttpError(502, 'STORAGE_ERROR', `Gagal membuat signed URL dokumen: ${error?.message || 'unknown'}`);
  }
  return { signed_url: data.signedUrl, expires_in_seconds: 180 };
}

// ---- AUDIT LOGS & CONFIG EXPORT ----
export async function listAuditLogsFromSupabase(
  supabase: SupabaseClient,
  campusFilter: string | null
): Promise<AuditLogItem[]> {
  let q = supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(200);
  if (campusFilter) q = q.eq('campus_id', campusFilter);
  const { data, error } = await q;
  if (error) throw new RepoHttpError(502, 'DB_ERROR', error.message);
  return ((data || []) as Array<Record<string, unknown>>).map(mapAuditRow);
}

// ============================================================================
// DYNAMIC MULTI-CAMPUS FEES MANAGEMENT (INDEPENDENT PER CAMPUS + UNIT)
// ============================================================================

export function mapFeeRow(row: Record<string, unknown>): FeeItem {
  const categoryRaw = String(row.fee_category || '');
  const feeNameLower = String(row.fee_name || '').toLowerCase();
  const billingCycle = (row.billing_cycle as FeeItem['billing_cycle']) || 'sekali_masuk';

  let feeCategory: FeeItem['fee_category'] = 'entry_component';
  if (categoryRaw === 'monthly_spp' || categoryRaw === 'entry_component') {
    feeCategory = categoryRaw;
  } else if (billingCycle === 'bulanan' && feeNameLower.includes('spp') && !feeNameLower.includes('bulan pertama')) {
    feeCategory = 'monthly_spp';
  }

  return {
    id: String(row.id),
    campus_id: String(row.campus_id),
    education_unit_id: String(row.education_unit_id),
    academic_year_label: String(row.academic_year_label || OFFICIAL_BROCHURE_SPMB_2027.academicYear),
    fee_name: String(row.fee_name || ''),
    fee_category: feeCategory,
    amount_idr: row.amount_idr === null || row.amount_idr === undefined ? null : Number(row.amount_idr),
    billing_cycle: billingCycle,
    notes: row.notes ? String(row.notes) : null,
    discount_notes: row.discount_notes ? String(row.discount_notes) : null,
    scholarship_notes: row.scholarship_notes ? String(row.scholarship_notes) : null,
    payment_policy_note: row.payment_policy_note ? String(row.payment_policy_note) : null,
    publication_status: row.publication_status === 'published' ? 'published' : 'draft',
    sort_order: Number(row.sort_order || 0),
  };
}

async function recordFeeRevision(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  fee: FeeItem,
  summary: string
): Promise<void> {
  const { count } = await supabase
    .from('content_revisions')
    .select('id', { count: 'exact', head: true })
    .eq('resource_type', 'fees')
    .eq('resource_id', fee.id);

  await supabase
    .from('content_revisions')
    .insert({
      resource_type: 'fees',
      resource_id: fee.id,
      campus_id: fee.campus_id,
      version_number: (count || 0) + 1,
      snapshot: fee,
      change_summary: summary,
      actor_user_id: session.user_id,
      actor_email: session.email,
    })
    .then(() => undefined, () => undefined);
}

export async function listFeesFromSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  campusFilter: string | null,
  unitFilter: string | null,
  academicYearFilter: string | null
): Promise<FeeItem[]> {
  let q = supabase
    .from('fees')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });

  if (campusFilter) {
    q = q.eq('campus_id', campusFilter);
  } else if (!session.is_super_admin) {
    if (session.allowed_campus_ids.length === 0) return [];
    q = q.in('campus_id', session.allowed_campus_ids);
  }
  if (unitFilter) {
    q = q.eq('education_unit_id', unitFilter);
  }

  const { data, error } = await q;
  if (error) throw new RepoHttpError(502, 'DB_ERROR', `Gagal memuat data biaya pendidikan: ${error.message}`);

  const mapped = ((data || []) as Array<Record<string, unknown>>).map(mapFeeRow);
  if (academicYearFilter) {
    return mapped.filter((f) => f.academic_year_label === academicYearFilter);
  }
  return mapped;
}

export async function createFeeInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  payload: {
    campus_id: string;
    education_unit_id: string;
    academic_year_label: string;
    fee_name: string;
    fee_category: 'entry_component' | 'monthly_spp';
    amount_idr: number | null;
    billing_cycle: FeeItem['billing_cycle'];
    notes?: string | null;
    discount_notes?: string | null;
    scholarship_notes?: string | null;
    payment_policy_note?: string | null;
    publication_status: 'draft' | 'published';
    sort_order?: number;
  }
): Promise<FeeItem> {
  const { data: unitRow } = await supabase
    .from('campus_education_units')
    .select('id, campus_id')
    .eq('id', payload.education_unit_id)
    .eq('campus_id', payload.campus_id)
    .maybeSingle();

  if (!unitRow) {
    throw new RepoHttpError(400, 'INVALID_UNIT', 'Unit pendidikan tidak ditemukan pada kampus yang dipilih.');
  }

  const { count } = await supabase
    .from('fees')
    .select('id', { count: 'exact', head: true })
    .eq('campus_id', payload.campus_id)
    .eq('education_unit_id', payload.education_unit_id);

  const sortOrder = typeof payload.sort_order === 'number' ? payload.sort_order : (count || 0) + 1;

  const fullInsert = {
    campus_id: payload.campus_id,
    education_unit_id: payload.education_unit_id,
    academic_year_label: payload.academic_year_label.trim(),
    fee_name: payload.fee_name.trim(),
    fee_category: payload.fee_category,
    amount_idr: payload.amount_idr,
    billing_cycle: payload.billing_cycle,
    notes: payload.notes?.trim() || null,
    discount_notes: payload.discount_notes?.trim() || null,
    scholarship_notes: payload.scholarship_notes?.trim() || null,
    payment_policy_note: payload.payment_policy_note?.trim() || null,
    publication_status: payload.publication_status,
    sort_order: sortOrder,
  };

  let { data, error } = await supabase.from('fees').insert(fullInsert).select('*').single();

  if (error && isMissingColumnError(error)) {
    const coreInsert = {
      campus_id: payload.campus_id,
      education_unit_id: payload.education_unit_id,
      fee_name: payload.fee_name.trim(),
      amount_idr: payload.amount_idr,
      billing_cycle: payload.billing_cycle,
      notes: payload.notes?.trim() || null,
      discount_notes: payload.discount_notes?.trim() || null,
      publication_status: payload.publication_status,
      sort_order: sortOrder,
    };
    const retry = await supabase.from('fees').insert(coreInsert).select('*').single();
    data = retry.data;
    error = retry.error;
  }

  if (error || !data) {
    throw new RepoHttpError(502, 'DB_ERROR', `Gagal menambahkan komponen biaya: ${error?.message || 'unknown'}`);
  }

  const mapped = mapFeeRow(data as Record<string, unknown>);
  await recordFeeRevision(supabase, session, mapped, `Tambah komponen biaya "${mapped.fee_name}" (${mapped.academic_year_label})`);
  await appendAuditToSupabase(
    supabase,
    session,
    'FEE_CREATED',
    'fees',
    mapped.id,
    mapped.campus_id,
    `Menambahkan komponen biaya "${mapped.fee_name}" (${mapped.academic_year_label}).`
  );
  return mapped;
}

export async function updateFeeInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  feeId: string,
  body: Record<string, unknown>,
  canManageCampusFn: (s: VerifiedAdminSession, campusId: string | null) => boolean
): Promise<FeeItem> {
  const { data: existing } = await supabase.from('fees').select('*').eq('id', feeId).maybeSingle();
  if (!existing) throw new RepoHttpError(404, 'NOT_FOUND', 'Komponen biaya tidak ditemukan.');

  if (!canManageCampusFn(session, String(existing.campus_id))) {
    throw new RepoHttpError(403, 'FORBIDDEN_CROSS_CAMPUS', 'Anda tidak berwenang mengubah biaya kampus lain.');
  }

  const editable = [
    'academic_year_label',
    'fee_name',
    'fee_category',
    'amount_idr',
    'billing_cycle',
    'notes',
    'discount_notes',
    'scholarship_notes',
    'payment_policy_note',
    'publication_status',
    'sort_order',
  ];
  const coreEditable = [
    'fee_name',
    'amount_idr',
    'billing_cycle',
    'notes',
    'discount_notes',
    'publication_status',
    'sort_order',
  ];

  const patch: Record<string, unknown> = {};
  for (const k of editable) {
    if (body[k] !== undefined) patch[k] = body[k];
  }

  let { data, error } = await supabase.from('fees').update(patch).eq('id', feeId).select('*').single();

  if (error && isMissingColumnError(error)) {
    const corePatch: Record<string, unknown> = {};
    for (const k of coreEditable) {
      if (body[k] !== undefined) corePatch[k] = body[k];
    }
    const retry = await supabase.from('fees').update(corePatch).eq('id', feeId).select('*').single();
    data = retry.data;
    error = retry.error;
  }

  if (error || !data) {
    throw new RepoHttpError(502, 'DB_ERROR', `Gagal memperbarui komponen biaya: ${error?.message || 'unknown'}`);
  }

  const mapped = mapFeeRow(data as Record<string, unknown>);
  await recordFeeRevision(supabase, session, mapped, `Pembaruan biaya "${mapped.fee_name}" (${mapped.academic_year_label})`);
  await appendAuditToSupabase(
    supabase,
    session,
    'FEE_UPDATED',
    'fees',
    mapped.id,
    mapped.campus_id,
    `Memperbarui komponen biaya "${mapped.fee_name}" (${mapped.publication_status}).`
  );
  return mapped;
}

export async function deleteFeeInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  feeId: string,
  canManageCampusFn: (s: VerifiedAdminSession, campusId: string | null) => boolean
): Promise<void> {
  const { data: existing } = await supabase.from('fees').select('*').eq('id', feeId).maybeSingle();
  if (!existing) throw new RepoHttpError(404, 'NOT_FOUND', 'Komponen biaya tidak ditemukan.');

  if (!canManageCampusFn(session, String(existing.campus_id))) {
    throw new RepoHttpError(403, 'FORBIDDEN_CROSS_CAMPUS', 'Anda tidak berwenang menghapus biaya kampus lain.');
  }

  const { error } = await supabase.from('fees').delete().eq('id', feeId);
  if (error) throw new RepoHttpError(502, 'DB_ERROR', `Gagal menghapus komponen biaya: ${error.message}`);

  await appendAuditToSupabase(
    supabase,
    session,
    'FEE_DELETED',
    'fees',
    feeId,
    String(existing.campus_id),
    `Menghapus komponen biaya "${String(existing.fee_name)}".`
  );
}

export async function duplicateFeesToAcademicYearInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  payload: {
    campus_id: string;
    education_unit_id?: string | null;
    from_academic_year: string;
    to_academic_year: string;
    publish_immediately?: boolean;
  }
): Promise<FeeItem[]> {
  const existing = await listFeesFromSupabase(
    supabase,
    session,
    payload.campus_id,
    payload.education_unit_id || null,
    payload.from_academic_year
  );

  if (existing.length === 0) {
    throw new RepoHttpError(404, 'SOURCE_FEES_EMPTY', 'Tidak ada data biaya pada tahun ajaran sumber untuk diduplikasi.');
  }

  const created: FeeItem[] = [];
  for (const item of existing) {
    const inserted = await createFeeInSupabase(supabase, session, {
      campus_id: item.campus_id,
      education_unit_id: item.education_unit_id,
      academic_year_label: payload.to_academic_year,
      fee_name: item.fee_name,
      fee_category: item.fee_category,
      amount_idr: item.amount_idr,
      billing_cycle: item.billing_cycle,
      notes: item.notes,
      discount_notes: item.discount_notes,
      scholarship_notes: item.scholarship_notes,
      payment_policy_note: item.payment_policy_note,
      publication_status: payload.publish_immediately ? 'published' : 'draft',
      sort_order: item.sort_order,
    });
    created.push(inserted);
  }

  await appendAuditToSupabase(
    supabase,
    session,
    'FEES_DUPLICATED_YEAR',
    'fees',
    null,
    payload.campus_id,
    `Menduplikasi ${created.length} komponen biaya dari TA ${payload.from_academic_year} ke TA ${payload.to_academic_year}.`
  );

  return created;
}

export async function copyFeesFromCampusInSupabase(
  supabase: SupabaseClient,
  session: VerifiedAdminSession,
  payload: {
    source_campus_id: string;
    target_campus_id: string;
    academic_year_label: string;
    publish_immediately?: boolean;
  }
): Promise<FeeItem[]> {
  if (payload.source_campus_id === payload.target_campus_id) {
    throw new RepoHttpError(400, 'SAME_CAMPUS', 'Kampus sumber dan kampus tujuan tidak boleh sama.');
  }

  const [sourceUnitsRes, targetUnitsRes, sourceFees] = await Promise.all([
    supabase
      .from('campus_education_units')
      .select('id, education_level_id')
      .eq('campus_id', payload.source_campus_id)
      .is('archived_at', null),
    supabase
      .from('campus_education_units')
      .select('id, education_level_id')
      .eq('campus_id', payload.target_campus_id)
      .is('archived_at', null),
    listFeesFromSupabase(supabase, session, payload.source_campus_id, null, payload.academic_year_label),
  ]);

  const sourceUnitLevelMap = new Map<string, string>();
  for (const row of (sourceUnitsRes.data || []) as Array<{ id: string; education_level_id: string }>) {
    sourceUnitLevelMap.set(row.id, row.education_level_id);
  }
  const targetLevelUnitMap = new Map<string, string>();
  for (const row of (targetUnitsRes.data || []) as Array<{ id: string; education_level_id: string }>) {
    targetLevelUnitMap.set(row.education_level_id, row.id);
  }

  const created: FeeItem[] = [];
  for (const item of sourceFees) {
    const levelId = sourceUnitLevelMap.get(item.education_unit_id);
    if (!levelId) continue;
    const targetUnitId = targetLevelUnitMap.get(levelId);
    if (!targetUnitId) continue;

    const inserted = await createFeeInSupabase(supabase, session, {
      campus_id: payload.target_campus_id,
      education_unit_id: targetUnitId,
      academic_year_label: payload.academic_year_label,
      fee_name: item.fee_name,
      fee_category: item.fee_category,
      amount_idr: item.amount_idr,
      billing_cycle: item.billing_cycle,
      notes: item.notes,
      discount_notes: item.discount_notes,
      scholarship_notes: item.scholarship_notes,
      payment_policy_note: item.payment_policy_note,
      publication_status: payload.publish_immediately ? 'published' : 'draft',
      sort_order: item.sort_order,
    });
    created.push(inserted);
  }

  if (created.length === 0) {
    throw new RepoHttpError(
      400,
      'NO_MATCHING_UNITS',
      'Tidak ada jenjang yang cocok atau biaya sumber kosong untuk disalin ke kampus tujuan.'
    );
  }

  await appendAuditToSupabase(
    supabase,
    session,
    'FEES_COPIED_CAMPUS',
    'fees',
    null,
    payload.target_campus_id,
    `Menyalin ${created.length} komponen biaya independen (TA ${payload.academic_year_label}) ke kampus tujuan.`
  );

  return created;
}

export async function listFeeHistoryFromSupabase(
  supabase: SupabaseClient,
  campusFilter: string | null
): Promise<ContentRevision[]> {
  let q = supabase
    .from('content_revisions')
    .select('*')
    .eq('resource_type', 'fees')
    .order('created_at', { ascending: false })
    .limit(40);

  if (campusFilter) q = q.eq('campus_id', campusFilter);
  const { data, error } = await q;
  if (error) return [];

  return ((data || []) as Array<Record<string, unknown>>).map((r) => ({
    id: String(r.id),
    resource_type: 'fees',
    resource_id: String(r.resource_id),
    campus_id: r.campus_id ? String(r.campus_id) : null,
    version_number: Number(r.version_number || 1),
    snapshot: (r.snapshot as Record<string, unknown>) || {},
    change_summary: String(r.change_summary || ''),
    actor_email: String(r.actor_email || 'admin'),
    created_at: String(r.created_at || new Date().toISOString()),
  }));
}

