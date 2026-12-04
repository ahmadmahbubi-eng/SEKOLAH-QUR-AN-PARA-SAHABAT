import React, { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  Clock,
  ExternalLink,
  FileText,
  HelpCircle,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { useSqps } from '../context/SqpsContext';
import { usePageSeo } from '../lib/seo';
import { buildWhatsappUrl, formatOperationalStatus } from '../lib/api';
import { OFFICIAL_ASSETS, OFFICIAL_BROCHURE_SPMB_2027, getOfficialUnitLogo } from '../lib/officialBranding';
import { PublicLayout } from '../components/public/PublicLayout';
import { OurSchoolStoriesSection } from '../components/public/OurSchoolStoriesSection';
import { FeeScheduleCard } from '../components/public/FeeScheduleCard';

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
    () => (campus ? (data?.fees || []).filter((f) => f.campus_id === campus.id) : []),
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
  const levelCodesLabel = units.map((u) => u.level_code).join(', ');

  usePageSeo({
    title: campus
      ? `${campus.full_name} — ${levelCodesLabel || 'SQPS'} | SPMB ${OFFICIAL_BROCHURE_SPMB_2027.academicYear}`
      : 'Kampus Tidak Ditemukan — SQPS',
    description:
      campus?.description || 'Halaman resmi kampus Sekolah Qur’an Para Sahabat (SQPS).',
  });

  if (loading && !data) {
    return (
      <PublicLayout>
        <div className="max-w-7xl mx-auto px-4 py-16">
          <div className="h-8 w-1/3 bg-[#003D25]/10 rounded animate-pulse" />
        </div>
      </PublicLayout>
    );
  }

  if (!campus) {
    return (
      <PublicLayout>
        <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
          <p className="font-mono-data text-xs text-[#008D43] font-semibold">404 · KAMPUS TIDAK DITEMUKAN</p>
          <h1 className="font-display text-3xl font-bold text-[#003D25]">
            Halaman Kampus Belum Tersedia atau Belum Dipublikasikan
          </h1>
          <p className="text-sm text-[#17251D]/70">
            Silakan kembali ke Website Pusat SQPS untuk melihat daftar kampus resmi yang telah aktif.
          </p>
          <div className="pt-3">
            <Link
              to="/"
              className="px-5 py-2.5 text-sm font-semibold bg-[#008D43] text-white rounded-lg inline-block"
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
      <section className="bg-[#003D25] text-white border-b border-[#003D25]/15">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8 space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#F5ED00] font-semibold">
                <span className="font-mono-data">{campus.code}</span>
                <span aria-hidden="true" className="text-white/40">·</span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" />
                  {campus.location_label}
                </span>
                <span aria-hidden="true" className="text-white/40">·</span>
                <span className="text-white/90">Jenjang: {levelCodesLabel || '-'}</span>
                <span aria-hidden="true" className="text-white/40">·</span>
                <span className="text-white/85">{formatOperationalStatus(campus.operational_status)}</span>
              </div>

              <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.65rem] font-extrabold leading-tight text-white">
                {campus.full_name}
              </h1>
              <p className="text-sm sm:text-base text-white/85 leading-relaxed max-w-2xl">
                {campus.description}
              </p>

              {campus.address && (
                <p className="text-xs sm:text-sm text-white/85 bg-white/10 rounded-lg px-4 py-2.5 max-w-2xl">
                  <strong className="text-[#F5ED00]">Alamat:</strong> {campus.address}
                </p>
              )}

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <Link
                  to={`/spmb?kampus=${campus.slug}`}
                  className="px-5 py-2.5 text-sm font-bold bg-[#F5ED00] text-[#003D25] rounded-lg hover:opacity-95 transition-opacity whitespace-nowrap"
                >
                  Daftar SPMB {campus.short_name}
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
                    className="px-5 py-2.5 text-sm font-semibold border border-white/30 text-white rounded-lg hover:bg-white/10 transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4 text-[#F5ED00]" />
                    <span>WhatsApp {primaryContact.display_name}</span>
                  </a>
                )}
                {campus.google_maps_url && (
                  <a
                    href={campus.google_maps_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#F5ED00] hover:underline inline-flex items-center gap-1"
                  >
                    <span>Google Maps</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>

            <div className="lg:col-span-4 flex justify-start lg:justify-end">
              <div className="bg-white rounded-2xl p-5 text-[#17251D] w-full max-w-xs space-y-3">
                <img
                  src={campus.logo_url || OFFICIAL_ASSETS.mainLogo}
                  alt={`Logo Resmi ${campus.short_name}`}
                  referrerPolicy="no-referrer"
                  className="h-16 sm:h-[72px] w-auto max-w-full object-contain mx-auto"
                />
                <div className="pt-3 border-t border-[#003D25]/10 text-center space-y-1">
                  <p className="text-xs font-bold text-[#008D43]">SPMB {OFFICIAL_BROCHURE_SPMB_2027.academicYear}</p>
                  <p className="text-xs text-[#17251D]/75">{OFFICIAL_BROCHURE_SPMB_2027.registrationPeriod}</p>
                  <p className="text-[11px] text-[#17251D]/65">Non Asrama · {units.length} Unit Aktif</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Education Levels Available ONLY at this Campus */}
      <section id="jenjang" className="py-12 bg-white border-b border-[#003D25]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#003D25]/10">
            <div>
              <p className="text-xs font-bold text-[#008D43]">Unit Pendidikan {campus.short_name}</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#003D25] mt-1">
                {units.length} Jenjang Pendidikan Tersedia ({levelCodesLabel})
              </h2>
            </div>
            <p className="text-xs text-[#17251D]/65">
              Klik jenjang untuk melihat kurikulum, jam belajar, persyaratan SPMB, dan rincian biaya.
            </p>
          </div>

          <div className={`mt-7 grid grid-cols-1 sm:grid-cols-2 ${units.length >= 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-2'} gap-5`}>
            {units.map((unit) => {
              const logoInfo = getOfficialUnitLogo(unit.level_code);
              return (
                <Link
                  key={unit.id}
                  to={`/kampus/${campus.slug}/${unit.slug}`}
                  className="group bg-[#F5F8F5] border border-[#003D25]/12 rounded-xl p-5 hover:border-[#008D43] transition-colors flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-[#17251D]/60">
                      <span className="font-mono-data font-bold text-[#008D43]">{unit.level_code}</span>
                      <span>{formatOperationalStatus(unit.operational_status)}</span>
                    </div>
                    <div className={`mt-3 h-10 flex items-center ${logoInfo.darkBg ? 'bg-[#003D25] rounded-lg px-2' : ''}`}>
                      <img
                        src={unit.logo_url || logoInfo.src}
                        alt={unit.unit_name}
                        referrerPolicy="no-referrer"
                        className="h-8 w-auto object-contain"
                      />
                    </div>
                    <h3 className="font-display text-lg font-bold text-[#003D25] group-hover:text-[#008D43] mt-3">
                      {unit.unit_name}
                    </h3>
                    <p className="text-xs text-[#17251D]/75 mt-2 leading-relaxed line-clamp-3">
                      {unit.profile_summary}
                    </p>
                    {unit.study_schedule && (
                      <p className="text-[11px] text-[#003D25] mt-2.5 flex items-start gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#008D43] shrink-0 mt-0.5" />
                        <span>{unit.study_schedule}</span>
                      </p>
                    )}
                    {unit.accreditation_verified && unit.accreditation_label && (
                      <p className="text-[11px] font-semibold text-[#008D43] mt-1.5 inline-flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>{unit.accreditation_label}</span>
                      </p>
                    )}
                  </div>
                  <span className="text-xs font-bold text-[#008D43] inline-flex items-center gap-1 pt-2 border-t border-[#003D25]/10">
                    <span>Detail Jenjang {unit.level_code}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Independent Dynamic Fees Section (Directly from Supabase per campus + unit) */}
      <section id="biaya" className="py-12 bg-[#F5F8F5] border-b border-[#003D25]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#003D25]/10">
            <div>
              <p className="text-xs font-bold text-[#008D43]">Biaya Pendidikan Independen {campus.short_name}</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#003D25] mt-1">
                Rincian Biaya Masuk & SPP Bulanan
              </h2>
            </div>
            <p className="text-xs text-[#17251D]/70 max-w-md">
              Data biaya bersifat independen untuk {campus.short_name} dan dikelola langsung melalui Dashboard Admin.
            </p>
          </div>

          <div className="mt-7 grid grid-cols-1 md:grid-cols-2 gap-5">
            {units.map((unit) => (
              <FeeScheduleCard
                key={unit.id}
                campus={campus}
                unit={unit}
                fees={fees}
                primaryContact={primaryContact}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Vision, Mission, Principal & Brochures */}
      <section id="kurikulum" className="py-12 bg-white border-b border-[#003D25]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-5">
            <div>
              <p className="text-xs font-bold text-[#008D43]">Profil & Visi Kampus</p>
              <h2 className="font-display text-2xl font-bold text-[#003D25] mt-1">
                Arah Pendidikan {campus.short_name}
              </h2>
            </div>
            {campus.vision && (
              <div className="p-4 bg-[#F5F8F5] rounded-xl border border-[#003D25]/10">
                <h3 className="text-xs font-bold text-[#008D43]">Visi Kampus</h3>
                <p className="text-sm text-[#17251D]/85 mt-1 leading-relaxed">{campus.vision}</p>
              </div>
            )}
            {campus.mission && (
              <div className="p-4 bg-[#F5F8F5] rounded-xl border border-[#003D25]/10">
                <h3 className="text-xs font-bold text-[#008D43]">Misi Kampus</h3>
                <p className="text-sm text-[#17251D]/85 mt-1 leading-relaxed">{campus.mission}</p>
              </div>
            )}
            <div className="p-5 bg-[#F5F8F5] rounded-xl border border-[#003D25]/10">
              <p className="text-xs font-bold text-[#008D43]">Sambutan Pimpinan Kampus</p>
              {campus.principal_welcome ? (
                <>
                  <p className="text-sm text-[#17251D]/85 mt-2 leading-relaxed italic">
                    “{campus.principal_welcome}”
                  </p>
                  {campus.principal_name && (
                    <p className="text-xs font-bold text-[#003D25] mt-3">{campus.principal_name}</p>
                  )}
                </>
              ) : (
                <p className="text-xs text-[#17251D]/70 mt-2 leading-relaxed">
                  Profil kepala sekolah dan sambutan resmi {campus.short_name} dapat diperbarui langsung oleh Admin Kampus melalui Dashboard Manajemen SQPS.
                </p>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-5">
            <div className="bg-[#F5F8F5] border border-[#003D25]/12 rounded-xl p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-[#008D43]">Brosur Digital {campus.short_name}</p>
                <FileText className="w-4 h-4 text-[#003D25]" />
              </div>
              <div className="mt-3 space-y-3">
                {brochures.length === 0 ? (
                  <p className="text-xs text-[#17251D]/65">
                    Brosur digital dapat diunggah oleh Admin Kampus melalui menu Brosur Digital.
                  </p>
                ) : (
                  brochures.map((b) => (
                    <div key={b.id} className="p-4 bg-white rounded-lg border border-[#003D25]/10">
                      <p className="text-[11px] font-mono-data text-[#008D43] font-semibold">TA {b.academic_year_label}</p>
                      <h3 className="text-sm font-bold text-[#003D25] mt-0.5">{b.title}</h3>
                      <p className="text-xs text-[#17251D]/70 mt-1">{b.description}</p>
                      {b.file_url && (
                        <a
                          href={b.file_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2.5 inline-flex items-center gap-1 text-xs font-bold text-[#008D43] hover:underline"
                        >
                          <span>Lihat / Unduh Brosur</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="bg-[#F5F8F5] border border-[#003D25]/12 rounded-xl p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-[#008D43]">Agenda & Kalender Akademik</p>
                <Calendar className="w-4 h-4 text-[#003D25]" />
              </div>
              <div className="mt-3 divide-y divide-[#003D25]/10">
                {events.slice(0, 3).map((ev) => (
                  <div key={ev.id} className="py-2.5 first:pt-0">
                    <p className="font-mono-data text-xs text-[#008D43] font-semibold">{ev.start_date}</p>
                    <p className="text-sm font-bold text-[#003D25] mt-0.5">{ev.title}</p>
                    <p className="text-xs text-[#17251D]/70 mt-0.5">{ev.description}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Scoped Stories & Gallery */}
      <OurSchoolStoriesSection scopedCampus={campus} />

      {/* Campus Contact Center + Related News & FAQ */}
      <section className="py-12 bg-white border-t border-[#003D25]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5">
              <p className="text-xs font-bold text-[#008D43]">Contact Center {campus.short_name}</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#003D25] mt-1">
                Hubungi Admin Resmi {campus.short_name}
              </h2>
              <p className="text-sm text-[#17251D]/75 mt-2 leading-relaxed">
                Pertanyaan mengenai SPMB {OFFICIAL_BROCHURE_SPMB_2027.academicYear}, jadwal observasi, serta informasi biaya dilayani langsung oleh tim admin berikut.
              </p>
            </div>
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {contacts.length === 0 ? (
                <div className="sm:col-span-2 p-5 bg-[#F5F8F5] border border-[#003D25]/10 rounded-xl text-sm text-[#17251D]/70">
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
                    className="p-5 bg-[#F5F8F5] border border-[#003D25]/12 rounded-xl hover:border-[#008D43] transition-colors flex flex-col justify-between gap-3"
                  >
                    <div>
                      <p className="text-xs text-[#17251D]/60">{ct.position}</p>
                      <h3 className="font-display text-lg font-bold text-[#003D25] mt-0.5">{ct.display_name}</h3>
                      <p className="font-mono-data text-sm font-bold text-[#008D43] mt-1.5 flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5" />
                        <span>{ct.phone_number}</span>
                      </p>
                      <p className="text-xs text-[#17251D]/65 mt-1">{ct.service_hours}</p>
                    </div>
                    <span className="text-xs font-bold text-[#003D25] inline-flex items-center gap-1.5">
                      <MessageCircle className="w-3.5 h-3.5 text-[#008D43]" />
                      <span>Kirim Pesan WhatsApp</span>
                    </span>
                  </a>
                ))
              )}
            </div>
          </div>

          {articles.length > 0 && (
            <div className="mt-12 pt-10 border-t border-[#003D25]/10 grid grid-cols-1 lg:grid-cols-12 gap-7">
              <div className="lg:col-span-7 space-y-3">
                <p className="text-xs font-bold text-[#008D43]">Berita Terkait</p>
                {articles.slice(0, 2).map((a) => (
                  <Link
                    key={a.id}
                    to={`/berita?artikel=${a.slug}`}
                    className="block p-4 bg-[#F5F8F5] border border-[#003D25]/10 rounded-xl hover:border-[#008D43] transition-colors"
                  >
                    <h3 className="font-display text-base font-bold text-[#003D25]">{a.title}</h3>
                    <p className="text-xs text-[#17251D]/70 mt-1 line-clamp-2">{a.excerpt}</p>
                  </Link>
                ))}
              </div>
              <div className="lg:col-span-5 space-y-3">
                <p className="text-xs font-bold text-[#008D43] inline-flex items-center gap-1.5">
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>Pertanyaan Umum SPMB</span>
                </p>
                {(data?.faqs || []).slice(0, 2).map((f) => (
                  <div key={f.id} className="p-4 bg-[#F5F8F5] border border-[#003D25]/10 rounded-xl">
                    <p className="text-sm font-bold text-[#003D25]">{f.question}</p>
                    <p className="text-xs text-[#17251D]/75 mt-1 leading-relaxed">{f.answer}</p>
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
