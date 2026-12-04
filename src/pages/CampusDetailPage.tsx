import React, { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  ExternalLink,
  FileText,
  HelpCircle,
  MapPin,
  MessageCircle,
  Phone,
} from 'lucide-react';
import { useSqps } from '../context/SqpsContext';
import { usePageSeo } from '../lib/seo';
import { buildWhatsappUrl, formatOperationalStatus } from '../lib/api';
import { PublicLayout } from '../components/public/PublicLayout';
import { MediaFrame } from '../components/public/MediaFrame';
import { OurSchoolStoriesSection } from '../components/public/OurSchoolStoriesSection';

export function CampusDetailPage() {
  const { campusSlug } = useParams<{ campusSlug: string }>();
  const { data, loading } = useSqps();

  const campus = useMemo(
    () => data?.campuses.find((c) => c.slug === campusSlug) || null,
    [data, campusSlug]
  );

  const units = useMemo(
    () => (campus ? (data?.units || []).filter((u) => u.campus_id === campus.id) : []),
    [data, campus]
  );

  const contacts = useMemo(
    () => (campus ? (data?.contacts || []).filter((c) => c.campus_id === campus.id && c.is_active) : []),
    [data, campus]
  );

  const brochures = useMemo(
    () => (campus ? (data?.brochures || []).filter((b) => b.campus_id === campus.id) : []),
    [data, campus]
  );

  const fees = useMemo(
    () => (campus ? (data?.fees || []).filter((f) => f.campus_id === campus.id && f.is_confirmed) : []),
    [data, campus]
  );

  const events = useMemo(
    () => (campus ? (data?.events || []).filter((e) => e.campus_id === campus.id || e.campus_id === null) : []),
    [data, campus]
  );

  const articles = useMemo(
    () => (campus ? (data?.articles || []).filter((a) => a.campus_id === campus.id || a.campus_id === null) : []),
    [data, campus]
  );

  const primaryContact = contacts[0] || null;

  usePageSeo({
    title: campus
      ? `${campus.full_name} — TK, SD, SMP, SMA | SQPS`
      : 'Kampus Tidak Ditemukan — SQPS',
    description:
      campus?.description ||
      'Halaman resmi kampus Sekolah Qur’an Para Sahabat (SQPS).',
  });

  if (loading && !data) {
    return (
      <PublicLayout>
        <div className="max-w-7xl mx-auto px-4 py-20">
          <div className="h-8 w-1/3 bg-[#172B3A]/10 rounded animate-pulse" />
        </div>
      </PublicLayout>
    );
  }

  if (!campus) {
    return (
      <PublicLayout>
        <div className="max-w-3xl mx-auto px-4 py-24 text-center space-y-4">
          <p className="font-mono-data text-xs text-[#C6A568]">404 · KAMPUS TIDAK DITEMUKAN</p>
          <h1 className="font-serif-editorial text-3xl font-semibold text-[#172B3A]">
            Halaman Kampus Belum Tersedia atau Belum Dipublikasikan
          </h1>
          <p className="text-sm text-[#172B3A]/70">
            Silakan kembali ke Website Pusat SQPS untuk melihat daftar kampus resmi yang telah aktif.
          </p>
          <div className="pt-4">
            <Link
              to="/"
              className="px-5 py-2.5 text-sm font-medium bg-[#06452D] text-white rounded-md inline-block"
            >
              Kembali ke Beranda SQPS
            </Link>
          </div>
        </div>
      </PublicLayout>
    );
  }

  return (
    <PublicLayout activeCampus={campus}>
      {/* Campus Hero */}
      <section className="relative bg-[#06452D] text-white overflow-hidden">
        <div className="absolute inset-0">
          <img
            src={campus.hero_image_url || '/src/assets/images/sqps_hero_editorial_1796345998956.jpg'}
            alt={`Visual editorial ${campus.full_name}`}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#042D1D] via-[#06452D]/80 to-[#06452D]/60" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
          <div className="max-w-3xl space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#C6A568]">
              <span className="font-mono-data">{campus.code}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" />
                {campus.location_label}
              </span>
              <span aria-hidden="true">·</span>
              <span>Status: {formatOperationalStatus(campus.operational_status)}</span>
            </div>
            <h1 className="font-serif-editorial text-3xl sm:text-5xl font-semibold leading-tight text-white">
              {campus.full_name}
            </h1>
            <p className="text-base text-white/85 leading-relaxed max-w-2xl">
              {campus.description}
            </p>
            <div className="pt-4 flex flex-wrap items-center gap-3">
              <Link
                to={`/ppdb?kampus=${campus.slug}`}
                className="px-5 py-3 text-sm font-semibold bg-[#C6A568] text-[#172B3A] rounded-md hover:opacity-95 transition-opacity whitespace-nowrap"
              >
                Daftar PPDB {campus.short_name}
              </Link>
              {primaryContact && (
                <a
                  href={buildWhatsappUrl({
                    whatsappNumber: primaryContact.whatsapp_number,
                    campusName: campus.short_name,
                    customMessage: primaryContact.default_message,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-5 py-3 text-sm font-medium border border-white/30 text-white rounded-md hover:bg-white/10 transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4 text-[#C6A568]" />
                  <span>WhatsApp {primaryContact.display_name}</span>
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Vision, Mission & Principal Welcome */}
      <section className="py-14 bg-[#FAF8F2] border-b border-[#172B3A]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-7 space-y-6">
            <div>
              <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#C6A568]">
                Profil & Visi Kampus
              </p>
              <h2 className="font-serif-editorial text-2xl sm:text-3xl font-semibold text-[#172B3A] mt-1.5">
                Arah Pendidikan {campus.short_name}
              </h2>
            </div>
            {campus.vision && (
              <div>
                <h3 className="text-sm font-semibold text-[#06452D]">Visi</h3>
                <p className="text-sm sm:text-base text-[#172B3A]/80 mt-1 leading-relaxed">{campus.vision}</p>
              </div>
            )}
            {campus.mission && (
              <div>
                <h3 className="text-sm font-semibold text-[#06452D]">Misi</h3>
                <p className="text-sm sm:text-base text-[#172B3A]/80 mt-1 leading-relaxed">{campus.mission}</p>
              </div>
            )}
            {campus.address && (
              <div className="pt-4 border-t border-[#172B3A]/10 text-sm text-[#172B3A]/75">
                <span className="font-semibold text-[#172B3A]">Alamat Kampus:</span> {campus.address}
                {campus.google_maps_url && (
                  <a
                    href={campus.google_maps_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-3 text-[#06452D] hover:underline inline-flex items-center gap-1"
                  >
                    Buka Google Maps <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 bg-white border border-[#172B3A]/12 rounded-lg p-6 flex flex-col justify-between gap-4">
            <div>
              <p className="text-xs font-medium tracking-wider uppercase text-[#C6A568]">
                Sambutan Pimpinan Kampus
              </p>
              {campus.principal_welcome ? (
                <>
                  <p className="text-sm text-[#172B3A]/80 mt-3 leading-relaxed italic">
                    “{campus.principal_welcome}”
                  </p>
                  {campus.principal_name && (
                    <p className="text-sm font-semibold text-[#172B3A] mt-4">{campus.principal_name}</p>
                  )}
                </>
              ) : (
                <p className="text-sm text-[#172B3A]/65 mt-3 leading-relaxed">
                  Profil kepala sekolah, sambutan resmi, dan susunan tenaga pendidik {campus.short_name} dapat diperbarui langsung oleh Admin Kampus melalui Dashboard Manajemen SQPS setelah dikonfirmasi resmi.
                </p>
              )}
            </div>
            <div className="pt-4 border-t border-[#172B3A]/10 text-xs text-[#172B3A]/60">
              Identitas lokasi terkonfirmasi: <strong className="text-[#172B3A]">{campus.location_label}</strong>
            </div>
          </div>
        </div>
      </section>

      {/* Education Levels (TK, SD, SMP, SMA) */}
      <section id="jenjang" className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#172B3A]/10">
            <div>
              <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#C6A568]">
                Unit Pendidikan {campus.short_name}
              </p>
              <h2 className="font-serif-editorial text-3xl font-semibold text-[#172B3A] mt-1.5">
                {units.length} Jenjang Pendidikan Terpadu
              </h2>
            </div>
            <p className="text-xs text-[#172B3A]/65">
              Klik masing-masing jenjang untuk melihat profil kurikulum, target pembelajaran, dan PPDB unit.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {units.map((unit) => (
              <Link
                key={unit.id}
                to={`/kampus/${campus.slug}/${unit.slug}`}
                className="group bg-[#FAF8F2] border border-[#172B3A]/12 rounded-lg p-6 hover:border-[#06452D] transition-colors flex flex-col justify-between gap-5"
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-[#172B3A]/60">
                    <span className="font-mono-data">{unit.level_code}</span>
                    <span>{formatOperationalStatus(unit.operational_status)}</span>
                  </div>
                  <h3 className="font-serif-editorial text-xl font-semibold text-[#172B3A] group-hover:text-[#06452D] mt-2">
                    {unit.unit_name}
                  </h3>
                  <p className="text-xs text-[#172B3A]/75 mt-2.5 leading-relaxed line-clamp-4">
                    {unit.profile_summary}
                  </p>
                </div>
                <span className="text-xs font-semibold text-[#06452D] inline-flex items-center gap-1">
                  <span>Buka Halaman {unit.level_code}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Curriculum, Tuition Transparency & Brochures */}
      <section id="kurikulum" className="py-16 bg-[#FAF8F2] border-t border-[#172B3A]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Tuition Fees — Honest Confirmation Rule */}
          <div className="lg:col-span-6 bg-white border border-[#172B3A]/12 rounded-lg p-6 sm:p-8 flex flex-col justify-between gap-5">
            <div>
              <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#C6A568]">
                Informasi Biaya Pendidikan
              </p>
              <h2 className="font-serif-editorial text-2xl font-semibold text-[#172B3A] mt-1.5">
                Rincian Biaya {campus.short_name}
              </h2>
              {fees.length > 0 ? (
                <div className="mt-4 divide-y divide-[#172B3A]/10">
                  {fees.map((fee) => (
                    <div key={fee.id} className="py-3 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-medium text-[#172B3A]">{fee.title}</p>
                        {fee.fee_notes && <p className="text-xs text-[#172B3A]/60">{fee.fee_notes}</p>}
                      </div>
                      <p className="font-mono-data text-sm font-semibold text-[#06452D]">
                        {fee.amount_idr ? `Rp ${fee.amount_idr.toLocaleString('id-ID')}` : 'Hubungi Admin'}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-[#172B3A]/75 mt-3 leading-relaxed">
                  Rincian biaya pendidikan resmi per jenjang di {campus.short_name} disampaikan langsung oleh panitia PPDB dan Admin Kampus agar selalu akurat sesuai tahun ajaran berjalan.
                </p>
              )}
            </div>

            {primaryContact ? (
              <a
                href={buildWhatsappUrl({
                  whatsappNumber: primaryContact.whatsapp_number,
                  campusName: campus.short_name,
                  purpose: 'biaya',
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-3 text-sm font-semibold bg-[#06452D] text-white rounded-md hover:opacity-92 transition-opacity inline-flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4 text-[#C6A568]" />
                <span>Hubungi Admin untuk Informasi Biaya</span>
              </a>
            ) : (
              <p className="text-xs text-[#172B3A]/60">Kontak admin kampus belum tersedia.</p>
            )}
          </div>

          {/* Brochures & Academic Calendar */}
          <div className="lg:col-span-6 space-y-6">
            <div className="bg-white border border-[#172B3A]/12 rounded-lg p-6">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#C6A568]">
                  Brosur Digital Kampus
                </p>
                <FileText className="w-4 h-4 text-[#06452D]" />
              </div>
              <div className="mt-4 space-y-3">
                {brochures.length === 0 ? (
                  <p className="text-xs text-[#172B3A]/65">Brosur PDF resmi dapat diunggah melalui dashboard kampus.</p>
                ) : (
                  brochures.map((b) => (
                    <div key={b.id} className="p-4 bg-[#FAF8F2] rounded-md">
                      <p className="text-xs font-mono-data text-[#172B3A]/60">TA {b.academic_year_label}</p>
                      <h3 className="text-sm font-semibold text-[#172B3A] mt-0.5">{b.title}</h3>
                      <p className="text-xs text-[#172B3A]/70 mt-1">{b.description}</p>
                      {b.file_url && (
                        <a
                          href={b.file_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#06452D] hover:underline"
                        >
                          Unduh Brosur PDF <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="bg-white border border-[#172B3A]/12 rounded-lg p-6">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#C6A568]">
                  Kalender Akademik Terdekat
                </p>
                <Calendar className="w-4 h-4 text-[#06452D]" />
              </div>
              <div className="mt-4 divide-y divide-[#172B3A]/10">
                {events.slice(0, 3).map((ev) => (
                  <div key={ev.id} className="py-3 first:pt-0">
                    <p className="font-mono-data text-xs text-[#06452D]">{ev.start_date}</p>
                    <p className="text-sm font-semibold text-[#172B3A] mt-0.5">{ev.title}</p>
                    <p className="text-xs text-[#172B3A]/70 mt-0.5">{ev.description}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Scoped Our School, Our Stories */}
      <OurSchoolStoriesSection scopedCampus={campus} />

      {/* Campus Contact Center (Strictly this campus's active contacts) */}
      <section className="py-16 bg-white border-t border-[#172B3A]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5">
              <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#C6A568]">
                Contact Center {campus.short_name}
              </p>
              <h2 className="font-serif-editorial text-3xl font-semibold text-[#172B3A] mt-2">
                Hubungi Admin Resmi {campus.short_name}
              </h2>
              <p className="text-sm text-[#172B3A]/75 mt-3 leading-relaxed">
                Seluruh pertanyaan terkait jadwal observasi, program jenjang TK–SMA, dan PPDB di {campus.short_name} dilayani langsung oleh tim admin berikut.
              </p>
            </div>
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {contacts.length === 0 ? (
                <div className="sm:col-span-2 p-6 bg-[#FAF8F2] border border-[#172B3A]/10 rounded-lg text-sm text-[#172B3A]/70">
                  Informasi kontak untuk {campus.short_name} belum tersedia saat ini.
                </div>
              ) : (
                contacts.map((ct) => (
                  <a
                    key={ct.id}
                    href={buildWhatsappUrl({
                      whatsappNumber: ct.whatsapp_number,
                      campusName: campus.short_name,
                      customMessage: ct.default_message,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-5 bg-[#FAF8F2] border border-[#172B3A]/12 rounded-lg hover:border-[#06452D] transition-colors flex flex-col justify-between gap-4"
                  >
                    <div>
                      <p className="text-xs text-[#172B3A]/60">{ct.position}</p>
                      <h3 className="font-serif-editorial text-xl font-semibold text-[#172B3A] mt-1">
                        {ct.display_name}
                      </h3>
                      <p className="font-mono-data text-sm text-[#06452D] mt-2 flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5" />
                        <span>{ct.phone_number}</span>
                      </p>
                      <p className="text-xs text-[#172B3A]/60 mt-1">{ct.service_hours}</p>
                    </div>
                    <span className="text-xs font-semibold text-[#06452D] inline-flex items-center gap-1.5">
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Kirim Pesan WhatsApp</span>
                    </span>
                  </a>
                ))
              )}
            </div>
          </div>

          {/* Latest Articles & FAQ */}
          {articles.length > 0 && (
            <div className="mt-14 pt-12 border-t border-[#172B3A]/10 grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-7 space-y-4">
                <p className="text-xs font-medium tracking-wider uppercase text-[#C6A568]">Berita Terkait</p>
                {articles.slice(0, 2).map((a) => (
                  <Link
                    key={a.id}
                    to={`/berita?artikel=${a.slug}`}
                    className="block p-5 bg-[#FAF8F2] border border-[#172B3A]/10 rounded-lg hover:border-[#06452D] transition-colors"
                  >
                    <h3 className="font-serif-editorial text-lg font-semibold text-[#172B3A]">{a.title}</h3>
                    <p className="text-xs text-[#172B3A]/70 mt-1.5 line-clamp-2">{a.excerpt}</p>
                  </Link>
                ))}
              </div>
              <div className="lg:col-span-5 space-y-3">
                <p className="text-xs font-medium tracking-wider uppercase text-[#C6A568] inline-flex items-center gap-1.5">
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>Pertanyaan Umum</span>
                </p>
                {(data?.faqs || []).slice(0, 2).map((f) => (
                  <div key={f.id} className="p-4 bg-[#FAF8F2] border border-[#172B3A]/10 rounded-lg">
                    <p className="text-sm font-semibold text-[#172B3A]">{f.question}</p>
                    <p className="text-xs text-[#172B3A]/75 mt-1.5 leading-relaxed">{f.answer}</p>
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
