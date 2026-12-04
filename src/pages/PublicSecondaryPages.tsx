import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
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
import { PublicLayout } from '../components/public/PublicLayout';
import { MediaFrame } from '../components/public/MediaFrame';
import { OurSchoolStoriesSection } from '../components/public/OurSchoolStoriesSection';

export function CampusesDirectoryPage() {
  const { data } = useSqps();
  usePageSeo({
    title: 'Jaringan Kampus — Sekolah Qur’an Para Sahabat (SQPS)',
    description: 'Daftar kampus resmi Sekolah Qur’an Para Sahabat beserta jenjang pendidikan TK, SD, SMP, dan SMA.',
  });

  const campuses = data?.campuses || [];
  const units = data?.units || [];
  const contacts = data?.contacts || [];

  return (
    <PublicLayout>
      <section className="py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl pb-10 border-b border-[#172B3A]/10">
            <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#C6A568]">Jaringan Kampus</p>
            <h1 className="font-serif-editorial text-3xl sm:text-5xl font-semibold text-[#172B3A] mt-2">
              Pilih Kampus Sekolah Qur’an Para Sahabat
            </h1>
            <p className="text-sm sm:text-base text-[#172B3A]/75 mt-3 leading-relaxed">
              Seluruh kampus dikelola dalam satu sistem terpusat namun memiliki layanan operasional, jenjang pendidikan, dan kontak admin resmi yang independen.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 lg:grid-cols-3 gap-8">
            {campuses.map((campus) => {
              const campusUnits = units.filter((u) => u.campus_id === campus.id);
              const campusContacts = contacts.filter((c) => c.campus_id === campus.id && c.is_active);
              return (
                <article
                  key={campus.id}
                  className="bg-white border border-[#172B3A]/12 rounded-lg overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <MediaFrame
                      src={campus.hero_image_url}
                      alt={campus.full_name}
                      aspectClass="aspect-[16/10]"
                    />
                    <div className="p-6 space-y-3">
                      <div className="flex items-center justify-between text-xs text-[#172B3A]/60">
                        <span className="font-mono-data">{campus.code}</span>
                        <span>{formatOperationalStatus(campus.operational_status)}</span>
                      </div>
                      <h2 className="font-serif-editorial text-2xl font-semibold text-[#172B3A]">
                        {campus.short_name}
                      </h2>
                      <p className="text-xs text-[#172B3A]/65 inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#06452D]" />
                        {campus.location_label}
                      </p>
                      <p className="text-sm text-[#172B3A]/75 leading-relaxed">{campus.description}</p>
                      <div className="pt-3 flex flex-wrap gap-2">
                        {campusUnits.map((u) => (
                          <Link
                            key={u.id}
                            to={`/kampus/${campus.slug}/${u.slug}`}
                            className="px-2.5 py-1 text-xs font-medium bg-[#FAF8F2] border border-[#172B3A]/12 rounded hover:border-[#06452D] text-[#06452D]"
                          >
                            {u.level_code}
                          </Link>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="p-6 pt-4 border-t border-[#172B3A]/10 flex items-center justify-between gap-3">
                    <Link
                      to={`/kampus/${campus.slug}`}
                      className="text-sm font-semibold text-[#06452D] hover:underline inline-flex items-center gap-1"
                    >
                      <span>Buka Kampus</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                    <span className="text-xs text-[#172B3A]/60">{campusContacts.length} Kontak Resmi</span>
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
    description: org?.description || 'Mengenal visi, motto, dan prinsip pendidikan Sekolah Qur’an Para Sahabat.',
  });

  return (
    <PublicLayout>
      <section className="py-16 lg:py-24">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="space-y-4 pb-8 border-b border-[#172B3A]/12">
            <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#C6A568]">Tentang SQPS</p>
            <h1 className="font-serif-editorial text-3xl sm:text-5xl font-semibold text-[#172B3A]">
              {org?.official_name || "Sekolah Qur'an Para Sahabat"}
            </h1>
            <p className="font-serif-editorial italic text-2xl text-[#06452D]">
              “{org?.motto || 'Mencintai Allah dan Rasul Sekokoh Para Sahabat.'}”
            </p>
          </div>

          <div className="space-y-6 text-base text-[#172B3A]/80 leading-relaxed">
            <p>{org?.description}</p>
            <p className="font-medium text-[#172B3A]">
              Tagline Pendidikan: {org?.tagline}
            </p>
            <p className="text-sm text-[#172B3A]/70">
              Visi Ekosistem: {org?.vision}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-6 border-t border-[#172B3A]/12">
            {[
              {
                num: '01',
                title: 'Mengutamakan Adab Sebelum Ilmu',
                body: 'Setiap aktivitas pembelajaran diawali dengan penanaman adab, penghormatan kepada ilmu, dan akhlak mulia.',
              },
              {
                num: '02',
                title: 'Pendidikan dengan Keteladanan',
                body: 'Guru hadir sebagai uswah hasanah yang membimbing anak melalui sikap lembut, konsisten, dan amanah.',
              },
              {
                num: '03',
                title: 'Pembinaan Sesuai Perkembangan Anak',
                body: 'Kurikulum disusun bertahap dan ramah anak dari jenjang TK, SD, SMP, hingga SMA bersama sinergi orang tua.',
              },
            ].map((item) => (
              <div key={item.num} className="bg-white border border-[#172B3A]/10 rounded-lg p-6">
                <p className="font-mono-data text-xs text-[#C6A568]">{item.num}</p>
                <h2 className="font-serif-editorial text-lg font-semibold text-[#172B3A] mt-2">{item.title}</h2>
                <p className="text-xs text-[#172B3A]/75 mt-2 leading-relaxed">{item.body}</p>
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
    description: 'Pilar kurikulum berbasis Al-Qur’an, adab, akhlak, bahasa, akademik, dan pengembangan potensi SQPS.',
  });

  const programs = data?.programs || [];

  return (
    <PublicLayout>
      <section className="py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl pb-10 border-b border-[#172B3A]/10">
            <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#C6A568]">
              Kurikulum & Program Pendidikan
            </p>
            <h1 className="font-serif-editorial text-3xl sm:text-5xl font-semibold text-[#172B3A] mt-2">
              Program Pendidikan Terpadu SQPS
            </h1>
            <p className="text-sm sm:text-base text-[#172B3A]/75 mt-3 leading-relaxed">
              Menampilkan program pendidikan yang telah dikonfirmasi dan dipublikasikan. Program pengembangan khusus seperti Robotik, STEAM, Literasi Digital, Rihlah, dan Parenting diaktifkan secara independen per kampus dan jenjang melalui dashboard pengelola.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {programs.map((prog) => (
              <div
                key={prog.id}
                className="bg-white border border-[#172B3A]/10 rounded-lg p-6 flex flex-col justify-between gap-3"
              >
                <div>
                  <p className="font-mono-data text-xs text-[#C6A568]">Pilar {prog.category_code}</p>
                  <h2 className="font-serif-editorial text-xl font-semibold text-[#172B3A] mt-1.5">
                    {prog.title}
                  </h2>
                  <p className="text-sm text-[#172B3A]/75 mt-2.5 leading-relaxed">{prog.summary}</p>
                </div>
              </div>
            ))}
          </div>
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
      <section className="py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#172B3A]/10">
            <div>
              <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#C6A568]">
                Berita & Artikel Pendidikan
              </p>
              <h1 className="font-serif-editorial text-3xl sm:text-5xl font-semibold text-[#172B3A] mt-2">
                Kabar Sekolah Qur’an Para Sahabat
              </h1>
            </div>
            <div className="flex flex-wrap gap-1 p-1 bg-white border border-[#172B3A]/10 rounded-lg">
              <button
                type="button"
                onClick={() => setCampusFilter('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                  campusFilter === 'all' ? 'bg-[#06452D] text-white' : 'text-[#172B3A]/70'
                }`}
              >
                Semua
              </button>
              <button
                type="button"
                onClick={() => setCampusFilter('central')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                  campusFilter === 'central' ? 'bg-[#06452D] text-white' : 'text-[#172B3A]/70'
                }`}
              >
                Pusat
              </button>
              {campuses.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCampusFilter(c.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                    campusFilter === c.id ? 'bg-[#06452D] text-white' : 'text-[#172B3A]/70'
                  }`}
                >
                  {c.short_name.replace('SQPS ', '')}
                </button>
              ))}
            </div>
          </div>

          {selectedArticle ? (
            <article className="mt-10 max-w-3xl mx-auto bg-white border border-[#172B3A]/12 rounded-lg overflow-hidden">
              <MediaFrame
                src={selectedArticle.featured_image_url}
                alt={selectedArticle.title}
                aspectClass="aspect-[16/9]"
              />
              <div className="p-6 sm:p-10 space-y-5">
                <button
                  type="button"
                  onClick={() => setSearchParams({})}
                  className="text-xs font-medium text-[#06452D] hover:underline"
                >
                  ← Kembali ke Daftar Berita
                </button>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#172B3A]/60">
                  <span>{selectedArticle.category}</span>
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
                <h2 className="font-serif-editorial text-3xl font-semibold text-[#172B3A]">
                  {selectedArticle.title}
                </h2>
                <div
                  className="prose prose-sm sm:prose-base max-w-none text-[#172B3A]/85 leading-relaxed space-y-4"
                  dangerouslySetInnerHTML={{ __html: sanitizeHtmlForRender(selectedArticle.content_html) }}
                />
              </div>
            </article>
          ) : (
            <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {filtered.map((art) => (
                <article
                  key={art.id}
                  className="bg-white border border-[#172B3A]/12 rounded-lg overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <MediaFrame
                      src={art.featured_image_url}
                      alt={art.title}
                      aspectClass="aspect-[16/10]"
                    />
                    <div className="p-6">
                      <div className="flex items-center gap-2 text-xs text-[#172B3A]/60">
                        <span>{art.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{campuses.find((c) => c.id === art.campus_id)?.short_name || 'SQPS Pusat'}</span>
                      </div>
                      <h2 className="font-serif-editorial text-xl font-semibold text-[#172B3A] mt-2">
                        {art.title}
                      </h2>
                      <p className="text-sm text-[#172B3A]/75 mt-2 line-clamp-3">{art.excerpt}</p>
                    </div>
                  </div>
                  <div className="px-6 pb-6">
                    <button
                      type="button"
                      onClick={() => setSearchParams({ artikel: art.slug })}
                      className="text-xs font-semibold text-[#06452D] hover:underline inline-flex items-center gap-1"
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
    description: 'Jadwal agenda pendidikan, penerimaan siswa baru, parenting, dan kegiatan resmi Sekolah Qur’an Para Sahabat.',
  });

  const campuses = data?.campuses || [];
  const events = (data?.events || []).filter(
    (ev) => campusFilter === 'all' || ev.campus_id === null || ev.campus_id === campusFilter
  );

  return (
    <PublicLayout>
      <section className="py-16 lg:py-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-[#172B3A]/10">
            <div>
              <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#C6A568]">Kalender Akademik</p>
              <h1 className="font-serif-editorial text-3xl sm:text-4xl font-semibold text-[#172B3A] mt-2">
                Agenda Pendidikan & PPDB SQPS
              </h1>
            </div>
            <select
              value={campusFilter}
              onChange={(e) => setCampusFilter(e.target.value)}
              aria-label="Filter kampus kalender akademik"
              className="px-3.5 py-2 text-sm bg-white border border-[#172B3A]/15 rounded-md"
            >
              <option value="all">Semua Kampus</option>
              {campuses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.short_name}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-8 divide-y divide-[#172B3A]/10 bg-white border border-[#172B3A]/12 rounded-lg">
            {events.length === 0 ? (
              <p className="p-8 text-sm text-[#172B3A]/65 text-center">Belum ada agenda dipublikasikan untuk filter ini.</p>
            ) : (
              events.map((ev) => (
                <div key={ev.id} className="p-6 flex flex-col sm:flex-row sm:items-start gap-5">
                  <div className="sm:w-40 shrink-0">
                    <p className="font-mono-data text-sm font-semibold text-[#06452D] inline-flex items-center gap-1.5">
                      <Calendar className="w-4 h-4 text-[#C6A568]" />
                      <span>{ev.start_date}</span>
                    </p>
                    {ev.end_date && (
                      <p className="font-mono-data text-xs text-[#172B3A]/55 mt-0.5">s.d. {ev.end_date}</p>
                    )}
                  </div>
                  <div className="flex-1">
                    <p className="text-xs text-[#172B3A]/55 capitalize">
                      {ev.category.replace('_', ' ')} ·{' '}
                      {campuses.find((c) => c.id === ev.campus_id)?.short_name || 'Seluruh Kampus SQPS'}
                    </p>
                    <h2 className="font-serif-editorial text-xl font-semibold text-[#172B3A] mt-1">{ev.title}</h2>
                    <p className="text-sm text-[#172B3A]/75 mt-1.5 leading-relaxed">{ev.description}</p>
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
    title: 'Brosur Digital — SQPS',
    description: 'Panduan informasi pendidikan dan brosur digital resmi per kampus Sekolah Qur’an Para Sahabat.',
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
      <section className="py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl pb-10 border-b border-[#172B3A]/10">
            <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#C6A568]">Brosur Digital</p>
            <h1 className="font-serif-editorial text-3xl sm:text-4xl font-semibold text-[#172B3A] mt-2">
              Panduan Pendidikan & Informasi PPDB Per Kampus
            </h1>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
            {brochures.map((b) => {
              const campus = campuses.find((c) => c.id === b.campus_id);
              const primaryContact = contacts.find((c) => c.campus_id === b.campus_id && c.is_active);
              return (
                <div
                  key={b.id}
                  className="bg-white border border-[#172B3A]/12 rounded-lg p-6 flex flex-col justify-between gap-5"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs text-[#172B3A]/60">
                      <span className="font-mono-data">TA {b.academic_year_label}</span>
                      <FileText className="w-4 h-4 text-[#06452D]" />
                    </div>
                    <h2 className="font-serif-editorial text-xl font-semibold text-[#172B3A] mt-2">
                      {b.title}
                    </h2>
                    <p className="text-sm text-[#172B3A]/75 mt-2 leading-relaxed">{b.description}</p>
                  </div>

                  <div className="space-y-2.5 pt-4 border-t border-[#172B3A]/10">
                    {b.file_url ? (
                      <a
                        href={b.file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-2.5 px-4 text-xs font-semibold bg-[#06452D] text-white rounded-md inline-flex items-center justify-center gap-2"
                      >
                        <span>Unduh Brosur PDF</span>
                        <ExternalLink className="w-3.5 h-3.5" />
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
                        className="w-full py-2.5 px-4 text-xs font-semibold bg-[#06452D] text-white rounded-md inline-flex items-center justify-center gap-2"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-[#C6A568]" />
                        <span>Hubungi Admin untuk Informasi Biaya & Brosur</span>
                      </a>
                    ) : null}

                    {campus && (
                      <button
                        type="button"
                        onClick={() => handleShare(b.id, campus.slug)}
                        className="w-full py-2 px-4 text-xs font-medium border border-[#172B3A]/15 text-[#172B3A] rounded-md hover:bg-[#FAF8F2] inline-flex items-center justify-center gap-1.5"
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
      <section className="py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl pb-10 border-b border-[#172B3A]/10">
            <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#C6A568]">
              Contact Center Resmi SQPS
            </p>
            <h1 className="font-serif-editorial text-3xl sm:text-5xl font-semibold text-[#172B3A] mt-2">
              Terhubung Langsung dengan Admin Setiap Kampus
            </h1>
            <p className="text-sm sm:text-base text-[#172B3A]/75 mt-3 leading-relaxed">
              Seluruh nomor kontak di bawah ini bersumber langsung dari database resmi SQPS dan dikelola secara independen oleh masing-masing kampus.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 lg:grid-cols-3 gap-8">
            {campuses.map((campus) => {
              const campusContacts = contacts.filter((c) => c.campus_id === campus.id && c.is_active);
              const highlighted = initialSlug === campus.slug;
              return (
                <div
                  key={campus.id}
                  className={`bg-white rounded-lg p-6 border ${
                    highlighted ? 'border-[#06452D] ring-1 ring-[#06452D]' : 'border-[#172B3A]/12'
                  } flex flex-col justify-between gap-6`}
                >
                  <div>
                    <p className="font-mono-data text-xs text-[#C6A568]">{campus.code}</p>
                    <h2 className="font-serif-editorial text-2xl font-semibold text-[#172B3A] mt-1">
                      {campus.short_name}
                    </h2>
                    <p className="text-xs text-[#172B3A]/65 mt-1 inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#06452D]" />
                      {campus.location_label}
                    </p>

                    <div className="mt-6 space-y-3">
                      {campusContacts.length === 0 ? (
                        <p className="text-xs text-[#172B3A]/60">Kontak belum tersedia untuk kampus ini.</p>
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
                            className="block p-4 bg-[#FAF8F2] border border-[#172B3A]/10 rounded-lg hover:border-[#06452D] transition-colors"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-semibold text-[#172B3A]">{ct.display_name}</span>
                              <MessageCircle className="w-4 h-4 text-[#06452D]" />
                            </div>
                            <p className="font-mono-data text-sm text-[#06452D] mt-1.5 flex items-center gap-1.5">
                              <Phone className="w-3.5 h-3.5" />
                              <span>{ct.phone_number}</span>
                            </p>
                            <p className="text-[11px] text-[#172B3A]/60 mt-1">{ct.service_hours}</p>
                          </a>
                        ))
                      )}
                    </div>
                  </div>

                  <Link
                    to={`/kampus/${campus.slug}`}
                    className="text-xs font-semibold text-[#06452D] hover:underline inline-flex items-center gap-1 pt-4 border-t border-[#172B3A]/10"
                  >
                    <span>Kunjungi Halaman {campus.short_name}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              );
            })}
          </div>

          {/* Official Social Accounts Directory */}
          <div className="mt-14 pt-10 border-t border-[#172B3A]/10">
            <h2 className="font-serif-editorial text-2xl font-semibold text-[#172B3A]">
              Akun Media Sosial Resmi SQPS
            </h2>
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {socialAccounts.map((acc) => (
                <a
                  key={acc.id}
                  href={acc.profile_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-4 bg-white border border-[#172B3A]/12 rounded-lg hover:border-[#06452D] transition-colors flex flex-col justify-between gap-2"
                >
                  <p className="text-xs capitalize text-[#C6A568] font-medium">{acc.platform}</p>
                  <p className="text-sm font-semibold text-[#172B3A] truncate">{acc.handle}</p>
                  <span className="text-xs text-[#06452D] inline-flex items-center gap-1">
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
