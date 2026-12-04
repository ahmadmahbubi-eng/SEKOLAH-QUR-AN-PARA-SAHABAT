import React, { useEffect, useState } from 'react';
import {
  Activity,
  Building2,
  CheckCircle2,
  ExternalLink,
  Layers,
  Plus,
  RefreshCw,
  ShieldAlert,
  UserPlus,
  Users,
} from 'lucide-react';
import { apiRequest, formatOperationalStatus } from '../../lib/api';
import type {
  AdminUserAccount,
  ApiHealthResponse,
  AuditLogItem,
  Campus,
  CampusEducationUnit,
  EducationLevel,
  OperationalStatus,
  PublicationStatus,
  RoleCode,
  VerifiedAdminSession,
} from '../../types/sqps';

export interface OverviewPayload {
  mode: 'supabase' | 'preview';
  totals: {
    campuses: number;
    published_campuses: number;
    education_units: number;
    active_admins: number;
    ppdb_applicants: number;
    active_contacts: number;
    published_articles: number;
    draft_articles: number;
    social_posts: number;
  };
  applicants_by_campus: Array<{ campus_id: string; campus_name: string; count: number }>;
  applicants_by_level: Array<{ level_code: string; count: number }>;
  recent_audit_logs: AuditLogItem[];
}

