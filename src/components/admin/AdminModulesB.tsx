import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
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
import { OFFICIAL_ASSETS, OFFICIAL_BROCHURE_SPMB_2027, OFFICIAL_THEME_PRESETS } from '../../lib/officialBranding';
import type {
  AdmissionApplication,
  AdmissionStatus,
  ArticleItem,
  AuditLogItem,
  BrochureItem,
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

async function compressImageIfNeeded(file: File): Promise<{
  uploadFile: File;
  previewDataUrl?: string;
  compressedNote?: string;
}> {
  if (!file.type.startsWith('image/')) {
    return { uploadFile: file };
  }

  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const originalDataUrl = String(reader.result || '');
      if (file.size <= 750_000) {
        resolve({ uploadFile: file, previewDataUrl: originalDataUrl });
        return;
      }

      const img = new Image();
      img.onload = () => {
        const maxWidth = 1600;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ uploadFile: file, previewDataUrl: originalDataUrl });
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const targetMime = file.type === 'image/png' ? 'image/webp' : 'image/jpeg';
        canvas.toBlob(
          (blob) => {
            if (!blob || blob.size >= file.size) {
              resolve({ uploadFile: file, previewDataUrl: originalDataUrl });
              return;
            }
            const ext = targetMime === 'image/webp' ? '.webp' : '.jpg';
            const renamed = file.name.replace(/\.[^.]+$/, ext);
            const compressed = new File([blob], renamed, { type: targetMime });
            const compressedReader = new FileReader();
            compressedReader.onload = () => {
              resolve({
                uploadFile: compressed,
                previewDataUrl: String(compressedReader.result || ''),
                compressedNote: `Dikompresi otomatis ${(file.size / 1024).toFixed(0)}KB → ${(compressed.size / 1024).toFixed(0)}KB`,
              });
            };
            compressedReader.readAsDataURL(compressed);
          },
          targetMime,
          0.84
        );
      };
      img.onerror = () => resolve({ uploadFile: file, previewDataUrl: originalDataUrl });
      img.src = originalDataUrl;
    };
    reader.onerror = () => resolve({ uploadFile: file });
    reader.readAsDataURL(file);
  });
}

