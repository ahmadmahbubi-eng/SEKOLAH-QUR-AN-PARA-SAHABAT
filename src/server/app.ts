import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  DEFAULT_OFFICIAL_THEME,
  OFFICIAL_ASSETS,
  OFFICIAL_BROCHURE_SPMB_2027,
  getOfficialUnitLogo,
} from '../lib/officialBranding.js';
import {
  checkRateLimit,
  createVerificationToken,
  escapeCsvCell,
  isAllowedSocialUrl,
  isSafeAssetOrHttpUrl,
  isSafeHttpUrl,
  normalizeSlug,
  normalizeWhatsappNumber,
  sanitizeServerHtml,
  validateUploadMetadata,
  verifyTokenConstantTime,
} from './security.js';
import { createInitialPreviewStore, type PreviewStoreState } from './seedPreviewData.js';
import {
  getSupabaseServiceClient,
  isPreviewModeAllowed,
  isSupabaseEnvConfigured,
  runHealthDiagnostics,
} from './supabaseClient.js';
import {
  RepoHttpError,
  addAdminAssignmentInSupabase,
  appendAuditToSupabase,
  copyFeesFromCampusInSupabase,
  createAdminInSupabase,
  createArticleInSupabase,
  createBrochureInSupabase,
  createCampusInSupabase,
  createContactInSupabase,
  createEducationLevelInSupabase,
  createFeeInSupabase,
  createMediaWithSignedUploadInSupabase,
  createSectionInSupabase,
  createSocialAccountInSupabase,
  createSocialPostInSupabase,
  createUnitInSupabase,
  deleteBrochureInSupabase,
  deleteContactInSupabase,
  deleteFeeInSupabase,
  deleteSectionInSupabase,
  duplicateFeesToAcademicYearInSupabase,
  getAdminOverviewFromSupabase,
  getAllowedCampusesFromSupabase,
  getOrganizationAndThemesFromSupabase,
  getPpdbDocumentSignedUrlFromSupabase,
  getPublicBootstrapFromSupabase,
  getSignedMediaReadUrlFromSupabase,
  listAdminCampusesFromSupabase,
  listAdminPpdbFromSupabase,
  listAdminsFromSupabase,
  listArticlesFromSupabase,
  listAuditLogsFromSupabase,
  listBrochuresFromSupabase,
  listContactsFromSupabase,
  listFeeHistoryFromSupabase,
  listFeesFromSupabase,
  listMediaFromSupabase,
  listProgramsFromSupabase,
  listSectionsAndRevisionsFromSupabase,
  listSocialFromSupabase,
  listThemeHistoryFromSupabase,
  listUnitsFromSupabase,
  lookupPublicPpdbStatusFromSupabase,
  publishSectionInSupabase,
  resetAdminPasswordInSupabase,
  restoreSectionRevisionInSupabase,
  restoreThemeRevisionInSupabase,
  revokeAdminAssignmentInSupabase,
  saveThemeInSupabase,
  submitPublicPpdbToSupabase,
  updateAdminPpdbStatusInSupabase,
  updateAdminProfileInSupabase,
  updateAdminStatusInSupabase,
  updateArticleInSupabase,
  updateBrochureInSupabase,
  updateCampusInSupabase,
  updateContactInSupabase,
  updateFeeInSupabase,
  updateOrganizationInSupabase,
  updateProgramInSupabase,
  updateSectionInSupabase,
  updateSocialAccountInSupabase,
  updateUnitInSupabase,
} from './supabaseRepo.js';
import type {
  AdmissionStatus,
  AuditLogItem,
  BrochureItem,
  Campus,
  CampusEducationUnit,
  FeeItem,
  PageSection,
  PublicBootstrapPayload,
  RoleCode,
  ThemeSettings,
  VerifiedAdminSession,
} from '../types/sqps.js';

// Lazily initialized ONLY in local non-production dev when Supabase env is not set
let lazyPreviewStore: PreviewStoreState | null = null;
function getPreviewStoreOrThrow(): PreviewStoreState {
  if (!isPreviewModeAllowed()) {
    throw new RepoHttpError(
      503,
      'SUPABASE_NOT_CONFIGURED',
      'Konfigurasi Supabase belum lengkap pada lingkungan produksi. Data simulasi tidak diizinkan di produksi.'
    );
  }
  if (!lazyPreviewStore) {
    lazyPreviewStore = createInitialPreviewStore();
  }
  return lazyPreviewStore;
}

interface AuthedRequest extends Request {
  adminSession?: VerifiedAdminSession;
}

function handleRouteError(res: Response, err: unknown): void {
  if (err instanceof RepoHttpError) {
    res.status(err.status).json({ error: err.code, message: err.message });
    return;
  }
  const msg = err instanceof Error ? err.message : 'Terjadi kesalahan internal server.';
  res.status(500).json({ error: 'INTERNAL_SERVER_ERROR', message: msg });
}

function appendPreviewAudit(
  session: VerifiedAdminSession,
  action: string,
  resourceType: string,
  resourceId: string | null,
  campusId: string | null,
  summary: string
): void {
  const store = getPreviewStoreOrThrow();
  const entry: AuditLogItem = {
    id: crypto.randomUUID(),
    actor_user_id: session.user_id,
    actor_email: session.email,
    actor_role: session.primary_role,
    campus_id: campusId,
    action,
    resource_type: resourceType,
    resource_id: resourceId,
    summary,
    created_at: new Date().toISOString(),
  };
  store.audit_logs.unshift(entry);
  if (store.audit_logs.length > 500) store.audit_logs.length = 500;
}

