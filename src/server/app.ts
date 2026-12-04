import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  checkRateLimit,
  createVerificationToken,
  escapeCsvCell,
  isAllowedSocialUrl,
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
import type {
  AdmissionStatus,
  AuditLogItem,
  Campus,
  CampusEducationUnit,
  PageSection,
  PublicBootstrapPayload,
  RoleCode,
  VerifiedAdminSession,
} from '../types/sqps.js';

// Singleton in-memory state for Preview Mode (strictly blocked in production)
const previewStore: PreviewStoreState = createInitialPreviewStore();

interface AuthedRequest extends Request {
  adminSession?: VerifiedAdminSession;
}

function appendAudit(
  session: VerifiedAdminSession,
  action: string,
  resourceType: string,
  resourceId: string | null,
  campusId: string | null,
  summary: string
): void {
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
  previewStore.audit_logs.unshift(entry);
  if (previewStore.audit_logs.length > 500) {
    previewStore.audit_logs.length = 500;
  }
}

async function resolveAdminSession(req: Request): Promise<VerifiedAdminSession | null> {
  const authHeader = req.headers.authorization || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  // 1. Real Supabase Auth path (when Supabase is configured)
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

  // 2. Preview Mode Simulation (STRICTLY blocked in production/Vercel)
  if (!isPreviewModeAllowed()) {
    return null;
  }

  const previewUserId = String(req.headers['x-sqps-preview-user-id'] || '').trim();
  if (!previewUserId) return null;

  const account = previewStore.admins.find((a) => a.id === previewUserId);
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
      ? previewStore.campuses.map((c) => c.id)
      : Array.from(new Set(activeAssignments.map((a) => a.campus_id).filter((id): id is string => Boolean(id)))),
    allowed_unit_ids: isSuperAdmin
      ? previewStore.units.map((u) => u.id)
      : Array.from(
          new Set(activeAssignments.map((a) => a.education_unit_id).filter((id): id is string => Boolean(id)))
        ),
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
  if (!campusId) return false; // Central/global scope is strictly Super Admin only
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

function getPublicBootstrapData(): PublicBootstrapPayload {
  const publishedCampuses = previewStore.campuses
    .filter((c) => c.publication_status === 'published' && !c.archived_at && c.operational_status !== 'diarsipkan')
    .sort((a, b) => a.sort_order - b.sort_order);

  const visibleCampusIds = new Set(publishedCampuses.map((c) => c.id));

  return {
    mode: isSupabaseEnvConfigured() ? 'supabase' : 'preview',
    organization: previewStore.organization,
    themes: previewStore.themes,
    campuses: publishedCampuses,
    education_levels: previewStore.education_levels
      .filter((el) => el.is_active)
      .sort((a, b) => a.sort_order - b.sort_order),
    units: previewStore.units
      .filter(
        (u) =>
          visibleCampusIds.has(u.campus_id) &&
          u.publication_status === 'published' &&
          !u.archived_at &&
          u.operational_status !== 'diarsipkan'
      )
      .sort((a, b) => a.sort_order - b.sort_order),
    contacts: previewStore.contacts
      .filter((ct) => visibleCampusIds.has(ct.campus_id) && ct.is_active)
      .sort((a, b) => a.sort_order - b.sort_order),
    social_accounts: previewStore.social_accounts
      .filter((sa) => sa.is_active && (!sa.campus_id || visibleCampusIds.has(sa.campus_id)))
      .sort((a, b) => a.sort_order - b.sort_order),
    social_posts: previewStore.social_posts
      .filter(
        (sp) =>
          sp.publication_status === 'published' && (!sp.campus_id || visibleCampusIds.has(sp.campus_id))
      )
      .sort((a, b) => a.sort_order - b.sort_order),
    sections: previewStore.sections
      .filter(
        (s) =>
          s.is_visible &&
          s.publication_status === 'published' &&
          s.published_payload !== null &&
          (!s.campus_id || visibleCampusIds.has(s.campus_id))
      )
      .map((s) => ({
        ...s,
        // Never leak unpublished draft edits to public visitors
        draft_payload: s.published_payload || {},
      }))
      .sort((a, b) => a.sort_order - b.sort_order),
    programs: previewStore.programs
      .filter(
        (p) =>
          p.publication_status === 'published' && (!p.campus_id || visibleCampusIds.has(p.campus_id))
      )
      .sort((a, b) => a.sort_order - b.sort_order),
    articles: previewStore.articles
      .filter(
        (a) =>
          a.publication_status === 'published' && (!a.campus_id || visibleCampusIds.has(a.campus_id))
      )
      .sort((a, b) => (b.published_at || b.created_at).localeCompare(a.published_at || a.created_at)),
    announcements: previewStore.announcements.filter(
      (a) => a.publication_status === 'published' && (!a.campus_id || visibleCampusIds.has(a.campus_id))
    ),
    events: previewStore.events
      .filter(
        (e) => e.publication_status === 'published' && (!e.campus_id || visibleCampusIds.has(e.campus_id))
      )
      .sort((a, b) => a.start_date.localeCompare(b.start_date)),
    brochures: previewStore.brochures.filter(
      (b) => b.publication_status === 'published' && b.is_active && visibleCampusIds.has(b.campus_id)
    ),
    faqs: previewStore.faqs
      .filter((f) => f.publication_status === 'published' && (!f.campus_id || visibleCampusIds.has(f.campus_id)))
      .sort((a, b) => a.sort_order - b.sort_order),
    fees: previewStore.fees.filter(
      (f) => f.publication_status === 'published' && f.is_confirmed && visibleCampusIds.has(f.campus_id)
    ),
    admission_periods: previewStore.admission_periods.filter(
      (ap) => ap.publication_status === 'published' && visibleCampusIds.has(ap.campus_id)
    ),
  };
}

export function createSqpsApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '2mb' }));

  // Basic security headers for API responses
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

  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
    const pub = getPublicBootstrapData();
    const urls: string[] = [
      `${baseUrl}/`,
      `${baseUrl}/tentang`,
      `${baseUrl}/kampus`,
      `${baseUrl}/program`,
      `${baseUrl}/galeri`,
      `${baseUrl}/berita`,
      `${baseUrl}/kalender`,
      `${baseUrl}/brosur`,
      `${baseUrl}/ppdb`,
      `${baseUrl}/kontak`,
    ];

    for (const campus of pub.campuses) {
      urls.push(`${baseUrl}/kampus/${campus.slug}`);
      const campusUnits = pub.units.filter((u) => u.campus_id === campus.id);
      for (const unit of campusUnits) {
        urls.push(`${baseUrl}/kampus/${campus.slug}/${unit.slug}`);
      }
    }

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((u) => `  <url><loc>${u}</loc><changefreq>weekly</changefreq></url>`)
      .join('\n')}\n</urlset>`;
    res.type('application/xml').send(xml);
  });

  // ========================================================================
  // 02. PUBLIC CONTENT ENDPOINTS (PUBLISHED ONLY — ZERO PRIVATE DATA)
  // ========================================================================

  app.get('/api/public/bootstrap', (_req, res) => {
    res.json(getPublicBootstrapData());
  });

  app.get('/api/public/campuses/:slug', (req, res) => {
    const slug = normalizeSlug(req.params.slug);
    const pub = getPublicBootstrapData();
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

  app.post('/api/public/ppdb/apply', (req, res) => {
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
        message: 'Mohon lengkapi seluruh kolom wajib formulir PPDB dengan format yang benar.',
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const payload = parsed.data;
    const campus = previewStore.campuses.find(
      (c) => c.id === payload.campus_id && c.publication_status === 'published' && !c.archived_at
    );
    if (!campus) {
      res.status(400).json({ error: 'INVALID_CAMPUS', message: 'Kampus tujuan tidak valid atau belum aktif.' });
      return;
    }

    // Cross-campus relational validation: unit MUST belong to the chosen campus!
    const unit = previewStore.units.find(
      (u) =>
        u.id === payload.education_unit_id &&
        u.campus_id === campus.id &&
        u.publication_status === 'published' &&
        !u.archived_at
    );
    if (!unit) {
      res.status(400).json({
        error: 'INVALID_UNIT',
        message: 'Jenjang pendidikan tidak sesuai dengan kampus yang dipilih.',
      });
      return;
    }

    // Validate period & quota server-side
    const period = previewStore.admission_periods.find(
      (ap) =>
        ap.campus_id === campus.id &&
        (payload.admission_period_id ? ap.id === payload.admission_period_id : true) &&
        ap.is_open
    );
    if (!period) {
      res.status(400).json({ error: 'PERIOD_CLOSED', message: 'Gelombang pendaftaran kampus ini sedang ditutup.' });
      return;
    }
    if (period.registered_count >= period.quota) {
      res.status(400).json({ error: 'QUOTA_FULL', message: 'Kuota gelombang pendaftaran telah terpenuhi.' });
      return;
    }

    // Validate optional document metadata (stored exclusively in private bucket)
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
      if (!check.valid) {
        res.status(400).json({ error: 'INVALID_DOCUMENT', message: check.reason });
        return;
      }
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

    const seq = String(previewStore.admission_applications.length + 1).padStart(4, '0');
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

    previewStore.admission_applications.unshift(record);
    period.registered_count += 1;

    // Return campus WhatsApp contacts without embedding sensitive student PII in WA URL
    const campusContacts = previewStore.contacts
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
  });

  const ppdbStatusSchema = z.object({
    registration_number: z.string().min(6).max(60),
    verification_code: z.string().min(8).max(64),
  });

  app.post('/api/public/ppdb/status', (req, res) => {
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

    const found = previewStore.admission_applications.find(
      (a) => a.registration_number.toUpperCase() === parsed.data.registration_number.trim().toUpperCase()
    );

    if (!found || !verifyTokenConstantTime(parsed.data.verification_code, found.verification_token_hash)) {
      res.status(404).json({
        error: 'NOT_FOUND',
        message: 'Data pendaftaran tidak ditemukan atau kode verifikasi tidak sesuai.',
      });
      return;
    }

    const campus = previewStore.campuses.find((c) => c.id === found.campus_id);
    const unit = previewStore.units.find((u) => u.id === found.education_unit_id);

    // Data minimization: only return essential status summary, never raw private files or other sensitive fields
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
  });

  // ========================================================================
  // 04. PREVIEW MODE METADATA (DISABLED COMPLETELY IN PRODUCTION)
  // ========================================================================

  app.get('/api/auth/mode', (_req, res) => {
    const previewAllowed = isPreviewModeAllowed();
    res.json({
      mode: isSupabaseEnvConfigured() ? 'supabase' : previewAllowed ? 'preview' : 'unconfigured',
      preview_simulation_allowed: previewAllowed,
      preview_accounts: previewAllowed
        ? previewStore.admins.map((a) => ({
            id: a.id,
            email: a.email,
            full_name: a.full_name,
            account_status: a.account_status,
            assignments: a.assignments.map((asg) => ({
              role_code: asg.role_code,
              campus_id: asg.campus_id,
              campus_slug: previewStore.campuses.find((c) => c.id === asg.campus_id)?.slug || null,
              campus_name: previewStore.campuses.find((c) => c.id === asg.campus_id)?.short_name || 'Website Pusat',
              is_active: asg.is_active,
            })),
          }))
        : [],
    });
  });

  // ========================================================================
  // 05. PROTECTED ADMIN API — STRICT RBAC & CROSS-CAMPUS DATA ISOLATION
  // ========================================================================

  app.use('/api/admin', requireAdminAuth);

  app.get('/api/admin/me', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    const allowedCampuses = session.is_super_admin
      ? previewStore.campuses
      : previewStore.campuses.filter((c) => session.allowed_campus_ids.includes(c.id));

    res.json({
      session,
      allowed_campuses: allowedCampuses,
    });
  });

  // Scoped overview statistics (100% actual data from store/DB, isolated by campus)
  app.get('/api/admin/overview', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    const requestedCampusId = typeof req.query.campus_id === 'string' && req.query.campus_id ? req.query.campus_id : null;

    if (requestedCampusId && !canManageCampus(session, requestedCampusId)) {
      res.status(403).json({
        error: 'FORBIDDEN_CROSS_CAMPUS',
        message: 'Anda tidak memiliki izin untuk melihat data atau statistik kampus lain.',
      });
      return;
    }

    const scopedCampusIds = requestedCampusId
      ? [requestedCampusId]
      : session.is_super_admin
      ? previewStore.campuses.map((c) => c.id)
      : session.allowed_campus_ids;

    const scopedCampuses = previewStore.campuses.filter((c) => scopedCampusIds.includes(c.id));
    const scopedUnits = previewStore.units.filter((u) => scopedCampusIds.includes(u.campus_id));
    const scopedApps = previewStore.admission_applications.filter(
      (a) => scopedCampusIds.includes(a.campus_id) && canAccessPpdb(session, a.campus_id)
    );
    const scopedContacts = previewStore.contacts.filter((c) => scopedCampusIds.includes(c.campus_id));
    const scopedArticles = previewStore.articles.filter(
      (a) => (a.campus_id ? scopedCampusIds.includes(a.campus_id) : session.is_super_admin)
    );
    const scopedSocialPosts = previewStore.social_posts.filter(
      (sp) => (sp.campus_id ? scopedCampusIds.includes(sp.campus_id) : session.is_super_admin)
    );
    const scopedLogs = previewStore.audit_logs.filter(
      (l) => session.is_super_admin || (l.campus_id && scopedCampusIds.includes(l.campus_id))
    );

    const applicantsByCampus = scopedCampuses.map((c) => ({
      campus_id: c.id,
      campus_name: c.short_name,
      count: scopedApps.filter((a) => a.campus_id === c.id).length,
    }));

    const applicantsByLevel = previewStore.education_levels.map((el) => ({
      level_code: el.code,
      count: scopedApps.filter((a) => {
        const u = previewStore.units.find((unit) => unit.id === a.education_unit_id);
        return u?.education_level_id === el.id;
      }).length,
    }));

    res.json({
      mode: session.mode,
      totals: {
        campuses: scopedCampuses.filter((c) => !c.archived_at).length,
        published_campuses: scopedCampuses.filter((c) => c.publication_status === 'published' && !c.archived_at).length,
        education_units: scopedUnits.filter((u) => !u.archived_at).length,
        active_admins: session.is_super_admin
          ? previewStore.admins.filter((a) => a.account_status === 'ACTIVE').length
          : previewStore.admins.filter(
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
      applicants_by_campus: applicantsByCampus,
      applicants_by_level: applicantsByLevel,
      recent_audit_logs: scopedLogs.slice(0, 12),
    });
  });

  // ---- CAMPUSES (Super Admin creates/archives; Campus Admin edits own campus ONLY) ----
  app.get('/api/admin/campuses', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    const list = session.is_super_admin
      ? previewStore.campuses
      : previewStore.campuses.filter((c) => session.allowed_campus_ids.includes(c.id));
    res.json({ campuses: list, education_levels: previewStore.education_levels });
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

  app.post('/api/admin/campuses', (req: AuthedRequest, res) => {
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

    const data = parsed.data;
    const slug = normalizeSlug(data.slug);
    if (!slug || previewStore.campuses.some((c) => c.slug === slug)) {
      res.status(409).json({ error: 'DUPLICATE_SLUG', message: 'Slug URL kampus sudah digunakan atau tidak valid.' });
      return;
    }
    if (previewStore.campuses.some((c) => c.code.toUpperCase() === data.code.trim().toUpperCase())) {
      res.status(409).json({ error: 'DUPLICATE_CODE', message: 'Kode kampus sudah terdaftar.' });
      return;
    }
    if (data.google_maps_url && !isSafeHttpUrl(data.google_maps_url)) {
      res.status(400).json({ error: 'INVALID_URL', message: 'Tautan Google Maps harus berupa URL HTTP/HTTPS yang valid.' });
      return;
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
      logo_url: null,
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
      sort_order: previewStore.campuses.length + 1,
      archived_at: null,
      created_at: nowIso,
      updated_at: nowIso,
    };

    previewStore.campuses.push(newCampus);

    // Automatically provision requested education levels (default: TK, SD, SMP, SMA)
    const selectedLevelIds = data.level_ids && data.level_ids.length > 0
      ? data.level_ids
      : previewStore.education_levels.filter((el) => el.is_default).map((el) => el.id);

    const createdUnits: CampusEducationUnit[] = [];
    selectedLevelIds.forEach((levelId, idx) => {
      const level = previewStore.education_levels.find((el) => el.id === levelId);
      if (!level) return;
      const unit: CampusEducationUnit = {
        id: crypto.randomUUID(),
        campus_id: newCampus.id,
        education_level_id: level.id,
        level_code: level.code,
        level_name: level.name,
        unit_name: `${level.name} ${newCampus.short_name}`,
        slug: level.slug,
        logo_url: null,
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
      previewStore.units.push(unit);
      createdUnits.push(unit);
    });

    // Provision default PPDB period for new campus
    previewStore.admission_periods.push({
      id: crypto.randomUUID(),
      campus_id: newCampus.id,
      education_unit_id: null,
      academic_year_label: '2026/2027',
      wave_name: 'Gelombang 1 — Tahun Ajaran 2026/2027',
      start_date: '2026-12-01',
      end_date: '2027-03-31',
      quota: 100,
      registered_count: 0,
      requirements: 'Mengisi formulir pendaftaran daring dan menyetujui pernyataan perlindungan data pribadi.',
      selection_schedule: 'Akan diumumkan oleh panitia PPDB kampus.',
      reregistration_schedule: 'Akan diumumkan oleh panitia PPDB kampus.',
      is_open: newCampus.publication_status === 'published',
      publication_status: newCampus.publication_status,
    });

    // Provision initial primary contact if WhatsApp provided
    if (newCampus.whatsapp_primary && data.whatsapp_primary) {
      previewStore.contacts.push({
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

    appendAudit(
      session,
      'CAMPUS_CREATED',
      'campuses',
      newCampus.id,
      newCampus.id,
      `Menambahkan kampus baru ${newCampus.short_name} (${newCampus.code}) beserta ${createdUnits.length} unit pendidikan.`
    );

    res.status(201).json({ campus: newCampus, units: createdUnits });
  });

  app.patch('/api/admin/campuses/:id', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    const campus = previewStore.campuses.find((c) => c.id === req.params.id);
    if (!campus) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Kampus tidak ditemukan.' });
      return;
    }

    if (!canManageCampus(session, campus.id)) {
      res.status(403).json({
        error: 'FORBIDDEN_CROSS_CAMPUS',
        message: 'Anda tidak memiliki izin mengubah profil kampus ini.',
      });
      return;
    }

    const body = req.body as Partial<Campus>;
    // Only Super Admin may archive/publish-toggle or alter slug/code/sort_order
    if (!session.is_super_admin) {
      if (body.archived_at !== undefined || body.slug !== undefined || body.code !== undefined) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'Hanya Super Admin yang dapat mengubah kode, slug, atau mengarsipkan kampus.',
        });
        return;
      }
    }

    if (body.google_maps_url && !isSafeHttpUrl(body.google_maps_url)) {
      res.status(400).json({ error: 'INVALID_URL', message: 'URL Google Maps tidak valid.' });
      return;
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

    for (const key of allowedFields) {
      if (body[key] !== undefined) {
        (campus as unknown as Record<string, unknown>)[key] = body[key];
      }
    }
    if (session.is_super_admin && body.archived_at !== undefined) {
      campus.archived_at = body.archived_at;
    }
    campus.updated_at = new Date().toISOString();

    appendAudit(
      session,
      'CAMPUS_UPDATED',
      'campuses',
      campus.id,
      campus.id,
      `Memperbarui informasi kampus ${campus.short_name}.`
    );

    res.json({ campus });
  });

  // ---- EDUCATION LEVELS & CAMPUS EDUCATION UNITS ----
  app.get('/api/admin/units', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    const campusFilter = typeof req.query.campus_id === 'string' && req.query.campus_id ? req.query.campus_id : null;
    if (campusFilter && !canManageCampus(session, campusFilter)) {
      res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Akses unit pendidikan kampus lain ditolak.' });
      return;
    }

    const units = previewStore.units.filter((u) => {
      if (campusFilter) return u.campus_id === campusFilter;
      return session.is_super_admin || session.allowed_campus_ids.includes(u.campus_id);
    });
    res.json({ units, education_levels: previewStore.education_levels });
  });

  app.post('/api/admin/education-levels', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    if (!session.is_super_admin) {
      res.status(403).json({ error: 'FORBIDDEN', message: 'Hanya Super Admin yang dapat menambah master jenjang pendidikan.' });
      return;
    }
    const schema = z.object({
      code: z.string().min(2).max(20),
      name: z.string().min(2).max(40),
      full_name: z.string().min(3).max(100),
      age_character: z.string().min(3).max(120),
      description: z.string().min(5).max(400),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Data jenjang tidak valid.' });
      return;
    }
    const slug = normalizeSlug(parsed.data.code);
    if (previewStore.education_levels.some((l) => l.slug === slug)) {
      res.status(409).json({ error: 'DUPLICATE_LEVEL', message: 'Kode jenjang pendidikan sudah ada.' });
      return;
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
      sort_order: previewStore.education_levels.length + 1,
    };
    previewStore.education_levels.push(created);
    appendAudit(session, 'EDUCATION_LEVEL_CREATED', 'education_levels', created.id, null, `Menambah jenjang pendidikan baru: ${created.name}.`);
    res.status(201).json({ education_level: created });
  });

  app.post('/api/admin/units', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    const schema = z.object({
      campus_id: z.string().min(5),
      education_level_id: z.string().min(5),
      operational_status: z.enum(['dalam_persiapan', 'aktif', 'nonaktif', 'diarsipkan']).default('dalam_persiapan'),
      publication_status: z.enum(['draft', 'published']).default('draft'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Parameter unit pendidikan tidak valid.' });
      return;
    }
    if (!canManageCampus(session, parsed.data.campus_id)) {
      res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Anda tidak berwenang menambah unit di kampus lain.' });
      return;
    }
    const campus = previewStore.campuses.find((c) => c.id === parsed.data.campus_id);
    const level = previewStore.education_levels.find((l) => l.id === parsed.data.education_level_id);
    if (!campus || !level) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Kampus atau jenjang pendidikan tidak ditemukan.' });
      return;
    }
    if (previewStore.units.some((u) => u.campus_id === campus.id && u.education_level_id === level.id)) {
      res.status(409).json({ error: 'DUPLICATE_UNIT', message: 'Jenjang tersebut sudah terdaftar pada kampus ini.' });
      return;
    }
    const unit: CampusEducationUnit = {
      id: crypto.randomUUID(),
      campus_id: campus.id,
      education_level_id: level.id,
      level_code: level.code,
      level_name: level.name,
      unit_name: `${level.name} ${campus.short_name}`,
      slug: level.slug,
      logo_url: null,
      profile_summary: level.description,
      principal_name: null,
      curriculum_summary: 'Mengintegrasikan pendidikan Al-Qur’an, adab, akhlak, dan akademik sesuai perkembangan anak.',
      learning_targets: null,
      study_schedule: null,
      operational_status: parsed.data.operational_status,
      publication_status: parsed.data.publication_status,
      sort_order: previewStore.units.filter((u) => u.campus_id === campus.id).length + 1,
      archived_at: null,
    };
    previewStore.units.push(unit);
    appendAudit(session, 'UNIT_CREATED', 'campus_education_units', unit.id, campus.id, `Menambahkan unit ${unit.unit_name}.`);
    res.status(201).json({ unit });
  });

  app.patch('/api/admin/units/:id', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    const unit = previewStore.units.find((u) => u.id === req.params.id);
    if (!unit) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Unit pendidikan tidak ditemukan.' });
      return;
    }
    if (!canManageCampus(session, unit.campus_id)) {
      res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Anda tidak dapat mengubah unit kampus lain.' });
      return;
    }
    // Prevent illegal campus transfer
    if (req.body.campus_id && req.body.campus_id !== unit.campus_id) {
      res.status(403).json({ error: 'FORBIDDEN_TRANSFER', message: 'Pemindahan unit antar kampus tidak diizinkan.' });
      return;
    }
    const editable: Array<keyof CampusEducationUnit> = [
      'unit_name',
      'profile_summary',
      'principal_name',
      'curriculum_summary',
      'learning_targets',
      'study_schedule',
      'operational_status',
      'publication_status',
    ];
    for (const k of editable) {
      if (req.body[k] !== undefined) {
        (unit as unknown as Record<string, unknown>)[k] = req.body[k];
      }
    }
    appendAudit(session, 'UNIT_UPDATED', 'campus_education_units', unit.id, unit.campus_id, `Memperbarui unit ${unit.unit_name} (status: ${unit.operational_status}).`);
    res.json({ unit });
  });

  // ---- ADMIN ACCOUNTS & ROLE ASSIGNMENTS (SUPER ADMIN ONLY — ZERO SELF-ELEVATION) ----
  app.get('/api/admin/admins', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    if (!session.is_super_admin) {
      res.status(403).json({ error: 'FORBIDDEN', message: 'Manajemen akun admin dan hak akses hanya untuk Super Admin Pusat.' });
      return;
    }
    res.json({ admins: previewStore.admins });
  });

  const createAdminSchema = z.object({
    email: z.string().email(),
    full_name: z.string().min(3).max(100),
    role_code: z.enum(['SUPER_ADMIN', 'CAMPUS_ADMIN', 'EDUCATION_ADMIN', 'CONTENT_EDITOR', 'PPDB_ADMIN']),
    campus_id: z.string().nullable(),
    education_unit_id: z.string().nullable().optional(),
  });

  app.post('/api/admin/admins', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    if (!session.is_super_admin) {
      res.status(403).json({ error: 'FORBIDDEN', message: 'Hanya Super Admin yang dapat membuat akun admin baru.' });
      return;
    }
    const parsed = createAdminSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Data akun admin tidak valid.' });
      return;
    }
    const { email, full_name, role_code, campus_id, education_unit_id } = parsed.data;
    if (role_code !== 'SUPER_ADMIN' && !campus_id) {
      res.status(400).json({ error: 'CAMPUS_REQUIRED', message: 'Role non-Super Admin wajib memiliki penugasan kampus.' });
      return;
    }
    if (previewStore.admins.some((a) => a.email.toLowerCase() === email.toLowerCase())) {
      res.status(409).json({ error: 'DUPLICATE_EMAIL', message: 'Email admin sudah terdaftar.' });
      return;
    }
    const nowIso = new Date().toISOString();
    const userId = crypto.randomUUID();
    const newAdmin = {
      id: userId,
      email: email.trim().toLowerCase(),
      full_name: full_name.trim(),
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
    previewStore.admins.push(newAdmin);
    appendAudit(
      session,
      'ADMIN_CREATED',
      'profiles',
      newAdmin.id,
      campus_id,
      `Membuat akun admin ${newAdmin.email} dengan role ${role_code}.`
    );
    res.status(201).json({ admin: newAdmin });
  });

  app.patch('/api/admin/admins/:id/status', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    if (!session.is_super_admin) {
      res.status(403).json({ error: 'FORBIDDEN', message: 'Hanya Super Admin yang dapat mengubah status akun admin.' });
      return;
    }
    const target = previewStore.admins.find((a) => a.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Akun admin tidak ditemukan.' });
      return;
    }
    if (target.id === session.user_id) {
      res.status(400).json({ error: 'SELF_ACTION_BLOCKED', message: 'Super Admin tidak dapat menonaktifkan akun sendiri.' });
      return;
    }
    const statusParsed = z.enum(['ACTIVE', 'SUSPENDED', 'INACTIVE']).safeParse(req.body.account_status);
    if (!statusParsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Status akun tidak valid.' });
      return;
    }
    target.account_status = statusParsed.data;
    appendAudit(session, 'ADMIN_STATUS_CHANGED', 'profiles', target.id, null, `Mengubah status akun ${target.email} menjadi ${target.account_status}.`);
    res.json({ admin: target });
  });

  app.post('/api/admin/admins/:id/assignments', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    if (!session.is_super_admin) {
      res.status(403).json({ error: 'FORBIDDEN', message: 'Hanya Super Admin yang dapat mengubah penugasan admin.' });
      return;
    }
    const target = previewStore.admins.find((a) => a.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Akun admin tidak ditemukan.' });
      return;
    }
    const schema = z.object({
      role_code: z.enum(['SUPER_ADMIN', 'CAMPUS_ADMIN', 'EDUCATION_ADMIN', 'CONTENT_EDITOR', 'PPDB_ADMIN']),
      campus_id: z.string().nullable(),
      education_unit_id: z.string().nullable().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Penugasan tidak valid.' });
      return;
    }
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
    appendAudit(session, 'ASSIGNMENT_ADDED', 'admin_assignments', asg.id, asg.campus_id, `Menambahkan penugasan ${asg.role_code} untuk ${target.email}.`);
    res.status(201).json({ admin: target });
  });

  app.patch('/api/admin/assignments/:assignmentId/revoke', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    if (!session.is_super_admin) {
      res.status(403).json({ error: 'FORBIDDEN', message: 'Hanya Super Admin yang dapat mencabut penugasan admin.' });
      return;
    }
    for (const adm of previewStore.admins) {
      const found = adm.assignments.find((asg) => asg.id === req.params.assignmentId);
      if (found) {
        if (adm.id === session.user_id && found.role_code === 'SUPER_ADMIN') {
          res.status(400).json({ error: 'SELF_REVOKE_BLOCKED', message: 'Tidak dapat mencabut penugasan Super Admin Anda sendiri.' });
          return;
        }
        found.is_active = Boolean(req.body.is_active);
        appendAudit(
          session,
          found.is_active ? 'ASSIGNMENT_RESTORED' : 'ASSIGNMENT_REVOKED',
          'admin_assignments',
          found.id,
          found.campus_id,
          `${found.is_active ? 'Mengaktifkan kembali' : 'Mencabut'} penugasan ${found.role_code} milik ${adm.email}.`
        );
        res.json({ assignment: found });
        return;
      }
    }
    res.status(404).json({ error: 'NOT_FOUND', message: 'Penugasan tidak ditemukan.' });
  });

  // ---- ORGANIZATION & VISUAL THEME EDITOR ----
  app.get('/api/admin/organization', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    res.json({
      organization: previewStore.organization,
      themes: session.is_super_admin
        ? previewStore.themes
        : previewStore.themes.filter((t) => t.scope === 'global' || (t.campus_id && session.allowed_campus_ids.includes(t.campus_id))),
    });
  });

  app.patch('/api/admin/organization', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    if (!session.is_super_admin) {
      res.status(403).json({ error: 'FORBIDDEN', message: 'Hanya Super Admin yang dapat mengubah identitas website pusat.' });
      return;
    }
    const allowed = [
      'official_name',
      'abbreviation',
      'motto',
      'tagline',
      'vision',
      'description',
      'logo_url',
      'hero_headline',
      'hero_subheadline',
      'hero_mode',
      'hero_desktop_image_url',
      'hero_mobile_image_url',
      'hero_video_url',
      'hero_overlay_opacity',
    ] as const;

    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        (previewStore.organization as unknown as Record<string, unknown>)[key] = req.body[key];
      }
    }
    previewStore.organization.updated_at = new Date().toISOString();
    appendAudit(session, 'ORG_UPDATED', 'organization_settings', previewStore.organization.id, null, 'Memperbarui identitas & pengaturan hero website pusat SQPS.');
    res.json({ organization: previewStore.organization });
  });

  app.patch('/api/admin/theme', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    const scope = req.body.scope === 'campus' ? 'campus' : 'global';
    const campusId = scope === 'campus' ? String(req.body.campus_id || '') : null;

    if (scope === 'global' && !session.is_super_admin) {
      res.status(403).json({ error: 'FORBIDDEN', message: 'Hanya Super Admin yang dapat mengubah tema visual global.' });
      return;
    }
    if (scope === 'campus' && !canManageCampus(session, campusId)) {
      res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Anda tidak berwenang mengubah tema visual kampus lain.' });
      return;
    }

    const hexRegex = /^#[0-9A-Fa-f]{6}$/;
    let target = previewStore.themes.find((t) => t.scope === scope && t.campus_id === campusId);
    if (!target) {
      target = {
        id: crypto.randomUUID(),
        scope,
        campus_id: campusId,
        primary_color: '#06452D',
        accent_color: '#C6A568',
        background_color: '#FAF8F2',
        ink_color: '#172B3A',
        surface_color: '#FFFFFF',
        display_font: 'Playfair Display',
        body_font: 'Plus Jakarta Sans',
        base_font_size: 16,
        border_radius_style: 'refined',
        updated_at: new Date().toISOString(),
      };
      previewStore.themes.push(target);
    }

    const colorKeys = ['primary_color', 'accent_color', 'background_color', 'ink_color', 'surface_color'] as const;
    for (const ck of colorKeys) {
      if (typeof req.body[ck] === 'string' && hexRegex.test(req.body[ck])) {
        target[ck] = req.body[ck];
      }
    }
    if (typeof req.body.display_font === 'string') target.display_font = req.body.display_font;
    if (typeof req.body.body_font === 'string') target.body_font = req.body.body_font;
    if (typeof req.body.base_font_size === 'number' && req.body.base_font_size >= 13 && req.body.base_font_size <= 20) {
      target.base_font_size = req.body.base_font_size;
    }
    if (req.body.border_radius_style === 'sharp' || req.body.border_radius_style === 'refined' || req.body.border_radius_style === 'soft') {
      target.border_radius_style = req.body.border_radius_style;
    }
    target.updated_at = new Date().toISOString();

    appendAudit(session, 'THEME_UPDATED', 'theme_settings', target.id, campusId, `Memperbarui tema visual (${scope === 'global' ? 'Global Pusat' : 'Kampus'}).`);
    res.json({ theme: target });
  });

  // ---- FULL VISUAL SMART CMS (SECTIONS, DRAFT/PUBLISH, REVISIONS, RESTORE) ----
  app.get('/api/admin/sections', (req: AuthedRequest, res) => {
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
    const sections = previewStore.sections
      .filter((s) => s.campus_id === campusId)
      .sort((a, b) => a.sort_order - b.sort_order);
    const revisions = previewStore.revisions
      .filter((r) => r.campus_id === campusId)
      .slice(0, 20);
    res.json({ sections, revisions });
  });

  app.post('/api/admin/sections', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    const campusId = req.body.campus_id ? String(req.body.campus_id) : null;
    if (!canEditContent(session, campusId)) {
      res.status(403).json({ error: 'FORBIDDEN', message: 'Tidak memiliki izin menambah section pada lingkup ini.' });
      return;
    }
    const nowIso = new Date().toISOString();
    const rawDraft = (req.body.draft_payload && typeof req.body.draft_payload === 'object') ? req.body.draft_payload : {};
    if (typeof rawDraft.bodyHtml === 'string') {
      rawDraft.bodyHtml = sanitizeServerHtml(rawDraft.bodyHtml);
    }
    const section: PageSection = {
      id: crypto.randomUUID(),
      page_slug: campusId ? 'campus_home' : 'home',
      campus_id: campusId,
      section_type: req.body.section_type || 'rich_text',
      title: String(req.body.title || 'Section Baru').trim(),
      subtitle: String(req.body.subtitle || '').trim(),
      draft_payload: rawDraft,
      published_payload: null, // Draft stays hidden from public until published!
      is_visible: true,
      publication_status: 'draft',
      sort_order: previewStore.sections.filter((s) => s.campus_id === campusId).length + 1,
      updated_at: nowIso,
    };
    previewStore.sections.push(section);
    appendAudit(session, 'CMS_SECTION_CREATED', 'page_sections', section.id, campusId, `Menambah section draft "${section.title}".`);
    res.status(201).json({ section });
  });

  app.patch('/api/admin/sections/:id', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    const section = previewStore.sections.find((s) => s.id === req.params.id);
    if (!section) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Section tidak ditemukan.' });
      return;
    }
    if (!canEditContent(session, section.campus_id)) {
      res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Anda tidak berwenang mengedit section ini.' });
      return;
    }
    if (typeof req.body.title === 'string') section.title = req.body.title.trim();
    if (typeof req.body.subtitle === 'string') section.subtitle = req.body.subtitle.trim();
    if (typeof req.body.is_visible === 'boolean') section.is_visible = req.body.is_visible;
    if (typeof req.body.sort_order === 'number') section.sort_order = req.body.sort_order;
    if (req.body.draft_payload && typeof req.body.draft_payload === 'object') {
      const sanitized = { ...req.body.draft_payload };
      if (typeof sanitized.bodyHtml === 'string') {
        sanitized.bodyHtml = sanitizeServerHtml(sanitized.bodyHtml);
      }
      section.draft_payload = sanitized;
    }
    section.updated_at = new Date().toISOString();
    appendAudit(session, 'CMS_DRAFT_SAVED', 'page_sections', section.id, section.campus_id, `Menyimpan perubahan draft section "${section.title}" (belum dipublikasikan).`);
    res.json({ section });
  });

  app.post('/api/admin/sections/:id/publish', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    const section = previewStore.sections.find((s) => s.id === req.params.id);
    if (!section) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Section tidak ditemukan.' });
      return;
    }
    if (!canEditContent(session, section.campus_id)) {
      res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Anda tidak berwenang memublikasikan section ini.' });
      return;
    }
    // Save previous published snapshot into revision history before publishing
    const existingCount = previewStore.revisions.filter((r) => r.resource_id === section.id).length;
    previewStore.revisions.unshift({
      id: crypto.randomUUID(),
      resource_type: 'page_sections',
      resource_id: section.id,
      campus_id: section.campus_id,
      version_number: existingCount + 1,
      snapshot: {
        title: section.title,
        subtitle: section.subtitle,
        payload: section.published_payload || section.draft_payload,
      },
      change_summary: `Publikasi revisi #${existingCount + 1} pada "${section.title}"`,
      actor_email: session.email,
      created_at: new Date().toISOString(),
    });

    section.published_payload = { ...section.draft_payload };
    section.publication_status = 'published';
    section.updated_at = new Date().toISOString();

    appendAudit(session, 'CMS_SECTION_PUBLISHED', 'page_sections', section.id, section.campus_id, `Memublikasikan section "${section.title}" ke website publik.`);
    res.json({ section });
  });

  app.post('/api/admin/revisions/:id/restore', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    const rev = previewStore.revisions.find((r) => r.id === req.params.id);
    if (!rev) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Revisi tidak ditemukan.' });
      return;
    }
    if (!canEditContent(session, rev.campus_id)) {
      res.status(403).json({ error: 'FORBIDDEN', message: 'Anda tidak berwenang memulihkan revisi ini.' });
      return;
    }
    const section = previewStore.sections.find((s) => s.id === rev.resource_id);
    if (!section) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Section target tidak ditemukan.' });
      return;
    }
    const snap = rev.snapshot as { title?: string; subtitle?: string; payload?: Record<string, unknown> };
    if (snap.title) section.title = snap.title;
    if (snap.subtitle !== undefined) section.subtitle = snap.subtitle;
    if (snap.payload) section.draft_payload = { ...snap.payload };
    section.updated_at = new Date().toISOString();
    appendAudit(session, 'CMS_REVISION_RESTORED', 'page_sections', section.id, section.campus_id, `Memulihkan revisi #${rev.version_number} ke draft section "${section.title}".`);
    res.json({ section });
  });

  app.delete('/api/admin/sections/:id', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    const idx = previewStore.sections.findIndex((s) => s.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Section tidak ditemukan.' });
      return;
    }
    const target = previewStore.sections[idx];
    if (!canEditContent(session, target.campus_id)) {
      res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Tidak diizinkan menghapus section kampus lain.' });
      return;
    }
    previewStore.sections.splice(idx, 1);
    appendAudit(session, 'CMS_SECTION_DELETED', 'page_sections', target.id, target.campus_id, `Menghapus section "${target.title}".`);
    res.json({ ok: true });
  });

  // ---- DYNAMIC CONTACT CENTER (STRICTLY CAMPUS ISOLATED) ----
  app.get('/api/admin/contacts', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    const campusFilter = typeof req.query.campus_id === 'string' && req.query.campus_id ? req.query.campus_id : null;
    if (campusFilter && !canManageCampus(session, campusFilter)) {
      res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Akses kontak kampus lain ditolak.' });
      return;
    }
    const contacts = previewStore.contacts
      .filter((c) => (campusFilter ? c.campus_id === campusFilter : session.is_super_admin || session.allowed_campus_ids.includes(c.campus_id)))
      .sort((a, b) => a.sort_order - b.sort_order);
    res.json({ contacts });
  });

  app.post('/api/admin/contacts', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    const schema = z.object({
      campus_id: z.string().min(5),
      education_unit_id: z.string().nullable().optional(),
      display_name: z.string().min(2).max(80),
      phone_number: z.string().min(8).max(25),
      position: z.string().min(2).max(80).default('Admin Kampus'),
      service_hours: z.string().max(120).default('Senin–Sabtu, jam operasional sekolah'),
      default_message: z.string().max(500).nullable().optional(),
      is_primary: z.boolean().default(false),
      is_active: z.boolean().default(true),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Data kontak tidak valid.' });
      return;
    }
    if (!canManageCampus(session, parsed.data.campus_id)) {
      res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Anda tidak dapat menambahkan kontak untuk kampus lain.' });
      return;
    }
    const waNormalized = normalizeWhatsappNumber(parsed.data.phone_number);
    if (!waNormalized) {
      res.status(400).json({ error: 'INVALID_WHATSAPP', message: 'Format nomor WhatsApp tidak valid. Gunakan format Indonesia (08xx atau 628xx).' });
      return;
    }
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
      sort_order: previewStore.contacts.filter((c) => c.campus_id === parsed.data.campus_id).length + 1,
    };
    previewStore.contacts.push(contact);
    appendAudit(session, 'CONTACT_CREATED', 'contacts', contact.id, contact.campus_id, `Menambahkan kontak ${contact.display_name} (${contact.phone_number}).`);
    res.status(201).json({ contact });
  });

  app.patch('/api/admin/contacts/:id', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    const contact = previewStore.contacts.find((c) => c.id === req.params.id);
    if (!contact) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Kontak tidak ditemukan.' });
      return;
    }
    if (!canManageCampus(session, contact.campus_id)) {
      res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Anda tidak dapat mengubah kontak milik kampus lain.' });
      return;
    }
    if (req.body.campus_id && req.body.campus_id !== contact.campus_id) {
      res.status(403).json({ error: 'FORBIDDEN_TRANSFER', message: 'Pemindahan kontak ke kampus lain ditolak.' });
      return;
    }
    if (typeof req.body.phone_number === 'string') {
      const normalized = normalizeWhatsappNumber(req.body.phone_number);
      if (!normalized) {
        res.status(400).json({ error: 'INVALID_WHATSAPP', message: 'Nomor WhatsApp tidak valid.' });
        return;
      }
      contact.phone_number = req.body.phone_number.trim();
      contact.whatsapp_number = normalized;
    }
    if (typeof req.body.display_name === 'string') contact.display_name = req.body.display_name.trim();
    if (typeof req.body.position === 'string') contact.position = req.body.position.trim();
    if (typeof req.body.service_hours === 'string') contact.service_hours = req.body.service_hours.trim();
    if (req.body.default_message !== undefined) contact.default_message = req.body.default_message;
    if (typeof req.body.is_primary === 'boolean') contact.is_primary = req.body.is_primary;
    if (typeof req.body.is_active === 'boolean') contact.is_active = req.body.is_active;

    appendAudit(session, 'CONTACT_UPDATED', 'contacts', contact.id, contact.campus_id, `Memperbarui kontak ${contact.display_name} (aktif: ${contact.is_active}).`);
    res.json({ contact });
  });

  app.delete('/api/admin/contacts/:id', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    const idx = previewStore.contacts.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Kontak tidak ditemukan.' });
      return;
    }
    const target = previewStore.contacts[idx];
    if (!canManageCampus(session, target.campus_id)) {
      res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Anda tidak berwenang menghapus kontak kampus lain.' });
      return;
    }
    previewStore.contacts.splice(idx, 1);
    appendAudit(session, 'CONTACT_DELETED', 'contacts', target.id, target.campus_id, `Menghapus kontak ${target.display_name}.`);
    res.json({ ok: true });
  });

  // ---- SMART SOCIAL MEDIA CENTER & POST MANAGER (WITH SSRF/URL ALLOWLIST) ----
  app.get('/api/admin/social', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    const campusFilter = typeof req.query.campus_id === 'string' && req.query.campus_id ? req.query.campus_id : null;
    if (campusFilter && !canManageCampus(session, campusFilter)) {
      res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Akses media sosial kampus lain ditolak.' });
      return;
    }
    const accounts = previewStore.social_accounts.filter((sa) =>
      campusFilter
        ? sa.campus_id === campusFilter || (session.is_super_admin && sa.campus_id === null)
        : session.is_super_admin || (sa.campus_id && session.allowed_campus_ids.includes(sa.campus_id))
    );
    const posts = previewStore.social_posts.filter((sp) =>
      campusFilter
        ? sp.campus_id === campusFilter
        : session.is_super_admin || (sp.campus_id && session.allowed_campus_ids.includes(sp.campus_id))
    );
    res.json({ accounts, posts });
  });

  app.post('/api/admin/social/accounts', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    const campusId = req.body.campus_id ? String(req.body.campus_id) : null;
    if (!canEditContent(session, campusId)) {
      res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Anda tidak berwenang menambahkan akun media sosial untuk lingkup ini.' });
      return;
    }
    const profileUrl = String(req.body.profile_url || '').trim();
    if (!isAllowedSocialUrl(profileUrl)) {
      res.status(400).json({
        error: 'INVALID_SOCIAL_URL',
        message: 'URL akun harus menggunakan HTTPS dari domain resmi (Instagram, Facebook, YouTube, atau TikTok).',
      });
      return;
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
      sort_order: previewStore.social_accounts.length + 1,
      sync_configured: false,
    };
    previewStore.social_accounts.push(account);
    appendAudit(session, 'SOCIAL_ACCOUNT_ADDED', 'social_accounts', account.id, campusId, `Menambahkan akun media sosial ${account.handle}.`);
    res.status(201).json({ account });
  });

  app.patch('/api/admin/social/accounts/:id', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    const acc = previewStore.social_accounts.find((a) => a.id === req.params.id);
    if (!acc) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Akun media sosial tidak ditemukan.' });
      return;
    }
    if (!canEditContent(session, acc.campus_id)) {
      res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Tidak berwenang mengubah akun media sosial ini.' });
      return;
    }
    if (session.is_super_admin && req.body.campus_id !== undefined) {
      acc.campus_id = req.body.campus_id || null;
    }
    if (session.is_super_admin && typeof req.body.ownership_verified === 'boolean') {
      acc.ownership_verified = req.body.ownership_verified;
    }
    if (typeof req.body.is_active === 'boolean') acc.is_active = req.body.is_active;
    if (typeof req.body.display_label === 'string') acc.display_label = req.body.display_label.trim();
    appendAudit(session, 'SOCIAL_ACCOUNT_UPDATED', 'social_accounts', acc.id, acc.campus_id, `Memperbarui akun media sosial ${acc.handle}.`);
    res.json({ account: acc });
  });

  app.post('/api/admin/social/posts', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    const campusId = req.body.campus_id ? String(req.body.campus_id) : null;
    if (!canEditContent(session, campusId)) {
      res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Tidak berwenang menambah postingan sosial untuk kampus lain.' });
      return;
    }
    const postUrl = String(req.body.post_url || '').trim();
    if (!isAllowedSocialUrl(postUrl)) {
      res.status(400).json({
        error: 'INVALID_SOCIAL_URL',
        message: 'Tautan postingan ditolak. Hanya tautan HTTPS resmi Instagram, Facebook, YouTube, atau TikTok yang diizinkan.',
      });
      return;
    }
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
      sort_order: previewStore.social_posts.length + 1,
      created_at: new Date().toISOString(),
    };
    previewStore.social_posts.unshift(post);
    appendAudit(session, 'SOCIAL_POST_CREATED', 'social_posts', post.id, campusId, `Menambahkan postingan sosial "${post.title}" (${post.publication_status}).`);
    res.status(201).json({ post });
  });

  // ---- NEWS & ARTICLES CENTER ----
  app.get('/api/admin/articles', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    const campusFilter = typeof req.query.campus_id === 'string' && req.query.campus_id ? req.query.campus_id : null;
    if (campusFilter && !canManageCampus(session, campusFilter)) {
      res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Akses berita kampus lain ditolak.' });
      return;
    }
    const articles = previewStore.articles.filter((a) =>
      campusFilter ? a.campus_id === campusFilter : session.is_super_admin || (a.campus_id && session.allowed_campus_ids.includes(a.campus_id))
    );
    res.json({ articles });
  });

  app.post('/api/admin/articles', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    const campusId = req.body.campus_id ? String(req.body.campus_id) : null;
    if (!canEditContent(session, campusId)) {
      res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Anda tidak berwenang menulis berita pada lingkup ini.' });
      return;
    }
    const title = String(req.body.title || '').trim();
    if (title.length < 5) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Judul berita minimal 5 karakter.' });
      return;
    }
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
    previewStore.articles.unshift(article);
    appendAudit(session, 'ARTICLE_CREATED', 'articles', article.id, campusId, `Membuat berita "${article.title}" (${pubStatus}).`);
    res.status(201).json({ article });
  });

  app.patch('/api/admin/articles/:id', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    const art = previewStore.articles.find((a) => a.id === req.params.id);
    if (!art) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Berita tidak ditemukan.' });
      return;
    }
    if (!canEditContent(session, art.campus_id)) {
      res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Anda tidak berwenang mengubah berita kampus lain.' });
      return;
    }
    if (typeof req.body.title === 'string') art.title = req.body.title.trim();
    if (typeof req.body.excerpt === 'string') art.excerpt = req.body.excerpt.trim();
    if (typeof req.body.content_html === 'string') art.content_html = sanitizeServerHtml(req.body.content_html);
    if (req.body.publication_status === 'published' || req.body.publication_status === 'draft') {
      art.publication_status = req.body.publication_status;
      if (art.publication_status === 'published' && !art.published_at) {
        art.published_at = new Date().toISOString();
      }
    }
    appendAudit(session, 'ARTICLE_UPDATED', 'articles', art.id, art.campus_id, `Memperbarui berita "${art.title}" (${art.publication_status}).`);
    res.json({ article: art });
  });

  // ---- SMART MEDIA CENTER (BUCKET SEPARATION + DIRECT SIGNED UPLOAD/READ) ----
  app.get('/api/admin/media', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    const campusFilter = typeof req.query.campus_id === 'string' && req.query.campus_id ? req.query.campus_id : null;
    if (campusFilter && !canManageCampus(session, campusFilter)) {
      res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Akses media kampus lain ditolak.' });
      return;
    }
    const assets = previewStore.media_assets.filter((m) =>
      campusFilter
        ? m.campus_id === campusFilter || (session.is_super_admin && m.campus_id === null)
        : session.is_super_admin || (m.campus_id && session.allowed_campus_ids.includes(m.campus_id))
    );
    res.json({ assets });
  });

  app.post('/api/admin/media/signed-upload', async (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    const campusId = req.body.campus_id ? String(req.body.campus_id) : null;
    if (!canEditContent(session, campusId)) {
      res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Tidak berwenang mengunggah media untuk lingkup ini.' });
      return;
    }

    const fileName = String(req.body.file_name || 'upload.jpg').replace(/[^a-zA-Z0-9._-]/g, '_');
    const mimeType = String(req.body.mime_type || '');
    const fileSizeBytes = Number(req.body.file_size_bytes || 0);
    const check = validateUploadMetadata(mimeType, fileSizeBytes);
    if (!check.valid) {
      res.status(400).json({ error: 'INVALID_FILE', message: check.reason });
      return;
    }

    const publicationStatus = req.body.publication_status === 'published' ? 'published' : 'draft';
    // Mandatory rule: draft media & private files NEVER go to public bucket
    const targetBucket =
      publicationStatus === 'published' && req.body.child_consent_verified === true
        ? 'sqps-public-media'
        : 'sqps-private-media';

    const campusSlug = campusId ? previewStore.campuses.find((c) => c.id === campusId)?.slug || 'campus' : 'central';
    const storagePath = `${campusSlug}/${Date.now()}-${fileName}`;

    // Real Supabase direct signed upload URL when configured
    const supabase = getSupabaseServiceClient();
    let signedUploadUrl: string | null = null;
    if (supabase) {
      const { data, error } = await supabase.storage.from(targetBucket).createSignedUploadUrl(storagePath);
      if (error) {
        res.status(502).json({ error: 'STORAGE_ERROR', message: 'Gagal membuat signed upload URL Supabase Storage.' });
        return;
      }
      signedUploadUrl = data.signedUrl;
    }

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
      sort_order: previewStore.media_assets.length + 1,
      created_at: new Date().toISOString(),
    };

    previewStore.media_assets.unshift(asset);
    appendAudit(session, 'MEDIA_UPLOADED', 'media_assets', asset.id, campusId, `Mengunggah media "${asset.title}" ke bucket ${targetBucket}.`);
    res.status(201).json({ asset, signed_upload_url: signedUploadUrl });
  });

  app.post('/api/admin/media/signed-read', async (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    const assetId = String(req.body.asset_id || '');
    const asset = previewStore.media_assets.find((m) => m.id === assetId);
    if (!asset) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Aset media tidak ditemukan.' });
      return;
    }
    if (!canManageCampus(session, asset.campus_id)) {
      res.status(403).json({ error: 'FORBIDDEN_CROSS_CAMPUS', message: 'Signed URL ditolak: aset milik kampus lain.' });
      return;
    }
    const supabase = getSupabaseServiceClient();
    if (supabase && asset.storage_path) {
      const { data, error } = await supabase.storage.from(asset.storage_bucket).createSignedUrl(asset.storage_path, 300);
      if (error) {
        res.status(502).json({ error: 'STORAGE_ERROR', message: 'Gagal membuat signed read URL.' });
        return;
      }
      res.json({ signed_url: data.signedUrl, expires_in_seconds: 300 });
      return;
    }
    res.json({
      signed_url: asset.preview_url || `/api/preview-private-stub/${asset.id}`,
      expires_in_seconds: 300,
      note: 'Mode preview: signed URL aktif penuh saat Supabase Storage terhubung.',
    });
  });

  // ---- PROGRAMS & CURRICULUM ----
  app.get('/api/admin/programs', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    const programs = previewStore.programs.filter(
      (p) => session.is_super_admin || p.campus_id === null || session.allowed_campus_ids.includes(p.campus_id)
    );
    res.json({ programs });
  });

  app.patch('/api/admin/programs/:id', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    const prog = previewStore.programs.find((p) => p.id === req.params.id);
    if (!prog) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Program pendidikan tidak ditemukan.' });
      return;
    }
    if (!canEditContent(session, prog.campus_id)) {
      res.status(403).json({ error: 'FORBIDDEN', message: 'Tidak berwenang mengubah program ini.' });
      return;
    }
    if (req.body.publication_status === 'draft' || req.body.publication_status === 'published') {
      prog.publication_status = req.body.publication_status;
    }
    if (typeof req.body.summary === 'string') prog.summary = req.body.summary.trim();
    appendAudit(session, 'PROGRAM_UPDATED', 'programs', prog.id, prog.campus_id, `Mengubah status program "${prog.title}" menjadi ${prog.publication_status}.`);
    res.json({ program: prog });
  });

  // ---- PPDB ADMIN CENTER (STRICTLY SCOPED TO AUTHORIZED CAMPUS + ROLE) ----
  app.get('/api/admin/ppdb/applications', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    const campusFilter = typeof req.query.campus_id === 'string' && req.query.campus_id ? req.query.campus_id : null;

    if (campusFilter && !canAccessPpdb(session, campusFilter)) {
      res.status(403).json({
        error: 'FORBIDDEN_PPDB_ISOLATION',
        message: 'Akses ditolak. Data PPDB hanya dapat dilihat oleh Super Admin, Campus Admin, atau PPDB Admin pada kampus terkait.',
      });
      return;
    }

    const allowedApps = previewStore.admission_applications
      .filter((a) => {
        if (!canAccessPpdb(session, a.campus_id)) return false;
        if (campusFilter && a.campus_id !== campusFilter) return false;
        return true;
      })
      .map(({ verification_token_hash: _hidden, ...safeApp }) => safeApp);

    // Explicitly reject CONTENT_EDITOR who tries to read PPDB without permission
    if (!session.is_super_admin && !session.assignments.some((a) => a.is_active && (a.role_code === 'CAMPUS_ADMIN' || a.role_code === 'PPDB_ADMIN'))) {
      res.status(403).json({
        error: 'FORBIDDEN_PPDB_ROLE',
        message: 'Role Anda tidak memiliki izin melihat data privat pendaftar PPDB.',
      });
      return;
    }

    res.json({ applications: allowedApps });
  });

  app.patch('/api/admin/ppdb/applications/:id/status', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    const appRecord = previewStore.admission_applications.find((a) => a.id === req.params.id);
    if (!appRecord) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Data pendaftar tidak ditemukan.' });
      return;
    }
    if (!canAccessPpdb(session, appRecord.campus_id)) {
      res.status(403).json({
        error: 'FORBIDDEN_CROSS_CAMPUS',
        message: 'Anda tidak berwenang mengubah status pendaftaran kampus lain.',
      });
      return;
    }
    const statusSchema = z.enum([
      'pendaftaran_diterima',
      'verifikasi_dokumen',
      'dokumen_belum_lengkap',
      'jadwal_seleksi',
      'diterima',
      'daftar_ulang',
      'selesai',
      'tidak_diterima',
    ]);
    const parsed = statusSchema.safeParse(req.body.status);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Status PPDB tidak valid.' });
      return;
    }
    const prev = appRecord.status;
    appRecord.status = parsed.data;
    appRecord.reviewer_notes = typeof req.body.note === 'string' ? req.body.note.trim() : appRecord.reviewer_notes;
    appRecord.updated_at = new Date().toISOString();
    appRecord.status_history.unshift({
      from_status: prev,
      to_status: parsed.data,
      note: typeof req.body.note === 'string' && req.body.note.trim() ? req.body.note.trim() : `Status diperbarui menjadi ${parsed.data}`,
      changed_by_label: `${session.full_name} (${session.primary_role})`,
      created_at: appRecord.updated_at,
    });

    appendAudit(
      session,
      'PPDB_STATUS_UPDATED',
      'admission_applications',
      appRecord.id,
      appRecord.campus_id,
      `Memperbarui status pendaftaran ${appRecord.registration_number} dari ${prev} ke ${parsed.data}.`
    );

    const { verification_token_hash: _hidden, ...safeApp } = appRecord;
    res.json({ application: safeApp });
  });

  app.get('/api/admin/ppdb/export', (req: AuthedRequest, res) => {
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

    const rows = previewStore.admission_applications.filter(
      (a) => canAccessPpdb(session, a.campus_id) && (!campusFilter || a.campus_id === campusFilter)
    );

    const headers = [
      'Nomor Pendaftaran',
      'Kampus',
      'Jenjang',
      'Tahun Ajaran',
      'Gelombang',
      'Nama Calon Siswa',
      'L/P',
      'Tanggal Lahir',
      'Orang Tua/Wali',
      'Telepon',
      'Status',
      'Waktu Daftar',
    ];

    const csvLines = [
      headers.map(escapeCsvCell).join(','),
      ...rows.map((r) => {
        const campus = previewStore.campuses.find((c) => c.id === r.campus_id)?.short_name || r.campus_id;
        const unit = previewStore.units.find((u) => u.id === r.education_unit_id)?.level_code || r.education_unit_id;
        return [
          r.registration_number,
          campus,
          unit,
          r.academic_year_label,
          r.wave_label,
          r.student_full_name,
          r.student_gender,
          r.student_birth_date,
          r.parent_name,
          r.parent_phone,
          r.status,
          r.created_at,
        ]
          .map(escapeCsvCell)
          .join(',');
      }),
    ];

    appendAudit(
      session,
      'PPDB_EXPORTED',
      'admission_applications',
      null,
      campusFilter,
      `Mengekspor ${rows.length} data pendaftar PPDB terotorisasi (CSV).`
    );

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="sqps-ppdb-export.csv"');
    res.send(`\uFEFF${csvLines.join('\n')}`);
  });

  // ---- AUDIT LOGS & AUTHORIZED CONFIG EXPORT ----
  app.get('/api/admin/audit-logs', (req: AuthedRequest, res) => {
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
    const logs = previewStore.audit_logs.filter((l) =>
      campusFilter ? l.campus_id === campusFilter : session.is_super_admin
    );
    res.json({ audit_logs: logs });
  });

  app.get('/api/admin/export-config', (req: AuthedRequest, res) => {
    const session = req.adminSession!;
    if (!session.is_super_admin) {
      res.status(403).json({ error: 'FORBIDDEN', message: 'Ekspor konfigurasi sistem hanya untuk Super Admin Pusat.' });
      return;
    }
    appendAudit(session, 'CONFIG_EXPORTED', 'organization_settings', null, null, 'Mengekspor konfigurasi publik non-rahasia SQPS.');
    res.json({
      exported_at: new Date().toISOString(),
      note: 'Ekspor konfigurasi ini tidak memuat kredensial, password, atau data privat pendaftar.',
      organization: previewStore.organization,
      themes: previewStore.themes,
      campuses: previewStore.campuses,
      education_levels: previewStore.education_levels,
      units: previewStore.units,
      contacts: previewStore.contacts,
      social_accounts: previewStore.social_accounts,
      programs: previewStore.programs,
    });
  });

  // ---- JSON 404 & ERROR HANDLER FOR /api/* ----
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API_NOT_FOUND', message: 'Endpoint API tidak ditemukan.' });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[SQPS API Error]', err instanceof Error ? err.message : 'Unknown error');
    res.status(500).json({ error: 'INTERNAL_SERVER_ERROR', message: 'Terjadi gangguan pada server API.' });
  });

  return app;
}