export function OverviewModule({
  session,
  selectedCampusId,
  onNavigateTab,
}: {
  session: VerifiedAdminSession;
  selectedCampusId: string | null;
  onNavigateTab: (tab: string) => void;
}) {
  const [overview, setOverview] = useState<OverviewPayload | null>(null);
  const [health, setHealth] = useState<ApiHealthResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = selectedCampusId ? `?campus_id=${encodeURIComponent(selectedCampusId)}` : '';
      const [ov, hl] = await Promise.all([
        apiRequest<OverviewPayload>(`/api/admin/overview${qs}`),
        apiRequest<ApiHealthResponse>('/api/health'),
      ]);
      setOverview(ov);
      setHealth(hl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat ringkasan.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [selectedCampusId]);

  if (loading && !overview) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="h-24 bg-white border border-[#172B3A]/10 rounded-lg animate-pulse" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">{error}</div>
    );
  }

  if (!overview) return null;

  return (
    <div className="space-y-6">
      {/* KPI Strip — 100% actual DB/Store metrics with tabular numerals */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Kampus', value: overview.totals.campuses, sub: `${overview.totals.published_campuses} Dipublikasikan` },
          { label: 'Unit Pendidikan', value: overview.totals.education_units, sub: 'TK · SD · SMP · SMA' },
          { label: 'Admin Aktif', value: overview.totals.active_admins, sub: 'Terverifikasi RBAC' },
          { label: 'Pendaftar PPDB', value: overview.totals.ppdb_applicants, sub: 'Data Aktual Terisolasi' },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white border border-[#172B3A]/12 rounded-lg p-5">
            <p className="text-xs text-[#172B3A]/60">{kpi.label}</p>
            <p className="font-mono-data text-3xl font-semibold text-[#06452D] mt-1.5">{kpi.value}</p>
            <p className="text-[11px] text-[#172B3A]/55 mt-1">{kpi.sub}</p>
          </div>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="bg-white border border-[#172B3A]/12 rounded-lg p-5">
        <p className="text-xs font-semibold text-[#172B3A] mb-3">Aksi Cepat</p>
        <div className="flex flex-wrap gap-2.5">
          {session.is_super_admin && (
            <>
              <button
                type="button"
                onClick={() => onNavigateTab('campuses')}
                className="px-3.5 py-2 text-xs font-semibold bg-[#06452D] text-white rounded-md hover:opacity-92 inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" /> Tambah Kampus
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('admins')}
                className="px-3.5 py-2 text-xs font-medium border border-[#172B3A]/15 text-[#172B3A] rounded-md hover:bg-[#FAF8F2] inline-flex items-center gap-1.5"
              >
                <UserPlus className="w-3.5 h-3.5" /> Tambah Admin
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => onNavigateTab('units')}
            className="px-3.5 py-2 text-xs font-medium border border-[#172B3A]/15 text-[#172B3A] rounded-md hover:bg-[#FAF8F2] inline-flex items-center gap-1.5"
          >
            <Layers className="w-3.5 h-3.5" /> Kelola Jenjang
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('contacts')}
            className="px-3.5 py-2 text-xs font-medium border border-[#172B3A]/15 text-[#172B3A] rounded-md hover:bg-[#FAF8F2]"
          >
            + Tambah Kontak
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('news')}
            className="px-3.5 py-2 text-xs font-medium border border-[#172B3A]/15 text-[#172B3A] rounded-md hover:bg-[#FAF8F2]"
          >
            + Tambah Berita
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('media')}
            className="px-3.5 py-2 text-xs font-medium border border-[#172B3A]/15 text-[#172B3A] rounded-md hover:bg-[#FAF8F2]"
          >
            + Upload Media
          </button>
        </div>
      </div>

      {/* PPDB Breakdown & System Health */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#172B3A]/12 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#172B3A]">Rekap PPDB per Kampus & Jenjang</h3>
            <span className="text-xs text-[#172B3A]/55">Aktual</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#172B3A]/60">Per Kampus</p>
              {overview.applicants_by_campus.map((row) => (
                <div
                  key={row.campus_id}
                  className="flex items-center justify-between py-2 border-b border-[#172B3A]/8 text-xs"
                >
                  <span>{row.campus_name}</span>
                  <span className="font-mono-data font-semibold text-[#06452D]">{row.count}</span>
                </div>
              ))}
            </div>
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#172B3A]/60">Per Jenjang</p>
              {overview.applicants_by_level.map((row) => (
                <div
                  key={row.level_code}
                  className="flex items-center justify-between py-2 border-b border-[#172B3A]/8 text-xs"
                >
                  <span>{row.level_code}</span>
                  <span className="font-mono-data font-semibold text-[#06452D]">{row.count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Real /api/health Diagnostics */}
        <div className="lg:col-span-5 bg-white border border-[#172B3A]/12 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#172B3A] inline-flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-[#06452D]" />
              <span>Kesehatan Sistem (/api/health)</span>
            </h3>
            <button
              type="button"
              onClick={() => void loadData()}
              className="text-xs text-[#06452D] hover:underline inline-flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" /> Periksa Ulang
            </button>
          </div>
          {health && (
            <dl className="divide-y divide-[#172B3A]/8 text-xs">
              <div className="py-2 flex justify-between">
                <dt className="text-[#172B3A]/65">Status Keseluruhan</dt>
                <dd className="font-mono-data font-semibold text-[#06452D]">{health.status}</dd>
              </div>
              <div className="py-2 flex justify-between">
                <dt className="text-[#172B3A]/65">Mode Runtime</dt>
                <dd className="font-mono-data">{health.mode}</dd>
              </div>
              <div className="py-2 flex justify-between">
                <dt className="text-[#172B3A]/65">Environment Supabase</dt>
                <dd className="font-mono-data">{health.checks.env}</dd>
              </div>
              <div className="py-2 flex justify-between">
                <dt className="text-[#172B3A]/65">Koneksi Database</dt>
                <dd className="font-mono-data">{health.checks.database}</dd>
              </div>
              <div className="py-2 flex justify-between">
                <dt className="text-[#172B3A]/65">Skema Tabel</dt>
                <dd className="font-mono-data">{health.checks.schema}</dd>
              </div>
            </dl>
          )}
        </div>
      </div>

      {/* Recent Audit Activity */}
      <div className="bg-white border border-[#172B3A]/12 rounded-lg p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-[#172B3A]">Aktivitas Admin Terbaru</h3>
          <button
            type="button"
            onClick={() => onNavigateTab('audit')}
            className="text-xs text-[#06452D] hover:underline"
          >
            Lihat Semua Audit Log →
          </button>
        </div>
        <div className="divide-y divide-[#172B3A]/8 text-xs">
          {overview.recent_audit_logs.map((log) => (
            <div key={log.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="font-mono-data text-[#06452D] mr-2">{log.action}</span>
                <span className="text-[#172B3A]">{log.summary}</span>
              </div>
              <span className="text-[#172B3A]/55 shrink-0 font-mono-data">
                {log.actor_role} · {new Date(log.created_at).toLocaleTimeString('id-ID')}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function CampusManagementModule({
  session,
  selectedCampusId,
  onMutated,
}: {
  session: VerifiedAdminSession;
  selectedCampusId: string | null;
  onMutated: () => Promise<void>;
}) {
  const [campuses, setCampuses] = useState<Campus[]>([]);
  const [levels, setLevels] = useState<EducationLevel[]>([]);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingCampus, setEditingCampus] = useState<Campus | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Create form state
  const [shortName, setShortName] = useState('');
  const [fullName, setFullName] = useState('');
  const [code, setCode] = useState('');
  const [slug, setSlug] = useState('');
  const [locationLabel, setLocationLabel] = useState('');
  const [address, setAddress] = useState('');
  const [whatsappPrimary, setWhatsappPrimary] = useState('');
  const [description, setDescription] = useState('');
  const [vision, setVision] = useState('');
  const [mission, setMission] = useState('');
  const [operationalStatus, setOperationalStatus] = useState<OperationalStatus>('aktif');
  const [publicationStatus, setPublicationStatus] = useState<PublicationStatus>('published');
  const [selectedLevelIds, setSelectedLevelIds] = useState<string[]>([]);

  const loadCampuses = async () => {
    const res = await apiRequest<{ campuses: Campus[]; education_levels: EducationLevel[] }>(
      '/api/admin/campuses'
    );
    setCampuses(res.campuses);
    setLevels(res.education_levels);
    if (selectedLevelIds.length === 0) {
      setSelectedLevelIds(res.education_levels.filter((l) => l.is_default).map((l) => l.id));
    }
    if (!session.is_super_admin && res.campuses.length === 1) {
      setEditingCampus(res.campuses[0]);
    } else if (selectedCampusId) {
      const target = res.campuses.find((c) => c.id === selectedCampusId);
      if (target) setEditingCampus(target);
    }
  };

  useEffect(() => {
    void loadCampuses();
  }, [selectedCampusId]);

  const handleCreateCampus = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      const res = await apiRequest<{ campus: Campus; units: CampusEducationUnit[] }>('/api/admin/campuses', {
        method: 'POST',
        body: JSON.stringify({
          short_name: shortName,
          full_name: fullName,
          code,
          slug,
          location_label: locationLabel,
          address: address || null,
          whatsapp_primary: whatsappPrimary || null,
          description: description || null,
          vision: vision || null,
          mission: mission || null,
          operational_status: operationalStatus,
          publication_status: publicationStatus,
          level_ids: selectedLevelIds,
        }),
      });
      setMessage(
        `Kampus "${res.campus.short_name}" (${res.campus.code}) berhasil dibuat bersama ${res.units.length} unit pendidikan dan langsung tersedia pada rute /kampus/${res.campus.slug} tanpa coding atau redeploy.`
      );
      setShowCreateForm(false);
      setShortName('');
      setFullName('');
      setCode('');
      setSlug('');
      setLocationLabel('');
      setAddress('');
      setWhatsappPrimary('');
      setDescription('');
      await loadCampuses();
      await onMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah kampus.');
    }
  };

  const handleUpdateCampus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCampus) return;
    setError(null);
    setMessage(null);
    try {
      await apiRequest(`/api/admin/campuses/${editingCampus.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          short_name: editingCampus.short_name,
          full_name: editingCampus.full_name,
          location_label: editingCampus.location_label,
          address: editingCampus.address,
          google_maps_url: editingCampus.google_maps_url,
          email: editingCampus.email,
          principal_name: editingCampus.principal_name,
          principal_welcome: editingCampus.principal_welcome,
          description: editingCampus.description,
          vision: editingCampus.vision,
          mission: editingCampus.mission,
          operational_status: editingCampus.operational_status,
          publication_status: editingCampus.publication_status,
        }),
      });
      setMessage(`Profil ${editingCampus.short_name} berhasil diperbarui.`);
      await loadCampuses();
      await onMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui kampus.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-serif-editorial text-2xl font-semibold text-[#172B3A]">
            {session.is_super_admin ? 'Manajemen Multi-Kampus Dinamis' : 'Edit Profil Kampus'}
          </h2>
          <p className="text-xs text-[#172B3A]/65 mt-0.5">
            {session.is_super_admin
              ? 'Tambahkan kampus baru tanpa coding atau deployment ulang. Sistem otomatis menyiapkan halaman kampus, unit pendidikan, kontak, PPDB, dan sitemap.'
              : 'Anda hanya dapat memperbarui identitas dan profil kampus yang ditugaskan kepada akun Anda.'}
          </p>
        </div>
        {session.is_super_admin && (
          <button
            type="button"
            onClick={() => setShowCreateForm((v) => !v)}
            className="px-4 py-2 text-xs font-semibold bg-[#06452D] text-white rounded-md hover:opacity-92 inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>{showCreateForm ? 'Tutup Form' : 'Tambah Kampus Baru'}</span>
          </button>
        )}
      </div>

      {message && (
        <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}
      {error && (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>
      )}

      {/* Super Admin Create New Campus Form */}
      {session.is_super_admin && showCreateForm && (
        <form
          onSubmit={handleCreateCampus}
          className="bg-white border border-[#06452D]/30 rounded-lg p-6 space-y-5"
        >
          <h3 className="text-sm font-semibold text-[#06452D]">Form Tambah Kampus Baru (Zero-Code Provisioning)</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Nama Pendek Kampus *</label>
              <input
                required
                value={shortName}
                onChange={(e) => {
                  setShortName(e.target.value);
                  if (!fullName) setFullName(`Sekolah Qur'an Para Sahabat ${e.target.value.replace(/^SQPS\s*/i, '')}`);
                }}
                placeholder="Contoh: SQPS Jambi Kota"
                className="w-full px-3 py-2 text-sm border border-[#172B3A]/20 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Nama Lengkap *</label>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Sekolah Qur'an Para Sahabat ..."
                className="w-full px-3 py-2 text-sm border border-[#172B3A]/20 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Kode Kampus Unik *</label>
              <input
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="SQPS-004"
                className="w-full px-3 py-2 text-sm font-mono-data border border-[#172B3A]/20 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Slug URL Unik (/kampus/:slug) *</label>
              <input
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="jambikota"
                className="w-full px-3 py-2 text-sm font-mono-data border border-[#172B3A]/20 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Lokasi Singkat *</label>
              <input
                required
                value={locationLabel}
                onChange={(e) => setLocationLabel(e.target.value)}
                placeholder="Kota Jambi"
                className="w-full px-3 py-2 text-sm border border-[#172B3A]/20 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">WhatsApp Admin Awal (Opsional)</label>
              <input
                value={whatsappPrimary}
                onChange={(e) => setWhatsappPrimary(e.target.value)}
                placeholder="08xx-xxxx-xxxx"
                className="w-full px-3 py-2 text-sm font-mono-data border border-[#172B3A]/20 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Status Operasional</label>
              <select
                value={operationalStatus}
                onChange={(e) => setOperationalStatus(e.target.value as OperationalStatus)}
                className="w-full px-3 py-2 text-sm border border-[#172B3A]/20 rounded-md bg-white"
              >
                <option value="dalam_persiapan">Dalam Persiapan</option>
                <option value="aktif">Aktif</option>
                <option value="nonaktif">Nonaktif</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Status Publikasi</label>
              <select
                value={publicationStatus}
                onChange={(e) => setPublicationStatus(e.target.value as PublicationStatus)}
                className="w-full px-3 py-2 text-sm border border-[#172B3A]/20 rounded-md bg-white"
              >
                <option value="draft">Draft (Belum Tampil Publik)</option>
                <option value="published">Published (Langsung Tampil)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Alamat Lengkap (Opsional)</label>
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#172B3A]/20 rounded-md"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-2">Jenjang Pendidikan yang Disediakan</label>
            <div className="flex flex-wrap gap-3">
              {levels.map((lv) => {
                const checked = selectedLevelIds.includes(lv.id);
                return (
                  <label key={lv.id} className="inline-flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setSelectedLevelIds((prev) =>
                          checked ? prev.filter((id) => id !== lv.id) : [...prev, lv.id]
                        )
                      }
                      className="accent-[#06452D]"
                    />
                    <span>{lv.name}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Deskripsi Kampus</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#172B3A]/20 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Visi Kampus</label>
              <textarea
                rows={2}
                value={vision}
                onChange={(e) => setVision(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#172B3A]/20 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Misi Kampus</label>
              <textarea
                rows={2}
                value={mission}
                onChange={(e) => setMission(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#172B3A]/20 rounded-md"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="px-4 py-2 text-xs text-[#172B3A]/70"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold bg-[#06452D] text-white rounded-md"
            >
              Simpan & Buat Kampus Otomatis
            </button>
          </div>
        </form>
      )}

      {/* Campus Table */}
      <div className="bg-white border border-[#172B3A]/12 rounded-lg overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#172B3A]/10 bg-[#FAF8F2] text-[#172B3A]/65">
              <th className="py-3 px-4 font-semibold">Kode</th>
              <th className="py-3 px-4 font-semibold">Kampus</th>
              <th className="py-3 px-4 font-semibold">Slug Rute</th>
              <th className="py-3 px-4 font-semibold">Operasional</th>
              <th className="py-3 px-4 font-semibold">Publikasi</th>
              <th className="py-3 px-4 font-semibold text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#172B3A]/8">
            {campuses.map((c) => (
              <tr key={c.id} className="hover:bg-[#FAF8F2]/60">
                <td className="py-3 px-4 font-mono-data">{c.code}</td>
                <td className="py-3 px-4">
                  <p className="font-semibold text-[#172B3A]">{c.short_name}</p>
                  <p className="text-[#172B3A]/60">{c.location_label}</p>
                </td>
                <td className="py-3 px-4 font-mono-data text-[#06452D]">
                  <a href={`/kampus/${c.slug}`} target="_blank" rel="noopener noreferrer" className="hover:underline inline-flex items-center gap-1">
                    /kampus/{c.slug} <ExternalLink className="w-3 h-3" />
                  </a>
                </td>
                <td className="py-3 px-4">{formatOperationalStatus(c.operational_status)}</td>
                <td className="py-3 px-4 capitalize">{c.publication_status}</td>
                <td className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => setEditingCampus(c)}
                    className="text-[#06452D] font-semibold hover:underline"
                  >
                    Edit Profil
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Edit Selected Campus Form */}
      {editingCampus && (
        <form
          onSubmit={handleUpdateCampus}
          className="bg-white border border-[#172B3A]/12 rounded-lg p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-[#172B3A]/10 pb-3">
            <h3 className="text-sm font-semibold text-[#172B3A] inline-flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#06452D]" />
              <span>Edit Profil: {editingCampus.short_name}</span>
            </h3>
            <span className="font-mono-data text-xs text-[#172B3A]/55">{editingCampus.code}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Nama Lengkap</label>
              <input
                value={editingCampus.full_name}
                onChange={(e) => setEditingCampus({ ...editingCampus, full_name: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#172B3A]/20 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Lokasi</label>
              <input
                value={editingCampus.location_label}
                onChange={(e) => setEditingCampus({ ...editingCampus, location_label: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#172B3A]/20 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Alamat Lengkap Terkonfirmasi</label>
              <input
                value={editingCampus.address || ''}
                onChange={(e) => setEditingCampus({ ...editingCampus, address: e.target.value || null })}
                placeholder="Isi setelah alamat resmi dikonfirmasi"
                className="w-full px-3 py-2 text-sm border border-[#172B3A]/20 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Tautan Google Maps</label>
              <input
                value={editingCampus.google_maps_url || ''}
                onChange={(e) => setEditingCampus({ ...editingCampus, google_maps_url: e.target.value || null })}
                placeholder="https://maps.google.com/..."
                className="w-full px-3 py-2 text-sm border border-[#172B3A]/20 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Kepala Sekolah (Terkonfirmasi)</label>
              <input
                value={editingCampus.principal_name || ''}
                onChange={(e) => setEditingCampus({ ...editingCampus, principal_name: e.target.value || null })}
                className="w-full px-3 py-2 text-sm border border-[#172B3A]/20 rounded-md"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Status Operasional</label>
                <select
                  value={editingCampus.operational_status}
                  onChange={(e) =>
                    setEditingCampus({
                      ...editingCampus,
                      operational_status: e.target.value as OperationalStatus,
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-[#172B3A]/20 rounded-md bg-white"
                >
                  <option value="aktif">Aktif</option>
                  <option value="dalam_persiapan">Dalam Persiapan</option>
                  <option value="nonaktif">Nonaktif</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Status Publikasi</label>
                <select
                  value={editingCampus.publication_status}
                  onChange={(e) =>
                    setEditingCampus({
                      ...editingCampus,
                      publication_status: e.target.value as PublicationStatus,
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-[#172B3A]/20 rounded-md bg-white"
                >
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </select>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Sambutan Kepala Sekolah</label>
            <textarea
              rows={2}
              value={editingCampus.principal_welcome || ''}
              onChange={(e) => setEditingCampus({ ...editingCampus, principal_welcome: e.target.value || null })}
              className="w-full px-3 py-2 text-sm border border-[#172B3A]/20 rounded-md"
            />
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Deskripsi Kampus</label>
            <textarea
              rows={3}
              value={editingCampus.description || ''}
              onChange={(e) => setEditingCampus({ ...editingCampus, description: e.target.value || null })}
              className="w-full px-3 py-2 text-sm border border-[#172B3A]/20 rounded-md"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="px-5 py-2.5 text-xs font-semibold bg-[#06452D] text-white rounded-md"
            >
              Simpan Perubahan Kampus
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export function EducationUnitsModule({
  session,
  campuses,
  selectedCampusId,
  onMutated,
}: {
  session: VerifiedAdminSession;
  campuses: Campus[];
  selectedCampusId: string | null;
  onMutated: () => Promise<void>;
}) {
  const [units, setUnits] = useState<CampusEducationUnit[]>([]);
  const [levels, setLevels] = useState<EducationLevel[]>([]);
  const [newLevelCode, setNewLevelCode] = useState('');
  const [newLevelName, setNewLevelName] = useState('');
  const [newLevelFull, setNewLevelFull] = useState('');
  const [newLevelChar, setNewLevelChar] = useState('');
  const [attachCampusId, setAttachCampusId] = useState(selectedCampusId || campuses[0]?.id || '');
  const [attachLevelId, setAttachLevelId] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadUnits = async () => {
    const qs = selectedCampusId ? `?campus_id=${encodeURIComponent(selectedCampusId)}` : '';
    const res = await apiRequest<{ units: CampusEducationUnit[]; education_levels: EducationLevel[] }>(
      `/api/admin/units${qs}`
    );
    setUnits(res.units);
    setLevels(res.education_levels);
  };

  useEffect(() => {
    void loadUnits();
  }, [selectedCampusId]);

  const handleUpdateUnit = async (unit: CampusEducationUnit, patch: Partial<CampusEducationUnit>) => {
    await apiRequest(`/api/admin/units/${unit.id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    setFeedback(`Unit ${unit.unit_name} diperbarui.`);
    await loadUnits();
    await onMutated();
  };

  const handleCreateMasterLevel = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/admin/education-levels', {
      method: 'POST',
      body: JSON.stringify({
        code: newLevelCode,
        name: newLevelName,
        full_name: newLevelFull,
        age_character: newLevelChar || 'Disesuaikan tahapan usia',
        description: `Program jenjang ${newLevelFull} SQPS.`,
      }),
    });
    setFeedback(`Jenjang baru ${newLevelName} ditambahkan ke master jenjang.`);
    setNewLevelCode('');
    setNewLevelName('');
    setNewLevelFull('');
    setNewLevelChar('');
    await loadUnits();
    await onMutated();
  };

  const handleAttachUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!attachCampusId || !attachLevelId) return;
    await apiRequest('/api/admin/units', {
      method: 'POST',
      body: JSON.stringify({
        campus_id: attachCampusId,
        education_level_id: attachLevelId,
        operational_status: 'dalam_persiapan',
        publication_status: 'draft',
      }),
    });
    setFeedback('Unit pendidikan baru berhasil ditambahkan (status: Draft / Dalam Persiapan).');
    await loadUnits();
    await onMutated();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif-editorial text-2xl font-semibold text-[#172B3A]">
          Manajemen Unit Pendidikan Dinamis
        </h2>
        <p className="text-xs text-[#172B3A]/65 mt-0.5">
          Setiap kampus awal memiliki TK, SD, SMP, dan SMA (12 unit awal). Status operasional dan publikasi dapat diatur secara independen per unit.
        </p>
      </div>

      {feedback && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-900">
          {feedback}
        </div>
      )}

      {/* Units Table */}
      <div className="bg-white border border-[#172B3A]/12 rounded-lg overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#172B3A]/10 bg-[#FAF8F2] text-[#172B3A]/65">
              <th className="py-3 px-4 font-semibold">Kampus</th>
              <th className="py-3 px-4 font-semibold">Unit Pendidikan</th>
              <th className="py-3 px-4 font-semibold">Status Operasional</th>
              <th className="py-3 px-4 font-semibold">Publikasi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#172B3A]/8">
            {units.map((u) => {
              const campus = campuses.find((c) => c.id === u.campus_id);
              return (
                <tr key={u.id}>
                  <td className="py-3 px-4 font-medium">{campus?.short_name || u.campus_id}</td>
                  <td className="py-3 px-4">
                    <span className="font-semibold text-[#06452D]">{u.unit_name}</span>
                  </td>
                  <td className="py-3 px-4">
                    <select
                      value={u.operational_status}
                      onChange={(e) =>
                        void handleUpdateUnit(u, { operational_status: e.target.value as OperationalStatus })
                      }
                      className="px-2.5 py-1 border border-[#172B3A]/20 rounded bg-white text-xs"
                    >
                      <option value="aktif">Aktif</option>
                      <option value="dalam_persiapan">Dalam Persiapan</option>
                      <option value="nonaktif">Nonaktif</option>
                      <option value="diarsipkan">Diarsipkan</option>
                    </select>
                  </td>
                  <td className="py-3 px-4">
                    <select
                      value={u.publication_status}
                      onChange={(e) =>
                        void handleUpdateUnit(u, { publication_status: e.target.value as PublicationStatus })
                      }
                      className="px-2.5 py-1 border border-[#172B3A]/20 rounded bg-white text-xs"
                    >
                      <option value="published">Published</option>
                      <option value="draft">Draft</option>
                    </select>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Super Admin: Add Master Education Level + Attach to Campus */}
      {session.is_super_admin && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={handleCreateMasterLevel} className="bg-white border border-[#172B3A]/12 rounded-lg p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#172B3A]">+ Tambah Master Jenjang Baru (Opsional)</h3>
            <p className="text-xs text-[#172B3A]/60">
              Misal: PAUD, KB, Daycare, atau Program Khusus. Tidak langsung aktif pada kampus sebelum ditugaskan.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                value={newLevelCode}
                onChange={(e) => setNewLevelCode(e.target.value)}
                placeholder="Kode (mis: PAUD)"
                className="px-3 py-2 text-xs border border-[#172B3A]/20 rounded"
              />
              <input
                required
                value={newLevelName}
                onChange={(e) => setNewLevelName(e.target.value)}
                placeholder="Nama Pendek"
                className="px-3 py-2 text-xs border border-[#172B3A]/20 rounded"
              />
            </div>
            <input
              required
              value={newLevelFull}
              onChange={(e) => setNewLevelFull(e.target.value)}
              placeholder="Nama Lengkap Jenjang"
              className="w-full px-3 py-2 text-xs border border-[#172B3A]/20 rounded"
            />
            <input
              value={newLevelChar}
              onChange={(e) => setNewLevelChar(e.target.value)}
              placeholder="Karakter Usia (mis: Ramah anak usia dini)"
              className="w-full px-3 py-2 text-xs border border-[#172B3A]/20 rounded"
            />
            <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#06452D] text-white rounded">
              Simpan Master Jenjang
            </button>
          </form>

          <form onSubmit={handleAttachUnit} className="bg-white border border-[#172B3A]/12 rounded-lg p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#172B3A]">+ Pasang Jenjang ke Kampus</h3>
            <select
              value={attachCampusId}
              onChange={(e) => setAttachCampusId(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-[#172B3A]/20 rounded bg-white"
            >
              {campuses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.short_name}
                </option>
              ))}
            </select>
            <select
              required
              value={attachLevelId}
              onChange={(e) => setAttachLevelId(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-[#172B3A]/20 rounded bg-white"
            >
              <option value="">Pilih Master Jenjang...</option>
              {levels.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.code} — {l.full_name}
                </option>
              ))}
            </select>
            <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#06452D] text-white rounded">
              Tambahkan ke Kampus (Status Draft)
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export function AdminAccountsModule({
  campuses,
}: {
  campuses: Campus[];
}) {
  const [admins, setAdmins] = useState<AdminUserAccount[]>([]);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [roleCode, setRoleCode] = useState<RoleCode>('CAMPUS_ADMIN');
  const [campusId, setCampusId] = useState(campuses[0]?.id || '');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAdmins = async () => {
    try {
      const res = await apiRequest<{ admins: AdminUserAccount[] }>('/api/admin/admins');
      setAdmins(res.admins);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar admin.');
    }
  };

  useEffect(() => {
    void loadAdmins();
  }, []);

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      await apiRequest('/api/admin/admins', {
        method: 'POST',
        body: JSON.stringify({
          email,
          full_name: fullName,
          role_code: roleCode,
          campus_id: roleCode === 'SUPER_ADMIN' ? null : campusId,
        }),
      });
      setFeedback(`Akun admin ${email} (${roleCode}) berhasil dibuat dan ditugaskan.`);
      setEmail('');
      setFullName('');
      await loadAdmins();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat akun admin.');
    }
  };

  const handleToggleAccountStatus = async (adm: AdminUserAccount, nextStatus: 'ACTIVE' | 'SUSPENDED' | 'INACTIVE') => {
    setError(null);
    try {
      await apiRequest(`/api/admin/admins/${adm.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ account_status: nextStatus }),
      });
      setFeedback(`Status akun ${adm.email} diubah menjadi ${nextStatus} (efektif pada request berikutnya).`);
      await loadAdmins();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah status akun.');
    }
  };

  const handleToggleAssignment = async (assignmentId: string, isActive: boolean) => {
    setError(null);
    try {
      await apiRequest(`/api/admin/assignments/${assignmentId}/revoke`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: isActive }),
      });
      setFeedback(`Penugasan admin ${isActive ? 'diaktifkan kembali' : 'dicabut'} secara langsung.`);
      await loadAdmins();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah penugasan.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif-editorial text-2xl font-semibold text-[#172B3A]">
          Manajemen Akun Admin & Hak Akses RBAC
        </h2>
        <p className="text-xs text-[#172B3A]/65 mt-0.5">
          Khusus Super Admin Pusat. Pencabutan hak akses atau penonaktifan akun langsung memblokir request berikutnya secara real-time.
        </p>
      </div>

      {feedback && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-900">{feedback}</div>
      )}
      {error && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-md text-xs text-red-800 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Create Admin Account Form */}
      <form
        onSubmit={handleCreateAdmin}
        className="bg-white border border-[#172B3A]/12 rounded-lg p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
      >
        <div>
          <label className="block text-xs font-medium mb-1">Nama Lengkap *</label>
          <input
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Nama Pengelola"
            className="w-full px-3 py-2 text-xs border border-[#172B3A]/20 rounded"
          />
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Email Resmi *</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@sqps.sch.id"
            className="w-full px-3 py-2 text-xs border border-[#172B3A]/20 rounded"
          />
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Role RBAC *</label>
          <select
            value={roleCode}
            onChange={(e) => setRoleCode(e.target.value as RoleCode)}
            className="w-full px-3 py-2 text-xs border border-[#172B3A]/20 rounded bg-white"
          >
            <option value="CAMPUS_ADMIN">CAMPUS_ADMIN</option>
            <option value="EDUCATION_ADMIN">EDUCATION_ADMIN</option>
            <option value="CONTENT_EDITOR">CONTENT_EDITOR</option>
            <option value="PPDB_ADMIN">PPDB_ADMIN</option>
            <option value="SUPER_ADMIN">SUPER_ADMIN</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Kampus Penugasan</label>
          <select
            disabled={roleCode === 'SUPER_ADMIN'}
            value={roleCode === 'SUPER_ADMIN' ? '' : campusId}
            onChange={(e) => setCampusId(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-[#172B3A]/20 rounded bg-white disabled:bg-[#FAF8F2]"
          >
            {roleCode === 'SUPER_ADMIN' ? (
              <option value="">Global (Seluruh Kampus)</option>
            ) : (
              campuses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.short_name}
                </option>
              ))
            )}
          </select>
        </div>
        <button
          type="submit"
          className="px-4 py-2 text-xs font-semibold bg-[#06452D] text-white rounded hover:opacity-92 inline-flex items-center justify-center gap-1.5"
        >
          <Users className="w-3.5 h-3.5" />
          <span>Tambah Admin</span>
        </button>
      </form>

      {/* Admin Accounts Table */}
      <div className="bg-white border border-[#172B3A]/12 rounded-lg overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#172B3A]/10 bg-[#FAF8F2] text-[#172B3A]/65">
              <th className="py-3 px-4 font-semibold">Akun Admin</th>
              <th className="py-3 px-4 font-semibold">Status Akun</th>
              <th className="py-3 px-4 font-semibold">Penugasan Kampus & Role</th>
              <th className="py-3 px-4 font-semibold text-right">Kontrol Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#172B3A]/8">
            {admins.map((adm) => (
              <tr key={adm.id}>
                <td className="py-3 px-4">
                  <p className="font-semibold text-[#172B3A]">{adm.full_name}</p>
                  <p className="font-mono-data text-[#172B3A]/60">{adm.email}</p>
                </td>
                <td className="py-3 px-4 font-mono-data">
                  <span
                    className={
                      adm.account_status === 'ACTIVE'
                        ? 'text-emerald-700 font-semibold'
                        : 'text-red-700 font-semibold'
                    }
                  >
                    {adm.account_status}
                  </span>
                </td>
                <td className="py-3 px-4 space-y-1.5">
                  {adm.assignments.map((asg) => {
                    const campusName = asg.campus_id
                      ? campuses.find((c) => c.id === asg.campus_id)?.short_name || asg.campus_id
                      : 'Global (Website Pusat + Semua Kampus)';
                    return (
                      <div key={asg.id} className="flex items-center justify-between gap-3">
                        <span>
                          <strong className="font-mono-data text-[#06452D]">{asg.role_code}</strong> · {campusName}{' '}
                          {!asg.is_active && <em className="text-red-700">(Dicabut)</em>}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleToggleAssignment(asg.id, !asg.is_active)}
                          className="text-[11px] text-[#06452D] hover:underline whitespace-nowrap"
                        >
                          {asg.is_active ? 'Cabut Akses' : 'Aktifkan'}
                        </button>
                      </div>
                    );
                  })}
                </td>
                <td className="py-3 px-4 text-right">
                  <select
                    value={adm.account_status}
                    onChange={(e) =>
                      void handleToggleAccountStatus(
                        adm,
                        e.target.value as 'ACTIVE' | 'SUSPENDED' | 'INACTIVE'
                      )
                    }
                    className="px-2 py-1 border border-[#172B3A]/20 rounded bg-white text-xs"
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="SUSPENDED">SUSPENDED</option>
                    <option value="INACTIVE">INACTIVE</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