// ============================================================================
// 01. FULL VISUAL SMART CMS & LIVE THEME STUDIO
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
  const [themeHistory, setThemeHistory] = useState<ContentRevision[]>([]);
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
      const qs = selectedCampusId ? `?campus_id=${encodeURIComponent(selectedCampusId)}` : '';
      const [orgRes, secRes, themeHistRes] = await Promise.all([
        apiRequest<{ organization: OrganizationSettings; themes: ThemeSettings[] }>('/api/admin/organization'),
        apiRequest<{ sections: PageSection[]; revisions: ContentRevision[] }>(`/api/admin/sections${qs}`),
        apiRequest<{ revisions: ContentRevision[] }>(`/api/admin/theme/history${qs}`).catch(() => ({ revisions: [] })),
      ]);
      setOrg(orgRes.organization);
      const matchedTheme =
        (selectedCampusId && orgRes.themes.find((t) => t.campus_id === selectedCampusId)) ||
        orgRes.themes.find((t) => t.scope === 'global') ||
        null;
      setTheme(matchedTheme);
      setThemeHistory(themeHistRes.revisions || []);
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
      setFeedback('Identitas resmi, logo pusat, favicon & hero berhasil disimpan.');
      await onMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan identitas.');
    }
  };

  const handleSaveTheme = async (mode: 'draft' | 'publish') => {
    if (!theme) return;
    setError(null);
    try {
      const res = await apiRequest<{ theme: ThemeSettings }>('/api/admin/theme', {
        method: 'PATCH',
        body: JSON.stringify({
          ...theme,
          scope: selectedCampusId ? 'campus' : 'global',
          campus_id: selectedCampusId,
          mode,
        }),
      });
      setTheme(res.theme);
      setFeedback(
        mode === 'draft'
          ? 'Draft tema berhasil disimpan (tampilan publik belum berubah hingga Anda klik Publish Tema).'
          : 'Tema visual berhasil dipublikasikan dan langsung diterapkan ke website publik.'
      );
      await loadAll();
      await onMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan tema.');
    }
  };

  const handleResetOfficialTheme = async () => {
    setError(null);
    try {
      const res = await apiRequest<{ theme: ThemeSettings }>('/api/admin/theme/reset', {
        method: 'POST',
        body: JSON.stringify({
          scope: selectedCampusId ? 'campus' : 'global',
          campus_id: selectedCampusId,
        }),
      });
      setTheme(res.theme);
      setFeedback('Tema berhasil direset ke identitas visual resmi SQPS V2.0.');
      await loadAll();
      await onMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mereset tema.');
    }
  };

  const handleRestoreThemeRevision = async (revisionId: string) => {
    setError(null);
    try {
      const res = await apiRequest<{ theme: ThemeSettings }>(`/api/admin/theme/restore/${revisionId}`, {
        method: 'POST',
      });
      setTheme(res.theme);
      setFeedback('Versi tema berhasil dipulihkan dan diterapkan.');
      await loadAll();
      await onMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memulihkan tema.');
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

  const handleDeleteSection = async (sec: PageSection) => {
    await apiRequest(`/api/admin/sections/${sec.id}`, { method: 'DELETE' });
    setFeedback(`Section "${sec.title}" dihapus.`);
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
          <h2 className="font-display text-2xl font-extrabold text-[#003D25]">
            Visual Smart CMS, Logo & Theme Studio
          </h2>
          <p className="text-xs text-[#17251D]/65 mt-0.5">
            Atur warna resmi, font, logo pusat/footer/favicon, hero, section draft/publish, dan pemulihan versi tanpa coding.
          </p>
        </div>

        {/* Preview Viewport Switcher */}
        <div className="flex items-center gap-1 p-1 bg-white border border-[#003D25]/12 rounded-lg">
          {[
            { id: 'desktop' as const, icon: Monitor, label: 'Desktop' },
            { id: 'tablet' as const, icon: Tablet, label: 'Tablet' },
            { id: 'mobile' as const, icon: Smartphone, label: 'Mobile' },
          ].map((vp) => (
            <button
              key={vp.id}
              type="button"
              onClick={() => setPreviewDevice(vp.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 ${
                previewDevice === vp.id ? 'bg-[#003D25] text-white' : 'text-[#17251D]/70'
              }`}
            >
              <vp.icon className="w-3.5 h-3.5" />
              <span>{vp.label}</span>
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}
      {error && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">{error}</div>
      )}

      {/* Visual Theme Studio */}
      {theme && (
        <div className="bg-white border border-[#003D25]/12 rounded-xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#003D25]/10 pb-3">
            <div>
              <h3 className="text-sm font-bold text-[#003D25] inline-flex items-center gap-2">
                <Palette className="w-4 h-4 text-[#008D43]" />
                <span>Theme Studio ({selectedCampusId ? 'Tema Kampus' : 'Tema Global Pusat'})</span>
              </h3>
              <p className="text-[11px] text-[#17251D]/60 mt-0.5">
                Status saat ini: <strong className="uppercase font-mono-data">{theme.theme_status}</strong> · Preset: {theme.preset_name || 'Kustom'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleResetOfficialTheme()}
                className="px-3 py-1.5 text-xs font-semibold border border-[#003D25]/20 text-[#003D25] rounded-lg hover:bg-[#F5F8F5] inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset Tema Resmi
              </button>
              <button
                type="button"
                onClick={() => void handleSaveTheme('draft')}
                className="px-3 py-1.5 text-xs font-semibold border border-[#008D43] text-[#003D25] rounded-lg hover:bg-[#F5F8F5]"
              >
                Simpan Draft
              </button>
              <button
                type="button"
                onClick={() => void handleSaveTheme('publish')}
                className="px-4 py-1.5 text-xs font-semibold bg-[#008D43] text-white rounded-lg hover:bg-[#007336]"
              >
                Publish Tema
              </button>
            </div>
          </div>

          {/* 1-Click Official Theme Presets */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#003D25]">Preset Tema Resmi SQPS</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {OFFICIAL_THEME_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setTheme({ ...theme, ...preset.values })}
                  className="text-left p-3.5 rounded-xl border border-[#003D25]/14 hover:border-[#008D43] bg-[#F5F8F5]/60 transition-colors space-y-2"
                >
                  <div className="flex items-center gap-1.5">
                    {[
                      preset.values.secondary_color,
                      preset.values.primary_color,
                      preset.values.accent_color,
                      preset.values.background_color,
                    ].map((hex) => (
                      <span
                        key={hex}
                        className="w-4 h-4 rounded-full border border-black/15"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                  <p className="text-xs font-bold text-[#003D25]">{preset.name}</p>
                  <p className="text-[11px] text-[#17251D]/65 leading-snug">{preset.description}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Color Pickers Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
            {[
              { key: 'secondary_color' as const, label: 'Primary Green (#003D25)' },
              { key: 'primary_color' as const, label: 'Brand Green (#008D43)' },
              { key: 'accent_color' as const, label: 'Elegant Gold (#C4A353)' },
              { key: 'button_color' as const, label: 'Warna Tombol CTA' },
              { key: 'background_color' as const, label: 'Light Background' },
              { key: 'surface_color' as const, label: 'Surface Card' },
              { key: 'heading_color' as const, label: 'Warna Judul' },
              { key: 'ink_color' as const, label: 'Warna Teks Utama' },
              { key: 'header_color' as const, label: 'Header Background' },
              { key: 'footer_color' as const, label: 'Footer Background' },
              { key: 'sidebar_color' as const, label: 'Sidebar Background' },
            ].map((field) => (
              <label key={field.key} className="block text-xs p-2.5 rounded-lg bg-[#F5F8F5]/70 border border-[#003D25]/10">
                <span className="text-[#17251D]/75 font-medium block truncate">{field.label}</span>
                <div className="mt-1.5 flex items-center gap-2">
                  <input
                    type="color"
                    value={theme[field.key] || '#008D43'}
                    onChange={(e) => setTheme({ ...theme, [field.key]: e.target.value })}
                    className="w-7 h-7 border border-[#003D25]/20 rounded cursor-pointer bg-white"
                  />
                  <span className="font-mono-data text-[11px] text-[#003D25]">{theme[field.key]}</span>
                </div>
              </label>
            ))}
          </div>

          {/* Typography & Radius */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-1">
            <div>
              <label className="block text-xs font-semibold text-[#003D25] mb-1">Font Judul / Display</label>
              <select
                value={theme.display_font}
                onChange={(e) => setTheme({ ...theme, display_font: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg bg-white"
              >
                <option value="Plus Jakarta Sans">Plus Jakarta Sans (V2.0 Resmi)</option>
                <option value="Manrope">Manrope</option>
                <option value="Playfair Display">Playfair Display (Editorial)</option>
                <option value="Georgia">Georgia Serif</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#003D25] mb-1">Font Isi / Body</label>
              <select
                value={theme.body_font}
                onChange={(e) => setTheme({ ...theme, body_font: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg bg-white"
              >
                <option value="Manrope">Manrope (V2.0 Resmi)</option>
                <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                <option value="system-ui">System UI</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#003D25] mb-1">
                Ukuran Teks Dasar ({theme.base_font_size}px)
              </label>
              <input
                type="range"
                min={14}
                max={18}
                value={theme.base_font_size}
                onChange={(e) => setTheme({ ...theme, base_font_size: Number(e.target.value) })}
                className="w-full accent-[#008D43] mt-2"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#003D25] mb-1">Gaya Sudut Kartu</label>
              <select
                value={theme.border_radius_style}
                onChange={(e) => setTheme({ ...theme, border_radius_style: e.target.value as ThemeSettings['border_radius_style'] })}
                className="w-full px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg bg-white"
              >
                <option value="refined">Refined (Modern Sekolah)</option>
                <option value="soft">Soft (Ramah Anak)</option>
                <option value="sharp">Sharp (Formal)</option>
              </select>
            </div>
          </div>

          {/* Official Logo, Footer Logo, Favicon & Hero Background */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#003D25]/10">
            <div>
              <label className="block text-xs font-semibold text-[#003D25] mb-1">Logo Header / Utama</label>
              <input
                value={theme.logo_url || ''}
                onChange={(e) => setTheme({ ...theme, logo_url: e.target.value || null })}
                placeholder={OFFICIAL_ASSETS.mainLogo}
                className="w-full px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#003D25] mb-1">Logo Footer</label>
              <input
                value={theme.footer_logo_url || ''}
                onChange={(e) => setTheme({ ...theme, footer_logo_url: e.target.value || null })}
                placeholder={OFFICIAL_ASSETS.mainLogo}
                className="w-full px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#003D25] mb-1">Favicon Browser</label>
              <input
                value={theme.favicon_url || ''}
                onChange={(e) => setTheme({ ...theme, favicon_url: e.target.value || null })}
                placeholder={OFFICIAL_ASSETS.mainLogo}
                className="w-full px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#003D25] mb-1">Visual Hero / Brosur Utama</label>
              <input
                value={theme.hero_background_url || ''}
                onChange={(e) => setTheme({ ...theme, hero_background_url: e.target.value || null })}
                placeholder={OFFICIAL_ASSETS.spmbBrochure2027}
                className="w-full px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg"
              />
            </div>
          </div>

          {/* Live Theme Miniature Preview */}
          <div
            className="rounded-xl border border-[#003D25]/15 overflow-hidden"
            style={{ backgroundColor: theme.background_color, color: theme.ink_color }}
          >
            <div
              className="px-4 py-3 flex items-center justify-between border-b border-black/10"
              style={{ backgroundColor: theme.header_color }}
            >
              <img
                src={theme.logo_url || OFFICIAL_ASSETS.mainLogo}
                alt="Preview Logo SQPS"
                className="h-8 w-auto object-contain"
              />
              <span
                className="px-3 py-1 text-[11px] font-semibold text-white rounded-md"
                style={{ backgroundColor: theme.button_color }}
              >
                Daftar SPMB 2027/2028
              </span>
            </div>
            <div className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold" style={{ color: theme.accent_color }}>
                  Pratinjau Langsung Tema Visual
                </p>
                <p className="text-base font-bold mt-0.5" style={{ color: theme.heading_color }}>
                  Sekolah Qur’an Para Sahabat
                </p>
                <p className="text-xs opacity-75">Tumbuh dengan Adab, Cerdas dengan Ilmu, Mulia dengan Al-Qur’an.</p>
              </div>
              <div
                className="px-3 py-2 rounded-lg text-[11px] text-white"
                style={{ backgroundColor: theme.footer_color }}
              >
                Footer Preview
              </div>
            </div>
          </div>

          {/* Theme Revision History */}
          {themeHistory.length > 0 && (
            <div className="pt-3 border-t border-[#003D25]/10 space-y-2">
              <p className="text-xs font-bold text-[#003D25] inline-flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-[#008D43]" />
                <span>Riwayat Versi Tema</span>
              </p>
              <div className="divide-y divide-[#003D25]/8 text-xs max-h-40 overflow-y-auto">
                {themeHistory.map((rev) => (
                  <div key={rev.id} className="py-2 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-medium text-[#17251D]">{rev.change_summary}</p>
                      <p className="font-mono-data text-[11px] text-[#17251D]/55">
                        v{rev.version_number} · {rev.actor_email} · {new Date(rev.created_at).toLocaleString('id-ID')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleRestoreThemeRevision(rev.id)}
                      className="px-2.5 py-1 text-[11px] font-semibold border border-[#003D25]/20 rounded-md hover:bg-[#F5F8F5] shrink-0"
                    >
                      Pulihkan
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Global Identity & Hero Editor (Super Admin only) */}
      {session.is_super_admin && !selectedCampusId && org && (
        <form onSubmit={handleSaveOrg} className="bg-white border border-[#003D25]/12 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#003D25]/10 pb-3">
            <h3 className="text-sm font-bold text-[#003D25]">Identitas Resmi & Hero Website Pusat</h3>
            <button type="submit" className="px-4 py-1.5 text-xs font-semibold bg-[#008D43] text-white rounded-lg hover:bg-[#007336]">
              Simpan Identitas
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#003D25] mb-1">Motto Resmi</label>
              <input
                value={org.motto}
                onChange={(e) => setOrg({ ...org, motto: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#003D25] mb-1">Tagline</label>
              <input
                value={org.tagline}
                onChange={(e) => setOrg({ ...org, tagline: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#003D25] mb-1">URL Logo Resmi Pusat</label>
              <input
                value={org.logo_url || ''}
                onChange={(e) => setOrg({ ...org, logo_url: e.target.value || null })}
                className="w-full px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#003D25] mb-1">URL Visual Hero / Brosur Utama</label>
              <input
                value={org.hero_desktop_image_url || ''}
                onChange={(e) => setOrg({ ...org, hero_desktop_image_url: e.target.value || null })}
                className="w-full px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#003D25] mb-1">Hero Headline</label>
              <input
                value={org.hero_headline}
                onChange={(e) => setOrg({ ...org, hero_headline: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#003D25] mb-1">Hero Subheadline</label>
              <textarea
                rows={2}
                value={org.hero_subheadline}
                onChange={(e) => setOrg({ ...org, hero_subheadline: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg"
              />
            </div>
          </div>
        </form>
      )}

      {/* Reusable Section Builder with Live Device Preview Container */}
      <div className={`mx-auto transition-all duration-200 ${previewWidthClass} space-y-4`}>
        <div className="bg-white border border-[#003D25]/12 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-bold text-[#003D25]">
            Section Builder (Draft Terpisah dari Published · Preview: {previewDevice})
          </h3>

          <div className="space-y-3">
            {sections.map((sec, idx) => (
              <div key={sec.id} className="p-4 bg-[#F5F8F5] border border-[#003D25]/12 rounded-lg space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono-data font-bold text-[#003D25]">#{idx + 1}</span>
                    <span className="font-semibold text-[#17251D]">{sec.section_type}</span>
                    <span>·</span>
                    <span className={sec.publication_status === 'published' ? 'text-[#008D43] font-semibold' : 'text-amber-700 font-semibold'}>
                      {sec.publication_status}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleMoveOrder(idx, -1)}
                      aria-label="Naikkan urutan section"
                      className="p-1.5 bg-white border border-[#003D25]/15 rounded"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleMoveOrder(idx, 1)}
                      aria-label="Turunkan urutan section"
                      className="p-1.5 bg-white border border-[#003D25]/15 rounded"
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
                      className="p-1.5 bg-white border border-[#003D25]/15 rounded"
                      title={sec.is_visible ? 'Sembunyikan' : 'Tampilkan'}
                    >
                      {sec.is_visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteSection(sec)}
                      aria-label="Hapus section"
                      className="p-1.5 bg-white border border-red-200 text-red-700 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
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
                    className="px-3 py-1.5 text-xs bg-white border border-[#003D25]/20 rounded-lg"
                  />
                  <input
                    value={sec.subtitle}
                    onChange={(e) =>
                      setSections((prev) =>
                        prev.map((s) => (s.id === sec.id ? { ...s, subtitle: e.target.value } : s))
                      )
                    }
                    className="px-3 py-1.5 text-xs bg-white border border-[#003D25]/20 rounded-lg"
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
                    className="w-full px-3 py-1.5 text-xs bg-white border border-[#003D25]/20 rounded-lg"
                  />
                )}

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => void handleSaveDraft(sec)}
                    className="px-3 py-1.5 text-xs font-semibold border border-[#003D25]/20 bg-white rounded-lg"
                  >
                    Simpan Draft
                  </button>
                  <button
                    type="button"
                    onClick={() => void handlePublishSection(sec.id)}
                    className="px-3 py-1.5 text-xs font-semibold bg-[#008D43] text-white rounded-lg"
                  >
                    Publish ke Publik
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Add New Section Form */}
          <form onSubmit={handleAddSection} className="pt-4 border-t border-[#003D25]/10 space-y-3">
            <p className="text-xs font-bold text-[#003D25]">+ Tambah Section Konten Baru (Rich Text)</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                value={newSectionTitle}
                onChange={(e) => setNewSectionTitle(e.target.value)}
                placeholder="Judul Section"
                className="px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg"
              />
              <input
                value={newSectionSubtitle}
                onChange={(e) => setNewSectionSubtitle(e.target.value)}
                placeholder="Subjudul (opsional)"
                className="px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg"
              />
            </div>
            <textarea
              rows={2}
              value={newSectionBody}
              onChange={(e) => setNewSectionBody(e.target.value)}
              placeholder="Isi teks section (custom JavaScript otomatis diblokir demi keamanan)"
              className="w-full px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg"
            />
            <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#003D25] text-white rounded-lg inline-flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" /> Tambah Section (Draft)
            </button>
          </form>
        </div>

        {/* Revision History & Restore */}
        <div className="bg-white border border-[#003D25]/12 rounded-xl p-5">
          <h3 className="text-sm font-bold text-[#003D25] inline-flex items-center gap-1.5 mb-3">
            <History className="w-4 h-4 text-[#008D43]" />
            <span>Riwayat Revisi Konten & Pemulihan</span>
          </h3>
          {revisions.length === 0 ? (
            <p className="text-xs text-[#17251D]/60">
              Riwayat revisi otomatis tercipta setiap kali Anda memublikasikan perubahan section.
            </p>
          ) : (
            <div className="divide-y divide-[#003D25]/8 text-xs">
              {revisions.map((rev) => (
                <div key={rev.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[#17251D]">{rev.change_summary}</p>
                    <p className="text-[#17251D]/55 font-mono-data">
                      {rev.actor_email} · {new Date(rev.created_at).toLocaleString('id-ID')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleRestoreRevision(rev.id)}
                    className="px-3 py-1.5 text-xs font-semibold border border-[#003D25]/20 rounded-lg hover:bg-[#F5F8F5] inline-flex items-center gap-1 shrink-0"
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
  const [serviceHours, setServiceHours] = useState('Senin–Jumat, jam layanan operasional sekolah');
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
        <h2 className="font-display text-2xl font-extrabold text-[#003D25]">
          Dynamic Multi-Campus Contact Center
        </h2>
        <p className="text-xs text-[#17251D]/65 mt-0.5">
          Seluruh nomor kontak WhatsApp publik, kartu biaya, dan Smart Floating WhatsApp membaca langsung dari daftar ini.
        </p>
      </div>

      {feedback && <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900">{feedback}</div>}
      {error && <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">{error}</div>}

      <form
        onSubmit={handleAddContact}
        className="bg-white border border-[#003D25]/12 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
      >
        <div>
          <label className="block text-xs font-semibold text-[#003D25] mb-1">Kampus *</label>
          <select
            disabled={Boolean(selectedCampusId)}
            value={campusId}
            onChange={(e) => setCampusId(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg bg-white disabled:bg-[#F5F8F5]"
          >
            {campuses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.short_name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#003D25] mb-1">Label Petugas *</label>
          <input
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Misal: Admin 3"
            className="w-full px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#003D25] mb-1">Nomor WhatsApp *</label>
          <input
            required
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            placeholder="08xx-xxxx-xxxx"
            className="w-full px-3 py-2 text-xs font-mono-data border border-[#003D25]/20 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#003D25] mb-1">Jabatan / Layanan</label>
          <input
            value={position}
            onChange={(e) => setPosition(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2 text-xs font-semibold bg-[#008D43] text-white rounded-lg hover:bg-[#007336] inline-flex items-center justify-center gap-1.5"
        >
          <Phone className="w-3.5 h-3.5" /> Tambah Kontak
        </button>
      </form>

      <div className="bg-white border border-[#003D25]/12 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#003D25]/10 bg-[#F5F8F5] text-[#003D25]">
              <th className="py-3 px-4 font-semibold">Kampus</th>
              <th className="py-3 px-4 font-semibold">Petugas</th>
              <th className="py-3 px-4 font-semibold">Nomor & WA</th>
              <th className="py-3 px-4 font-semibold">Status</th>
              <th className="py-3 px-4 font-semibold text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#003D25]/8">
            {contacts.map((ct) => (
              <tr key={ct.id}>
                <td className="py-3 px-4 font-medium">
                  {campuses.find((c) => c.id === ct.campus_id)?.short_name || ct.campus_id}
                </td>
                <td className="py-3 px-4">
                  <p className="font-bold text-[#17251D]">{ct.display_name}</p>
                  <p className="text-[#17251D]/60">{ct.position}</p>
                </td>
                <td className="py-3 px-4 font-mono-data text-[#003D25]">
                  {ct.phone_number} (wa.me/{ct.whatsapp_number})
                </td>
                <td className="py-3 px-4">
                  <span className={ct.is_active ? 'text-[#008D43] font-bold' : 'text-[#17251D]/45'}>
                    {ct.is_active ? 'Aktif' : 'Nonaktif'}
                  </span>
                </td>
                <td className="py-3 px-4 text-right space-x-3">
                  <button
                    type="button"
                    onClick={() => void handleToggleActive(ct)}
                    className="text-[#008D43] hover:underline font-semibold"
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
      setFeedback('Postingan sosial berhasil ditambahkan ke Galeri & Cerita Sekolah.');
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
        <h2 className="font-display text-2xl font-extrabold text-[#003D25]">
          Smart Social Media Center & Post Manager
        </h2>
        <p className="text-xs text-[#17251D]/65 mt-0.5">
          Kelola 5 akun resmi SQPS, verifikasi kepemilikan kampus, dan tambahkan tautan postingan resmi (validasi domain HTTPS).
        </p>
      </div>

      {feedback && <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900">{feedback}</div>}
      {error && <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">{error}</div>}

      <div className="p-4 bg-[#F5F8F5] border border-[#003D25]/12 rounded-xl text-xs text-[#17251D]/75 flex items-center justify-between gap-4">
        <div>
          <p className="font-bold text-[#003D25]">Status Sinkronisasi Otomatis Meta Graph API</p>
          <p className="mt-0.5">
            Mode manajemen manual aktif. Tidak ada postingan palsu yang di-generate; hanya tautan resmi yang diinput admin yang tampil di publik.
          </p>
        </div>
        <span className="font-mono-data text-[#003D25] font-semibold shrink-0">manual_mode</span>
      </div>

      <div className="bg-white border border-[#003D25]/12 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#003D25]/10 bg-[#F5F8F5] text-[#003D25]">
              <th className="py-3 px-4 font-semibold">Platform & Handle</th>
              <th className="py-3 px-4 font-semibold">URL Resmi</th>
              <th className="py-3 px-4 font-semibold">Kepemilikan Kampus</th>
              <th className="py-3 px-4 font-semibold">Verifikasi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#003D25]/8">
            {accounts.map((acc) => (
              <tr key={acc.id}>
                <td className="py-3 px-4">
                  <p className="font-bold text-[#17251D]">{acc.handle}</p>
                  <p className="capitalize text-[#17251D]/55">{acc.platform}</p>
                </td>
                <td className="py-3 px-4 font-mono-data text-[#008D43]">
                  <a href={acc.profile_url} target="_blank" rel="noopener noreferrer" className="hover:underline">
                    {acc.profile_url}
                  </a>
                </td>
                <td className="py-3 px-4">
                  {session.is_super_admin ? (
                    <select
                      value={acc.campus_id || ''}
                      onChange={(e) => void handleAssignAccountCampus(acc.id, e.target.value)}
                      className="px-2 py-1 border border-[#003D25]/20 rounded bg-white text-xs"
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

      <form onSubmit={handleAddPost} className="bg-white border border-[#003D25]/12 rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-bold text-[#003D25] inline-flex items-center gap-1.5">
          <Share2 className="w-4 h-4 text-[#008D43]" />
          <span>Tambah Postingan ke “Galeri & Cerita Sekolah”</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select
            value={postPlatform}
            onChange={(e) => setPostPlatform(e.target.value as typeof postPlatform)}
            className="px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg bg-white"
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
            className="px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg bg-white disabled:bg-[#F5F8F5]"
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
            className="px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg bg-white"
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
            className="px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg"
          />
          <input
            required
            value={postTitle}
            onChange={(e) => setPostTitle(e.target.value)}
            placeholder="Judul Cerita / Kegiatan"
            className="px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg"
          />
        </div>
        <textarea
          rows={2}
          value={postDesc}
          onChange={(e) => setPostDesc(e.target.value)}
          placeholder="Deskripsi singkat kegiatan"
          className="w-full px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg"
        />
        <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#008D43] text-white rounded-lg hover:bg-[#007336]">
          Simpan Postingan Sosial
        </button>
      </form>

      <div className="bg-white border border-[#003D25]/12 rounded-xl divide-y divide-[#003D25]/8 text-xs">
        {posts.map((p) => (
          <div key={p.id} className="p-4 flex items-center justify-between gap-4">
            <div>
              <p className="font-bold text-[#17251D]">{p.title}</p>
              <p className="text-[#17251D]/60 mt-0.5">
                {p.platform} · {campuses.find((c) => c.id === p.campus_id)?.short_name || 'Pusat'} ·{' '}
                <span className="capitalize">{p.publication_status}</span>
              </p>
            </div>
            <a href={p.post_url} target="_blank" rel="noopener noreferrer" className="text-[#008D43] font-semibold hover:underline shrink-0">
              Buka URL →
            </a>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// 04. SMART MEDIA CENTER (DRAG-AND-DROP + AUTO COMPRESSION + SIGNED UPLOAD)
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
  const [altText, setAltText] = useState('');
  const [category, setCategory] = useState('Dokumentasi Kampus');
  const [pubStatus, setPubStatus] = useState<'draft' | 'published'>('draft');
  const [childConsent, setChildConsent] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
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
      setError('Silakan pilih atau seret berkas foto/PDF terlebih dahulu.');
      return;
    }
    setUploading(true);
    setError(null);
    setFeedback(null);

    try {
      const { uploadFile, previewDataUrl, compressedNote } = await compressImageIfNeeded(file);

      const res = await apiRequest<{
        asset: MediaAsset;
        signed_upload_url?: string | null;
        public_url?: string | null;
      }>('/api/admin/media/signed-upload', {
        method: 'POST',
        body: JSON.stringify({
          campus_id: selectedCampusId,
          title: title || uploadFile.name,
          alt_text: altText || title || uploadFile.name,
          category,
          file_name: uploadFile.name,
          mime_type: uploadFile.type || 'image/jpeg',
          file_size_bytes: uploadFile.size,
          publication_status: pubStatus,
          child_consent_verified: childConsent,
          preview_data_url: previewDataUrl,
        }),
      });

      // If Supabase returned a signed upload URL, PUT the binary file directly to Supabase Storage
      if (res.signed_upload_url) {
        const putRes = await fetch(res.signed_upload_url, {
          method: 'PUT',
          headers: { 'Content-Type': uploadFile.type || 'application/octet-stream' },
          body: uploadFile,
        });
        if (!putRes.ok) {
          throw new Error(`Metadata tercatat, namun upload biner ke Storage gagal (HTTP ${putRes.status}).`);
        }
      }

      setFeedback(
        `Media "${res.asset.title}" disimpan ke bucket ${res.asset.storage_bucket} (${res.asset.publication_status})${
          compressedNote ? ` · ${compressedNote}` : ''
        }.`
      );
      setTitle('');
      setAltText('');
      setFile(null);
      await loadAssets();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunggah media.');
    } finally {
      setUploading(false);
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
        <h2 className="font-display text-2xl font-extrabold text-[#003D25]">
          Smart Media Center (Supabase Storage & Kompresi Otomatis)
        </h2>
        <p className="text-xs text-[#17251D]/65 mt-0.5">
          Gambar berukuran besar otomatis dikompresi sebelum unggah. Media Draft atau tanpa verifikasi izin publikasi masuk ke bucket privat <span className="font-mono-data">sqps-private-media</span>.
        </p>
      </div>

      {feedback && <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900">{feedback}</div>}
      {error && <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">{error}</div>}

      <form onSubmit={handleUpload} className="bg-white border border-[#003D25]/12 rounded-xl p-5 space-y-4">
        <h3 className="text-sm font-bold text-[#003D25] inline-flex items-center gap-1.5">
          <Upload className="w-4 h-4 text-[#008D43]" />
          <span>Unggah Logo Resmi / Foto Kampus / Brosur PDF</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Judul Aset Media"
            className="px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg"
          />
          <input
            value={altText}
            onChange={(e) => setAltText(e.target.value)}
            placeholder="Alt Text SEO (Opsional)"
            className="px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg"
          />
          <input
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="Kategori / Album"
            className="px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg"
          />
          <select
            value={pubStatus}
            onChange={(e) => setPubStatus(e.target.value as 'draft' | 'published')}
            className="px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg bg-white"
          >
            <option value="draft">Draft (Private Bucket)</option>
            <option value="published">Published (Public Bucket jika izin lengkap)</option>
          </select>
        </div>

        {/* Drag & Drop Zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const dropped = e.dataTransfer.files?.[0];
            if (dropped) setFile(dropped);
          }}
          className={`p-6 rounded-xl border-2 border-dashed text-center transition-colors ${
            dragging ? 'border-[#008D43] bg-[#F5F8F5]' : 'border-[#003D25]/20 bg-[#F5F8F5]/40'
          }`}
        >
          <p className="text-xs font-semibold text-[#003D25]">
            {file
              ? `Berkas dipilih: ${file.name} (${(file.size / 1024).toFixed(0)} KB)`
              : 'Seret & lepas foto/PDF di sini, atau pilih berkas dari perangkat Anda'}
          </p>
          <p className="text-[11px] text-[#17251D]/60 mt-1">
            Mendukung JPG, PNG, WebP (kompresi otomatis &gt; 750KB), PDF, dan MP4.
          </p>
          <input
            type="file"
            accept=".jpg,.jpeg,.png,.webp,.pdf,.mp4"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="mt-3 text-xs text-[#17251D]/75"
          />
        </div>

        <label className="flex items-center gap-2 text-xs text-[#17251D]/80 cursor-pointer">
          <input
            type="checkbox"
            checked={childConsent}
            onChange={(e) => setChildConsent(e.target.checked)}
            className="accent-[#008D43]"
          />
          <span>Dokumentasi telah memperoleh izin publikasi yang sesuai (wajib sebelum dipublikasikan ke bucket publik).</span>
        </label>

        <button
          type="submit"
          disabled={uploading}
          className="px-4 py-2 text-xs font-semibold bg-[#008D43] text-white rounded-lg hover:bg-[#007336] disabled:opacity-50"
        >
          {uploading ? 'Mengunggah Media...' : 'Unggah via Direct Signed Upload'}
        </button>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {assets.map((m) => (
          <div key={m.id} className="bg-white border border-[#003D25]/12 rounded-xl overflow-hidden flex flex-col">
            <div className="aspect-[16/10] bg-[#F5F8F5] flex items-center justify-center overflow-hidden p-2">
              {m.preview_url ? (
                <img
                  src={m.preview_url}
                  alt={m.alt_text}
                  className={m.media_type === 'logo' ? 'max-h-full max-w-full object-contain' : 'w-full h-full object-cover rounded'}
                />
              ) : (
                <ImageIcon className="w-7 h-7 text-[#17251D]/35" />
              )}
            </div>
            <div className="p-4 text-xs space-y-1.5 flex-1">
              <p className="font-bold text-[#17251D] truncate">{m.title}</p>
              <p className="font-mono-data text-[11px] text-[#008D43]">{m.storage_bucket}</p>
              <p className="text-[#17251D]/60">
                {m.category} · {campuses.find((c) => c.id === m.campus_id)?.short_name || 'Pusat'} · {m.publication_status}
              </p>
              {m.storage_bucket === 'sqps-private-media' && (
                <button
                  type="button"
                  onClick={() => void handleRequestSignedUrl(m.id)}
                  className="mt-2 text-[#003D25] hover:underline inline-flex items-center gap-1 font-semibold"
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
// 05. NEWS, DIGITAL BROCHURES & 18 CURRICULUM PROGRAMS MANAGER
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
  const [brochures, setBrochures] = useState<BrochureItem[]>([]);
  const [programs, setPrograms] = useState<ProgramItem[]>([]);

  // Article form
  const [title, setTitle] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [content, setContent] = useState('');
  const [pubStatus, setPubStatus] = useState<'draft' | 'published'>('published');

  // Brochure form
  const [brochureCampusId, setBrochureCampusId] = useState(selectedCampusId || campuses[0]?.id || '');
  const [brochureYear, setBrochureYear] = useState<string>(OFFICIAL_BROCHURE_SPMB_2027.academicYear);
  const [brochureTitle, setBrochureTitle] = useState('');
  const [brochureDesc, setBrochureDesc] = useState('');
  const [brochureFileUrl, setBrochureFileUrl] = useState<string>(OFFICIAL_ASSETS.spmbBrochure2027);
  const [brochurePubStatus, setBrochurePubStatus] = useState<'draft' | 'published'>('published');

  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    const qs = selectedCampusId ? `?campus_id=${encodeURIComponent(selectedCampusId)}` : '';
    const [aRes, bRes, pRes] = await Promise.all([
      apiRequest<{ articles: ArticleItem[] }>(`/api/admin/articles${qs}`),
      apiRequest<{ brochures: BrochureItem[] }>(`/api/admin/brochures${qs}`),
      apiRequest<{ programs: ProgramItem[] }>('/api/admin/programs'),
    ]);
    setArticles(aRes.articles);
    setBrochures(bRes.brochures);
    setPrograms(pRes.programs);
  };

  useEffect(() => {
    if (selectedCampusId) setBrochureCampusId(selectedCampusId);
    void loadData();
  }, [selectedCampusId]);

  const handleCreateArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan artikel.');
    }
  };

  const handleCreateBrochure = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/api/admin/brochures', {
        method: 'POST',
        body: JSON.stringify({
          campus_id: brochureCampusId,
          academic_year_label: brochureYear,
          title: brochureTitle,
          description: brochureDesc,
          file_url: brochureFileUrl.trim() || null,
          cover_image_url: brochureFileUrl.trim() || null,
          publication_status: brochurePubStatus,
        }),
      });
      setBrochureTitle('');
      setBrochureDesc('');
      setFeedback('Brosur digital SPMB berhasil ditambahkan.');
      await loadData();
      await onMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah brosur digital.');
    }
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
        <h2 className="font-display text-2xl font-extrabold text-[#003D25]">
          Berita Sekolah, Brosur Digital SPMB & 18 Kategori Kurikulum
        </h2>
        <p className="text-xs text-[#17251D]/65 mt-0.5">
          Publikasikan berita kegiatan, kelola brosur resmi SPMB per kampus, dan atur status program pendidikan.
        </p>
      </div>

      {feedback && <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900">{feedback}</div>}
      {error && <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">{error}</div>}

      {/* Digital Brochure Center */}
      <div className="bg-white border border-[#003D25]/12 rounded-xl p-5 space-y-4">
        <h3 className="text-sm font-bold text-[#003D25] inline-flex items-center gap-1.5">
          <BookOpen className="w-4 h-4 text-[#008D43]" />
          <span>Brosur Digital SPMB Multi-Kampus</span>
        </h3>

        <form onSubmit={handleCreateBrochure} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <select
            disabled={Boolean(selectedCampusId)}
            value={brochureCampusId}
            onChange={(e) => setBrochureCampusId(e.target.value)}
            className="px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg bg-white disabled:bg-[#F5F8F5]"
          >
            {campuses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.short_name}
              </option>
            ))}
          </select>
          <input
            required
            value={brochureYear}
            onChange={(e) => setBrochureYear(e.target.value)}
            placeholder="TA 2027/2028"
            className="px-3 py-2 text-xs font-mono-data border border-[#003D25]/20 rounded-lg"
          />
          <input
            required
            value={brochureTitle}
            onChange={(e) => setBrochureTitle(e.target.value)}
            placeholder="Judul Brosur (mis: Brosur SPMB TK-SD)"
            className="sm:col-span-2 px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg"
          />
          <input
            value={brochureFileUrl}
            onChange={(e) => setBrochureFileUrl(e.target.value)}
            placeholder="URL Gambar / PDF Brosur"
            className="sm:col-span-2 px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg"
          />
          <select
            value={brochurePubStatus}
            onChange={(e) => setBrochurePubStatus(e.target.value as 'draft' | 'published')}
            className="px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg bg-white"
          >
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
          <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#008D43] text-white rounded-lg hover:bg-[#007336]">
            + Tambah Brosur
          </button>
          <input
            value={brochureDesc}
            onChange={(e) => setBrochureDesc(e.target.value)}
            placeholder="Deskripsi singkat isi brosur (opsional)"
            className="sm:col-span-4 px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg"
          />
        </form>

        <div className="divide-y divide-[#003D25]/8 text-xs">
          {brochures.map((b) => (
            <div key={b.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-bold text-[#17251D]">{b.title}</p>
                <p className="text-[#17251D]/60">
                  {campuses.find((c) => c.id === b.campus_id)?.short_name || 'Kampus'} · TA {b.academic_year_label} ·{' '}
                  <span className="capitalize font-semibold">{b.publication_status}</span>
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={async () => {
                    await apiRequest(`/api/admin/brochures/${b.id}`, {
                      method: 'PATCH',
                      body: JSON.stringify({
                        publication_status: b.publication_status === 'published' ? 'draft' : 'published',
                      }),
                    });
                    await loadData();
                    await onMutated();
                  }}
                  className="text-[#008D43] font-semibold hover:underline"
                >
                  {b.publication_status === 'published' ? 'Jadikan Draft' : 'Publish'}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await apiRequest(`/api/admin/brochures/${b.id}`, { method: 'DELETE' });
                    setFeedback(`Brosur "${b.title}" dihapus.`);
                    await loadData();
                    await onMutated();
                  }}
                  aria-label={`Hapus brosur ${b.title}`}
                  className="text-red-700 hover:underline"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Articles */}
      <form onSubmit={handleCreateArticle} className="bg-white border border-[#003D25]/12 rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-bold text-[#003D25] inline-flex items-center gap-1.5">
          <FileText className="w-4 h-4 text-[#008D43]" />
          <span>Tulis Berita / Artikel Baru</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Judul Berita"
            className="sm:col-span-2 px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg"
          />
          <select
            value={pubStatus}
            onChange={(e) => setPubStatus(e.target.value as 'draft' | 'published')}
            className="px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg bg-white"
          >
            <option value="published">Langsung Publish</option>
            <option value="draft">Simpan Draft</option>
          </select>
        </div>
        <input
          value={excerpt}
          onChange={(e) => setExcerpt(e.target.value)}
          placeholder="Ringkasan singkat (excerpt & meta description SEO)"
          className="w-full px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg"
        />
        <textarea
          required
          rows={3}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Isi artikel pendidikan atau berita kegiatan..."
          className="w-full px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg"
        />
        <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#008D43] text-white rounded-lg hover:bg-[#007336]">
          Simpan Berita
        </button>
      </form>

      <div className="bg-white border border-[#003D25]/12 rounded-xl divide-y divide-[#003D25]/8 text-xs">
        {articles.map((art) => (
          <div key={art.id} className="p-4 flex items-center justify-between gap-4">
            <div>
              <p className="font-bold text-[#17251D]">{art.title}</p>
              <p className="text-[#17251D]/60">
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
              className="text-[#008D43] hover:underline font-semibold shrink-0"
            >
              {art.publication_status === 'published' ? 'Jadikan Draft' : 'Publish'}
            </button>
          </div>
        ))}
      </div>

      {/* 18 Curriculum Categories */}
      <div className="bg-white border border-[#003D25]/12 rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-bold text-[#003D25]">18 Kategori Program Pendidikan SQPS</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {programs.map((prog) => (
            <div key={prog.id} className="p-3.5 bg-[#F5F8F5] border border-[#003D25]/10 rounded-lg flex items-start justify-between gap-3 text-xs">
              <div>
                <p className="font-mono-data text-[11px] font-semibold text-[#C4A353]">{prog.category_code}</p>
                <p className="font-bold text-[#17251D] mt-0.5">{prog.title}</p>
                <p className="text-[#17251D]/60 mt-0.5 capitalize">{prog.publication_status}</p>
              </div>
              <button
                type="button"
                onClick={() => void handleToggleProgram(prog)}
                className="text-[11px] font-semibold text-[#008D43] hover:underline shrink-0"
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
// 06. SPMB ADMIN CENTER (STRICTLY SCOPED + CSV EXPORT)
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
      setError(err instanceof Error ? err.message : 'Akses data SPMB ditolak.');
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
    setFeedback('Status pendaftar SPMB diperbarui dan tercatat dalam riwayat & audit log.');
    await loadApps();
  };

  const handleExportCsv = async () => {
    const qs = selectedCampusId ? `?campus_id=${encodeURIComponent(selectedCampusId)}` : '';
    const res = await fetch(`/api/admin/ppdb/export${qs}`, {
      headers: buildAuthHeaders(),
    });
    if (!res.ok) {
      setError('Gagal mengekspor data SPMB (otorisasi ditolak).');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sqps-spmb-export.csv';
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
      <div className="p-6 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800 space-y-2">
        <p className="font-semibold">Akses Data Privat SPMB Dibatasi (HTTP 403)</p>
        <p className="text-xs">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-[#003D25]">
            SPMB Multi-Kampus Center (TA 2027/2028)
          </h2>
          <p className="text-xs text-[#17251D]/65 mt-0.5">
            Data pendaftar Sistem Penerimaan Murid Baru dan ekspor CSV terisolasi ketat sesuai penugasan kampus Anda.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleExportCsv()}
          className="px-4 py-2 text-xs font-semibold bg-[#008D43] text-white rounded-lg hover:bg-[#007336] inline-flex items-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5" /> Ekspor CSV Terotorisasi
        </button>
      </div>

      {feedback && <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900">{feedback}</div>}

      <div className="flex flex-wrap gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama calon siswa atau nomor pendaftaran..."
          className="flex-1 min-w-[220px] px-3.5 py-2 text-xs bg-white border border-[#003D25]/20 rounded-lg"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-xs bg-white border border-[#003D25]/20 rounded-lg"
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

      <div className="bg-white border border-[#003D25]/12 rounded-xl overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#17251D]/65">
            Belum ada pendaftar SPMB pada lingkup kampus ini. Formulir pendaftaran publik tersedia di{' '}
            <a href="/spmb" className="text-[#008D43] font-semibold underline">/spmb</a>.
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#003D25]/10 bg-[#F5F8F5] text-[#003D25]">
                <th className="py-3 px-4 font-semibold">No. Pendaftaran</th>
                <th className="py-3 px-4 font-semibold">Calon Siswa</th>
                <th className="py-3 px-4 font-semibold">Kampus</th>
                <th className="py-3 px-4 font-semibold">Orang Tua / WA</th>
                <th className="py-3 px-4 font-semibold">Status Seleksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#003D25]/8">
              {filtered.map((app) => (
                <tr key={app.id}>
                  <td className="py-3 px-4 font-mono-data font-semibold text-[#003D25]">{app.registration_number}</td>
                  <td className="py-3 px-4">
                    <p className="font-bold text-[#17251D]">{app.student_full_name}</p>
                    <p className="text-[#17251D]/55">{app.wave_label}</p>
                  </td>
                  <td className="py-3 px-4">
                    {campuses.find((c) => c.id === app.campus_id)?.short_name || app.campus_id}
                  </td>
                  <td className="py-3 px-4">
                    <p>{app.parent_name}</p>
                    <p className="font-mono-data text-[#17251D]/60">{app.parent_phone}</p>
                  </td>
                  <td className="py-3 px-4">
                    <select
                      value={app.status}
                      onChange={(e) => void handleStatusChange(app.id, e.target.value as AdmissionStatus)}
                      className="px-2 py-1 border border-[#003D25]/20 rounded bg-white text-xs"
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
          <h2 className="font-display text-2xl font-extrabold text-[#003D25]">
            Audit Aktivitas & Panduan Backup Supabase
          </h2>
          <p className="text-xs text-[#17251D]/65 mt-0.5">
            Mencatat identitas pelaku asli (termasuk saat Super Admin mengedit kampus) tanpa menyimpan password atau secret.
          </p>
        </div>
        {session.is_super_admin && (
          <button
            type="button"
            onClick={() => void handleExportConfig()}
            className="px-4 py-2 text-xs font-semibold bg-[#008D43] text-white rounded-lg hover:bg-[#007336] inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Ekspor Konfigurasi JSON
          </button>
        )}
      </div>

      <div className="bg-[#F5F8F5] border border-[#003D25]/12 rounded-xl p-5 text-xs text-[#17251D]/80 space-y-2">
        <p className="font-bold text-[#003D25]">Kebijakan Backup & Restore Database Produksi</p>
        <p>
          Backup penuh database PostgreSQL dan Point-in-Time Recovery (PITR) dikelola langsung melalui Dashboard Supabase sesuai paket layanan yang aktif, atau melalui utilitas resmi <span className="font-mono-data">pg_dump</span>. Aplikasi ini tidak menyediakan tombol backup palsu; ekspor di atas hanya mengekspor konfigurasi publik & struktur non-rahasia.
        </p>
      </div>

      {error ? (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">{error}</div>
      ) : (
        <div className="bg-white border border-[#003D25]/12 rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#003D25]/10 bg-[#F5F8F5] text-[#003D25]">
                <th className="py-3 px-4 font-semibold">Waktu</th>
                <th className="py-3 px-4 font-semibold">Pelaku & Role</th>
                <th className="py-3 px-4 font-semibold">Lingkup</th>
                <th className="py-3 px-4 font-semibold">Aksi & Ringkasan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#003D25]/8">
              {logs.map((log) => (
                <tr key={log.id}>
                  <td className="py-3 px-4 font-mono-data whitespace-nowrap">
                    {new Date(log.created_at).toLocaleString('id-ID')}
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-semibold text-[#17251D]">{log.actor_email}</p>
                    <p className="font-mono-data text-[11px] text-[#008D43]">{log.actor_role}</p>
                  </td>
                  <td className="py-3 px-4">
                    {log.campus_id
                      ? campuses.find((c) => c.id === log.campus_id)?.short_name || log.campus_id
                      : 'Global'}
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-mono-data text-[11px] font-bold text-[#003D25]">{log.action}</p>
                    <p className="text-[#17251D]/80 mt-0.5">{log.summary}</p>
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
