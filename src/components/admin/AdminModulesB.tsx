import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  FileText,
  History,
  Image as ImageIcon,
  Lock,
  Monitor,
  Palette,
  Phone,
  Plus,
  RotateCcw,
  Share2,
  Smartphone,
  Tablet,
  Trash2,
  Upload,
} from 'lucide-react';
import { apiRequest, buildAuthHeaders, formatAdmissionStatus } from '../../lib/api';
import type {
  AdmissionApplication,
  AdmissionStatus,
  ArticleItem,
  AuditLogItem,
  Campus,
  ContactItem,
  ContentRevision,
  MediaAsset,
  OrganizationSettings,
  PageSection,
  ProgramItem,
  SocialAccount,
  SocialPost,
  ThemeSettings,
  VerifiedAdminSession,
} from '../../types/sqps';

// ============================================================================
// 01. FULL VISUAL SMART CMS & LIVE THEME EDITOR
// ============================================================================
export function VisualCmsModule({
  session,
  selectedCampusId,
  onMutated,
}: {
  session: VerifiedAdminSession;
  selectedCampusId: string | null;
  onMutated: () => Promise<void>;
}) {
  const [org, setOrg] = useState<OrganizationSettings | null>(null);
  const [theme, setTheme] = useState<ThemeSettings | null>(null);
  const [sections, setSections] = useState<PageSection[]>([]);
  const [revisions, setRevisions] = useState<ContentRevision[]>([]);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [newSectionTitle, setNewSectionTitle] = useState('');
  const [newSectionSubtitle, setNewSectionSubtitle] = useState('');
  const [newSectionBody, setNewSectionBody] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAll = async () => {
    setError(null);
    try {
      const [orgRes, secRes] = await Promise.all([
        apiRequest<{ organization: OrganizationSettings; themes: ThemeSettings[] }>('/api/admin/organization'),
        apiRequest<{ sections: PageSection[]; revisions: ContentRevision[] }>(
          selectedCampusId ? `/api/admin/sections?campus_id=${encodeURIComponent(selectedCampusId)}` : '/api/admin/sections'
        ),
      ]);
      setOrg(orgRes.organization);
      const matchedTheme =
        (selectedCampusId && orgRes.themes.find((t) => t.campus_id === selectedCampusId)) ||
        orgRes.themes.find((t) => t.scope === 'global') ||
        null;
      setTheme(matchedTheme);
      setSections(secRes.sections);
      setRevisions(secRes.revisions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat CMS.');
    }
  };

  useEffect(() => {
    void loadAll();
  }, [selectedCampusId]);

  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!org) return;
    setError(null);
    try {
      await apiRequest('/api/admin/organization', {
        method: 'PATCH',
        body: JSON.stringify(org),
      });
      setFeedback('Identitas & Hero Website Pusat berhasil disimpan.');
      await onMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan identitas.');
    }
  };

  const handleSaveTheme = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!theme) return;
    setError(null);
    try {
      await apiRequest('/api/admin/theme', {
        method: 'PATCH',
        body: JSON.stringify({
          ...theme,
          scope: selectedCampusId ? 'campus' : 'global',
          campus_id: selectedCampusId,
        }),
      });
      setFeedback('Tema visual (warna, font, ukuran teks) berhasil diperbarui dan diterapkan.');
      await onMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan tema.');
    }
  };

  const handleAddSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSectionTitle.trim()) return;
    await apiRequest('/api/admin/sections', {
      method: 'POST',
      body: JSON.stringify({
        campus_id: selectedCampusId,
        section_type: 'rich_text',
        title: newSectionTitle,
        subtitle: newSectionSubtitle,
        draft_payload: { bodyText: newSectionBody },
      }),
    });
    setNewSectionTitle('');
    setNewSectionSubtitle('');
    setNewSectionBody('');
    setFeedback('Section baru ditambahkan sebagai DRAFT (tidak tampil publik sebelum klik Publish).');
    await loadAll();
  };

  const handleSaveDraft = async (sec: PageSection) => {
    await apiRequest(`/api/admin/sections/${sec.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        title: sec.title,
        subtitle: sec.subtitle,
        is_visible: sec.is_visible,
        draft_payload: sec.draft_payload,
      }),
    });
    setFeedback(`Perubahan DRAFT "${sec.title}" tersimpan (konten publik belum berubah sampai Publish).`);
    await loadAll();
  };

  const handlePublishSection = async (secId: string) => {
    await apiRequest(`/api/admin/sections/${secId}/publish`, { method: 'POST' });
    setFeedback('Section berhasil dipublikasikan ke website publik & revisi sebelumnya tersimpan.');
    await loadAll();
    await onMutated();
  };

  const handleMoveOrder = async (index: number, delta: -1 | 1) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= sections.length) return;
    const current = sections[index];
    const swapWith = sections[targetIdx];
    await Promise.all([
      apiRequest(`/api/admin/sections/${current.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ sort_order: swapWith.sort_order }),
      }),
      apiRequest(`/api/admin/sections/${swapWith.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ sort_order: current.sort_order }),
      }),
    ]);
    await loadAll();
    await onMutated();
  };

  const handleRestoreRevision = async (revId: string) => {
    await apiRequest(`/api/admin/revisions/${revId}/restore`, { method: 'POST' });
    setFeedback('Revisi dipulihkan ke versi DRAFT. Tinjau lalu klik Publish jika ingin menayangkannya.');
    await loadAll();
  };

  const previewWidthClass =
    previewDevice === 'mobile' ? 'max-w-[375px]' : previewDevice === 'tablet' ? 'max-w-[768px]' : 'max-w-full';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-serif-editorial text-2xl font-semibold text-[#172B3A]">
            Full Visual Smart CMS & Theme Editor
          </h2>
          <p className="text-xs text-[#172B3A]/65 mt-0.5">
            Edit teks, warna, tipografi, section, draft/publish terpisah, preview lintas perangkat, serta riwayat revisi tanpa coding.
          </p>
        </div>

        {/* Preview Viewport Switcher */}
        <div className="flex items-center gap-1 p-1 bg-white border border-[#172B3A]/12 rounded-lg">
          {[
            { id: 'desktop' as const, icon: Monitor, label: 'Desktop' },
            { id: 'tablet' as const, icon: Tablet, label: 'Tablet' },
            { id: 'mobile' as const, icon: Smartphone, label: 'Mobile' },
          ].map((vp) => (
            <button
              key={vp.id}
              type="button"
              onClick={() => setPreviewDevice(vp.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1.5 ${
                previewDevice === vp.id ? 'bg-[#06452D] text-white' : 'text-[#172B3A]/70'
              }`}
            >
              <vp.icon className="w-3.5 h-3.5" />
              <span>{vp.label}</span>
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}
      {error && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-md text-xs text-red-800">{error}</div>
      )}

      {/* Visual Theme Editor */}
      {theme && (
        <form onSubmit={handleSaveTheme} className="bg-white border border-[#172B3A]/12 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#172B3A]/10 pb-3">
            <h3 className="text-sm font-semibold text-[#172B3A] inline-flex items-center gap-2">
              <Palette className="w-4 h-4 text-[#06452D]" />
              <span>Visual Theme Editor ({selectedCampusId ? 'Tema Kampus' : 'Tema Global Pusat'})</span>
            </h3>
            <button type="submit" className="px-4 py-1.5 text-xs font-semibold bg-[#06452D] text-white rounded">
              Simpan Tema
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            {[
              { key: 'primary_color' as const, label: 'Primary Emerald' },
              { key: 'accent_color' as const, label: 'Champagne Gold' },
              { key: 'background_color' as const, label: 'Warm Ivory' },
              { key: 'ink_color' as const, label: 'Deep Navy' },
              { key: 'surface_color' as const, label: 'Surface White' },
            ].map((field) => (
              <label key={field.key} className="block text-xs">
                <span className="text-[#172B3A]/70">{field.label}</span>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="color"
                    value={theme[field.key]}
                    onChange={(e) => setTheme({ ...theme, [field.key]: e.target.value })}
                    className="w-8 h-8 border border-[#172B3A]/20 rounded cursor-pointer"
                  />
                  <span className="font-mono-data text-[11px]">{theme[field.key]}</span>
                </div>
              </label>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div>
              <label className="block text-xs text-[#172B3A]/70 mb-1">Display Serif Font</label>
              <select
                value={theme.display_font}
                onChange={(e) => setTheme({ ...theme, display_font: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-[#172B3A]/20 rounded bg-white"
              >
                <option value="Playfair Display">Playfair Display (Editorial)</option>
                <option value="Georgia">Georgia Serif</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#172B3A]/70 mb-1">Body Sans Font</label>
              <select
                value={theme.body_font}
                onChange={(e) => setTheme({ ...theme, body_font: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-[#172B3A]/20 rounded bg-white"
              >
                <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                <option value="system-ui">System UI</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#172B3A]/70 mb-1">Ukuran Teks Dasar ({theme.base_font_size}px)</label>
              <input
                type="range"
                min={14}
                max={18}
                value={theme.base_font_size}
                onChange={(e) => setTheme({ ...theme, base_font_size: Number(e.target.value) })}
                className="w-full accent-[#06452D]"
              />
            </div>
          </div>
        </form>
      )}

      {/* Global Identity & Hero Editor (Super Admin only) */}
      {session.is_super_admin && !selectedCampusId && org && (
        <form onSubmit={handleSaveOrg} className="bg-white border border-[#172B3A]/12 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#172B3A]/10 pb-3">
            <h3 className="text-sm font-semibold text-[#172B3A]">Identitas Resmi & Hero Website Pusat</h3>
            <button type="submit" className="px-4 py-1.5 text-xs font-semibold bg-[#06452D] text-white rounded">
              Simpan Identitas
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Motto Resmi</label>
              <input
                value={org.motto}
                onChange={(e) => setOrg({ ...org, motto: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-[#172B3A]/20 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Tagline</label>
              <input
                value={org.tagline}
                onChange={(e) => setOrg({ ...org, tagline: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-[#172B3A]/20 rounded"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1">Hero Headline</label>
              <input
                value={org.hero_headline}
                onChange={(e) => setOrg({ ...org, hero_headline: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-[#172B3A]/20 rounded"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1">Hero Subheadline</label>
              <textarea
                rows={2}
                value={org.hero_subheadline}
                onChange={(e) => setOrg({ ...org, hero_subheadline: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-[#172B3A]/20 rounded"
              />
            </div>
          </div>
        </form>
      )}

      {/* Reusable Section Builder with Live Device Preview Container */}
      <div className={`mx-auto transition-all duration-200 ${previewWidthClass} space-y-4`}>
        <div className="bg-white border border-[#172B3A]/12 rounded-lg p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[#172B3A]">
            Section Builder (Draft Terpisah dari Published · Preview: {previewDevice})
          </h3>

          <div className="space-y-3">
            {sections.map((sec, idx) => (
              <div key={sec.id} className="p-4 bg-[#FAF8F2] border border-[#172B3A]/12 rounded-md space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono-data text-[#06452D]">#{idx + 1}</span>
                    <span className="font-semibold text-[#172B3A]">{sec.section_type}</span>
                    <span>·</span>
                    <span className={sec.publication_status === 'published' ? 'text-emerald-700' : 'text-amber-700'}>
                      {sec.publication_status}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleMoveOrder(idx, -1)}
                      aria-label="Naikkan urutan section"
                      className="p-1.5 bg-white border border-[#172B3A]/15 rounded"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleMoveOrder(idx, 1)}
                      aria-label="Turunkan urutan section"
                      className="p-1.5 bg-white border border-[#172B3A]/15 rounded"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const updated = { ...sec, is_visible: !sec.is_visible };
                        setSections((prev) => prev.map((s) => (s.id === sec.id ? updated : s)));
                        void handleSaveDraft(updated);
                      }}
                      className="p-1.5 bg-white border border-[#172B3A]/15 rounded"
                      title={sec.is_visible ? 'Sembunyikan' : 'Tampilkan'}
                    >
                      {sec.is_visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    value={sec.title}
                    onChange={(e) =>
                      setSections((prev) =>
                        prev.map((s) => (s.id === sec.id ? { ...s, title: e.target.value } : s))
                      )
                    }
                    className="px-3 py-1.5 text-xs bg-white border border-[#172B3A]/20 rounded"
                  />
                  <input
                    value={sec.subtitle}
                    onChange={(e) =>
                      setSections((prev) =>
                        prev.map((s) => (s.id === sec.id ? { ...s, subtitle: e.target.value } : s))
                      )
                    }
                    className="px-3 py-1.5 text-xs bg-white border border-[#172B3A]/20 rounded"
                  />
                </div>

                {sec.section_type === 'rich_text' && (
                  <textarea
                    rows={2}
                    value={String(sec.draft_payload?.bodyText || '')}
                    onChange={(e) =>
                      setSections((prev) =>
                        prev.map((s) =>
                          s.id === sec.id
                            ? { ...s, draft_payload: { ...s.draft_payload, bodyText: e.target.value } }
                            : s
                        )
                      )
                    }
                    className="w-full px-3 py-1.5 text-xs bg-white border border-[#172B3A]/20 rounded"
                  />
                )}

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => void handleSaveDraft(sec)}
                    className="px-3 py-1.5 text-xs font-medium border border-[#172B3A]/20 bg-white rounded"
                  >
                    Simpan Draft
                  </button>
                  <button
                    type="button"
                    onClick={() => void handlePublishSection(sec.id)}
                    className="px-3 py-1.5 text-xs font-semibold bg-[#06452D] text-white rounded"
                  >
                    Publish ke Publik
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Add New Section Form */}
          <form onSubmit={handleAddSection} className="pt-4 border-t border-[#172B3A]/10 space-y-3">
            <p className="text-xs font-semibold text-[#172B3A]">+ Tambah Section Konten Baru (Rich Text)</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                value={newSectionTitle}
                onChange={(e) => setNewSectionTitle(e.target.value)}
                placeholder="Judul Section"
                className="px-3 py-2 text-xs border border-[#172B3A]/20 rounded"
              />
              <input
                value={newSectionSubtitle}
                onChange={(e) => setNewSectionSubtitle(e.target.value)}
                placeholder="Subjudul (opsional)"
                className="px-3 py-2 text-xs border border-[#172B3A]/20 rounded"
              />
            </div>
            <textarea
              rows={2}
              value={newSectionBody}
              onChange={(e) => setNewSectionBody(e.target.value)}
              placeholder="Isi teks section (custom JavaScript otomatis diblokir demi keamanan)"
              className="w-full px-3 py-2 text-xs border border-[#172B3A]/20 rounded"
            />
            <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#06452D] text-white rounded inline-flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" /> Tambah Section (Draft)
            </button>
          </form>
        </div>

        {/* Revision History & Restore */}
        <div className="bg-white border border-[#172B3A]/12 rounded-lg p-5">
          <h3 className="text-sm font-semibold text-[#172B3A] inline-flex items-center gap-1.5 mb-3">
            <History className="w-4 h-4 text-[#06452D]" />
            <span>Riwayat Revisi Konten & Pemulihan</span>
          </h3>
          {revisions.length === 0 ? (
            <p className="text-xs text-[#172B3A]/60">
              Riwayat revisi otomatis tercipta setiap kali Anda memublikasikan perubahan section.
            </p>
          ) : (
            <div className="divide-y divide-[#172B3A]/8 text-xs">
              {revisions.map((rev) => (
                <div key={rev.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-medium text-[#172B3A]">{rev.change_summary}</p>
                    <p className="text-[#172B3A]/55 font-mono-data">
                      {rev.actor_email} · {new Date(rev.created_at).toLocaleString('id-ID')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleRestoreRevision(rev.id)}
                    className="px-3 py-1.5 text-xs font-medium border border-[#172B3A]/20 rounded hover:bg-[#FAF8F2] inline-flex items-center gap-1 shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" /> Pulihkan
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 02. DYNAMIC CONTACT CENTER MANAGER
// ============================================================================
export function ContactCenterModule({
  campuses,
  selectedCampusId,
  onMutated,
}: {
  campuses: Campus[];
  selectedCampusId: string | null;
  onMutated: () => Promise<void>;
}) {
  const [contacts, setContacts] = useState<ContactItem[]>([]);
  const [campusId, setCampusId] = useState(selectedCampusId || campuses[0]?.id || '');
  const [displayName, setDisplayName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [position, setPosition] = useState('Admin Kampus');
  const [serviceHours, setServiceHours] = useState('Senin–Sabtu, jam layanan operasional sekolah');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadContacts = async () => {
    const qs = selectedCampusId ? `?campus_id=${encodeURIComponent(selectedCampusId)}` : '';
    const res = await apiRequest<{ contacts: ContactItem[] }>(`/api/admin/contacts${qs}`);
    setContacts(res.contacts);
  };

  useEffect(() => {
    if (selectedCampusId) setCampusId(selectedCampusId);
    void loadContacts();
  }, [selectedCampusId]);

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      await apiRequest('/api/admin/contacts', {
        method: 'POST',
        body: JSON.stringify({
          campus_id: campusId,
          display_name: displayName,
          phone_number: phoneNumber,
          position,
          service_hours: serviceHours,
          is_active: true,
        }),
      });
      setDisplayName('');
      setPhoneNumber('');
      setFeedback('Kontak WhatsApp baru berhasil ditambahkan ke Contact Center.');
      await loadContacts();
      await onMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah kontak.');
    }
  };

  const handleToggleActive = async (ct: ContactItem) => {
    await apiRequest(`/api/admin/contacts/${ct.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_active: !ct.is_active }),
    });
    setFeedback(`Kontak ${ct.display_name} ${!ct.is_active ? 'diaktifkan' : 'dinonaktifkan (disembunyikan dari publik)'}.`);
    await loadContacts();
    await onMutated();
  };

  const handleDelete = async (ct: ContactItem) => {
    await apiRequest(`/api/admin/contacts/${ct.id}`, { method: 'DELETE' });
    setFeedback(`Kontak ${ct.display_name} dihapus.`);
    await loadContacts();
    await onMutated();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif-editorial text-2xl font-semibold text-[#172B3A]">
          Dynamic Multi-Campus Contact Center
        </h2>
        <p className="text-xs text-[#172B3A]/65 mt-0.5">
          Seluruh nomor kontak WhatsApp publik dan Smart Floating WhatsApp membaca langsung dari daftar ini. Nomor nonaktif otomatis tidak tampil pada website publik.
        </p>
      </div>

      {feedback && <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded text-xs text-emerald-900">{feedback}</div>}
      {error && <div className="p-3.5 bg-red-50 border border-red-200 rounded text-xs text-red-800">{error}</div>}

      <form
        onSubmit={handleAddContact}
        className="bg-white border border-[#172B3A]/12 rounded-lg p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
      >
        <div>
          <label className="block text-xs font-medium mb-1">Kampus *</label>
          <select
            disabled={Boolean(selectedCampusId)}
            value={campusId}
            onChange={(e) => setCampusId(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-[#172B3A]/20 rounded bg-white disabled:bg-[#FAF8F2]"
          >
            {campuses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.short_name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Label Petugas *</label>
          <input
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Misal: Admin 3"
            className="w-full px-3 py-2 text-xs border border-[#172B3A]/20 rounded"
          />
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Nomor WhatsApp *</label>
          <input
            required
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            placeholder="08xx-xxxx-xxxx"
            className="w-full px-3 py-2 text-xs font-mono-data border border-[#172B3A]/20 rounded"
          />
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Jabatan / Layanan</label>
          <input
            value={position}
            onChange={(e) => setPosition(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-[#172B3A]/20 rounded"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2 text-xs font-semibold bg-[#06452D] text-white rounded inline-flex items-center justify-center gap-1.5"
        >
          <Phone className="w-3.5 h-3.5" /> Tambah Kontak
        </button>
      </form>

      <div className="bg-white border border-[#172B3A]/12 rounded-lg overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#172B3A]/10 bg-[#FAF8F2] text-[#172B3A]/65">
              <th className="py-3 px-4 font-semibold">Kampus</th>
              <th className="py-3 px-4 font-semibold">Petugas</th>
              <th className="py-3 px-4 font-semibold">Nomor & WA</th>
              <th className="py-3 px-4 font-semibold">Status</th>
              <th className="py-3 px-4 font-semibold text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#172B3A]/8">
            {contacts.map((ct) => (
              <tr key={ct.id}>
                <td className="py-3 px-4 font-medium">
                  {campuses.find((c) => c.id === ct.campus_id)?.short_name || ct.campus_id}
                </td>
                <td className="py-3 px-4">
                  <p className="font-semibold text-[#172B3A]">{ct.display_name}</p>
                  <p className="text-[#172B3A]/60">{ct.position}</p>
                </td>
                <td className="py-3 px-4 font-mono-data text-[#06452D]">
                  {ct.phone_number} (wa.me/{ct.whatsapp_number})
                </td>
                <td className="py-3 px-4">
                  <span className={ct.is_active ? 'text-emerald-700 font-semibold' : 'text-[#172B3A]/45'}>
                    {ct.is_active ? 'Aktif' : 'Nonaktif'}
                  </span>
                </td>
                <td className="py-3 px-4 text-right space-x-3">
                  <button
                    type="button"
                    onClick={() => void handleToggleActive(ct)}
                    className="text-[#06452D] hover:underline font-medium"
                  >
                    {ct.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(ct)}
                    aria-label={`Hapus kontak ${ct.display_name}`}
                    className="text-red-700 hover:underline inline-flex items-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ============================================================================
// 03. SMART SOCIAL MEDIA CENTER & POST MANAGER
// ============================================================================
export function SocialMediaModule({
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
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [postUrl, setPostUrl] = useState('');
  const [postTitle, setPostTitle] = useState('');
  const [postDesc, setPostDesc] = useState('');
  const [postPlatform, setPostPlatform] = useState<'instagram' | 'instagram_reels' | 'facebook' | 'youtube' | 'tiktok'>('instagram');
  const [postCampusId, setPostCampusId] = useState(selectedCampusId || campuses[0]?.id || '');
  const [postPubStatus, setPostPubStatus] = useState<'draft' | 'published'>('published');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadSocial = async () => {
    const qs = selectedCampusId ? `?campus_id=${encodeURIComponent(selectedCampusId)}` : '';
    const res = await apiRequest<{ accounts: SocialAccount[]; posts: SocialPost[] }>(`/api/admin/social${qs}`);
    setAccounts(res.accounts);
    setPosts(res.posts);
  };

  useEffect(() => {
    if (selectedCampusId) setPostCampusId(selectedCampusId);
    void loadSocial();
  }, [selectedCampusId]);

  const handleAddPost = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      await apiRequest('/api/admin/social/posts', {
        method: 'POST',
        body: JSON.stringify({
          campus_id: postCampusId || null,
          platform: postPlatform,
          post_url: postUrl,
          title: postTitle,
          description: postDesc,
          media_type: postPlatform === 'instagram_reels' || postPlatform === 'youtube' ? 'reel' : 'photo',
          publication_status: postPubStatus,
        }),
      });
      setPostUrl('');
      setPostTitle('');
      setPostDesc('');
      setFeedback('Postingan sosial berhasil ditambahkan ke Our School, Our Stories.');
      await loadSocial();
      await onMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah postingan sosial.');
    }
  };

  const handleAssignAccountCampus = async (accId: string, nextCampusId: string) => {
    await apiRequest(`/api/admin/social/accounts/${accId}`, {
      method: 'PATCH',
      body: JSON.stringify({ campus_id: nextCampusId || null, ownership_verified: true }),
    });
    setFeedback('Kepemilikan akun media sosial diperbarui dan diverifikasi.');
    await loadSocial();
    await onMutated();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif-editorial text-2xl font-semibold text-[#172B3A]">
          Smart Social Media Center & Post Manager
        </h2>
        <p className="text-xs text-[#172B3A]/65 mt-0.5">
          Kelola 5 akun resmi referensi SQPS, verifikasi kepemilikan kampus, dan tambahkan tautan postingan resmi (validasi domain HTTPS mencegah URL berbahaya).
        </p>
      </div>

      {feedback && <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded text-xs text-emerald-900">{feedback}</div>}
      {error && <div className="p-3.5 bg-red-50 border border-red-200 rounded text-xs text-red-800">{error}</div>}

      {/* Meta Graph API Sync Status (Honest / Non-Fabricated) */}
      <div className="p-4 bg-[#FAF8F2] border border-[#172B3A]/12 rounded-lg text-xs text-[#172B3A]/75 flex items-center justify-between gap-4">
        <div>
          <p className="font-semibold text-[#172B3A]">Status Sinkronisasi Otomatis Meta Graph API</p>
          <p className="mt-0.5">
            Belum dikonfigurasi (mode manajemen manual aktif). Access token Meta hanya akan disimpan di sisi server apabila API resmi diaktifkan di masa depan.
          </p>
        </div>
        <span className="font-mono-data text-[#172B3A]/60 shrink-0">manual_mode</span>
      </div>

      {/* Official Social Accounts Table */}
      <div className="bg-white border border-[#172B3A]/12 rounded-lg overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#172B3A]/10 bg-[#FAF8F2] text-[#172B3A]/65">
              <th className="py-3 px-4 font-semibold">Platform & Handle</th>
              <th className="py-3 px-4 font-semibold">URL Resmi</th>
              <th className="py-3 px-4 font-semibold">Kepemilikan Kampus</th>
              <th className="py-3 px-4 font-semibold">Verifikasi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#172B3A]/8">
            {accounts.map((acc) => (
              <tr key={acc.id}>
                <td className="py-3 px-4">
                  <p className="font-semibold text-[#172B3A]">{acc.handle}</p>
                  <p className="capitalize text-[#172B3A]/55">{acc.platform}</p>
                </td>
                <td className="py-3 px-4 font-mono-data text-[#06452D]">
                  <a href={acc.profile_url} target="_blank" rel="noopener noreferrer" className="hover:underline">
                    {acc.profile_url}
                  </a>
                </td>
                <td className="py-3 px-4">
                  {session.is_super_admin ? (
                    <select
                      value={acc.campus_id || ''}
                      onChange={(e) => void handleAssignAccountCampus(acc.id, e.target.value)}
                      className="px-2 py-1 border border-[#172B3A]/20 rounded bg-white text-xs"
                    >
                      <option value="">Pusat / Semua Kampus</option>
                      {campuses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.short_name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span>{campuses.find((c) => c.id === acc.campus_id)?.short_name || 'Pusat'}</span>
                  )}
                </td>
                <td className="py-3 px-4">
                  {acc.ownership_verified ? 'Terverifikasi' : 'Menunggu Konfirmasi Super Admin'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add Social Post Form */}
      <form onSubmit={handleAddPost} className="bg-white border border-[#172B3A]/12 rounded-lg p-5 space-y-3">
        <h3 className="text-sm font-semibold text-[#172B3A] inline-flex items-center gap-1.5">
          <Share2 className="w-4 h-4 text-[#06452D]" />
          <span>Tambah Postingan ke “Our School, Our Stories”</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select
            value={postPlatform}
            onChange={(e) => setPostPlatform(e.target.value as typeof postPlatform)}
            className="px-3 py-2 text-xs border border-[#172B3A]/20 rounded bg-white"
          >
            <option value="instagram">Instagram Post</option>
            <option value="instagram_reels">Instagram Reels</option>
            <option value="facebook">Facebook</option>
            <option value="youtube">YouTube Video</option>
            <option value="tiktok">TikTok</option>
          </select>
          <select
            disabled={Boolean(selectedCampusId)}
            value={postCampusId}
            onChange={(e) => setPostCampusId(e.target.value)}
            className="px-3 py-2 text-xs border border-[#172B3A]/20 rounded bg-white disabled:bg-[#FAF8F2]"
          >
            {campuses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.short_name}
              </option>
            ))}
          </select>
          <select
            value={postPubStatus}
            onChange={(e) => setPostPubStatus(e.target.value as 'draft' | 'published')}
            className="px-3 py-2 text-xs border border-[#172B3A]/20 rounded bg-white"
          >
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            required
            value={postUrl}
            onChange={(e) => setPostUrl(e.target.value)}
            placeholder="https://www.instagram.com/..."
            className="px-3 py-2 text-xs border border-[#172B3A]/20 rounded"
          />
          <input
            required
            value={postTitle}
            onChange={(e) => setPostTitle(e.target.value)}
            placeholder="Judul Cerita / Kegiatan"
            className="px-3 py-2 text-xs border border-[#172B3A]/20 rounded"
          />
        </div>
        <textarea
          rows={2}
          value={postDesc}
          onChange={(e) => setPostDesc(e.target.value)}
          placeholder="Deskripsi singkat kegiatan"
          className="w-full px-3 py-2 text-xs border border-[#172B3A]/20 rounded"
        />
        <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#06452D] text-white rounded">
          Simpan Postingan Sosial
        </button>
      </form>

      {/* Posts List */}
      <div className="bg-white border border-[#172B3A]/12 rounded-lg divide-y divide-[#172B3A]/8 text-xs">
        {posts.map((p) => (
          <div key={p.id} className="p-4 flex items-center justify-between gap-4">
            <div>
              <p className="font-semibold text-[#172B3A]">{p.title}</p>
              <p className="text-[#172B3A]/60 mt-0.5">
                {p.platform} · {campuses.find((c) => c.id === p.campus_id)?.short_name || 'Pusat'} ·{' '}
                <span className="capitalize">{p.publication_status}</span>
              </p>
            </div>
            <a href={p.post_url} target="_blank" rel="noopener noreferrer" className="text-[#06452D] hover:underline shrink-0">
              Buka URL →
            </a>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// 04. SMART MEDIA CENTER (BUCKET SEPARATION + SIGNED URL)
// ============================================================================
export function MediaCenterModule({
  campuses,
  selectedCampusId,
}: {
  campuses: Campus[];
  selectedCampusId: string | null;
}) {
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Dokumentasi Kampus');
  const [pubStatus, setPubStatus] = useState<'draft' | 'published'>('draft');
  const [childConsent, setChildConsent] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAssets = async () => {
    const qs = selectedCampusId ? `?campus_id=${encodeURIComponent(selectedCampusId)}` : '';
    const res = await apiRequest<{ assets: MediaAsset[] }>(`/api/admin/media${qs}`);
    setAssets(res.assets);
  };

  useEffect(() => {
    void loadAssets();
  }, [selectedCampusId]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('Silakan pilih berkas foto atau PDF terlebih dahulu.');
      return;
    }
    setError(null);
    setFeedback(null);

    let previewDataUrl: string | undefined;
    if (file.type.startsWith('image/') && file.size <= 1_500_000) {
      previewDataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.readAsDataURL(file);
      });
    }

    try {
      const res = await apiRequest<{ asset: MediaAsset }>('/api/admin/media/signed-upload', {
        method: 'POST',
        body: JSON.stringify({
          campus_id: selectedCampusId,
          title: title || file.name,
          category,
          file_name: file.name,
          mime_type: file.type || 'image/jpeg',
          file_size_bytes: file.size,
          publication_status: pubStatus,
          child_consent_verified: childConsent,
          preview_data_url: previewDataUrl,
        }),
      });
      setFeedback(
        `Media "${res.asset.title}" disimpan ke bucket ${res.asset.storage_bucket} (${res.asset.publication_status}).`
      );
      setTitle('');
      setFile(null);
      await loadAssets();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunggah media.');
    }
  };

  const handleRequestSignedUrl = async (assetId: string) => {
    const res = await apiRequest<{ signed_url: string; expires_in_seconds: number }>(
      '/api/admin/media/signed-read',
      {
        method: 'POST',
        body: JSON.stringify({ asset_id: assetId }),
      }
    );
    setFeedback(`Signed URL berumur pendek (${res.expires_in_seconds} detik) berhasil diterbitkan untuk aset terotorisasi.`);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif-editorial text-2xl font-semibold text-[#172B3A]">
          Smart Media Center (Supabase Storage Architecture)
        </h2>
        <p className="text-xs text-[#172B3A]/65 mt-0.5">
          Media berstatus Draft atau tanpa verifikasi izin publikasi anak otomatis disimpan pada bucket privat <span className="font-mono-data">sqps-private-media</span>. Hanya media publik terverifikasi yang masuk <span className="font-mono-data">sqps-public-media</span>.
        </p>
      </div>

      {feedback && <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded text-xs text-emerald-900">{feedback}</div>}
      {error && <div className="p-3.5 bg-red-50 border border-red-200 rounded text-xs text-red-800">{error}</div>}

      <form onSubmit={handleUpload} className="bg-white border border-[#172B3A]/12 rounded-lg p-5 space-y-4">
        <h3 className="text-sm font-semibold text-[#172B3A] inline-flex items-center gap-1.5">
          <Upload className="w-4 h-4 text-[#06452D]" />
          <span>Unggah Logo Resmi / Foto Kampus / Brosur PDF</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Judul Aset Media"
            className="px-3 py-2 text-xs border border-[#172B3A]/20 rounded"
          />
          <input
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="Kategori"
            className="px-3 py-2 text-xs border border-[#172B3A]/20 rounded"
          />
          <select
            value={pubStatus}
            onChange={(e) => setPubStatus(e.target.value as 'draft' | 'published')}
            className="px-3 py-2 text-xs border border-[#172B3A]/20 rounded bg-white"
          >
            <option value="draft">Draft (Private Bucket)</option>
            <option value="published">Published (Public Bucket jika izin lengkap)</option>
          </select>
        </div>

        <input
          type="file"
          accept=".jpg,.jpeg,.png,.webp,.pdf,.mp4"
          onChange={(e) => setFile(e.target.files?.[0] || null)}
          className="text-xs text-[#172B3A]/75"
        />

        <label className="flex items-center gap-2 text-xs text-[#172B3A]/80 cursor-pointer">
          <input
            type="checkbox"
            checked={childConsent}
            onChange={(e) => setChildConsent(e.target.checked)}
            className="accent-[#06452D]"
          />
          <span>Dokumentasi telah memperoleh izin publikasi yang sesuai (wajib sebelum dipublikasikan ke bucket publik).</span>
        </label>

        <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#06452D] text-white rounded">
          Unggah via Direct Signed Upload
        </button>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {assets.map((m) => (
          <div key={m.id} className="bg-white border border-[#172B3A]/12 rounded-lg overflow-hidden flex flex-col">
            <div className="aspect-[16/10] bg-[#FAF8F2] flex items-center justify-center overflow-hidden">
              {m.preview_url ? (
                <img src={m.preview_url} alt={m.alt_text} className="w-full h-full object-cover" />
              ) : (
                <ImageIcon className="w-7 h-7 text-[#172B3A]/35" />
              )}
            </div>
            <div className="p-4 text-xs space-y-1.5 flex-1">
              <p className="font-semibold text-[#172B3A] truncate">{m.title}</p>
              <p className="font-mono-data text-[11px] text-[#06452D]">{m.storage_bucket}</p>
              <p className="text-[#172B3A]/60">
                {m.category} · {campuses.find((c) => c.id === m.campus_id)?.short_name || 'Pusat'} · {m.publication_status}
              </p>
              {m.storage_bucket === 'sqps-private-media' && (
                <button
                  type="button"
                  onClick={() => void handleRequestSignedUrl(m.id)}
                  className="mt-2 text-[#06452D] hover:underline inline-flex items-center gap-1 font-medium"
                >
                  <Lock className="w-3 h-3" /> Minta Signed URL (300d)
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// 05. NEWS & CURRICULUM PROGRAMS MANAGER
// ============================================================================
export function NewsProgramsModule({
  campuses,
  selectedCampusId,
  onMutated,
}: {
  campuses: Campus[];
  selectedCampusId: string | null;
  onMutated: () => Promise<void>;
}) {
  const [articles, setArticles] = useState<ArticleItem[]>([]);
  const [programs, setPrograms] = useState<ProgramItem[]>([]);
  const [title, setTitle] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [content, setContent] = useState('');
  const [pubStatus, setPubStatus] = useState<'draft' | 'published'>('published');
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadData = async () => {
    const qs = selectedCampusId ? `?campus_id=${encodeURIComponent(selectedCampusId)}` : '';
    const [aRes, pRes] = await Promise.all([
      apiRequest<{ articles: ArticleItem[] }>(`/api/admin/articles${qs}`),
      apiRequest<{ programs: ProgramItem[] }>('/api/admin/programs'),
    ]);
    setArticles(aRes.articles);
    setPrograms(pRes.programs);
  };

  useEffect(() => {
    void loadData();
  }, [selectedCampusId]);

  const handleCreateArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/admin/articles', {
      method: 'POST',
      body: JSON.stringify({
        campus_id: selectedCampusId,
        title,
        excerpt,
        content_html: `<p>${content.replace(/\n/g, '</p><p>')}</p>`,
        publication_status: pubStatus,
      }),
    });
    setTitle('');
    setExcerpt('');
    setContent('');
    setFeedback('Artikel berita berhasil disimpan.');
    await loadData();
    await onMutated();
  };

  const handleToggleProgram = async (prog: ProgramItem) => {
    const next = prog.publication_status === 'published' ? 'draft' : 'published';
    await apiRequest(`/api/admin/programs/${prog.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ publication_status: next }),
    });
    setFeedback(`Program "${prog.title}" diubah menjadi ${next}.`);
    await loadData();
    await onMutated();
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-serif-editorial text-2xl font-semibold text-[#172B3A]">
          Berita Sekolah & 18 Kategori Kurikulum Pendidikan
        </h2>
        <p className="text-xs text-[#172B3A]/65 mt-0.5">
          Publikasikan berita resmi serta atur status Draft/Published masing-masing program pendidikan sesuai konfirmasi kampus.
        </p>
      </div>

      {feedback && <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded text-xs text-emerald-900">{feedback}</div>}

      <form onSubmit={handleCreateArticle} className="bg-white border border-[#172B3A]/12 rounded-lg p-5 space-y-3">
        <h3 className="text-sm font-semibold text-[#172B3A] inline-flex items-center gap-1.5">
          <FileText className="w-4 h-4 text-[#06452D]" />
          <span>Tulis Berita / Artikel Baru</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Judul Berita"
            className="sm:col-span-2 px-3 py-2 text-xs border border-[#172B3A]/20 rounded"
          />
          <select
            value={pubStatus}
            onChange={(e) => setPubStatus(e.target.value as 'draft' | 'published')}
            className="px-3 py-2 text-xs border border-[#172B3A]/20 rounded bg-white"
          >
            <option value="published">Langsung Publish</option>
            <option value="draft">Simpan Draft</option>
          </select>
        </div>
        <input
          value={excerpt}
          onChange={(e) => setExcerpt(e.target.value)}
          placeholder="Ringkasan singkat (excerpt & meta description SEO)"
          className="w-full px-3 py-2 text-xs border border-[#172B3A]/20 rounded"
        />
        <textarea
          required
          rows={3}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Isi artikel pendidikan atau berita kegiatan..."
          className="w-full px-3 py-2 text-xs border border-[#172B3A]/20 rounded"
        />
        <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#06452D] text-white rounded">
          Simpan Berita
        </button>
      </form>

      <div className="bg-white border border-[#172B3A]/12 rounded-lg divide-y divide-[#172B3A]/8 text-xs">
        {articles.map((art) => (
          <div key={art.id} className="p-4 flex items-center justify-between gap-4">
            <div>
              <p className="font-semibold text-[#172B3A]">{art.title}</p>
              <p className="text-[#172B3A]/60">
                {campuses.find((c) => c.id === art.campus_id)?.short_name || 'Pusat'} · {art.publication_status}
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                await apiRequest(`/api/admin/articles/${art.id}`, {
                  method: 'PATCH',
                  body: JSON.stringify({
                    publication_status: art.publication_status === 'published' ? 'draft' : 'published',
                  }),
                });
                await loadData();
                await onMutated();
              }}
              className="text-[#06452D] hover:underline font-medium shrink-0"
            >
              {art.publication_status === 'published' ? 'Jadikan Draft' : 'Publish'}
            </button>
          </div>
        ))}
      </div>

      {/* 18 Curriculum Categories */}
      <div className="bg-white border border-[#172B3A]/12 rounded-lg p-5 space-y-3">
        <h3 className="text-sm font-semibold text-[#172B3A]">18 Kategori Program Pendidikan SQPS</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {programs.map((prog) => (
            <div key={prog.id} className="p-3.5 bg-[#FAF8F2] border border-[#172B3A]/10 rounded flex items-start justify-between gap-3 text-xs">
              <div>
                <p className="font-mono-data text-[11px] text-[#C6A568]">{prog.category_code}</p>
                <p className="font-semibold text-[#172B3A] mt-0.5">{prog.title}</p>
                <p className="text-[#172B3A]/60 mt-0.5 capitalize">{prog.publication_status}</p>
              </div>
              <button
                type="button"
                onClick={() => void handleToggleProgram(prog)}
                className="text-[11px] font-semibold text-[#06452D] hover:underline shrink-0"
              >
                {prog.publication_status === 'published' ? 'Draft' : 'Publish'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 06. PPDB ADMIN CENTER (STRICTLY SCOPED + CSV EXPORT)
// ============================================================================
export function PpdbAdminModule({
  campuses,
  selectedCampusId,
}: {
  campuses: Campus[];
  selectedCampusId: string | null;
}) {
  const [applications, setApplications] = useState<AdmissionApplication[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadApps = async () => {
    setError(null);
    try {
      const qs = selectedCampusId ? `?campus_id=${encodeURIComponent(selectedCampusId)}` : '';
      const res = await apiRequest<{ applications: AdmissionApplication[] }>(
        `/api/admin/ppdb/applications${qs}`
      );
      setApplications(res.applications);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Akses data PPDB ditolak.');
    }
  };

  useEffect(() => {
    void loadApps();
  }, [selectedCampusId]);

  const handleStatusChange = async (appId: string, status: AdmissionStatus) => {
    await apiRequest(`/api/admin/ppdb/applications/${appId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    setFeedback('Status pendaftar diperbarui dan tercatat dalam riwayat & audit log.');
    await loadApps();
  };

  const handleExportCsv = async () => {
    const qs = selectedCampusId ? `?campus_id=${encodeURIComponent(selectedCampusId)}` : '';
    const res = await fetch(`/api/admin/ppdb/export${qs}`, {
      headers: buildAuthHeaders(),
    });
    if (!res.ok) {
      setError('Gagal mengekspor data PPDB (otorisasi ditolak).');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sqps-ppdb-export.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const filtered = applications.filter((a) => {
    if (statusFilter !== 'all' && a.status !== statusFilter) return false;
    if (
      search &&
      !a.student_full_name.toLowerCase().includes(search.toLowerCase()) &&
      !a.registration_number.toLowerCase().includes(search.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  if (error) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800 space-y-2">
        <p className="font-semibold">Akses Data Privat PPDB Dibatasi (HTTP 403)</p>
        <p className="text-xs">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-serif-editorial text-2xl font-semibold text-[#172B3A]">
            PPDB Multi-Kampus Center
          </h2>
          <p className="text-xs text-[#172B3A]/65 mt-0.5">
            Data pendaftar dan ekspor CSV terisolasi ketat sesuai penugasan kampus Anda.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleExportCsv()}
          className="px-4 py-2 text-xs font-semibold bg-[#06452D] text-white rounded-md inline-flex items-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5" /> Ekspor CSV Terotorisasi
        </button>
      </div>

      {feedback && <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded text-xs text-emerald-900">{feedback}</div>}

      <div className="flex flex-wrap gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama calon siswa atau nomor pendaftaran..."
          className="flex-1 min-w-[220px] px-3.5 py-2 text-xs bg-white border border-[#172B3A]/20 rounded-md"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-xs bg-white border border-[#172B3A]/20 rounded-md"
        >
          <option value="all">Semua Status</option>
          <option value="pendaftaran_diterima">Pendaftaran Diterima</option>
          <option value="verifikasi_dokumen">Verifikasi Dokumen</option>
          <option value="dokumen_belum_lengkap">Dokumen Belum Lengkap</option>
          <option value="jadwal_seleksi">Jadwal Seleksi</option>
          <option value="diterima">Diterima</option>
          <option value="daftar_ulang">Daftar Ulang</option>
          <option value="selesai">Selesai</option>
          <option value="tidak_diterima">Tidak Diterima</option>
        </select>
      </div>

      <div className="bg-white border border-[#172B3A]/12 rounded-lg overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#172B3A]/65">
            Belum ada pendaftar PPDB pada lingkup kampus ini. Coba kirim pendaftaran melalui halaman publik <a href="/ppdb" className="text-[#06452D] underline">/ppdb</a> untuk menguji alur end-to-end.
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#172B3A]/10 bg-[#FAF8F2] text-[#172B3A]/65">
                <th className="py-3 px-4 font-semibold">No. Pendaftaran</th>
                <th className="py-3 px-4 font-semibold">Calon Siswa</th>
                <th className="py-3 px-4 font-semibold">Kampus</th>
                <th className="py-3 px-4 font-semibold">Orang Tua / WA</th>
                <th className="py-3 px-4 font-semibold">Status Seleksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#172B3A]/8">
              {filtered.map((app) => (
                <tr key={app.id}>
                  <td className="py-3 px-4 font-mono-data text-[#06452D]">{app.registration_number}</td>
                  <td className="py-3 px-4">
                    <p className="font-semibold text-[#172B3A]">{app.student_full_name}</p>
                    <p className="text-[#172B3A]/55">{app.wave_label}</p>
                  </td>
                  <td className="py-3 px-4">
                    {campuses.find((c) => c.id === app.campus_id)?.short_name || app.campus_id}
                  </td>
                  <td className="py-3 px-4">
                    <p>{app.parent_name}</p>
                    <p className="font-mono-data text-[#172B3A]/60">{app.parent_phone}</p>
                  </td>
                  <td className="py-3 px-4">
                    <select
                      value={app.status}
                      onChange={(e) => void handleStatusChange(app.id, e.target.value as AdmissionStatus)}
                      className="px-2 py-1 border border-[#172B3A]/20 rounded bg-white text-xs"
                    >
                      {[
                        'pendaftaran_diterima',
                        'verifikasi_dokumen',
                        'dokumen_belum_lengkap',
                        'jadwal_seleksi',
                        'diterima',
                        'daftar_ulang',
                        'selesai',
                        'tidak_diterima',
                      ].map((st) => (
                        <option key={st} value={st}>
                          {formatAdmissionStatus(st)}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 07. AUDIT LOGS & BACKUP / CONFIG EXPORT
// ============================================================================
export function AuditBackupModule({
  session,
  campuses,
  selectedCampusId,
}: {
  session: VerifiedAdminSession;
  campuses: Campus[];
  selectedCampusId: string | null;
}) {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const qs = selectedCampusId ? `?campus_id=${encodeURIComponent(selectedCampusId)}` : '';
    apiRequest<{ audit_logs: AuditLogItem[] }>(`/api/admin/audit-logs${qs}`)
      .then((res) => setLogs(res.audit_logs))
      .catch((err) => setError(err instanceof Error ? err.message : 'Akses audit log ditolak.'));
  }, [selectedCampusId]);

  const handleExportConfig = async () => {
    const data = await apiRequest<Record<string, unknown>>('/api/admin/export-config');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sqps-config-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-serif-editorial text-2xl font-semibold text-[#172B3A]">
            Audit Aktivitas & Panduan Backup Supabase
          </h2>
          <p className="text-xs text-[#172B3A]/65 mt-0.5">
            Mencatat identitas pelaku asli (termasuk saat Super Admin mengedit kampus) tanpa menyimpan password atau secret.
          </p>
        </div>
        {session.is_super_admin && (
          <button
            type="button"
            onClick={() => void handleExportConfig()}
            className="px-4 py-2 text-xs font-semibold bg-[#06452D] text-white rounded-md inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Ekspor Konfigurasi JSON
          </button>
        )}
      </div>

      {/* Truthful Supabase Backup Guidance (No Fake Backup Button) */}
      <div className="bg-[#FAF8F2] border border-[#172B3A]/12 rounded-lg p-5 text-xs text-[#172B3A]/80 space-y-2">
        <p className="font-semibold text-[#172B3A]">Kebijakan Backup & Restore Database Produksi</p>
        <p>
          Backup penuh database PostgreSQL dan Point-in-Time Recovery (PITR) dikelola langsung melalui Dashboard Supabase sesuai paket layanan yang aktif, atau melalui utilitas resmi <span className="font-mono-data">pg_dump</span>. Aplikasi ini tidak menyediakan tombol backup palsu; ekspor di atas hanya mengekspor konfigurasi publik & struktur non-rahasia.
        </p>
      </div>

      {error ? (
        <div className="p-4 bg-red-50 border border-red-200 rounded text-xs text-red-800">{error}</div>
      ) : (
        <div className="bg-white border border-[#172B3A]/12 rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#172B3A]/10 bg-[#FAF8F2] text-[#172B3A]/65">
                <th className="py-3 px-4 font-semibold">Waktu</th>
                <th className="py-3 px-4 font-semibold">Pelaku & Role</th>
                <th className="py-3 px-4 font-semibold">Lingkup</th>
                <th className="py-3 px-4 font-semibold">Aksi & Ringkasan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#172B3A]/8">
              {logs.map((log) => (
                <tr key={log.id}>
                  <td className="py-3 px-4 font-mono-data whitespace-nowrap">
                    {new Date(log.created_at).toLocaleString('id-ID')}
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-medium text-[#172B3A]">{log.actor_email}</p>
                    <p className="font-mono-data text-[11px] text-[#06452D]">{log.actor_role}</p>
                  </td>
                  <td className="py-3 px-4">
                    {log.campus_id
                      ? campuses.find((c) => c.id === log.campus_id)?.short_name || log.campus_id
                      : 'Global Pusat'}
                  </td>
                  <td className="py-3 px-4">
                    <span className="font-mono-data text-[#06452D] mr-2">{log.action}</span>
                    <span>{log.summary}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
