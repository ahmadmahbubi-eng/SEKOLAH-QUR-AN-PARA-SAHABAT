import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Check,
  Download,
  ExternalLink,
  FileText,
  MapPin,
  MessageCircle,
  Phone,
  Share2,
} from 'lucide-react';
import { useSqps } from '../context/SqpsContext';
import { usePageSeo } from '../lib/seo';
import { buildWhatsappUrl, formatOperationalStatus, sanitizeHtmlForRender } from '../lib/api';
import { OFFICIAL_ASSETS, OFFICIAL_BROCHURE_SPMB_2027 } from '../lib/officialBranding';
import { PublicLayout } from '../components/public/PublicLayout';
import { MediaFrame } from '../components/public/MediaFrame';
import { OurSchoolStoriesSection } from '../components/public/OurSchoolStoriesSection';

export function CampusesDirectoryPage() {
  const { data } = useSqps();
  usePageSeo({
    title: 'Jaringan Kampus — Sekolah Qur’an Para Sahabat (SQPS)',
    description: 'Daftar kampus resmi SQPS: Pelayangan (TK & SD), Kampung Baru (TK–SMA), dan Muara Bulian (TK–SMA).',
  });

  const campuses = data?.campuses || [];
  const units = data?.units || [];
  const contacts = data?.contacts || [];

  return (
    <PublicLayout>
      <section className="py-12 lg:py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl pb-8 border-b border-[#003D25]/10">
            <p className="text-xs font-bold text-[#008D43]">Jaringan Multi-Kampus</p>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#003D25] mt-1">
              Kampus Resmi Sekolah Qur’an Para Sahabat
            </h1>
            <p className="text-sm text-[#17251D]/75 mt-2 leading-relaxed">
              Setiap kampus memiliki halaman resmi, rincian biaya independen, jenjang pendidikan, dan admin layanan yang terhubung dalam satu ekosistem SQPS.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 lg:grid-cols-3 gap-6">
            {campuses.map((campus) => {
              const campusUnits = units.filter((u) => u.campus_id === campus.id);
              const campusContacts = contacts.filter((c) => c.campus_id === campus.id && c.is_active);
              return (
                <article
                  key={campus.id}
                  className="bg-[#F5F8F5] border border-[#003D25]/12 rounded-xl overflow-hidden flex flex-col justify-between"
                >
                  <div className="p-6 space-y-3">
                    <div className="flex items-center justify-between text-xs text-[#17251D]/65">
                      <span className="font-mono-data font-bold text-[#008D43]">{campus.code}</span>
                      <span>{formatOperationalStatus(campus.operational_status)}</span>
                    </div>
                    <h2 className="font-display text-xl font-bold text-[#003D25]">{campus.short_name}</h2>
                    <p className="text-xs text-[#17251D]/75 flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#008D43] shrink-0 mt-0.5" />
                      <span>{campus.address || campus.location_label}</span>
                    </p>
                    <p className="text-xs sm:text-sm text-[#17251D]/75 leading-relaxed">{campus.description}</p>
                    <div className="pt-2 flex flex-wrap gap-2">
                      {campusUnits.map((u) => (
                        <Link
                          key={u.id}
                          to={`/kampus/${campus.slug}/${u.slug}`}
                          className="px-3 py-1 text-xs font-bold bg-white border border-[#003D25]/15 rounded-lg hover:border-[#008D43] text-[#003D25]"
                        >
                          {u.level_code}
                        </Link>
                      ))}
                    </div>
                  </div>
                  <div className="px-6 py-4 bg-white border-t border-[#003D25]/10 flex items-center justify-between gap-3">
                    <Link
                      to={`/kampus/${campus.slug}`}
                      className="text-xs sm:text-sm font-bold text-[#008D43] hover:underline inline-flex items-center gap-1"
                    >
                      <span>Buka Halaman Kampus</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                    <span className="text-xs text-[#17251D]/60">{campusContacts.length} Admin</span>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

export function AboutPage() {
  const { data } = useSqps();
  const org = data?.organization;
  usePageSeo({
    title: 'Tentang Kami — Sekolah Qur’an Para Sahabat (SQPS)',
    description: org?.description || 'Mengenal visi, motto, komitmen pendidikan, dan jaringan kampus Sekolah Qur’an Para Sahabat.',
  });

  return (
    <PublicLayout>
      <section className="py-12 lg:py-16 bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="space-y-3 pb-7 border-b border-[#003D25]/12">
            <img
              src={org?.logo_url || OFFICIAL_ASSETS.mainLogo}
              alt="Logo Resmi Sekolah Qur'an Para Sahabat"
              referrerPolicy="no-referrer"
              className="h-16 sm:h-20 w-auto max-w-[280px] object-contain"
            />
            <p className="text-xs font-bold text-[#008D43]">Tentang SQPS · TK, SD, SMP & SMA Non Asrama</p>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#003D25]">
              {org?.official_name || "Sekolah Qur'an Para Sahabat"}
            </h1>
            <p className="text-lg sm:text-xl font-bold text-[#008D43]">
              “{org?.motto || 'Mencintai Allah dan Rasul Sekokoh Para Sahabat'}”
            </p>
          </div>

          <div className="space-y-4 text-sm sm:text-base text-[#17251D]/85 leading-relaxed">
            <p>{org?.description}</p>
            <p className="font-bold text-[#003D25]">
              {org?.tagline || 'Tumbuh dengan Adab, Cerdas dengan Ilmu, Mulia dengan Al-Qur’an.'} ·{' '}
              <span className="text-[#008D43]">{OFFICIAL_BROCHURE_SPMB_2027.qualitySlogan}</span>
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#003D25]/12">
            {OFFICIAL_BROCHURE_SPMB_2027.educationCommitments.map((item) => (
              <div key={item.num} className="bg-[#F5F8F5] border border-[#003D25]/10 rounded-xl p-5 flex items-start gap-3">
                <span className="font-mono-data text-xs font-bold text-[#C4A353] mt-0.5">{item.num}</span>
                <div>
                  <p className="text-sm font-bold text-[#003D25]">{item.title}</p>
                  <p className="text-xs text-[#17251D]/75 mt-1 leading-relaxed">{item.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

export function ProgramsPage() {
  const { data } = useSqps();
  usePageSeo({
    title: 'Program & Kurikulum — Sekolah Qur’an Para Sahabat (SQPS)',
    description: 'Program unggulan TK (13 program), SD (14 program), target tahfizh berjenjang TK hingga SMA, dan pilar kurikulum SQPS.',
  });

  const programs = data?.programs || [];

  return (
    <PublicLayout>
      <section className="py-12 lg:py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="max-w-3xl pb-7 border-b border-[#003D25]/10">
            <p className="text-xs font-bold text-[#008D43]">Kurikulum & Program Pendidikan</p>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#003D25] mt-1">
              Program Pendidikan Terpadu SQPS
            </h1>
            <p className="text-sm text-[#17251D]/75 mt-2 leading-relaxed">
              Menggabungkan tahsin & tahfizh terukur, pembiasaan adab dan akhlak, bahasa Arab aktif, akademik dasar, kreativitas, dan teknologi secara bertahap.
            </p>
          </div>

          {/* Official TK & SD Programs */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-[#F5F8F5] border border-[#003D25]/12 rounded-xl p-6 space-y-4">
              <h2 className="font-display text-xl font-bold text-[#003D25]">
                Program Unggulan TK ({OFFICIAL_BROCHURE_SPMB_2027.tkPrograms.length} Program)
              </h2>
              <ul className="space-y-2 text-sm text-[#17251D]/85">
                {OFFICIAL_BROCHURE_SPMB_2027.tkPrograms.map((p) => (
                  <li key={p} className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-[#008D43] shrink-0 mt-0.5" />
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="bg-[#F5F8F5] border border-[#003D25]/12 rounded-xl p-6 space-y-4">
              <h2 className="font-display text-xl font-bold text-[#003D25]">
                Program Unggulan SD ({OFFICIAL_BROCHURE_SPMB_2027.sdPrograms.length} Program)
              </h2>
              <ul className="space-y-2 text-sm text-[#17251D]/85">
                {OFFICIAL_BROCHURE_SPMB_2027.sdPrograms.map((p) => (
                  <li key={p} className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-[#008D43] shrink-0 mt-0.5" />
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Dynamic DB Curriculum Pillars */}
          {programs.length > 0 && (
            <div className="space-y-4">
              <h2 className="font-display text-2xl font-bold text-[#003D25]">Pilar Kurikulum Jaringan SQPS</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {programs.map((prog) => (
                  <div
                    key={prog.id}
                    className="bg-white border border-[#003D25]/12 rounded-xl p-5 flex flex-col justify-between gap-2"
                  >
                    <div>
                      <p className="font-mono-data text-xs font-bold text-[#008D43]">{prog.category_code}</p>
                      <h3 className="font-display text-lg font-bold text-[#003D25] mt-1">{prog.title}</h3>
                      <p className="text-xs sm:text-sm text-[#17251D]/75 mt-2 leading-relaxed">{prog.summary}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </PublicLayout>
  );
}

export function GalleryPage() {
  const { data } = useSqps();
  const [searchParams] = useSearchParams();
  const campusSlug = searchParams.get('kampus');
  const scopedCampus = data?.campuses.find((c) => c.slug === campusSlug) || null;

  usePageSeo({
    title: 'Galeri & Our School, Our Stories — SQPS',
    description: 'Dokumentasi kegiatan, cerita sekolah, dan kanal media sosial resmi Sekolah Qur’an Para Sahabat.',
  });

  return (
    <PublicLayout activeCampus={scopedCampus}>
      <OurSchoolStoriesSection scopedCampus={scopedCampus} />
    </PublicLayout>
  );
}

export function NewsPage() {
  const { data } = useSqps();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedSlug = searchParams.get('artikel');
  const [campusFilter, setCampusFilter] = useState<string>('all');

  usePageSeo({
    title: 'Berita & Pengumuman — Sekolah Qur’an Para Sahabat (SQPS)',
    description: 'Kabar pendidikan, kegiatan kampus, dan pengumuman resmi jaringan Sekolah Qur’an Para Sahabat.',
  });

  const campuses = data?.campuses || [];
  const articles = data?.articles || [];

  const filtered = useMemo(
    () =>
      articles.filter((a) => {
        if (campusFilter === 'all') return true;
        if (campusFilter === 'central') return a.campus_id === null;
        return a.campus_id === campusFilter;
      }),
    [articles, campusFilter]
  );

  const selectedArticle = articles.find((a) => a.slug === selectedSlug) || null;

  return (
    <PublicLayout>
      <section className="py-12 lg:py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-7 border-b border-[#003D25]/10">
            <div>
              <p className="text-xs font-bold text-[#008D43]">Berita & Artikel Pendidikan</p>
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#003D25] mt-1">
                Kabar Sekolah Qur’an Para Sahabat
              </h1>
            </div>
            <div className="flex flex-wrap gap-1 p-1 bg-[#F5F8F5] border border-[#003D25]/12 rounded-lg">
              <button
                type="button"
                onClick={() => setCampusFilter('all')}
                className={`px-3 py-1.5 text-xs font-bold rounded-md ${
                  campusFilter === 'all' ? 'bg-[#003D25] text-white' : 'text-[#17251D]/75'
                }`}
              >
                Semua
              </button>
              <button
                type="button"
                onClick={() => setCampusFilter('central')}
                className={`px-3 py-1.5 text-xs font-bold rounded-md ${
                  campusFilter === 'central' ? 'bg-[#003D25] text-white' : 'text-[#17251D]/75'
                }`}
              >
                Pusat
              </button>
              {campuses.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCampusFilter(c.id)}
                  className={`px-3 py-1.5 text-xs font-bold rounded-md ${
                    campusFilter === c.id ? 'bg-[#003D25] text-white' : 'text-[#17251D]/75'
                  }`}
                >
                  {c.short_name.replace('SQPS ', '')}
                </button>
              ))}
            </div>
          </div>

          {selectedArticle ? (
            <article className="mt-8 max-w-3xl mx-auto bg-[#F5F8F5] border border-[#003D25]/12 rounded-xl overflow-hidden">
              <MediaFrame
                src={selectedArticle.featured_image_url}
                alt={selectedArticle.title}
                aspectClass="aspect-[16/9]"
              />
              <div className="p-6 sm:p-8 space-y-4">
                <button
                  type="button"
                  onClick={() => setSearchParams({})}
                  className="text-xs font-bold text-[#008D43] hover:underline"
                >
                  ← Kembali ke Daftar Berita
                </button>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#17251D]/60">
                  <span className="font-semibold text-[#008D43]">{selectedArticle.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedArticle.author_name}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {new Date(selectedArticle.published_at || selectedArticle.created_at).toLocaleDateString('id-ID', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })}
                  </span>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#003D25]">
                  {selectedArticle.title}
                </h2>
                <div
                  className="prose prose-sm sm:prose-base max-w-none text-[#17251D]/85 leading-relaxed space-y-4"
                  dangerouslySetInnerHTML={{ __html: sanitizeHtmlForRender(selectedArticle.content_html) }}
                />
              </div>
            </article>
          ) : (
            <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filtered.map((art) => (
                <article
                  key={art.id}
                  className="bg-[#F5F8F5] border border-[#003D25]/12 rounded-xl overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <MediaFrame
                      src={art.featured_image_url}
                      alt={art.title}
                      aspectClass="aspect-[16/10]"
                    />
                    <div className="p-5">
                      <div className="flex items-center gap-2 text-xs text-[#17251D]/60">
                        <span className="font-semibold text-[#008D43]">{art.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{campuses.find((c) => c.id === art.campus_id)?.short_name || 'SQPS Pusat'}</span>
                      </div>
                      <h2 className="font-display text-lg font-bold text-[#003D25] mt-1.5">{art.title}</h2>
                      <p className="text-xs sm:text-sm text-[#17251D]/75 mt-2 line-clamp-3">{art.excerpt}</p>
                    </div>
                  </div>
                  <div className="px-5 pb-5">
                    <button
                      type="button"
                      onClick={() => setSearchParams({ artikel: art.slug })}
                      className="text-xs font-bold text-[#008D43] hover:underline inline-flex items-center gap-1"
                    >
                      <span>Baca Selengkapnya</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </PublicLayout>
  );
}

export function CalendarPage() {
  const { data } = useSqps();
  const [campusFilter, setCampusFilter] = useState('all');

  usePageSeo({
    title: 'Kalender Akademik — SQPS',
    description: 'Jadwal agenda pendidikan, SPMB 2027/2028, parenting, dan kegiatan resmi Sekolah Qur’an Para Sahabat.',
  });

  const campuses = data?.campuses || [];
  const events = (data?.events || []).filter(
    (ev) => campusFilter === 'all' || ev.campus_id === null || ev.campus_id === campusFilter
  );

  return (
    <PublicLayout>
      <section className="py-12 lg:py-16 bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-7 border-b border-[#003D25]/10">
            <div>
              <p className="text-xs font-bold text-[#008D43]">Kalender Akademik</p>
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#003D25] mt-1">
                Agenda Pendidikan & SPMB {OFFICIAL_BROCHURE_SPMB_2027.academicYear}
              </h1>
            </div>
            <select
              value={campusFilter}
              onChange={(e) => setCampusFilter(e.target.value)}
              aria-label="Filter kampus kalender akademik"
              className="px-3.5 py-2 text-sm bg-white border border-[#003D25]/20 rounded-lg"
            >
              <option value="all">Semua Kampus</option>
              {campuses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.short_name}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-7 divide-y divide-[#003D25]/10 bg-[#F5F8F5] border border-[#003D25]/12 rounded-xl">
            {events.length === 0 ? (
              <p className="p-8 text-sm text-[#17251D]/65 text-center">Belum ada agenda untuk filter ini.</p>
            ) : (
              events.map((ev) => (
                <div key={ev.id} className="p-5 flex flex-col sm:flex-row sm:items-start gap-4">
                  <div className="sm:w-40 shrink-0">
                    <p className="font-mono-data text-sm font-bold text-[#008D43] inline-flex items-center gap-1.5">
                      <Calendar className="w-4 h-4" />
                      <span>{ev.start_date}</span>
                    </p>
                    {ev.end_date && (
                      <p className="font-mono-data text-xs text-[#17251D]/60 mt-0.5">s.d. {ev.end_date}</p>
                    )}
                  </div>
                  <div className="flex-1">
                    <p className="text-xs text-[#17251D]/60 capitalize">
                      {ev.category.replace('_', ' ')} ·{' '}
                      {campuses.find((c) => c.id === ev.campus_id)?.short_name || 'Seluruh Kampus SQPS'}
                    </p>
                    <h2 className="font-display text-lg font-bold text-[#003D25] mt-0.5">{ev.title}</h2>
                    <p className="text-xs sm:text-sm text-[#17251D]/75 mt-1 leading-relaxed">{ev.description}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

export function BrochuresPage() {
  const { data } = useSqps();
  const [copiedId, setCopiedId] = useState<string | null>(null);

  usePageSeo({
    title: `Brosur Digital SPMB ${OFFICIAL_BROCHURE_SPMB_2027.academicYear} — SQPS`,
    description: 'Brosur resmi SPMB Tahun Ajaran 2027/2028 per kampus Sekolah Qur’an Para Sahabat.',
  });

  const campuses = data?.campuses || [];
  const brochures = data?.brochures || [];
  const contacts = data?.contacts || [];

  const handleShare = (brochureId: string, campusSlug: string) => {
    const shareUrl = `${window.location.origin}/kampus/${campusSlug}`;
    navigator.clipboard?.writeText(shareUrl).catch(() => {});
    setCopiedId(brochureId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <PublicLayout>
      <section className="py-12 lg:py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl pb-7 border-b border-[#003D25]/10">
            <p className="text-xs font-bold text-[#008D43]">Brosur Digital Resmi</p>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#003D25] mt-1">
              Brosur SPMB {OFFICIAL_BROCHURE_SPMB_2027.academicYear} Per Kampus
            </h1>
            <p className="text-sm text-[#17251D]/75 mt-2">
              Lihat dan unduh brosur resmi yang dikelola langsung oleh Super Admin dan Admin Kampus SQPS.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {brochures.map((b) => {
              const campus = campuses.find((c) => c.id === b.campus_id);
              const primaryContact = contacts.find((c) => c.campus_id === b.campus_id && c.is_active);
              const previewSrc = b.cover_image_url || b.file_url || OFFICIAL_ASSETS.spmbBrochure2027;
              return (
                <div
                  key={b.id}
                  className="bg-[#F5F8F5] border border-[#003D25]/12 rounded-xl overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="aspect-[4/3] bg-white overflow-hidden border-b border-[#003D25]/10">
                      <img
                        src={previewSrc}
                        alt={b.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                    <div className="p-5">
                      <div className="flex items-center justify-between text-xs text-[#17251D]/60">
                        <span className="font-mono-data font-bold text-[#008D43]">TA {b.academic_year_label}</span>
                        <FileText className="w-4 h-4 text-[#003D25]" />
                      </div>
                      <h2 className="font-display text-lg font-bold text-[#003D25] mt-1.5">{b.title}</h2>
                      <p className="text-xs sm:text-sm text-[#17251D]/75 mt-1.5 leading-relaxed">{b.description}</p>
                    </div>
                  </div>

                  <div className="px-5 pb-5 space-y-2">
                    {b.file_url ? (
                      <a
                        href={b.file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-2.5 px-4 text-xs font-bold bg-[#008D43] text-white rounded-lg hover:bg-[#007336] inline-flex items-center justify-center gap-2"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Buka / Unduh Brosur</span>
                      </a>
                    ) : primaryContact && campus ? (
                      <a
                        href={buildWhatsappUrl({
                          whatsappNumber: primaryContact.whatsapp_number,
                          campusName: campus.short_name,
                          purpose: 'biaya',
                        })}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-2.5 px-4 text-xs font-bold bg-[#008D43] text-white rounded-lg inline-flex items-center justify-center gap-2"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-[#F5ED00]" />
                        <span>Minta Brosur via WhatsApp</span>
                      </a>
                    ) : null}

                    {campus && (
                      <button
                        type="button"
                        onClick={() => handleShare(b.id, campus.slug)}
                        className="w-full py-2 px-4 text-xs font-semibold border border-[#003D25]/15 bg-white text-[#003D25] rounded-lg hover:bg-[#F5F8F5] inline-flex items-center justify-center gap-1.5"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>{copiedId === b.id ? 'Tautan Kampus Disalin' : 'Salin Tautan Kampus'}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

export function ContactPage() {
  const { data } = useSqps();
  const [searchParams] = useSearchParams();
  const initialSlug = searchParams.get('kampus');

  usePageSeo({
    title: 'Contact Center Resmi — Sekolah Qur’an Para Sahabat (SQPS)',
    description: 'Hubungi admin resmi SQPS Pelayangan, SQPS Kampung Baru, dan SQPS Muara Bulian melalui WhatsApp resmi.',
  });

  const campuses = data?.campuses || [];
  const contacts = data?.contacts || [];
  const socialAccounts = data?.social_accounts || [];

  return (
    <PublicLayout>
      <section className="py-12 lg:py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl pb-8 border-b border-[#003D25]/10">
            <p className="text-xs font-bold text-[#008D43]">Contact Center Resmi SQPS</p>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#003D25] mt-1">
              Terhubung Langsung dengan Admin Setiap Kampus
            </h1>
            <p className="text-sm text-[#17251D]/75 mt-2 leading-relaxed">
              Seluruh alamat dan nomor WhatsApp berikut merupakan kontak resmi yang dikelola langsung oleh tim SQPS.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 lg:grid-cols-3 gap-6">
            {campuses.map((campus) => {
              const campusContacts = contacts.filter((c) => c.campus_id === campus.id && c.is_active);
              const highlighted = initialSlug === campus.slug;
              return (
                <div
                  key={campus.id}
                  className={`bg-[#F5F8F5] rounded-xl p-6 border ${
                    highlighted ? 'border-[#008D43] ring-2 ring-[#008D43]/25' : 'border-[#003D25]/12'
                  } flex flex-col justify-between gap-5`}
                >
                  <div>
                    <p className="font-mono-data text-xs font-bold text-[#008D43]">{campus.code}</p>
                    <h2 className="font-display text-xl font-bold text-[#003D25] mt-1">{campus.short_name}</h2>
                    <p className="text-xs text-[#17251D]/75 mt-1.5 flex items-start gap-1.5 leading-relaxed">
                      <MapPin className="w-3.5 h-3.5 text-[#008D43] shrink-0 mt-0.5" />
                      <span>{campus.address || campus.location_label}</span>
                    </p>
                    {campus.google_maps_url && (
                      <a
                        href={campus.google_maps_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#008D43] hover:underline"
                      >
                        <span>Buka Google Maps</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}

                    <div className="mt-5 space-y-2.5">
                      {campusContacts.length === 0 ? (
                        <p className="text-xs text-[#17251D]/60">Kontak belum tersedia untuk kampus ini.</p>
                      ) : (
                        campusContacts.map((ct) => (
                          <a
                            key={ct.id}
                            href={buildWhatsappUrl({
                              whatsappNumber: ct.whatsapp_number,
                              campusName: campus.short_name,
                              customMessage: ct.default_message,
                            })}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block p-4 bg-white border border-[#003D25]/10 rounded-xl hover:border-[#008D43] transition-colors"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-bold text-[#003D25]">{ct.display_name}</span>
                              <MessageCircle className="w-4 h-4 text-[#008D43]" />
                            </div>
                            <p className="font-mono-data text-sm font-bold text-[#008D43] mt-1 flex items-center gap-1.5">
                              <Phone className="w-3.5 h-3.5" />
                              <span>{ct.phone_number}</span>
                            </p>
                            <p className="text-[11px] text-[#17251D]/60 mt-1">{ct.service_hours}</p>
                          </a>
                        ))
                      )}
                    </div>
                  </div>

                  <Link
                    to={`/kampus/${campus.slug}`}
                    className="text-xs font-bold text-[#003D25] hover:text-[#008D43] hover:underline inline-flex items-center gap-1 pt-4 border-t border-[#003D25]/10"
                  >
                    <span>Kunjungi Halaman {campus.short_name}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              );
            })}
          </div>

          <div className="mt-12 pt-8 border-t border-[#003D25]/10">
            <h2 className="font-display text-2xl font-bold text-[#003D25]">
              Akun Media Sosial Resmi SQPS
            </h2>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
              {socialAccounts.map((acc) => (
                <a
                  key={acc.id}
                  href={acc.profile_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-4 bg-[#F5F8F5] border border-[#003D25]/12 rounded-xl hover:border-[#008D43] transition-colors flex flex-col justify-between gap-2"
                >
                  <p className="text-xs capitalize text-[#008D43] font-bold">{acc.platform}</p>
                  <p className="text-sm font-bold text-[#003D25] truncate">{acc.handle}</p>
                  <span className="text-xs font-semibold text-[#17251D]/75 inline-flex items-center gap-1">
                    Buka Profil <ArrowUpRight className="w-3.5 h-3.5" />
                  </span>
                </a>
              ))}
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