async function resolveAdminSession(req: Request): Promise<VerifiedAdminSession | null> {
  const authHeader = req.headers.authorization || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  // 1. Live Supabase Auth + PostgreSQL RBAC path (ZERO fallback to previewStore)
  if (isSupabaseEnvConfigured()) {
    if (!bearerToken) return null;
    const supabase = getSupabaseServiceClient();
    if (!supabase) return null;

    const { data: authData, error: authErr } = await supabase.auth.getUser(bearerToken);
    if (authErr || !authData.user) return null;

    const userId = authData.user.id;
    const { data: profile, error: profErr } = await supabase
      .from('profiles')
      .select('id, email, full_name, account_status')
      .eq('id', userId)
      .single();

    if (profErr || !profile || profile.account_status !== 'ACTIVE') return null;

    const { data: rawAssignments, error: assignErr } = await supabase
      .from('admin_assignments')
      .select('id, user_id, campus_id, education_unit_id, is_active, created_by, created_at, roles(code)')
      .eq('user_id', userId)
      .eq('is_active', true);

    if (assignErr || !rawAssignments || rawAssignments.length === 0) return null;

    const assignments = rawAssignments
      .map((row: Record<string, unknown>) => {
        const roleObj = row.roles as { code?: RoleCode } | null;
        if (!roleObj?.code) return null;
        return {
          id: String(row.id),
          user_id: String(row.user_id),
          role_code: roleObj.code,
          campus_id: row.campus_id ? String(row.campus_id) : null,
          education_unit_id: row.education_unit_id ? String(row.education_unit_id) : null,
          is_active: Boolean(row.is_active),
          created_by: row.created_by ? String(row.created_by) : null,
          created_at: String(row.created_at),
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    if (assignments.length === 0) return null;

    const isSuperAdmin = assignments.some((a) => a.role_code === 'SUPER_ADMIN');
    const primaryRole: RoleCode = isSuperAdmin ? 'SUPER_ADMIN' : assignments[0].role_code;

    return {
      user_id: profile.id,
      email: profile.email,
      full_name: profile.full_name,
      account_status: profile.account_status,
      primary_role: primaryRole,
      is_super_admin: isSuperAdmin,
      assignments,
      allowed_campus_ids: isSuperAdmin
        ? []
        : Array.from(new Set(assignments.map((a) => a.campus_id).filter((id): id is string => Boolean(id)))),
      allowed_unit_ids: isSuperAdmin
        ? []
        : Array.from(new Set(assignments.map((a) => a.education_unit_id).filter((id): id is string => Boolean(id)))),
      mode: 'supabase',
    };
  }

  // 2. Local Dev Preview Mode (STRICTLY disabled in production & when Supabase env is set)
  if (!isPreviewModeAllowed()) return null;

  const previewUserId = String(req.headers['x-sqps-preview-user-id'] || '').trim();
  if (!previewUserId) return null;

  const store = getPreviewStoreOrThrow();
  const account = store.admins.find((a) => a.id === previewUserId);
  if (!account || account.account_status !== 'ACTIVE') return null;

  const activeAssignments = account.assignments.filter((a) => a.is_active);
  if (activeAssignments.length === 0) return null;

  const isSuperAdmin = activeAssignments.some((a) => a.role_code === 'SUPER_ADMIN');
  const primaryRole: RoleCode = isSuperAdmin ? 'SUPER_ADMIN' : activeAssignments[0].role_code;

  return {
    user_id: account.id,
    email: account.email,
    full_name: account.full_name,
    account_status: account.account_status,
    primary_role: primaryRole,
    is_super_admin: isSuperAdmin,
    assignments: activeAssignments,
    allowed_campus_ids: isSuperAdmin
      ? store.campuses.map((c) => c.id)
      : Array.from(new Set(activeAssignments.map((a) => a.campus_id).filter((id): id is string => Boolean(id)))),
    allowed_unit_ids: isSuperAdmin
      ? store.units.map((u) => u.id)
      : Array.from(new Set(activeAssignments.map((a) => a.education_unit_id).filter((id): id is string => Boolean(id)))),
    mode: 'preview',
  };
}

async function requireAdminAuth(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const session = await resolveAdminSession(req);
    if (!session) {
      res.status(401).json({
        error: 'UNAUTHORIZED',
        message: 'Sesi admin tidak valid, telah dinonaktifkan, atau belum memiliki penugasan aktif.',
      });
      return;
    }
    req.adminSession = session;
    next();
  } catch {
    res.status(401).json({ error: 'UNAUTHORIZED', message: 'Verifikasi sesi admin gagal.' });
  }
}

function canManageCampus(session: VerifiedAdminSession, campusId: string | null): boolean {
  if (session.is_super_admin) return true;
  if (!campusId) return false;
  return session.allowed_campus_ids.includes(campusId);
}

function canAccessPpdb(session: VerifiedAdminSession, campusId: string): boolean {
  if (session.is_super_admin) return true;
  return session.assignments.some(
    (a) =>
      a.is_active &&
      a.campus_id === campusId &&
      (a.role_code === 'CAMPUS_ADMIN' || a.role_code === 'PPDB_ADMIN')
  );
}

function canEditContent(session: VerifiedAdminSession, campusId: string | null): boolean {
  if (session.is_super_admin) return true;
  if (!campusId) return false;
  return session.assignments.some(
    (a) =>
      a.is_active &&
      a.campus_id === campusId &&
      (a.role_code === 'CAMPUS_ADMIN' || a.role_code === 'CONTENT_EDITOR' || a.role_code === 'EDUCATION_ADMIN')
  );
}

function getPreviewPublicBootstrap(): PublicBootstrapPayload {
  const store = getPreviewStoreOrThrow();
  const publishedCampuses = store.campuses
    .filter((c) => c.publication_status === 'published' && !c.archived_at && c.operational_status !== 'diarsipkan')
    .sort((a, b) => a.sort_order - b.sort_order);

  const visibleCampusIds = new Set(publishedCampuses.map((c) => c.id));

  return {
    mode: 'preview',
    organization: store.organization,
    themes: store.themes,
    campuses: publishedCampuses,
    education_levels: store.education_levels.filter((el) => el.is_active).sort((a, b) => a.sort_order - b.sort_order),
    units: store.units
      .filter(
        (u) =>
          visibleCampusIds.has(u.campus_id) &&
          u.publication_status === 'published' &&
          !u.archived_at &&
          u.operational_status !== 'diarsipkan'
      )
      .sort((a, b) => a.sort_order - b.sort_order),
    contacts: store.contacts
      .filter((ct) => visibleCampusIds.has(ct.campus_id) && ct.is_active)
      .sort((a, b) => a.sort_order - b.sort_order),
    social_accounts: store.social_accounts
      .filter((sa) => sa.is_active && (!sa.campus_id || visibleCampusIds.has(sa.campus_id)))
      .sort((a, b) => a.sort_order - b.sort_order),
    social_posts: store.social_posts
      .filter((sp) => sp.publication_status === 'published' && (!sp.campus_id || visibleCampusIds.has(sp.campus_id)))
      .sort((a, b) => a.sort_order - b.sort_order),
    sections: store.sections
      .filter(
        (s) =>
          s.is_visible &&
          s.publication_status === 'published' &&
          s.published_payload !== null &&
          (!s.campus_id || visibleCampusIds.has(s.campus_id))
      )
      .map((s) => ({ ...s, draft_payload: s.published_payload || {} }))
      .sort((a, b) => a.sort_order - b.sort_order),
    programs: store.programs
      .filter((p) => p.publication_status === 'published' && (!p.campus_id || visibleCampusIds.has(p.campus_id)))
      .sort((a, b) => a.sort_order - b.sort_order),
    articles: store.articles
      .filter((a) => a.publication_status === 'published' && (!a.campus_id || visibleCampusIds.has(a.campus_id)))
      .sort((a, b) => (b.published_at || b.created_at).localeCompare(a.published_at || a.created_at)),
    announcements: store.announcements.filter(
      (a) => a.publication_status === 'published' && (!a.campus_id || visibleCampusIds.has(a.campus_id))
    ),
    events: store.events
      .filter((e) => e.publication_status === 'published' && (!e.campus_id || visibleCampusIds.has(e.campus_id)))
      .sort((a, b) => a.start_date.localeCompare(b.start_date)),
    brochures: store.brochures.filter(
      (b) => b.publication_status === 'published' && b.is_active && visibleCampusIds.has(b.campus_id)
    ),
    faqs: store.faqs
      .filter((f) => f.publication_status === 'published' && (!f.campus_id || visibleCampusIds.has(f.campus_id)))
      .sort((a, b) => a.sort_order - b.sort_order),
    fees: store.fees
      .filter((f) => f.publication_status === 'published' && visibleCampusIds.has(f.campus_id))
      .sort((a, b) => a.sort_order - b.sort_order),
    admission_periods: store.admission_periods.filter(
      (ap) => ap.publication_status === 'published' && visibleCampusIds.has(ap.campus_id)
    ),
  };
}

async function resolvePublicBootstrap(): Promise<PublicBootstrapPayload> {
  if (isSupabaseEnvConfigured()) {
    const supabase = getSupabaseServiceClient();
    if (!supabase) {
      throw new RepoHttpError(502, 'SUPABASE_UNAVAILABLE', 'Koneksi klien Supabase tidak tersedia.');
    }
    return getPublicBootstrapFromSupabase(supabase);
  }
  return getPreviewPublicBootstrap();
}

export function createSqpsApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '2mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // ========================================================================
  // 01. HEALTH CHECK & DYNAMIC SEO (SITEMAP.XML / ROBOTS.TXT)
  // ========================================================================

  app.get('/api/health', async (_req, res) => {
    const diagnostics = await runHealthDiagnostics();
    res.status(200).json(diagnostics);
  });

  app.get('/robots.txt', (req, res) => {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
    res.type('text/plain').send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /admin/',
        'Disallow: /api/',
        `Sitemap: ${baseUrl}/sitemap.xml`,
      ].join('\n')
    );
  });

  app.get('/sitemap.xml', async (req, res) => {
    try {
      const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
      const pub = await resolvePublicBootstrap();
      const urls: string[] = [
        `${baseUrl}/`,
        `${baseUrl}/tentang`,
        `${baseUrl}/kampus`,
        `${baseUrl}/program`,
        `${baseUrl}/galeri`,
        `${baseUrl}/berita`,
        `${baseUrl}/kalender`,
        `${baseUrl}/brosur`,
        `${baseUrl}/spmb`,
        `${baseUrl}/ppdb`,
        `${baseUrl}/kontak`,
      ];

      for (const campus of pub.campuses) {
        urls.push(`${baseUrl}/kampus/${campus.slug}`);
        for (const unit of pub.units.filter((u) => u.campus_id === campus.id)) {
          urls.push(`${baseUrl}/kampus/${campus.slug}/${unit.slug}`);
        }
      }

      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
        .map((u) => `  <url><loc>${u}</loc><changefreq>weekly</changefreq></url>`)
        .join('\n')}\n</urlset>`;
      res.type('application/xml').send(xml);
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  // ========================================================================
  // 02. PUBLIC CONTENT ENDPOINTS (LIVE SUPABASE IN PRODUCTION)
  // ========================================================================

  app.get('/api/public/bootstrap', async (_req, res) => {
    try {
      const data = await resolvePublicBootstrap();
      res.json(data);
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.get('/api/public/campuses/:slug', async (req, res) => {
    try {
      const slug = normalizeSlug(req.params.slug);
      const pub = await resolvePublicBootstrap();
      const campus = pub.campuses.find((c) => c.slug === slug);
      if (!campus) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'Kampus tidak ditemukan atau belum dipublikasikan.' });
        return;
      }
      res.json({
        campus,
        units: pub.units.filter((u) => u.campus_id === campus.id),
        contacts: pub.contacts.filter((ct) => ct.campus_id === campus.id),
        social_accounts: pub.social_accounts.filter((sa) => sa.campus_id === campus.id || sa.campus_id === null),
        social_posts: pub.social_posts.filter((sp) => sp.campus_id === campus.id),
        articles: pub.articles.filter((a) => a.campus_id === campus.id || a.campus_id === null),
        events: pub.events.filter((e) => e.campus_id === campus.id || e.campus_id === null),
        brochures: pub.brochures.filter((b) => b.campus_id === campus.id),
        fees: pub.fees.filter((f) => f.campus_id === campus.id),
        admission_periods: pub.admission_periods.filter((ap) => ap.campus_id === campus.id),
      });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  // ========================================================================
  // 03. PUBLIC SMART PPDB SUBMISSION & VERIFIED STATUS TRACKING
  // ========================================================================

  const ppdbApplySchema = z.object({
    campus_id: z.string().min(5),
    education_unit_id: z.string().min(5),
    admission_period_id: z.string().optional().nullable(),
    academic_year_label: z.string().min(4).max(20),
    wave_label: z.string().min(2).max(100),
    student_full_name: z.string().min(3).max(120),
    student_gender: z.enum(['L', 'P']),
    student_birth_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    previous_school: z.string().max(120).optional().nullable(),
    parent_name: z.string().min(3).max(120),
    parent_phone: z.string().min(9).max(20),
    parent_email: z.string().email().optional().or(z.literal('')).nullable(),
    address_summary: z.string().max(300).optional().nullable(),
    parent_consent_accepted: z.literal(true),
    uploaded_documents: z
      .array(
        z.object({
          document_type: z.string().min(2).max(60),
          file_name: z.string().min(2).max(140),
          mime_type: z.string(),
          file_size_bytes: z.number().int().positive(),
        })
      )
      .max(5)
      .optional(),
  });

  app.post('/api/public/ppdb/apply', async (req, res) => {
    try {
      const ip = req.ip || 'unknown';
      if (!checkRateLimit(`ppdb-apply:${ip}`, 10, 15 * 60 * 1000)) {
        res.status(429).json({
          error: 'RATE_LIMITED',
          message: 'Terlalu banyak percobaan pendaftaran. Mohon tunggu beberapa menit.',
        });
        return;
      }

      const parsed = ppdbApplySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: 'VALIDATION_ERROR',
          message: 'Mohon lengkapi seluruh kolom wajib formulir SPMB/PPDB dengan format yang benar.',
          details: parsed.error.flatten().fieldErrors,
        });
        return;
      }

      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const result = await submitPublicPpdbToSupabase(supabase, parsed.data);
        res.status(201).json(result);
        return;
      }

      // Dev-only preview mode
      const store = getPreviewStoreOrThrow();
      const payload = parsed.data;
      const campus = store.campuses.find(
        (c) => c.id === payload.campus_id && c.publication_status === 'published' && !c.archived_at
      );
      if (!campus) throw new RepoHttpError(400, 'INVALID_CAMPUS', 'Kampus tujuan tidak valid atau belum aktif.');

      const unit = store.units.find(
        (u) => u.id === payload.education_unit_id && u.campus_id === campus.id && u.publication_status === 'published' && !u.archived_at
      );
      if (!unit) throw new RepoHttpError(400, 'INVALID_UNIT', 'Jenjang pendidikan tidak sesuai dengan kampus yang dipilih.');

      const period = store.admission_periods.find(
        (ap) => ap.campus_id === campus.id && (payload.admission_period_id ? ap.id === payload.admission_period_id : true) && ap.is_open
      );
      if (!period) throw new RepoHttpError(400, 'PERIOD_CLOSED', 'Gelombang pendaftaran kampus ini sedang ditutup.');
      if (period.registered_count >= period.quota) throw new RepoHttpError(400, 'QUOTA_FULL', 'Kuota gelombang pendaftaran telah terpenuhi.');

      const validatedDocs: Array<{
        id: string;
        document_type: string;
        storage_bucket: 'sqps-private-media';
        storage_path: string;
        mime_type: string;
        file_size_bytes: number;
        verified_status: 'pending';
      }> = [];
      for (const doc of payload.uploaded_documents || []) {
        const check = validateUploadMetadata(doc.mime_type, doc.file_size_bytes);
        if (!check.valid) throw new RepoHttpError(400, 'INVALID_DOCUMENT', check.reason || 'Dokumen tidak valid.');
        const safeName = doc.file_name.replace(/[^a-zA-Z0-9._-]/g, '_');
        validatedDocs.push({
          id: crypto.randomUUID(),
          document_type: doc.document_type,
          storage_bucket: 'sqps-private-media',
          storage_path: `ppdb/${campus.slug}/${crypto.randomUUID()}-${safeName}`,
          mime_type: doc.mime_type,
          file_size_bytes: doc.file_size_bytes,
          verified_status: 'pending',
        });
      }

      const seq = String(store.admission_applications.length + 1).padStart(4, '0');
      const regNum = `PPDB-${campus.code.replace('SQPS-', '')}-${unit.level_code}-${new Date().getFullYear()}-${seq}`;
      const { rawToken, tokenHash } = createVerificationToken();
      const nowIso = new Date().toISOString();

      const record = {
        id: crypto.randomUUID(),
        registration_number: regNum,
        verification_token_hash: tokenHash,
        campus_id: campus.id,
        education_unit_id: unit.id,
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
        status: 'pendaftaran_diterima' as AdmissionStatus,
        reviewer_notes: null,
        documents: validatedDocs,
        status_history: [
          {
            from_status: null,
            to_status: 'pendaftaran_diterima' as AdmissionStatus,
            note: 'Pendaftaran daring berhasil diterima oleh sistem.',
            changed_by_label: 'Sistem PPDB SQPS',
            created_at: nowIso,
          },
        ],
        created_at: nowIso,
        updated_at: nowIso,
      };
      store.admission_applications.unshift(record);
      period.registered_count += 1;

      const campusContacts = store.contacts
        .filter((c) => c.campus_id === campus.id && c.is_active)
        .sort((a, b) => a.sort_order - b.sort_order);

      res.status(201).json({
        registration_number: record.registration_number,
        verification_code: rawToken,
        campus_name: campus.short_name,
        unit_name: unit.unit_name,
        status: record.status,
        submitted_at: record.created_at,
        campus_contacts: campusContacts,
      });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  const ppdbStatusSchema = z.object({
    registration_number: z.string().min(6).max(60),
    verification_code: z.string().min(8).max(64),
  });

  app.post('/api/public/ppdb/status', async (req, res) => {
    try {
      const ip = req.ip || 'unknown';
      if (!checkRateLimit(`ppdb-status:${ip}`, 20, 15 * 60 * 1000)) {
        res.status(429).json({
          error: 'RATE_LIMITED',
          message: 'Terlalu banyak percobaan verifikasi. Mohon coba kembali nanti.',
        });
        return;
      }

      const parsed = ppdbStatusSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: 'VALIDATION_ERROR',
          message: 'Nomor pendaftaran dan kode verifikasi wajib diisi keduanya.',
        });
        return;
      }

      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const result = await lookupPublicPpdbStatusFromSupabase(
          supabase,
          parsed.data.registration_number,
          parsed.data.verification_code
        );
        res.json(result);
        return;
      }

      const store = getPreviewStoreOrThrow();
      const found = store.admission_applications.find(
        (a) => a.registration_number.toUpperCase() === parsed.data.registration_number.trim().toUpperCase()
      );
      if (!found || !verifyTokenConstantTime(parsed.data.verification_code, found.verification_token_hash)) {
        throw new RepoHttpError(404, 'NOT_FOUND', 'Data pendaftaran tidak ditemukan atau kode verifikasi tidak sesuai.');
      }

      const campus = store.campuses.find((c) => c.id === found.campus_id);
      const unit = store.units.find((u) => u.id === found.education_unit_id);

      res.json({
        registration_number: found.registration_number,
        student_initials: found.student_full_name
          .split(/\s+/)
          .map((part) => `${part[0] || ''}***`)
          .join(' '),
        campus_name: campus?.short_name || '-',
        unit_name: unit?.unit_name || '-',
        academic_year_label: found.academic_year_label,
        wave_label: found.wave_label,
        status: found.status,
        updated_at: found.updated_at,
        status_history: found.status_history,
      });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  // ========================================================================
  // 04. AUTH MODE METADATA (ZERO PREVIEW ACCOUNTS IN PRODUCTION / SUPABASE)
  // ========================================================================

  app.get('/api/auth/mode', (_req, res) => {
    const supabaseConfigured = isSupabaseEnvConfigured();
    const previewAllowed = !supabaseConfigured && isPreviewModeAllowed();
    let previewAccounts: Array<Record<string, unknown>> = [];

    if (previewAllowed) {
      const store = getPreviewStoreOrThrow();
      previewAccounts = store.admins.map((a) => ({
        id: a.id,
        email: a.email,
        full_name: a.full_name,
        account_status: a.account_status,
        assignments: a.assignments.map((asg) => ({
          role_code: asg.role_code,
          campus_id: asg.campus_id,
          campus_slug: store.campuses.find((c) => c.id === asg.campus_id)?.slug || null,
          campus_name: store.campuses.find((c) => c.id === asg.campus_id)?.short_name || 'Website Pusat',
          is_active: asg.is_active,
        })),
      }));
    }

    res.json({
      mode: supabaseConfigured ? 'supabase' : previewAllowed ? 'preview' : 'unconfigured',
      preview_simulation_allowed: previewAllowed,
      preview_accounts: previewAccounts,
    });
  });

  // ========================================================================
  // 05. PROTECTED ADMIN API — 100% LIVE SUPABASE WHEN CONFIGURED
  // ========================================================================

  app.use('/api/admin', requireAdminAuth);

  app.get('/api/admin/me', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const allowedCampuses = await getAllowedCampusesFromSupabase(supabase, session);
        res.json({ session, allowed_campuses: allowedCampuses });
        return;
      }
      const store = getPreviewStoreOrThrow();
      const allowedCampuses = session.is_super_admin
        ? store.campuses
        : store.campuses.filter((c) => session.allowed_campus_ids.includes(c.id));
      res.json({ session, allowed_campuses: allowedCampuses });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.get('/api/admin/overview', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const requestedCampusId = typeof req.query.campus_id === 'string' && req.query.campus_id ? req.query.campus_id : null;

      if (requestedCampusId && !canManageCampus(session, requestedCampusId)) {
        res.status(403).json({
          error: 'FORBIDDEN_CROSS_CAMPUS',
          message: 'Anda tidak memiliki izin untuk melihat data atau statistik kampus lain.',
        });
        return;
      }

      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const overview = await getAdminOverviewFromSupabase(supabase, session, requestedCampusId, canAccessPpdb);
        res.json(overview);
        return;
      }

      const store = getPreviewStoreOrThrow();
      const scopedCampusIds = requestedCampusId
        ? [requestedCampusId]
        : session.is_super_admin
        ? store.campuses.map((c) => c.id)
        : session.allowed_campus_ids;

      const scopedCampuses = store.campuses.filter((c) => scopedCampusIds.includes(c.id));
      const scopedUnits = store.units.filter((u) => scopedCampusIds.includes(u.campus_id));
      const scopedApps = store.admission_applications.filter(
        (a) => scopedCampusIds.includes(a.campus_id) && canAccessPpdb(session, a.campus_id)
      );
      const scopedContacts = store.contacts.filter((c) => scopedCampusIds.includes(c.campus_id));
      const scopedArticles = store.articles.filter((a) => (a.campus_id ? scopedCampusIds.includes(a.campus_id) : session.is_super_admin));
      const scopedSocialPosts = store.social_posts.filter((sp) => (sp.campus_id ? scopedCampusIds.includes(sp.campus_id) : session.is_super_admin));
      const scopedLogs = store.audit_logs.filter((l) => session.is_super_admin || (l.campus_id && scopedCampusIds.includes(l.campus_id)));

      res.json({
        mode: session.mode,
        totals: {
          campuses: scopedCampuses.filter((c) => !c.archived_at).length,
          published_campuses: scopedCampuses.filter((c) => c.publication_status === 'published' && !c.archived_at).length,
          education_units: scopedUnits.filter((u) => !u.archived_at).length,
          active_admins: session.is_super_admin
            ? store.admins.filter((a) => a.account_status === 'ACTIVE').length
            : store.admins.filter(
                (a) =>
                  a.account_status === 'ACTIVE' &&
                  a.assignments.some((asg) => asg.is_active && asg.campus_id && scopedCampusIds.includes(asg.campus_id))
              ).length,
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
        applicants_by_level: store.education_levels.map((el) => ({
          level_code: el.code,
          count: scopedApps.filter((a) => store.units.find((u) => u.id === a.education_unit_id)?.education_level_id === el.id).length,
        })),
        recent_audit_logs: scopedLogs.slice(0, 12),
      });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  // ---- CAMPUSES ----
  app.get('/api/admin/campuses', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const data = await listAdminCampusesFromSupabase(supabase, session);
        res.json(data);
        return;
      }
      const store = getPreviewStoreOrThrow();
      const list = session.is_super_admin
        ? store.campuses
        : store.campuses.filter((c) => session.allowed_campus_ids.includes(c.id));
      res.json({ campuses: list, education_levels: store.education_levels });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  const createCampusSchema = z.object({
    short_name: z.string().min(3).max(80),
    full_name: z.string().min(5).max(140),
    code: z.string().min(3).max(24),
    slug: z.string().min(2).max(50),
    location_label: z.string().min(2).max(100),
    address: z.string().max(300).optional().nullable(),
    province: z.string().max(80).optional().nullable(),
    regency_city: z.string().max(80).optional().nullable(),
    district: z.string().max(80).optional().nullable(),
    google_maps_url: z.string().max(300).optional().nullable(),
    whatsapp_primary: z.string().max(25).optional().nullable(),
    email: z.string().email().optional().or(z.literal('')).nullable(),
    principal_name: z.string().max(120).optional().nullable(),
    principal_welcome: z.string().max(1500).optional().nullable(),
    description: z.string().max(1500).optional().nullable(),
    vision: z.string().max(600).optional().nullable(),
    mission: z.string().max(1200).optional().nullable(),
    operational_status: z.enum(['dalam_persiapan', 'aktif', 'nonaktif', 'diarsipkan']).default('dalam_persiapan'),
    publication_status: z.enum(['draft', 'published']).default('draft'),
    theme_mode: z.enum(['inherit', 'custom']).default('inherit'),
    level_ids: z.array(z.string()).min(1).optional(),
  });

  app.post('/api/admin/campuses', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      if (!session.is_super_admin) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Hanya Super Admin Pusat yang dapat menambahkan kampus baru.' });
        return;
      }
      const parsed = createCampusSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Data kampus tidak valid.', details: parsed.error.flatten() });
        return;
      }

      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const result = await createCampusInSupabase(supabase, session, parsed.data);
        res.status(201).json(result);
        return;
      }

      const store = getPreviewStoreOrThrow();
      const data = parsed.data;
      const slug = normalizeSlug(data.slug);
      if (!slug || store.campuses.some((c) => c.slug === slug)) {
        throw new RepoHttpError(409, 'DUPLICATE_SLUG', 'Slug URL kampus sudah digunakan atau tidak valid.');
      }
      if (store.campuses.some((c) => c.code.toUpperCase() === data.code.trim().toUpperCase())) {
        throw new RepoHttpError(409, 'DUPLICATE_CODE', 'Kode kampus sudah terdaftar.');
      }
      if (data.google_maps_url && !isSafeHttpUrl(data.google_maps_url)) {
        throw new RepoHttpError(400, 'INVALID_URL', 'Tautan Google Maps harus berupa URL HTTP/HTTPS yang valid.');
      }

      const nowIso = new Date().toISOString();
      const newCampus: Campus = {
        id: crypto.randomUUID(),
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
        whatsapp_primary: data.whatsapp_primary ? normalizeWhatsappNumber(data.whatsapp_primary) : null,
        email: data.email?.trim() || null,
        logo_url: OFFICIAL_ASSETS.mainLogo,
        building_image_url: null,
        hero_image_url: null,
        principal_name: data.principal_name?.trim() || null,
        principal_photo_url: null,
        principal_welcome: data.principal_welcome?.trim() || null,
        description: data.description?.trim() || null,
        history: null,
        vision: data.vision?.trim() || null,
        mission: data.mission?.trim() || null,
        theme_mode: data.theme_mode,
        operational_status: data.operational_status,
        publication_status: data.publication_status,
        sort_order: store.campuses.length + 1,
        archived_at: null,
        created_at: nowIso,
        updated_at: nowIso,
      };
      store.campuses.push(newCampus);

      const selectedLevelIds = data.level_ids && data.level_ids.length > 0
        ? data.level_ids
        : store.education_levels.filter((el) => el.is_default).map((el) => el.id);

      const createdUnits: CampusEducationUnit[] = [];
      selectedLevelIds.forEach((levelId, idx) => {
        const level = store.education_levels.find((el) => el.id === levelId);
        if (!level) return;
        const unit: CampusEducationUnit = {
          id: crypto.randomUUID(),
          campus_id: newCampus.id,
          education_level_id: level.id,
          level_code: level.code,
          level_name: level.name,
          unit_name: `${level.name} ${newCampus.short_name}`,
          slug: level.slug,
          logo_url: getOfficialUnitLogo(level.code).src,
          profile_summary: level.description,
          principal_name: null,
          curriculum_summary: 'Mengintegrasikan pendidikan Al-Qur’an, adab, akhlak, dan akademik sesuai jenjang usia.',
          learning_targets: null,
          study_schedule: null,
          operational_status: newCampus.operational_status,
          publication_status: newCampus.publication_status,
          sort_order: idx + 1,
          archived_at: null,
        };
        store.units.push(unit);
        createdUnits.push(unit);
      });

      store.admission_periods.push({
        id: crypto.randomUUID(),
        campus_id: newCampus.id,
        education_unit_id: null,
        academic_year_label: '2027/2028',
        wave_name: `SPMB Tahun Ajaran ${OFFICIAL_BROCHURE_SPMB_2027.academicYear}`,
        start_date: '2026-11-22',
        end_date: '2027-06-30',
        quota: 100,
        registered_count: 0,
        requirements: 'Mengisi formulir pendaftaran daring dan menyetujui pernyataan perlindungan data pribadi.',
        selection_schedule: 'Akan diumumkan oleh panitia SPMB kampus.',
        reregistration_schedule: 'Akan diumumkan oleh panitia SPMB kampus.',
        is_open: newCampus.publication_status === 'published',
        publication_status: newCampus.publication_status,
      });

      if (newCampus.whatsapp_primary && data.whatsapp_primary) {
        store.contacts.push({
          id: crypto.randomUUID(),
          campus_id: newCampus.id,
          education_unit_id: null,
          display_name: 'Admin 1',
          phone_number: data.whatsapp_primary.trim(),
          whatsapp_number: newCampus.whatsapp_primary,
          position: `Admin ${newCampus.short_name}`,
          photo_url: null,
          service_hours: 'Senin–Sabtu, jam layanan operasional sekolah',
          default_message: null,
          is_primary: true,
          is_active: true,
          sort_order: 1,
        });
      }

      appendPreviewAudit(session, 'CAMPUS_CREATED', 'campuses', newCampus.id, newCampus.id, `Menambahkan kampus baru ${newCampus.short_name} (${newCampus.code}).`);
      res.status(201).json({ campus: newCampus, units: createdUnits });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.patch('/api/admin/campuses/:id', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const campusId = String(req.params.id);
      if (!canManageCampus(session, campusId)) {
        res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Anda tidak memiliki izin mengubah profil kampus ini.' });
        return;
      }
      const body = req.body as Partial<Campus>;
      if (!session.is_super_admin && (body.archived_at !== undefined || body.slug !== undefined || body.code !== undefined)) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Hanya Super Admin yang dapat mengubah kode, slug, atau mengarsipkan kampus.' });
        return;
      }

      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const updated = await updateCampusInSupabase(supabase, session, campusId, body);
        res.json({ campus: updated });
        return;
      }

      const store = getPreviewStoreOrThrow();
      const campus = store.campuses.find((c) => c.id === campusId);
      if (!campus) throw new RepoHttpError(404, 'NOT_FOUND', 'Kampus tidak ditemukan.');
      if (body.google_maps_url && !isSafeHttpUrl(body.google_maps_url)) {
        throw new RepoHttpError(400, 'INVALID_URL', 'URL Google Maps tidak valid.');
      }

      const allowedFields: Array<keyof Campus> = [
        'short_name', 'full_name', 'location_label', 'address', 'province', 'regency_city', 'district',
        'google_maps_url', 'email', 'logo_url', 'building_image_url', 'hero_image_url', 'principal_name',
        'principal_photo_url', 'principal_welcome', 'description', 'history', 'vision', 'mission',
        'theme_mode', 'operational_status', 'publication_status',
      ];
      for (const key of allowedFields) {
        if (body[key] !== undefined) (campus as unknown as Record<string, unknown>)[key] = body[key];
      }
      if (session.is_super_admin && body.archived_at !== undefined) campus.archived_at = body.archived_at;
      campus.updated_at = new Date().toISOString();
      appendPreviewAudit(session, 'CAMPUS_UPDATED', 'campuses', campus.id, campus.id, `Memperbarui informasi kampus ${campus.short_name}.`);
      res.json({ campus });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  // ---- EDUCATION LEVELS & UNITS ----
  app.get('/api/admin/units', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const campusFilter = typeof req.query.campus_id === 'string' && req.query.campus_id ? req.query.campus_id : null;
      if (campusFilter && !canManageCampus(session, campusFilter)) {
        res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Akses unit pendidikan kampus lain ditolak.' });
        return;
      }

      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const data = await listUnitsFromSupabase(supabase, session, campusFilter);
        res.json(data);
        return;
      }

      const store = getPreviewStoreOrThrow();
      const units = store.units.filter((u) =>
        campusFilter ? u.campus_id === campusFilter : session.is_super_admin || session.allowed_campus_ids.includes(u.campus_id)
      );
      res.json({ units, education_levels: store.education_levels });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post('/api/admin/education-levels', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      if (!session.is_super_admin) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Hanya Super Admin yang dapat menambah master jenjang pendidikan.' });
        return;
      }
      const parsed = z.object({
        code: z.string().min(2).max(20),
        name: z.string().min(2).max(40),
        full_name: z.string().min(3).max(100),
        age_character: z.string().min(3).max(120),
        description: z.string().min(5).max(400),
      }).safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Data jenjang tidak valid.' });
        return;
      }

      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const created = await createEducationLevelInSupabase(supabase, session, parsed.data);
        res.status(201).json({ education_level: created });
        return;
      }

      const store = getPreviewStoreOrThrow();
      const slug = normalizeSlug(parsed.data.code);
      if (store.education_levels.some((l) => l.slug === slug)) {
        throw new RepoHttpError(409, 'DUPLICATE_LEVEL', 'Kode jenjang pendidikan sudah ada.');
      }
      const created = {
        id: crypto.randomUUID(),
        code: parsed.data.code.trim().toUpperCase(),
        slug,
        name: parsed.data.name.trim(),
        full_name: parsed.data.full_name.trim(),
        age_character: parsed.data.age_character.trim(),
        description: parsed.data.description.trim(),
        is_default: false,
        is_active: true,
        sort_order: store.education_levels.length + 1,
      };
      store.education_levels.push(created);
      appendPreviewAudit(session, 'EDUCATION_LEVEL_CREATED', 'education_levels', created.id, null, `Menambah jenjang pendidikan baru: ${created.name}.`);
      res.status(201).json({ education_level: created });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post('/api/admin/units', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const parsed = z.object({
        campus_id: z.string().min(5),
        education_level_id: z.string().min(5),
        operational_status: z.enum(['dalam_persiapan', 'aktif', 'nonaktif', 'diarsipkan']).default('dalam_persiapan'),
        publication_status: z.enum(['draft', 'published']).default('draft'),
      }).safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Parameter unit pendidikan tidak valid.' });
        return;
      }
      if (!canManageCampus(session, parsed.data.campus_id)) {
        res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Anda tidak berwenang menambah unit di kampus lain.' });
        return;
      }

      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const unit = await createUnitInSupabase(supabase, session, parsed.data);
        res.status(201).json({ unit });
        return;
      }

      const store = getPreviewStoreOrThrow();
      const campus = store.campuses.find((c) => c.id === parsed.data.campus_id);
      const level = store.education_levels.find((l) => l.id === parsed.data.education_level_id);
      if (!campus || !level) throw new RepoHttpError(404, 'NOT_FOUND', 'Kampus atau jenjang pendidikan tidak ditemukan.');
      if (store.units.some((u) => u.campus_id === campus.id && u.education_level_id === level.id)) {
        throw new RepoHttpError(409, 'DUPLICATE_UNIT', 'Jenjang tersebut sudah terdaftar pada kampus ini.');
      }
      const unit: CampusEducationUnit = {
        id: crypto.randomUUID(),
        campus_id: campus.id,
        education_level_id: level.id,
        level_code: level.code,
        level_name: level.name,
        unit_name: `${level.name} ${campus.short_name}`,
        slug: level.slug,
        logo_url: getOfficialUnitLogo(level.code).src,
        profile_summary: level.description,
        principal_name: null,
        curriculum_summary: 'Mengintegrasikan pendidikan Al-Qur’an, adab, akhlak, dan akademik sesuai perkembangan anak.',
        learning_targets: null,
        study_schedule: null,
        operational_status: parsed.data.operational_status,
        publication_status: parsed.data.publication_status,
        sort_order: store.units.filter((u) => u.campus_id === campus.id).length + 1,
        archived_at: null,
      };
      store.units.push(unit);
      appendPreviewAudit(session, 'UNIT_CREATED', 'campus_education_units', unit.id, campus.id, `Menambahkan unit ${unit.unit_name}.`);
      res.status(201).json({ unit });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.patch('/api/admin/units/:id', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const unitId = String(req.params.id);
      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const unit = await updateUnitInSupabase(supabase, session, unitId, req.body || {}, canManageCampus);
        res.json({ unit });
        return;
      }

      const store = getPreviewStoreOrThrow();
      const unit = store.units.find((u) => u.id === unitId);
      if (!unit) throw new RepoHttpError(404, 'NOT_FOUND', 'Unit pendidikan tidak ditemukan.');
      if (!canManageCampus(session, unit.campus_id)) {
        throw new RepoHttpError(403, 'FORBIDDEN_CROSS_CAMPUS', 'Anda tidak dapat mengubah unit kampus lain.');
      }
      if (req.body.campus_id && req.body.campus_id !== unit.campus_id) {
        throw new RepoHttpError(403, 'FORBIDDEN_TRANSFER', 'Pemindahan unit antar kampus tidak diizinkan.');
      }
      const editable: Array<keyof CampusEducationUnit> = [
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
      for (const k of editable) {
        if (req.body[k] !== undefined) (unit as unknown as Record<string, unknown>)[k] = req.body[k];
      }
      appendPreviewAudit(session, 'UNIT_UPDATED', 'campus_education_units', unit.id, unit.campus_id, `Memperbarui unit ${unit.unit_name}.`);
      res.json({ unit });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  // ---- REAL ADMIN ACCOUNTS & RBAC MANAGEMENT (SUPER ADMIN ONLY) ----
  app.get('/api/admin/admins', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      if (!session.is_super_admin) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Manajemen akun admin dan hak akses hanya untuk Super Admin Pusat.' });
        return;
      }
      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const admins = await listAdminsFromSupabase(supabase);
        res.json({ admins, mode: 'supabase' });
        return;
      }
      const store = getPreviewStoreOrThrow();
      res.json({ admins: store.admins, mode: 'preview' });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  const createAdminSchema = z.object({
    email: z.string().email(),
    full_name: z.string().min(2).max(100),
    phone: z.string().max(30).optional().nullable(),
    temporary_password: z.string().min(8).max(72).optional().or(z.literal('')).nullable(),
    role_code: z.enum(['SUPER_ADMIN', 'CAMPUS_ADMIN', 'EDUCATION_ADMIN', 'CONTENT_EDITOR', 'PPDB_ADMIN']),
    campus_id: z.string().nullable(),
    education_unit_id: z.string().nullable().optional(),
  });

  app.post('/api/admin/admins', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      if (!session.is_super_admin) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Hanya Super Admin yang dapat membuat akun admin baru.' });
        return;
      }
      const parsed = createAdminSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: 'VALIDATION_ERROR',
          message: 'Data akun admin tidak valid. Pastikan email benar, nama minimal 2 karakter, dan password (jika diisi) minimal 8 karakter.',
        });
        return;
      }

      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const result = await createAdminInSupabase(supabase, session, {
          ...parsed.data,
          campus_id: parsed.data.campus_id ?? null,
        });
        res.status(201).json(result);
        return;
      }

      const store = getPreviewStoreOrThrow();
      const { email, full_name, phone, role_code, campus_id, education_unit_id } = parsed.data;
      if (role_code !== 'SUPER_ADMIN' && !campus_id) {
        throw new RepoHttpError(400, 'CAMPUS_REQUIRED', 'Role non-Super Admin wajib memiliki penugasan kampus.');
      }
      if (store.admins.some((a) => a.email.toLowerCase() === email.toLowerCase())) {
        throw new RepoHttpError(409, 'DUPLICATE_EMAIL', 'Email admin sudah terdaftar.');
      }
      const nowIso = new Date().toISOString();
      const userId = crypto.randomUUID();
      const newAdmin = {
        id: userId,
        email: email.trim().toLowerCase(),
        full_name: full_name.trim(),
        phone: phone?.trim() || null,
        account_status: 'ACTIVE' as const,
        mfa_enforced: role_code === 'SUPER_ADMIN',
        created_at: nowIso,
        assignments: [
          {
            id: crypto.randomUUID(),
            user_id: userId,
            role_code,
            campus_id: role_code === 'SUPER_ADMIN' ? null : campus_id,
            education_unit_id: education_unit_id || null,
            is_active: true,
            created_by: session.user_id,
            created_at: nowIso,
          },
        ],
      };
      store.admins.push(newAdmin);
      appendPreviewAudit(session, 'ADMIN_CREATED', 'profiles', newAdmin.id, campus_id, `Membuat akun admin ${newAdmin.email} (${role_code}).`);
      res.status(201).json({ admin: newAdmin, invite_sent: false });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.patch('/api/admin/admins/:id', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      if (!session.is_super_admin) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Hanya Super Admin yang dapat mengedit profil admin.' });
        return;
      }
      const parsed = z.object({
        full_name: z.string().min(2).max(100).optional(),
        phone: z.string().max(30).nullable().optional(),
      }).safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Data profil admin tidak valid.' });
        return;
      }

      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const admin = await updateAdminProfileInSupabase(supabase, session, String(req.params.id), parsed.data);
        res.json({ admin });
        return;
      }

      const store = getPreviewStoreOrThrow();
      const target = store.admins.find((a) => a.id === req.params.id);
      if (!target) throw new RepoHttpError(404, 'NOT_FOUND', 'Akun admin tidak ditemukan.');
      if (parsed.data.full_name) target.full_name = parsed.data.full_name.trim();
      if (parsed.data.phone !== undefined) target.phone = parsed.data.phone ? parsed.data.phone.trim() : null;
      appendPreviewAudit(session, 'ADMIN_PROFILE_UPDATED', 'profiles', target.id, null, `Memperbarui profil admin ${target.email}.`);
      res.json({ admin: target });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post('/api/admin/admins/:id/reset-password', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      if (!session.is_super_admin) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Hanya Super Admin yang dapat mereset password admin.' });
        return;
      }
      const newPassword = typeof req.body?.new_password === 'string' && req.body.new_password.trim()
        ? req.body.new_password.trim()
        : undefined;
      if (newPassword && newPassword.length < 8) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Password baru minimal 8 karakter.' });
        return;
      }

      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const result = await resetAdminPasswordInSupabase(supabase, session, String(req.params.id), newPassword);
        res.json(result);
        return;
      }

      const store = getPreviewStoreOrThrow();
      const target = store.admins.find((a) => a.id === req.params.id);
      if (!target) throw new RepoHttpError(404, 'NOT_FOUND', 'Akun admin tidak ditemukan.');
      appendPreviewAudit(session, 'ADMIN_PASSWORD_RESET', 'profiles', target.id, null, `Reset password admin ${target.email} (dev lokal).`);
      res.json({ method: newPassword ? 'password_updated' : 'recovery_email_sent', email: target.email });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.patch('/api/admin/admins/:id/status', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      if (!session.is_super_admin) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Hanya Super Admin yang dapat mengubah status akun admin.' });
        return;
      }
      const statusParsed = z.enum(['ACTIVE', 'SUSPENDED', 'INACTIVE']).safeParse(req.body.account_status);
      if (!statusParsed.success) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Status akun tidak valid.' });
        return;
      }

      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const admin = await updateAdminStatusInSupabase(supabase, session, String(req.params.id), statusParsed.data);
        res.json({ admin });
        return;
      }

      const store = getPreviewStoreOrThrow();
      const target = store.admins.find((a) => a.id === req.params.id);
      if (!target) throw new RepoHttpError(404, 'NOT_FOUND', 'Akun admin tidak ditemukan.');
      if (target.id === session.user_id && statusParsed.data !== 'ACTIVE') {
        throw new RepoHttpError(400, 'SELF_ACTION_BLOCKED', 'Super Admin tidak dapat menonaktifkan akun sendiri.');
      }
      target.account_status = statusParsed.data;
      appendPreviewAudit(session, 'ADMIN_STATUS_CHANGED', 'profiles', target.id, null, `Mengubah status akun ${target.email} menjadi ${target.account_status}.`);
      res.json({ admin: target });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post('/api/admin/admins/:id/assignments', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      if (!session.is_super_admin) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Hanya Super Admin yang dapat mengubah penugasan admin.' });
        return;
      }
      const parsed = z.object({
        role_code: z.enum(['SUPER_ADMIN', 'CAMPUS_ADMIN', 'EDUCATION_ADMIN', 'CONTENT_EDITOR', 'PPDB_ADMIN']),
        campus_id: z.string().nullable(),
        education_unit_id: z.string().nullable().optional(),
      }).safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Penugasan tidak valid.' });
        return;
      }

      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const admin = await addAdminAssignmentInSupabase(supabase, session, String(req.params.id), {
          ...parsed.data,
          campus_id: parsed.data.campus_id ?? null,
        });
        res.status(201).json({ admin });
        return;
      }

      const store = getPreviewStoreOrThrow();
      const target = store.admins.find((a) => a.id === req.params.id);
      if (!target) throw new RepoHttpError(404, 'NOT_FOUND', 'Akun admin tidak ditemukan.');
      const asg = {
        id: crypto.randomUUID(),
        user_id: target.id,
        role_code: parsed.data.role_code,
        campus_id: parsed.data.role_code === 'SUPER_ADMIN' ? null : parsed.data.campus_id,
        education_unit_id: parsed.data.education_unit_id || null,
        is_active: true,
        created_by: session.user_id,
        created_at: new Date().toISOString(),
      };
      target.assignments.push(asg);
      appendPreviewAudit(session, 'ASSIGNMENT_ADDED', 'admin_assignments', asg.id, asg.campus_id, `Menambahkan penugasan ${asg.role_code} untuk ${target.email}.`);
      res.status(201).json({ admin: target });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.patch('/api/admin/assignments/:assignmentId/revoke', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      if (!session.is_super_admin) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Hanya Super Admin yang dapat mencabut penugasan admin.' });
        return;
      }
      const isActive = Boolean(req.body.is_active);
      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const assignment = await revokeAdminAssignmentInSupabase(supabase, session, String(req.params.assignmentId), isActive);
        res.json({ assignment });
        return;
      }

      const store = getPreviewStoreOrThrow();
      for (const adm of store.admins) {
        const found = adm.assignments.find((asg) => asg.id === req.params.assignmentId);
        if (found) {
          if (adm.id === session.user_id && found.role_code === 'SUPER_ADMIN' && !isActive) {
            throw new RepoHttpError(400, 'SELF_REVOKE_BLOCKED', 'Tidak dapat mencabut penugasan Super Admin Anda sendiri.');
          }
          found.is_active = isActive;
          appendPreviewAudit(session, isActive ? 'ASSIGNMENT_RESTORED' : 'ASSIGNMENT_REVOKED', 'admin_assignments', found.id, found.campus_id, `${isActive ? 'Mengaktifkan' : 'Mencabut'} penugasan ${found.role_code}.`);
          res.json({ assignment: found });
          return;
        }
      }
      throw new RepoHttpError(404, 'NOT_FOUND', 'Penugasan tidak ditemukan.');
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  // ---- ORGANIZATION & DYNAMIC THEME MANAGEMENT ----
  app.get('/api/admin/organization', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const data = await getOrganizationAndThemesFromSupabase(supabase, session);
        res.json(data);
        return;
      }
      const store = getPreviewStoreOrThrow();
      res.json({
        organization: store.organization,
        themes: session.is_super_admin
          ? store.themes
          : store.themes.filter((t) => t.scope === 'global' || (t.campus_id && session.allowed_campus_ids.includes(t.campus_id))),
      });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.patch('/api/admin/organization', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      if (!session.is_super_admin) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Hanya Super Admin yang dapat mengubah identitas website pusat.' });
        return;
      }
      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const organization = await updateOrganizationInSupabase(supabase, session, req.body || {});
        res.json({ organization });
        return;
      }
      const store = getPreviewStoreOrThrow();
      const allowed = [
        'official_name', 'abbreviation', 'motto', 'tagline', 'vision', 'description',
        'logo_url', 'favicon_url', 'hero_headline', 'hero_subheadline', 'hero_mode',
        'hero_desktop_image_url', 'hero_mobile_image_url', 'hero_video_url', 'hero_overlay_opacity',
      ] as const;
      for (const key of allowed) {
        if (req.body[key] !== undefined) (store.organization as unknown as Record<string, unknown>)[key] = req.body[key];
      }
      store.organization.updated_at = new Date().toISOString();
      appendPreviewAudit(session, 'ORG_UPDATED', 'organization_settings', store.organization.id, null, 'Memperbarui identitas & pengaturan hero website pusat SQPS.');
      res.json({ organization: store.organization });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.patch('/api/admin/theme', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const scope = req.body.scope === 'campus' ? 'campus' : 'global';
      const campusId = scope === 'campus' ? String(req.body.campus_id || '') : null;
      const mode: 'draft' | 'publish' = req.body.mode === 'draft' ? 'draft' : 'publish';

      if (scope === 'global' && !session.is_super_admin) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Hanya Super Admin yang dapat mengubah tema visual global.' });
        return;
      }
      if (scope === 'campus' && !canManageCampus(session, campusId)) {
        res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Anda tidak berwenang mengubah tema visual kampus lain.' });
        return;
      }

      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const theme = await saveThemeInSupabase(supabase, session, req.body || {}, mode);
        res.json({ theme });
        return;
      }

      const store = getPreviewStoreOrThrow();
      const hexRegex = /^#[0-9A-Fa-f]{6}$/;
      let target = store.themes.find((t) => t.scope === scope && t.campus_id === campusId);
      if (!target) {
        target = {
          id: crypto.randomUUID(),
          scope,
          campus_id: campusId,
          ...DEFAULT_OFFICIAL_THEME,
          updated_at: new Date().toISOString(),
        };
        store.themes.push(target);
      }

      const colorKeys = [
        'primary_color', 'secondary_color', 'accent_color', 'background_color', 'surface_color',
        'ink_color', 'heading_color', 'header_color', 'footer_color', 'sidebar_color', 'button_color',
      ] as const;

      const updates: Partial<ThemeSettings> = {};
      for (const ck of colorKeys) {
        if (typeof req.body[ck] === 'string' && hexRegex.test(req.body[ck])) updates[ck] = req.body[ck];
      }
      if (typeof req.body.display_font === 'string') updates.display_font = req.body.display_font;
      if (typeof req.body.body_font === 'string') updates.body_font = req.body.body_font;
      if (typeof req.body.base_font_size === 'number' && req.body.base_font_size >= 13 && req.body.base_font_size <= 20) {
        updates.base_font_size = req.body.base_font_size;
      }
      if (req.body.border_radius_style === 'sharp' || req.body.border_radius_style === 'refined' || req.body.border_radius_style === 'soft') {
        updates.border_radius_style = req.body.border_radius_style;
      }
      for (const uKey of ['logo_url', 'favicon_url', 'footer_logo_url', 'hero_background_url'] as const) {
        if (req.body[uKey] !== undefined) {
          const val = req.body[uKey] ? String(req.body[uKey]).trim() : null;
          if (val && !isSafeAssetOrHttpUrl(val)) throw new RepoHttpError(400, 'INVALID_URL', `URL ${uKey} tidak valid.`);
          updates[uKey] = val;
        }
      }
      if (typeof req.body.preset_name === 'string') updates.preset_name = req.body.preset_name;

      if (mode === 'draft') {
        target.theme_status = 'draft';
        target.draft_config = updates;
      } else {
        Object.assign(target, updates);
        target.theme_status = 'published';
        target.draft_config = null;
      }
      target.updated_at = new Date().toISOString();

      const revCount = store.revisions.filter((r) => r.resource_type === 'theme_settings' && r.resource_id === target!.id).length;
      store.revisions.unshift({
        id: crypto.randomUUID(),
        resource_type: 'theme_settings',
        resource_id: target.id,
        campus_id: campusId,
        version_number: revCount + 1,
        snapshot: { ...target },
        change_summary: `${mode === 'draft' ? 'Draft' : 'Publish'} tema ${scope === 'global' ? 'Global' : 'Kampus'} (${target.preset_name || 'Kustom'})`,
        actor_email: session.email,
        created_at: target.updated_at,
      });

      appendPreviewAudit(session, mode === 'draft' ? 'THEME_DRAFT_SAVED' : 'THEME_PUBLISHED', 'theme_settings', target.id, campusId, `Memperbarui tema (${scope}).`);
      res.json({ theme: target });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post('/api/admin/theme/reset', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const scope = req.body.scope === 'campus' ? 'campus' : 'global';
      const campusId = scope === 'campus' ? String(req.body.campus_id || '') : null;

      if (scope === 'global' && !session.is_super_admin) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Hanya Super Admin yang dapat mereset tema global.' });
        return;
      }
      if (scope === 'campus' && !canManageCampus(session, campusId)) {
        res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Anda tidak berwenang mereset tema kampus lain.' });
        return;
      }

      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const theme = await saveThemeInSupabase(supabase, session, { scope, campus_id: campusId }, 'reset');
        res.json({ theme });
        return;
      }

      const store = getPreviewStoreOrThrow();
      let target = store.themes.find((t) => t.scope === scope && t.campus_id === campusId);
      if (!target) {
        target = { id: crypto.randomUUID(), scope, campus_id: campusId, ...DEFAULT_OFFICIAL_THEME, updated_at: new Date().toISOString() };
        store.themes.push(target);
      } else {
        Object.assign(target, DEFAULT_OFFICIAL_THEME, { updated_at: new Date().toISOString() });
      }
      appendPreviewAudit(session, 'THEME_RESET', 'theme_settings', target.id, campusId, `Mereset tema (${scope}) ke tema resmi SQPS.`);
      res.json({ theme: target });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.get('/api/admin/theme/history', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const campusId = typeof req.query.campus_id === 'string' && req.query.campus_id ? req.query.campus_id : null;
      if (!campusId && !session.is_super_admin) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Riwayat tema global hanya untuk Super Admin.' });
        return;
      }
      if (campusId && !canManageCampus(session, campusId)) {
        res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Akses riwayat tema kampus lain ditolak.' });
        return;
      }

      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const revisions = await listThemeHistoryFromSupabase(supabase, campusId);
        res.json({ revisions });
        return;
      }
      const store = getPreviewStoreOrThrow();
      const revisions = store.revisions
        .filter((r) => r.resource_type === 'theme_settings' && r.campus_id === campusId)
        .slice(0, 20);
      res.json({ revisions });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post('/api/admin/theme/restore/:revisionId', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const revisionId = String(req.params.revisionId);
      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const theme = await restoreThemeRevisionInSupabase(supabase, session, revisionId, canManageCampus);
        res.json({ theme });
        return;
      }

      const store = getPreviewStoreOrThrow();
      const rev = store.revisions.find((r) => r.id === revisionId && r.resource_type === 'theme_settings');
      if (!rev) throw new RepoHttpError(404, 'NOT_FOUND', 'Riwayat tema tidak ditemukan.');
      if (rev.campus_id === null && !session.is_super_admin) throw new RepoHttpError(403, 'FORBIDDEN', 'Hanya Super Admin.');
      if (rev.campus_id && !canManageCampus(session, rev.campus_id)) throw new RepoHttpError(403, 'FORBIDDEN_CROSS_CAMPUS', 'Ditolak.');

      let target = store.themes.find((t) => t.id === rev.resource_id);
      if (!target) {
        target = {
          id: rev.resource_id,
          scope: rev.campus_id ? 'campus' : 'global',
          campus_id: rev.campus_id,
          ...DEFAULT_OFFICIAL_THEME,
          updated_at: new Date().toISOString(),
        };
        store.themes.push(target);
      }
      Object.assign(target, rev.snapshot, { theme_status: 'published', draft_config: null, updated_at: new Date().toISOString() });
      appendPreviewAudit(session, 'THEME_RESTORED', 'theme_settings', target.id, rev.campus_id, `Memulihkan tema versi #${rev.version_number}.`);
      res.json({ theme: target });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  // ---- VISUAL SMART CMS SECTIONS ----
  app.get('/api/admin/sections', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const campusId = typeof req.query.campus_id === 'string' && req.query.campus_id ? req.query.campus_id : null;
      if (campusId && !canEditContent(session, campusId)) {
        res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Akses CMS kampus lain ditolak.' });
        return;
      }
      if (!campusId && !session.is_super_admin) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Hanya Super Admin yang dapat mengelola section Website Pusat.' });
        return;
      }

      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const data = await listSectionsAndRevisionsFromSupabase(supabase, campusId);
        res.json(data);
        return;
      }

      const store = getPreviewStoreOrThrow();
      const sections = store.sections.filter((s) => s.campus_id === campusId).sort((a, b) => a.sort_order - b.sort_order);
      const revisions = store.revisions.filter((r) => r.resource_type === 'page_sections' && r.campus_id === campusId).slice(0, 20);
      res.json({ sections, revisions });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post('/api/admin/sections', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const campusId = req.body.campus_id ? String(req.body.campus_id) : null;
      if (!canEditContent(session, campusId)) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Tidak memiliki izin menambah section pada lingkup ini.' });
        return;
      }

      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const section = await createSectionInSupabase(supabase, session, { ...req.body, campus_id: campusId });
        res.status(201).json({ section });
        return;
      }

      const store = getPreviewStoreOrThrow();
      const rawDraft = req.body.draft_payload && typeof req.body.draft_payload === 'object' ? { ...req.body.draft_payload } : {};
      if (typeof rawDraft.bodyHtml === 'string') rawDraft.bodyHtml = sanitizeServerHtml(rawDraft.bodyHtml);
      const section: PageSection = {
        id: crypto.randomUUID(),
        page_slug: campusId ? 'campus_home' : 'home',
        campus_id: campusId,
        section_type: req.body.section_type || 'rich_text',
        title: String(req.body.title || 'Section Baru').trim(),
        subtitle: String(req.body.subtitle || '').trim(),
        draft_payload: rawDraft,
        published_payload: null,
        is_visible: true,
        publication_status: 'draft',
        sort_order: store.sections.filter((s) => s.campus_id === campusId).length + 1,
        updated_at: new Date().toISOString(),
      };
      store.sections.push(section);
      appendPreviewAudit(session, 'CMS_SECTION_CREATED', 'page_sections', section.id, campusId, `Menambah section draft "${section.title}".`);
      res.status(201).json({ section });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.patch('/api/admin/sections/:id', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const sectionId = String(req.params.id);
      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const section = await updateSectionInSupabase(supabase, session, sectionId, req.body || {}, canEditContent);
        res.json({ section });
        return;
      }

      const store = getPreviewStoreOrThrow();
      const section = store.sections.find((s) => s.id === sectionId);
      if (!section) throw new RepoHttpError(404, 'NOT_FOUND', 'Section tidak ditemukan.');
      if (!canEditContent(session, section.campus_id)) throw new RepoHttpError(403, 'FORBIDDEN_CROSS_CAMPUS', 'Anda tidak berwenang mengedit section ini.');
      if (typeof req.body.title === 'string') section.title = req.body.title.trim();
      if (typeof req.body.subtitle === 'string') section.subtitle = req.body.subtitle.trim();
      if (typeof req.body.is_visible === 'boolean') section.is_visible = req.body.is_visible;
      if (typeof req.body.sort_order === 'number') section.sort_order = req.body.sort_order;
      if (req.body.draft_payload && typeof req.body.draft_payload === 'object') {
        const sanitized = { ...req.body.draft_payload };
        if (typeof sanitized.bodyHtml === 'string') sanitized.bodyHtml = sanitizeServerHtml(sanitized.bodyHtml);
        section.draft_payload = sanitized;
      }
      section.updated_at = new Date().toISOString();
      appendPreviewAudit(session, 'CMS_DRAFT_SAVED', 'page_sections', section.id, section.campus_id, `Menyimpan draft section "${section.title}".`);
      res.json({ section });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post('/api/admin/sections/:id/publish', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const sectionId = String(req.params.id);
      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const section = await publishSectionInSupabase(supabase, session, sectionId, canEditContent);
        res.json({ section });
        return;
      }

      const store = getPreviewStoreOrThrow();
      const section = store.sections.find((s) => s.id === sectionId);
      if (!section) throw new RepoHttpError(404, 'NOT_FOUND', 'Section tidak ditemukan.');
      if (!canEditContent(session, section.campus_id)) throw new RepoHttpError(403, 'FORBIDDEN_CROSS_CAMPUS', 'Ditolak.');

      const existingCount = store.revisions.filter((r) => r.resource_id === section.id).length;
      store.revisions.unshift({
        id: crypto.randomUUID(),
        resource_type: 'page_sections',
        resource_id: section.id,
        campus_id: section.campus_id,
        version_number: existingCount + 1,
        snapshot: { title: section.title, subtitle: section.subtitle, payload: section.published_payload || section.draft_payload },
        change_summary: `Publikasi revisi #${existingCount + 1} pada "${section.title}"`,
        actor_email: session.email,
        created_at: new Date().toISOString(),
      });
      section.published_payload = { ...section.draft_payload };
      section.publication_status = 'published';
      section.updated_at = new Date().toISOString();
      appendPreviewAudit(session, 'CMS_SECTION_PUBLISHED', 'page_sections', section.id, section.campus_id, `Memublikasikan section "${section.title}".`);
      res.json({ section });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post('/api/admin/revisions/:id/restore', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const revisionId = String(req.params.id);
      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const section = await restoreSectionRevisionInSupabase(supabase, session, revisionId, canEditContent);
        res.json({ section });
        return;
      }

      const store = getPreviewStoreOrThrow();
      const rev = store.revisions.find((r) => r.id === revisionId);
      if (!rev) throw new RepoHttpError(404, 'NOT_FOUND', 'Revisi tidak ditemukan.');
      if (!canEditContent(session, rev.campus_id)) throw new RepoHttpError(403, 'FORBIDDEN', 'Ditolak.');
      const section = store.sections.find((s) => s.id === rev.resource_id);
      if (!section) throw new RepoHttpError(404, 'NOT_FOUND', 'Section target tidak ditemukan.');
      const snap = rev.snapshot as { title?: string; subtitle?: string; payload?: Record<string, unknown> };
      if (snap.title) section.title = snap.title;
      if (snap.subtitle !== undefined) section.subtitle = snap.subtitle;
      if (snap.payload) section.draft_payload = { ...snap.payload };
      section.updated_at = new Date().toISOString();
      appendPreviewAudit(session, 'CMS_REVISION_RESTORED', 'page_sections', section.id, section.campus_id, `Memulihkan revisi #${rev.version_number}.`);
      res.json({ section });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.delete('/api/admin/sections/:id', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const sectionId = String(req.params.id);
      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        await deleteSectionInSupabase(supabase, session, sectionId, canEditContent);
        res.json({ ok: true });
        return;
      }

      const store = getPreviewStoreOrThrow();
      const idx = store.sections.findIndex((s) => s.id === sectionId);
      if (idx === -1) throw new RepoHttpError(404, 'NOT_FOUND', 'Section tidak ditemukan.');
      const target = store.sections[idx];
      if (!canEditContent(session, target.campus_id)) throw new RepoHttpError(403, 'FORBIDDEN_CROSS_CAMPUS', 'Ditolak.');
      store.sections.splice(idx, 1);
      appendPreviewAudit(session, 'CMS_SECTION_DELETED', 'page_sections', target.id, target.campus_id, `Menghapus section "${target.title}".`);
      res.json({ ok: true });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  // ---- CONTACTS ----
  app.get('/api/admin/contacts', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const campusFilter = typeof req.query.campus_id === 'string' && req.query.campus_id ? req.query.campus_id : null;
      if (campusFilter && !canManageCampus(session, campusFilter)) {
        res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Akses kontak kampus lain ditolak.' });
        return;
      }
      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const contacts = await listContactsFromSupabase(supabase, session, campusFilter);
        res.json({ contacts });
        return;
      }
      const store = getPreviewStoreOrThrow();
      const contacts = store.contacts
        .filter((c) => (campusFilter ? c.campus_id === campusFilter : session.is_super_admin || session.allowed_campus_ids.includes(c.campus_id)))
        .sort((a, b) => a.sort_order - b.sort_order);
      res.json({ contacts });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post('/api/admin/contacts', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const parsed = z.object({
        campus_id: z.string().min(5),
        education_unit_id: z.string().nullable().optional(),
        display_name: z.string().min(2).max(80),
        phone_number: z.string().min(8).max(25),
        position: z.string().min(2).max(80).default('Admin Kampus'),
        service_hours: z.string().max(120).default('Senin–Sabtu, jam operasional sekolah'),
        default_message: z.string().max(500).nullable().optional(),
        is_primary: z.boolean().default(false),
        is_active: z.boolean().default(true),
      }).safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Data kontak tidak valid.' });
        return;
      }
      if (!canManageCampus(session, parsed.data.campus_id)) {
        res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Anda tidak dapat menambahkan kontak untuk kampus lain.' });
        return;
      }

      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const contact = await createContactInSupabase(supabase, session, parsed.data);
        res.status(201).json({ contact });
        return;
      }

      const store = getPreviewStoreOrThrow();
      const waNormalized = normalizeWhatsappNumber(parsed.data.phone_number);
      if (!waNormalized) throw new RepoHttpError(400, 'INVALID_WHATSAPP', 'Format nomor WhatsApp tidak valid.');
      const contact = {
        id: crypto.randomUUID(),
        campus_id: parsed.data.campus_id,
        education_unit_id: parsed.data.education_unit_id || null,
        display_name: parsed.data.display_name.trim(),
        phone_number: parsed.data.phone_number.trim(),
        whatsapp_number: waNormalized,
        position: parsed.data.position.trim(),
        photo_url: null,
        service_hours: parsed.data.service_hours.trim(),
        default_message: parsed.data.default_message?.trim() || null,
        is_primary: parsed.data.is_primary,
        is_active: parsed.data.is_active,
        sort_order: store.contacts.filter((c) => c.campus_id === parsed.data.campus_id).length + 1,
      };
      store.contacts.push(contact);
      appendPreviewAudit(session, 'CONTACT_CREATED', 'contacts', contact.id, contact.campus_id, `Menambahkan kontak ${contact.display_name}.`);
      res.status(201).json({ contact });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.patch('/api/admin/contacts/:id', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const contactId = String(req.params.id);
      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const contact = await updateContactInSupabase(supabase, session, contactId, req.body || {}, canManageCampus);
        res.json({ contact });
        return;
      }

      const store = getPreviewStoreOrThrow();
      const contact = store.contacts.find((c) => c.id === contactId);
      if (!contact) throw new RepoHttpError(404, 'NOT_FOUND', 'Kontak tidak ditemukan.');
      if (!canManageCampus(session, contact.campus_id)) throw new RepoHttpError(403, 'FORBIDDEN_CROSS_CAMPUS', 'Ditolak.');
      if (req.body.campus_id && req.body.campus_id !== contact.campus_id) throw new RepoHttpError(403, 'FORBIDDEN_TRANSFER', 'Ditolak.');
      if (typeof req.body.phone_number === 'string') {
        const normalized = normalizeWhatsappNumber(req.body.phone_number);
        if (!normalized) throw new RepoHttpError(400, 'INVALID_WHATSAPP', 'Nomor WhatsApp tidak valid.');
        contact.phone_number = req.body.phone_number.trim();
        contact.whatsapp_number = normalized;
      }
      if (typeof req.body.display_name === 'string') contact.display_name = req.body.display_name.trim();
      if (typeof req.body.position === 'string') contact.position = req.body.position.trim();
      if (typeof req.body.service_hours === 'string') contact.service_hours = req.body.service_hours.trim();
      if (req.body.default_message !== undefined) contact.default_message = req.body.default_message;
      if (typeof req.body.is_primary === 'boolean') contact.is_primary = req.body.is_primary;
      if (typeof req.body.is_active === 'boolean') contact.is_active = req.body.is_active;
      appendPreviewAudit(session, 'CONTACT_UPDATED', 'contacts', contact.id, contact.campus_id, `Memperbarui kontak ${contact.display_name}.`);
      res.json({ contact });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.delete('/api/admin/contacts/:id', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const contactId = String(req.params.id);
      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        await deleteContactInSupabase(supabase, session, contactId, canManageCampus);
        res.json({ ok: true });
        return;
      }

      const store = getPreviewStoreOrThrow();
      const idx = store.contacts.findIndex((c) => c.id === contactId);
      if (idx === -1) throw new RepoHttpError(404, 'NOT_FOUND', 'Kontak tidak ditemukan.');
      const target = store.contacts[idx];
      if (!canManageCampus(session, target.campus_id)) throw new RepoHttpError(403, 'FORBIDDEN_CROSS_CAMPUS', 'Ditolak.');
      store.contacts.splice(idx, 1);
      appendPreviewAudit(session, 'CONTACT_DELETED', 'contacts', target.id, target.campus_id, `Menghapus kontak ${target.display_name}.`);
      res.json({ ok: true });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  // ---- SOCIAL MEDIA CENTER ----
  app.get('/api/admin/social', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const campusFilter = typeof req.query.campus_id === 'string' && req.query.campus_id ? req.query.campus_id : null;
      if (campusFilter && !canManageCampus(session, campusFilter)) {
        res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Akses media sosial kampus lain ditolak.' });
        return;
      }
      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const data = await listSocialFromSupabase(supabase, session, campusFilter);
        res.json(data);
        return;
      }
      const store = getPreviewStoreOrThrow();
      const accounts = store.social_accounts.filter((sa) =>
        campusFilter
          ? sa.campus_id === campusFilter || (session.is_super_admin && sa.campus_id === null)
          : session.is_super_admin || (sa.campus_id && session.allowed_campus_ids.includes(sa.campus_id))
      );
      const posts = store.social_posts.filter((sp) =>
        campusFilter ? sp.campus_id === campusFilter : session.is_super_admin || (sp.campus_id && session.allowed_campus_ids.includes(sp.campus_id))
      );
      res.json({ accounts, posts });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post('/api/admin/social/accounts', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const campusId = req.body.campus_id ? String(req.body.campus_id) : null;
      if (!canEditContent(session, campusId)) {
        res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Tidak berwenang menambahkan akun media sosial untuk lingkup ini.' });
        return;
      }
      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const account = await createSocialAccountInSupabase(supabase, session, req.body || {});
        res.status(201).json({ account });
        return;
      }
      const store = getPreviewStoreOrThrow();
      const profileUrl = String(req.body.profile_url || '').trim();
      if (!isAllowedSocialUrl(profileUrl)) {
        throw new RepoHttpError(400, 'INVALID_SOCIAL_URL', 'URL akun harus menggunakan HTTPS dari domain resmi (Instagram, Facebook, YouTube, atau TikTok).');
      }
      const account = {
        id: crypto.randomUUID(),
        campus_id: campusId,
        education_unit_id: req.body.education_unit_id || null,
        platform: req.body.platform || 'instagram',
        handle: String(req.body.handle || '').trim(),
        display_label: String(req.body.display_label || '').trim(),
        profile_url: profileUrl,
        ownership_verified: Boolean(req.body.ownership_verified && session.is_super_admin),
        is_active: true,
        sort_order: store.social_accounts.length + 1,
        sync_configured: false,
      };
      store.social_accounts.push(account);
      appendPreviewAudit(session, 'SOCIAL_ACCOUNT_ADDED', 'social_accounts', account.id, campusId, `Menambahkan akun media sosial ${account.handle}.`);
      res.status(201).json({ account });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.patch('/api/admin/social/accounts/:id', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const accountId = String(req.params.id);
      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const account = await updateSocialAccountInSupabase(supabase, session, accountId, req.body || {}, canEditContent);
        res.json({ account });
        return;
      }
      const store = getPreviewStoreOrThrow();
      const acc = store.social_accounts.find((a) => a.id === accountId);
      if (!acc) throw new RepoHttpError(404, 'NOT_FOUND', 'Akun media sosial tidak ditemukan.');
      if (!canEditContent(session, acc.campus_id)) throw new RepoHttpError(403, 'FORBIDDEN_CROSS_CAMPUS', 'Ditolak.');
      if (session.is_super_admin && req.body.campus_id !== undefined) acc.campus_id = req.body.campus_id || null;
      if (session.is_super_admin && typeof req.body.ownership_verified === 'boolean') acc.ownership_verified = req.body.ownership_verified;
      if (typeof req.body.is_active === 'boolean') acc.is_active = req.body.is_active;
      if (typeof req.body.display_label === 'string') acc.display_label = req.body.display_label.trim();
      appendPreviewAudit(session, 'SOCIAL_ACCOUNT_UPDATED', 'social_accounts', acc.id, acc.campus_id, `Memperbarui akun media sosial ${acc.handle}.`);
      res.json({ account: acc });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post('/api/admin/social/posts', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const campusId = req.body.campus_id ? String(req.body.campus_id) : null;
      if (!canEditContent(session, campusId)) {
        res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Tidak berwenang menambah postingan sosial untuk kampus lain.' });
        return;
      }
      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const post = await createSocialPostInSupabase(supabase, session, req.body || {});
        res.status(201).json({ post });
        return;
      }
      const store = getPreviewStoreOrThrow();
      const postUrl = String(req.body.post_url || '').trim();
      if (!isAllowedSocialUrl(postUrl)) throw new RepoHttpError(400, 'INVALID_SOCIAL_URL', 'Tautan postingan harus HTTPS resmi (Instagram/Facebook/YouTube/TikTok).');
      const post = {
        id: crypto.randomUUID(),
        social_account_id: req.body.social_account_id || null,
        campus_id: campusId,
        education_unit_id: req.body.education_unit_id || null,
        category: String(req.body.category || 'Kegiatan Kampus').trim(),
        platform: req.body.platform || 'instagram',
        post_url: postUrl,
        title: String(req.body.title || '').trim(),
        description: String(req.body.description || '').trim(),
        thumbnail_url: typeof req.body.thumbnail_url === 'string' && req.body.thumbnail_url.trim() ? req.body.thumbnail_url.trim() : null,
        media_type: req.body.media_type || 'photo',
        year: Number(req.body.year) || new Date().getFullYear(),
        is_featured: Boolean(req.body.is_featured),
        publication_status: req.body.publication_status === 'published' ? ('published' as const) : ('draft' as const),
        sort_order: store.social_posts.length + 1,
        created_at: new Date().toISOString(),
      };
      store.social_posts.unshift(post);
      appendPreviewAudit(session, 'SOCIAL_POST_CREATED', 'social_posts', post.id, campusId, `Menambahkan postingan sosial "${post.title}".`);
      res.status(201).json({ post });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  // ---- DIGITAL BROCHURE CENTER ----
  app.get('/api/admin/brochures', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const campusFilter = typeof req.query.campus_id === 'string' && req.query.campus_id ? req.query.campus_id : null;
      if (campusFilter && !canManageCampus(session, campusFilter)) {
        res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Akses brosur kampus lain ditolak.' });
        return;
      }
      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const brochures = await listBrochuresFromSupabase(supabase, session, campusFilter);
        res.json({ brochures });
        return;
      }
      const store = getPreviewStoreOrThrow();
      const brochures = store.brochures.filter((b) =>
        campusFilter ? b.campus_id === campusFilter : session.is_super_admin || session.allowed_campus_ids.includes(b.campus_id)
      );
      res.json({ brochures });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post('/api/admin/brochures', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const parsed = z.object({
        campus_id: z.string().min(5),
        education_unit_id: z.string().nullable().optional(),
        academic_year_label: z.string().min(4).max(30),
        title: z.string().min(3).max(160),
        description: z.string().max(1000).optional(),
        file_url: z.string().max(500).nullable().optional(),
        cover_image_url: z.string().max(500).nullable().optional(),
        publication_status: z.enum(['draft', 'published']).default('draft'),
      }).safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Data brosur tidak valid.' });
        return;
      }
      if (!canEditContent(session, parsed.data.campus_id)) {
        res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Tidak berwenang menambahkan brosur untuk kampus lain.' });
        return;
      }

      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const brochure = await createBrochureInSupabase(supabase, session, parsed.data);
        res.status(201).json({ brochure });
        return;
      }

      const store = getPreviewStoreOrThrow();
      const brochure: BrochureItem = {
        id: crypto.randomUUID(),
        campus_id: parsed.data.campus_id,
        education_unit_id: parsed.data.education_unit_id || null,
        academic_year_label: parsed.data.academic_year_label.trim(),
        title: parsed.data.title.trim(),
        description: (parsed.data.description || '').trim(),
        file_url: parsed.data.file_url?.trim() || null,
        cover_image_url: parsed.data.cover_image_url?.trim() || parsed.data.file_url?.trim() || null,
        is_active: true,
        publication_status: parsed.data.publication_status,
      };
      store.brochures.unshift(brochure);
      appendPreviewAudit(session, 'BROCHURE_CREATED', 'brochures', brochure.id, brochure.campus_id, `Menambahkan brosur "${brochure.title}".`);
      res.status(201).json({ brochure });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.patch('/api/admin/brochures/:id', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const brochureId = String(req.params.id);
      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const brochure = await updateBrochureInSupabase(supabase, session, brochureId, req.body || {}, canEditContent);
        res.json({ brochure });
        return;
      }
      const store = getPreviewStoreOrThrow();
      const target = store.brochures.find((b) => b.id === brochureId);
      if (!target) throw new RepoHttpError(404, 'NOT_FOUND', 'Brosur tidak ditemukan.');
      if (!canEditContent(session, target.campus_id)) throw new RepoHttpError(403, 'FORBIDDEN_CROSS_CAMPUS', 'Ditolak.');
      if (typeof req.body.title === 'string') target.title = req.body.title.trim();
      if (typeof req.body.description === 'string') target.description = req.body.description.trim();
      if (typeof req.body.academic_year_label === 'string') target.academic_year_label = req.body.academic_year_label.trim();
      if (req.body.file_url !== undefined) target.file_url = req.body.file_url ? String(req.body.file_url).trim() : null;
      if (req.body.cover_image_url !== undefined) target.cover_image_url = req.body.cover_image_url ? String(req.body.cover_image_url).trim() : null;
      if (typeof req.body.is_active === 'boolean') target.is_active = req.body.is_active;
      if (req.body.publication_status === 'draft' || req.body.publication_status === 'published') target.publication_status = req.body.publication_status;
      appendPreviewAudit(session, 'BROCHURE_UPDATED', 'brochures', target.id, target.campus_id, `Memperbarui brosur "${target.title}".`);
      res.json({ brochure: target });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.delete('/api/admin/brochures/:id', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const brochureId = String(req.params.id);
      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        await deleteBrochureInSupabase(supabase, session, brochureId, canEditContent);
        res.json({ ok: true });
        return;
      }
      const store = getPreviewStoreOrThrow();
      const idx = store.brochures.findIndex((b) => b.id === brochureId);
      if (idx === -1) throw new RepoHttpError(404, 'NOT_FOUND', 'Brosur tidak ditemukan.');
      const target = store.brochures[idx];
      if (!canEditContent(session, target.campus_id)) throw new RepoHttpError(403, 'FORBIDDEN_CROSS_CAMPUS', 'Ditolak.');
      store.brochures.splice(idx, 1);
      appendPreviewAudit(session, 'BROCHURE_DELETED', 'brochures', target.id, target.campus_id, `Menghapus brosur "${target.title}".`);
      res.json({ ok: true });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  // ---- ARTICLES ----
  app.get('/api/admin/articles', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const campusFilter = typeof req.query.campus_id === 'string' && req.query.campus_id ? req.query.campus_id : null;
      if (campusFilter && !canManageCampus(session, campusFilter)) {
        res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Akses berita kampus lain ditolak.' });
        return;
      }
      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const articles = await listArticlesFromSupabase(supabase, session, campusFilter);
        res.json({ articles });
        return;
      }
      const store = getPreviewStoreOrThrow();
      const articles = store.articles.filter((a) =>
        campusFilter ? a.campus_id === campusFilter : session.is_super_admin || (a.campus_id && session.allowed_campus_ids.includes(a.campus_id))
      );
      res.json({ articles });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post('/api/admin/articles', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const campusId = req.body.campus_id ? String(req.body.campus_id) : null;
      if (!canEditContent(session, campusId)) {
        res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Anda tidak berwenang menulis berita pada lingkup ini.' });
        return;
      }
      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const article = await createArticleInSupabase(supabase, session, req.body || {});
        res.status(201).json({ article });
        return;
      }
      const store = getPreviewStoreOrThrow();
      const title = String(req.body.title || '').trim();
      if (title.length < 5) throw new RepoHttpError(400, 'VALIDATION_ERROR', 'Judul berita minimal 5 karakter.');
      const nowIso = new Date().toISOString();
      const pubStatus = req.body.publication_status === 'published' ? ('published' as const) : ('draft' as const);
      const article = {
        id: crypto.randomUUID(),
        campus_id: campusId,
        education_unit_id: req.body.education_unit_id || null,
        category: String(req.body.category || 'Berita Sekolah').trim(),
        title,
        slug: `${normalizeSlug(title)}-${Date.now().toString().slice(-4)}`,
        excerpt: String(req.body.excerpt || '').trim(),
        content_html: sanitizeServerHtml(String(req.body.content_html || '<p></p>')),
        featured_image_url: req.body.featured_image_url || null,
        author_name: session.full_name,
        tags: Array.isArray(req.body.tags) ? req.body.tags.map(String) : [],
        seo_title: String(req.body.seo_title || title).trim(),
        meta_description: String(req.body.meta_description || req.body.excerpt || title).trim(),
        is_featured: Boolean(req.body.is_featured),
        publication_status: pubStatus,
        published_at: pubStatus === 'published' ? nowIso : null,
        created_at: nowIso,
      };
      store.articles.unshift(article);
      appendPreviewAudit(session, 'ARTICLE_CREATED', 'articles', article.id, campusId, `Membuat berita "${article.title}".`);
      res.status(201).json({ article });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.patch('/api/admin/articles/:id', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const articleId = String(req.params.id);
      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const article = await updateArticleInSupabase(supabase, session, articleId, req.body || {}, canEditContent);
        res.json({ article });
        return;
      }
      const store = getPreviewStoreOrThrow();
      const art = store.articles.find((a) => a.id === articleId);
      if (!art) throw new RepoHttpError(404, 'NOT_FOUND', 'Berita tidak ditemukan.');
      if (!canEditContent(session, art.campus_id)) throw new RepoHttpError(403, 'FORBIDDEN_CROSS_CAMPUS', 'Ditolak.');
      if (typeof req.body.title === 'string') art.title = req.body.title.trim();
      if (typeof req.body.excerpt === 'string') art.excerpt = req.body.excerpt.trim();
      if (typeof req.body.content_html === 'string') art.content_html = sanitizeServerHtml(req.body.content_html);
      if (req.body.publication_status === 'published' || req.body.publication_status === 'draft') {
        art.publication_status = req.body.publication_status;
        if (art.publication_status === 'published' && !art.published_at) art.published_at = new Date().toISOString();
      }
      appendPreviewAudit(session, 'ARTICLE_UPDATED', 'articles', art.id, art.campus_id, `Memperbarui berita "${art.title}".`);
      res.json({ article: art });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  // ---- SMART MEDIA CENTER ----
  app.get('/api/admin/media', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const campusFilter = typeof req.query.campus_id === 'string' && req.query.campus_id ? req.query.campus_id : null;
      if (campusFilter && !canManageCampus(session, campusFilter)) {
        res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Akses media kampus lain ditolak.' });
        return;
      }
      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const assets = await listMediaFromSupabase(supabase, session, campusFilter);
        res.json({ assets });
        return;
      }
      const store = getPreviewStoreOrThrow();
      const assets = store.media_assets.filter((m) =>
        campusFilter
          ? m.campus_id === campusFilter || (session.is_super_admin && m.campus_id === null)
          : session.is_super_admin || (m.campus_id && session.allowed_campus_ids.includes(m.campus_id))
      );
      res.json({ assets });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post('/api/admin/media/signed-upload', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const campusId = req.body.campus_id ? String(req.body.campus_id) : null;
      if (!canEditContent(session, campusId)) {
        res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Tidak berwenang mengunggah media untuk lingkup ini.' });
        return;
      }
      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const result = await createMediaWithSignedUploadInSupabase(supabase, session, req.body || {});
        res.status(201).json(result);
        return;
      }

      const store = getPreviewStoreOrThrow();
      const fileName = String(req.body.file_name || 'upload.jpg').replace(/[^a-zA-Z0-9._-]/g, '_');
      const mimeType = String(req.body.mime_type || '');
      const fileSizeBytes = Number(req.body.file_size_bytes || 0);
      const check = validateUploadMetadata(mimeType, fileSizeBytes);
      if (!check.valid) throw new RepoHttpError(400, 'INVALID_FILE', check.reason || 'File tidak valid.');

      const publicationStatus = req.body.publication_status === 'published' ? 'published' : 'draft';
      const targetBucket = publicationStatus === 'published' && req.body.child_consent_verified === true
        ? 'sqps-public-media'
        : 'sqps-private-media';
      const campusSlug = campusId ? store.campuses.find((c) => c.id === campusId)?.slug || 'campus' : 'central';
      const storagePath = `${campusSlug}/${Date.now()}-${fileName}`;

      const asset = {
        id: crypto.randomUUID(),
        campus_id: campusId,
        education_unit_id: req.body.education_unit_id || null,
        title: String(req.body.title || fileName).trim(),
        description: String(req.body.description || '').trim(),
        alt_text: String(req.body.alt_text || req.body.title || fileName).trim(),
        category: String(req.body.category || 'Dokumentasi').trim(),
        media_type: mimeType === 'application/pdf' ? ('pdf' as const) : mimeType.startsWith('video/') ? ('video' as const) : ('image' as const),
        storage_bucket: targetBucket as 'sqps-public-media' | 'sqps-private-media',
        storage_path: storagePath,
        preview_url: typeof req.body.preview_data_url === 'string' && req.body.preview_data_url.startsWith('data:image/')
          ? req.body.preview_data_url
          : null,
        external_url: null,
        child_consent_verified: Boolean(req.body.child_consent_verified),
        publication_status: publicationStatus as 'draft' | 'published',
        sort_order: store.media_assets.length + 1,
        created_at: new Date().toISOString(),
      };
      store.media_assets.unshift(asset);
      appendPreviewAudit(session, 'MEDIA_UPLOADED', 'media_assets', asset.id, campusId, `Mengunggah media "${asset.title}" ke ${targetBucket}.`);
      res.status(201).json({ asset, signed_upload_url: null, public_url: asset.preview_url });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post('/api/admin/media/signed-read', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const assetId = String(req.body.asset_id || '');
      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const data = await getSignedMediaReadUrlFromSupabase(supabase, session, assetId, canManageCampus);
        res.json(data);
        return;
      }
      const store = getPreviewStoreOrThrow();
      const asset = store.media_assets.find((m) => m.id === assetId);
      if (!asset) throw new RepoHttpError(404, 'NOT_FOUND', 'Aset media tidak ditemukan.');
      if (!canManageCampus(session, asset.campus_id)) throw new RepoHttpError(403, 'FORBIDDEN_CROSS_CAMPUS', 'Signed URL ditolak.');
      res.json({
        signed_url: asset.preview_url || `/api/preview-private-stub/${asset.id}`,
        expires_in_seconds: 300,
      });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  // ---- PROGRAMS ----
  app.get('/api/admin/programs', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const programs = await listProgramsFromSupabase(supabase, session);
        res.json({ programs });
        return;
      }
      const store = getPreviewStoreOrThrow();
      const programs = store.programs.filter(
        (p) => session.is_super_admin || p.campus_id === null || session.allowed_campus_ids.includes(p.campus_id)
      );
      res.json({ programs });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.patch('/api/admin/programs/:id', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const programId = String(req.params.id);
      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const program = await updateProgramInSupabase(supabase, session, programId, req.body || {}, canEditContent);
        res.json({ program });
        return;
      }
      const store = getPreviewStoreOrThrow();
      const prog = store.programs.find((p) => p.id === programId);
      if (!prog) throw new RepoHttpError(404, 'NOT_FOUND', 'Program pendidikan tidak ditemukan.');
      if (!canEditContent(session, prog.campus_id)) throw new RepoHttpError(403, 'FORBIDDEN', 'Tidak berwenang mengubah program ini.');
      if (req.body.publication_status === 'draft' || req.body.publication_status === 'published') prog.publication_status = req.body.publication_status;
      if (typeof req.body.summary === 'string') prog.summary = req.body.summary.trim();
      appendPreviewAudit(session, 'PROGRAM_UPDATED', 'programs', prog.id, prog.campus_id, `Mengubah status program "${prog.title}".`);
      res.json({ program: prog });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  // ---- PPDB ADMIN CENTER ----
  app.get('/api/admin/ppdb/applications', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const campusFilter = typeof req.query.campus_id === 'string' && req.query.campus_id ? req.query.campus_id : null;

      if (campusFilter && !canAccessPpdb(session, campusFilter)) {
        res.status(403).json({
          error: 'FORBIDDEN_PPDB_ISOLATION',
          message: 'Akses ditolak. Data PPDB hanya dapat dilihat oleh Super Admin, Campus Admin, atau PPDB Admin pada kampus terkait.',
        });
        return;
      }
      if (!session.is_super_admin && !session.assignments.some((a) => a.is_active && (a.role_code === 'CAMPUS_ADMIN' || a.role_code === 'PPDB_ADMIN'))) {
        res.status(403).json({
          error: 'FORBIDDEN_PPDB_ROLE',
          message: 'Role Anda tidak memiliki izin melihat data privat pendaftar PPDB.',
        });
        return;
      }

      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const applications = await listAdminPpdbFromSupabase(supabase, session, campusFilter, canAccessPpdb);
        res.json({ applications });
        return;
      }

      const store = getPreviewStoreOrThrow();
      const allowedApps = store.admission_applications
        .filter((a) => canAccessPpdb(session, a.campus_id) && (!campusFilter || a.campus_id === campusFilter))
        .map(({ verification_token_hash: _hidden, ...safeApp }) => safeApp);
      res.json({ applications: allowedApps });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.patch('/api/admin/ppdb/applications/:id/status', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const applicationId = String(req.params.id);
      const statusParsed = z.enum([
        'pendaftaran_diterima', 'verifikasi_dokumen', 'dokumen_belum_lengkap',
        'jadwal_seleksi', 'diterima', 'daftar_ulang', 'selesai', 'tidak_diterima',
      ]).safeParse(req.body.status);
      if (!statusParsed.success) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Status PPDB tidak valid.' });
        return;
      }

      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const application = await updateAdminPpdbStatusInSupabase(
          supabase,
          session,
          applicationId,
          statusParsed.data,
          typeof req.body.note === 'string' ? req.body.note : undefined,
          canAccessPpdb
        );
        res.json({ application });
        return;
      }

      const store = getPreviewStoreOrThrow();
      const appRecord = store.admission_applications.find((a) => a.id === applicationId);
      if (!appRecord) throw new RepoHttpError(404, 'NOT_FOUND', 'Data pendaftar tidak ditemukan.');
      if (!canAccessPpdb(session, appRecord.campus_id)) throw new RepoHttpError(403, 'FORBIDDEN_CROSS_CAMPUS', 'Ditolak.');
      const prev = appRecord.status;
      appRecord.status = statusParsed.data;
      appRecord.reviewer_notes = typeof req.body.note === 'string' ? req.body.note.trim() : appRecord.reviewer_notes;
      appRecord.updated_at = new Date().toISOString();
      appRecord.status_history.unshift({
        from_status: prev,
        to_status: statusParsed.data,
        note: typeof req.body.note === 'string' && req.body.note.trim() ? req.body.note.trim() : `Status diperbarui menjadi ${statusParsed.data}`,
        changed_by_label: `${session.full_name} (${session.primary_role})`,
        created_at: appRecord.updated_at,
      });
      appendPreviewAudit(session, 'PPDB_STATUS_UPDATED', 'admission_applications', appRecord.id, appRecord.campus_id, `Status ${appRecord.registration_number}: ${prev} -> ${statusParsed.data}.`);
      const { verification_token_hash: _hidden, ...safeApp } = appRecord;
      res.json({ application: safeApp });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post('/api/admin/ppdb/documents/:id/signed-read', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const result = await getPpdbDocumentSignedUrlFromSupabase(supabase, session, String(req.params.id), canAccessPpdb);
        res.json(result);
        return;
      }
      res.json({ signed_url: `/api/preview-private-stub/${req.params.id}`, expires_in_seconds: 180 });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.get('/api/admin/ppdb/export', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const campusFilter = typeof req.query.campus_id === 'string' && req.query.campus_id ? req.query.campus_id : null;
      if (campusFilter && !canAccessPpdb(session, campusFilter)) {
        res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Ekspor data PPDB kampus lain ditolak.' });
        return;
      }
      if (!session.is_super_admin && !session.assignments.some((a) => a.is_active && (a.role_code === 'CAMPUS_ADMIN' || a.role_code === 'PPDB_ADMIN'))) {
        res.status(403).json({ error: 'FORBIDDEN_PPDB_ROLE', message: 'Role Anda tidak berwenang mengekspor data PPDB.' });
        return;
      }

      let rows;
      let campuses: Campus[];
      let units: CampusEducationUnit[];

      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const [apps, campusList, unitData] = await Promise.all([
          listAdminPpdbFromSupabase(supabase, session, campusFilter, canAccessPpdb),
          getAllowedCampusesFromSupabase(supabase, session),
          listUnitsFromSupabase(supabase, session, campusFilter),
        ]);
        rows = apps;
        campuses = campusList;
        units = unitData.units;
        await appendAuditToSupabase(supabase, session, 'PPDB_EXPORTED', 'admission_applications', null, campusFilter, `Mengekspor ${rows.length} data pendaftar PPDB terotorisasi (CSV).`);
      } else {
        const store = getPreviewStoreOrThrow();
        rows = store.admission_applications.filter((a) => canAccessPpdb(session, a.campus_id) && (!campusFilter || a.campus_id === campusFilter));
        campuses = store.campuses;
        units = store.units;
        appendPreviewAudit(session, 'PPDB_EXPORTED', 'admission_applications', null, campusFilter, `Mengekspor ${rows.length} data pendaftar PPDB (CSV).`);
      }

      const headers = [
        'Nomor Pendaftaran', 'Kampus', 'Jenjang', 'Tahun Ajaran', 'Gelombang',
        'Nama Calon Siswa', 'L/P', 'Tanggal Lahir', 'Orang Tua/Wali', 'Telepon', 'Status', 'Waktu Daftar',
      ];
      const csvLines = [
        headers.map(escapeCsvCell).join(','),
        ...rows.map((r) => {
          const campus = campuses.find((c) => c.id === r.campus_id)?.short_name || r.campus_id;
          const unit = units.find((u) => u.id === r.education_unit_id)?.level_code || r.education_unit_id;
          return [
            r.registration_number, campus, unit, r.academic_year_label, r.wave_label,
            r.student_full_name, r.student_gender, r.student_birth_date,
            r.parent_name, r.parent_phone, r.status, r.created_at,
          ].map(escapeCsvCell).join(',');
        }),
      ];

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="sqps-ppdb-export.csv"');
      res.send(`\uFEFF${csvLines.join('\n')}`);
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  // ---- AUDIT LOGS & CONFIG EXPORT ----
  app.get('/api/admin/audit-logs', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const campusFilter = typeof req.query.campus_id === 'string' && req.query.campus_id ? req.query.campus_id : null;
      if (!session.is_super_admin && !campusFilter) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Audit log global hanya dapat diakses oleh Super Admin Pusat.' });
        return;
      }
      if (campusFilter && !canManageCampus(session, campusFilter)) {
        res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Tidak diizinkan membaca audit log kampus lain.' });
        return;
      }
      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const audit_logs = await listAuditLogsFromSupabase(supabase, campusFilter);
        res.json({ audit_logs });
        return;
      }
      const store = getPreviewStoreOrThrow();
      const logs = store.audit_logs.filter((l) => (campusFilter ? l.campus_id === campusFilter : session.is_super_admin));
      res.json({ audit_logs: logs });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.get('/api/admin/export-config', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      if (!session.is_super_admin) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Ekspor konfigurasi sistem hanya untuk Super Admin Pusat.' });
        return;
      }
      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const pub = await getPublicBootstrapFromSupabase(supabase);
        await appendAuditToSupabase(supabase, session, 'CONFIG_EXPORTED', 'organization_settings', null, null, 'Mengekspor konfigurasi publik non-rahasia SQPS.');
        res.json({
          exported_at: new Date().toISOString(),
          note: 'Ekspor konfigurasi ini tidak memuat kredensial, password, atau data privat pendaftar.',
          organization: pub.organization,
          themes: pub.themes,
          campuses: pub.campuses,
          education_levels: pub.education_levels,
          units: pub.units,
          contacts: pub.contacts,
          social_accounts: pub.social_accounts,
          brochures: pub.brochures,
        });
        return;
      }
      const store = getPreviewStoreOrThrow();
      appendPreviewAudit(session, 'CONFIG_EXPORTED', 'organization_settings', null, null, 'Mengekspor konfigurasi publik non-rahasia SQPS.');
      res.json({
        exported_at: new Date().toISOString(),
        note: 'Ekspor konfigurasi ini tidak memuat kredensial, password, atau data privat pendaftar.',
        organization: store.organization,
        themes: store.themes,
        campuses: store.campuses,
        education_levels: store.education_levels,
        units: store.units,
        contacts: store.contacts,
        social_accounts: store.social_accounts,
        brochures: store.brochures,
      });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  // ---- DYNAMIC MULTI-CAMPUS FEES MANAGEMENT (INDEPENDENT PER CAMPUS + UNIT) ----
  app.get('/api/admin/fees', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const campusFilter = typeof req.query.campus_id === 'string' && req.query.campus_id ? req.query.campus_id : null;
      const unitFilter = typeof req.query.education_unit_id === 'string' && req.query.education_unit_id ? req.query.education_unit_id : null;
      const academicYearFilter = typeof req.query.academic_year_label === 'string' && req.query.academic_year_label ? req.query.academic_year_label : null;

      if (campusFilter && !canManageCampus(session, campusFilter)) {
        res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Akses biaya pendidikan kampus lain ditolak.' });
        return;
      }

      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const fees = await listFeesFromSupabase(supabase, session, campusFilter, unitFilter, academicYearFilter);
        res.json({ fees });
        return;
      }

      const store = getPreviewStoreOrThrow();
      const fees = store.fees
        .filter((f) => {
          if (campusFilter && f.campus_id !== campusFilter) return false;
          if (!campusFilter && !session.is_super_admin && !session.allowed_campus_ids.includes(f.campus_id)) return false;
          if (unitFilter && f.education_unit_id !== unitFilter) return false;
          if (academicYearFilter && f.academic_year_label !== academicYearFilter) return false;
          return true;
        })
        .sort((a, b) => a.sort_order - b.sort_order);

      res.json({ fees });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  const createFeeSchema = z.object({
    campus_id: z.string().min(5),
    education_unit_id: z.string().min(5),
    academic_year_label: z.string().min(4).max(30).default(OFFICIAL_BROCHURE_SPMB_2027.academicYear),
    fee_name: z.string().min(2).max(160),
    fee_category: z.enum(['entry_component', 'monthly_spp']).default('entry_component'),
    amount_idr: z.number().int().min(0).max(500_000_000).nullable(),
    billing_cycle: z.enum(['sekali_masuk', 'bulanan', 'tahunan', 'opsional']).default('sekali_masuk'),
    notes: z.string().max(400).optional().nullable(),
    discount_notes: z.string().max(400).optional().nullable(),
    scholarship_notes: z.string().max(400).optional().nullable(),
    payment_policy_note: z.string().max(400).optional().nullable(),
    publication_status: z.enum(['draft', 'published']).default('published'),
    sort_order: z.number().int().min(0).max(999).optional(),
  });

  app.post('/api/admin/fees', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const parsed = createFeeSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Data komponen biaya pendidikan tidak valid.', details: parsed.error.flatten() });
        return;
      }
      if (!canManageCampus(session, parsed.data.campus_id)) {
        res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Anda tidak berwenang menambah biaya pada kampus lain.' });
        return;
      }

      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const fee = await createFeeInSupabase(supabase, session, {
          ...parsed.data,
          amount_idr: parsed.data.amount_idr ?? null,
        });
        res.status(201).json({ fee });
        return;
      }

      const store = getPreviewStoreOrThrow();
      const unit = store.units.find((u) => u.id === parsed.data.education_unit_id && u.campus_id === parsed.data.campus_id);
      if (!unit) throw new RepoHttpError(400, 'INVALID_UNIT', 'Unit pendidikan tidak ditemukan pada kampus yang dipilih.');

      const fee: FeeItem = {
        id: crypto.randomUUID(),
        campus_id: parsed.data.campus_id,
        education_unit_id: parsed.data.education_unit_id,
        academic_year_label: parsed.data.academic_year_label.trim(),
        fee_name: parsed.data.fee_name.trim(),
        fee_category: parsed.data.fee_category,
        amount_idr: parsed.data.amount_idr,
        billing_cycle: parsed.data.billing_cycle,
        notes: parsed.data.notes?.trim() || null,
        discount_notes: parsed.data.discount_notes?.trim() || null,
        scholarship_notes: parsed.data.scholarship_notes?.trim() || null,
        payment_policy_note: parsed.data.payment_policy_note?.trim() || null,
        publication_status: parsed.data.publication_status,
        sort_order:
          parsed.data.sort_order ??
          store.fees.filter((f) => f.campus_id === parsed.data.campus_id && f.education_unit_id === parsed.data.education_unit_id).length + 1,
      };
      store.fees.push(fee);
      store.revisions.unshift({
        id: crypto.randomUUID(),
        resource_type: 'fees',
        resource_id: fee.id,
        campus_id: fee.campus_id,
        version_number: 1,
        snapshot: { ...fee },
        change_summary: `Tambah komponen biaya "${fee.fee_name}" (${fee.academic_year_label})`,
        actor_email: session.email,
        created_at: new Date().toISOString(),
      });
      appendPreviewAudit(session, 'FEE_CREATED', 'fees', fee.id, fee.campus_id, `Menambahkan biaya "${fee.fee_name}".`);
      res.status(201).json({ fee });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.patch('/api/admin/fees/:id', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const feeId = String(req.params.id);

      const updateFeeSchema = z.object({
        academic_year_label: z.string().min(4).max(30).optional(),
        fee_name: z.string().min(2).max(160).optional(),
        fee_category: z.enum(['entry_component', 'monthly_spp']).optional(),
        amount_idr: z.number().int().min(0).max(500_000_000).nullable().optional(),
        billing_cycle: z.enum(['sekali_masuk', 'bulanan', 'tahunan', 'opsional']).optional(),
        notes: z.string().max(400).nullable().optional(),
        discount_notes: z.string().max(400).nullable().optional(),
        scholarship_notes: z.string().max(400).nullable().optional(),
        payment_policy_note: z.string().max(400).nullable().optional(),
        publication_status: z.enum(['draft', 'published']).optional(),
        sort_order: z.number().int().min(0).max(999).optional(),
      });

      const parsed = updateFeeSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Perubahan komponen biaya tidak valid.' });
        return;
      }

      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const fee = await updateFeeInSupabase(supabase, session, feeId, parsed.data, canManageCampus);
        res.json({ fee });
        return;
      }

      const store = getPreviewStoreOrThrow();
      const target = store.fees.find((f) => f.id === feeId);
      if (!target) throw new RepoHttpError(404, 'NOT_FOUND', 'Komponen biaya tidak ditemukan.');
      if (!canManageCampus(session, target.campus_id)) {
        throw new RepoHttpError(403, 'FORBIDDEN_CROSS_CAMPUS', 'Anda tidak berwenang mengubah biaya kampus lain.');
      }
      Object.assign(target, parsed.data);
      const revCount = store.revisions.filter((r) => r.resource_type === 'fees' && r.resource_id === target.id).length;
      store.revisions.unshift({
        id: crypto.randomUUID(),
        resource_type: 'fees',
        resource_id: target.id,
        campus_id: target.campus_id,
        version_number: revCount + 1,
        snapshot: { ...target },
        change_summary: `Pembaruan biaya "${target.fee_name}" (${target.academic_year_label})`,
        actor_email: session.email,
        created_at: new Date().toISOString(),
      });
      appendPreviewAudit(session, 'FEE_UPDATED', 'fees', target.id, target.campus_id, `Memperbarui biaya "${target.fee_name}".`);
      res.json({ fee: target });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.delete('/api/admin/fees/:id', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const feeId = String(req.params.id);

      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        await deleteFeeInSupabase(supabase, session, feeId, canManageCampus);
        res.json({ deleted: true });
        return;
      }

      const store = getPreviewStoreOrThrow();
      const idx = store.fees.findIndex((f) => f.id === feeId);
      if (idx === -1) throw new RepoHttpError(404, 'NOT_FOUND', 'Komponen biaya tidak ditemukan.');
      const target = store.fees[idx];
      if (!canManageCampus(session, target.campus_id)) {
        throw new RepoHttpError(403, 'FORBIDDEN_CROSS_CAMPUS', 'Anda tidak berwenang menghapus biaya kampus lain.');
      }
      store.fees.splice(idx, 1);
      appendPreviewAudit(session, 'FEE_DELETED', 'fees', target.id, target.campus_id, `Menghapus biaya "${target.fee_name}".`);
      res.json({ deleted: true });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post('/api/admin/fees/duplicate-year', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const parsed = z.object({
        campus_id: z.string().min(5),
        education_unit_id: z.string().min(5).optional().nullable(),
        from_academic_year: z.string().min(4).max(30),
        to_academic_year: z.string().min(4).max(30),
        publish_immediately: z.boolean().optional().default(false),
      }).safeParse(req.body);

      if (!parsed.success) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Parameter duplikasi tahun ajaran tidak valid.' });
        return;
      }
      if (!canManageCampus(session, parsed.data.campus_id)) {
        res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Akses duplikasi biaya kampus lain ditolak.' });
        return;
      }

      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const fees = await duplicateFeesToAcademicYearInSupabase(supabase, session, parsed.data);
        res.status(201).json({ fees });
        return;
      }

      const store = getPreviewStoreOrThrow();
      const source = store.fees.filter(
        (f) =>
          f.campus_id === parsed.data.campus_id &&
          (!parsed.data.education_unit_id || f.education_unit_id === parsed.data.education_unit_id) &&
          f.academic_year_label === parsed.data.from_academic_year
      );
      if (source.length === 0) {
        throw new RepoHttpError(404, 'SOURCE_FEES_EMPTY', 'Tidak ada data biaya pada tahun ajaran sumber untuk diduplikasi.');
      }
      const created = source.map((item) => ({
        ...item,
        id: crypto.randomUUID(),
        academic_year_label: parsed.data.to_academic_year,
        publication_status: (parsed.data.publish_immediately ? 'published' : 'draft') as 'draft' | 'published',
      }));
      store.fees.push(...created);
      appendPreviewAudit(
        session,
        'FEES_DUPLICATED_YEAR',
        'fees',
        null,
        parsed.data.campus_id,
        `Menduplikasi ${created.length} komponen biaya dari ${parsed.data.from_academic_year} ke ${parsed.data.to_academic_year}.`
      );
      res.status(201).json({ fees: created });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post('/api/admin/fees/copy-campus', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      if (!session.is_super_admin) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Hanya Super Admin Pusat yang dapat menyalin struktur biaya antar kampus.' });
        return;
      }
      const parsed = z.object({
        source_campus_id: z.string().min(5),
        target_campus_id: z.string().min(5),
        academic_year_label: z.string().min(4).max(30),
        publish_immediately: z.boolean().optional().default(false),
      }).safeParse(req.body);

      if (!parsed.success) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Parameter salin biaya antar kampus tidak valid.' });
        return;
      }

      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const fees = await copyFeesFromCampusInSupabase(supabase, session, parsed.data);
        res.status(201).json({ fees });
        return;
      }

      const store = getPreviewStoreOrThrow();
      const sourceUnits = store.units.filter((u) => u.campus_id === parsed.data.source_campus_id && !u.archived_at);
      const targetUnits = store.units.filter((u) => u.campus_id === parsed.data.target_campus_id && !u.archived_at);
      const sourceFees = store.fees.filter(
        (f) => f.campus_id === parsed.data.source_campus_id && f.academic_year_label === parsed.data.academic_year_label
      );
      const created: FeeItem[] = [];
      for (const item of sourceFees) {
        const srcUnit = sourceUnits.find((u) => u.id === item.education_unit_id);
        if (!srcUnit) continue;
        const tgtUnit = targetUnits.find((u) => u.education_level_id === srcUnit.education_level_id);
        if (!tgtUnit) continue;
        const copy: FeeItem = {
          ...item,
          id: crypto.randomUUID(),
          campus_id: parsed.data.target_campus_id,
          education_unit_id: tgtUnit.id,
          publication_status: parsed.data.publish_immediately ? 'published' : 'draft',
        };
        store.fees.push(copy);
        created.push(copy);
      }
      if (created.length === 0) {
        throw new RepoHttpError(400, 'NO_MATCHING_UNITS', 'Tidak ada jenjang yang cocok atau biaya sumber kosong untuk disalin.');
      }
      appendPreviewAudit(
        session,
        'FEES_COPIED_CAMPUS',
        'fees',
        null,
        parsed.data.target_campus_id,
        `Menyalin ${created.length} komponen biaya independen ke kampus tujuan.`
      );
      res.status(201).json({ fees: created });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.get('/api/admin/fees/history', async (req: AuthedRequest, res) => {
    try {
      const session = req.adminSession!;
      const campusFilter = typeof req.query.campus_id === 'string' && req.query.campus_id ? req.query.campus_id : null;
      if (campusFilter && !canManageCampus(session, campusFilter)) {
        res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Akses riwayat biaya kampus lain ditolak.' });
        return;
      }

      if (isSupabaseEnvConfigured()) {
        const supabase = getSupabaseServiceClient()!;
        const revisions = await listFeeHistoryFromSupabase(supabase, campusFilter);
        res.json({ revisions });
        return;
      }

      const store = getPreviewStoreOrThrow();
      const revisions = store.revisions
        .filter((r) => r.resource_type === 'fees' && (!campusFilter || r.campus_id === campusFilter))
        .slice(0, 40);
      res.json({ revisions });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  // ---- API 404 & SAFE ERROR HANDLER ----
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'NOT_FOUND', message: 'Endpoint API tidak ditemukan.' });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    handleRouteError(res, err);
  });

  return app;
}

