import React, { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, CheckCircle2, MessageCircle, Phone } from 'lucide-react';
import { useSqps } from '../context/SqpsContext';
import { usePageSeo } from '../lib/seo';
import { buildWhatsappUrl, formatOperationalStatus } from '../lib/api';
import { PublicLayout } from '../components/public/PublicLayout';

const LEVEL_ACCENT_STYLES: Record<string, { bannerBg: string; eyebrow: string; characterLabel: string }> = {
  TK: {
    bannerBg: 'bg-[#0A5739]',
    eyebrow: 'Pendidikan Anak Usia Dini · Ceria, Hangat & Ramah Anak',
    characterLabel: 'Ceria, hangat, ramah anak',
  },
  SD: {
    bannerBg: 'bg-[#06452D]',
    eyebrow: 'Pendidikan Dasar Qur’ani · Aktif, Kreatif & Menyenangkan',
    characterLabel: 'Aktif, kreatif, menyenangkan',
  },
  SMP: {
    bannerBg: 'bg-[#12382D]',
    eyebrow: 'Pendidikan Menengah Pertama · Berkarakter, Dinamis & Inspiratif',
    characterLabel: 'Berkarakter, dinamis, inspiratif',
  },
  SMA: {
    bannerBg: 'bg-[#172B3A]',
    eyebrow: 'Pendidikan Menengah Atas · Dewasa, Profesional & Visioner',
    characterLabel: 'Dewasa, profesional, visioner',
  },
};

export function EducationUnitPage() {
  const { campusSlug, educationSlug } = useParams<{ campusSlug: string; educationSlug: string }>();
  const { data, loading } = useSqps();

  const campus = useMemo(
    () => data?.campuses.find((c) => c.slug === campusSlug) || null,
    [data, campusSlug]
  );

  const unit = useMemo(
    () =>
      campus
        ? (data?.units || []).find((u) => u.campus_id === campus.id && u.slug === educationSlug) || null
        : null,
    [data, campus, educationSlug]
  );

  const siblingUnits = useMemo(
    () => (campus ? (data?.units || []).filter((u) => u.campus_id === campus.id) : []),
    [data, campus]
  );

  const contacts = useMemo(() => {
    if (!campus) return [];
    const active = (data?.contacts || []).filter((c) => c.campus_id === campus.id && c.is_active);
    if (unit) {
      const unitSpecific = active.filter((c) => c.education_unit_id === unit.id);
      if (unitSpecific.length > 0) return unitSpecific;
    }
    return active;
  }, [data, campus, unit]);

  usePageSeo({
    title:
      campus && unit
        ? `${unit.unit_name} — ${campus.location_label} | SQPS`
        : 'Unit Pendidikan Tidak Ditemukan — SQPS',
    description:
      unit?.profile_summary || 'Informasi jenjang pendidikan Sekolah Qur’an Para Sahabat.',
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

  if (!campus || !unit) {
    return (
      <PublicLayout>
        <div className="max-w-3xl mx-auto px-4 py-24 text-center space-y-4">
          <h1 className="font-serif-editorial text-3xl font-semibold text-[#172B3A]">
            Unit Pendidikan Tidak Ditemukan
          </h1>
          <p className="text-sm text-[#172B3A]/70">
            Jenjang pendidikan yang Anda cari belum tersedia atau belum dipublikasikan.
          </p>
          <Link to="/kampus" className="px-5 py-2.5 text-sm bg-[#06452D] text-white rounded-md inline-block">
            Lihat Semua Kampus
          </Link>
        </div>
      </PublicLayout>
    );
  }

  const levelTone = LEVEL_ACCENT_STYLES[unit.level_code] || LEVEL_ACCENT_STYLES.SD;
  const primaryContact = contacts[0] || null;

  return (
    <PublicLayout activeCampus={campus} activeUnit={unit}>
      {/* Age-Character Adapted Banner */}
      <section className={`${levelTone.bannerBg} text-white py-16 sm:py-20`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
          <Link
            to={`/kampus/${campus.slug}`}
            className="inline-flex items-center gap-1.5 text-xs text-white/75 hover:text-[#C6A568] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke {campus.short_name}</span>
          </Link>

          <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#C6A568]">
            {levelTone.eyebrow}
          </p>
          <h1 className="font-serif-editorial text-3xl sm:text-5xl font-semibold leading-tight max-w-3xl">
            {unit.unit_name}
          </h1>
          <p className="text-base text-white/85 max-w-2xl leading-relaxed">
            {unit.profile_summary}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2 text-xs text-white/80">
            <span>Lokasi: {campus.location_label}</span>
            <span aria-hidden="true">·</span>
            <span>Status Operasional: {formatOperationalStatus(unit.operational_status)}</span>
            <span aria-hidden="true">·</span>
            <span>Karakter Jenjang: {levelTone.characterLabel}</span>
          </div>

          <div className="pt-4 flex flex-wrap gap-3">
            <Link
              to={`/ppdb?kampus=${campus.slug}&jenjang=${unit.slug}`}
              className="px-5 py-3 text-sm font-semibold bg-[#C6A568] text-[#172B3A] rounded-md hover:opacity-95 transition-opacity whitespace-nowrap"
            >
              Daftar PPDB {unit.level_code} {campus.short_name}
            </Link>
            {primaryContact && (
              <a
                href={buildWhatsappUrl({
                  whatsappNumber: primaryContact.whatsapp_number,
                  campusName: campus.short_name,
                  educationLevelName: unit.level_name,
                  customMessage: primaryContact.default_message,
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-3 text-sm font-medium border border-white/30 text-white rounded-md hover:bg-white/10 transition-colors inline-flex items-center gap-2 whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 text-[#C6A568]" />
                <span>Konsultasi Jenjang {unit.level_code}</span>
              </a>
            )}
          </div>
        </div>
      </section>

      {/* Sibling Level Switcher Bar */}
      <div className="bg-white border-b border-[#172B3A]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center gap-2 overflow-x-auto">
          <span className="text-xs text-[#172B3A]/60 mr-2 shrink-0">Jenjang di {campus.short_name}:</span>
          {siblingUnits.map((sib) => (
            <Link
              key={sib.id}
              to={`/kampus/${campus.slug}/${sib.slug}`}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                sib.id === unit.id
                  ? 'bg-[#06452D] text-white'
                  : 'bg-[#FAF8F2] text-[#172B3A] hover:bg-[#172B3A]/8'
              }`}
            >
              {sib.level_code}
            </Link>
          ))}
        </div>
      </div>

      {/* Main Content */}
      <section className="py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-8 space-y-8">
            <div className="bg-white border border-[#172B3A]/12 rounded-lg p-6 sm:p-8 space-y-4">
              <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-[#C6A568]">
                <BookOpen className="w-4 h-4" />
                <span>Kurikulum & Target Pembelajaran</span>
              </div>
              <h2 className="font-serif-editorial text-2xl font-semibold text-[#172B3A]">
                Fokus Pembinaan {unit.unit_name}
              </h2>
              <p className="text-sm sm:text-base text-[#172B3A]/80 leading-relaxed">
                {unit.curriculum_summary ||
                  'Mengintegrasikan pendidikan iman, Islam, ihsan, adab sebelum ilmu, Al-Qur’an, serta penguatan akademik dan karakter.'}
              </p>
              {unit.learning_targets && (
                <div className="pt-4 border-t border-[#172B3A]/10">
                  <h3 className="text-sm font-semibold text-[#06452D]">Target Capaian Pendidikan</h3>
                  <p className="text-sm text-[#172B3A]/80 mt-2 leading-relaxed">{unit.learning_targets}</p>
                </div>
              )}
            </div>

            <div className="bg-white border border-[#172B3A]/12 rounded-lg p-6 sm:p-8 space-y-4">
              <h2 className="font-serif-editorial text-2xl font-semibold text-[#172B3A]">
                Komitmen Pembelajaran SQPS
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                {[
                  'Mengutamakan adab sebelum ilmu dalam keseharian belajar.',
                  'Pendidikan melalui keteladanan langsung para pendidik.',
                  'Pembinaan bertahap yang menghormati perkembangan unik tiap anak.',
                ].map((item) => (
                  <div key={item} className="p-4 bg-[#FAF8F2] rounded-md flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#06452D] shrink-0 mt-0.5" />
                    <p className="text-xs text-[#172B3A]/80 leading-relaxed">{item}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Sidebar: Tuition Inquiry & Campus Contacts */}
          <aside className="lg:col-span-4 space-y-6">
            <div className="bg-white border border-[#172B3A]/12 rounded-lg p-6 space-y-4">
              <p className="text-xs font-medium tracking-wider uppercase text-[#C6A568]">
                Biaya Pendidikan {unit.level_code}
              </p>
              <p className="text-sm text-[#172B3A]/75 leading-relaxed">
                Rincian biaya resmi untuk {unit.unit_name} disampaikan langsung oleh Admin {campus.short_name} sesuai ketentuan tahun ajaran berjalan.
              </p>
              {primaryContact && (
                <a
                  href={buildWhatsappUrl({
                    whatsappNumber: primaryContact.whatsapp_number,
                    campusName: campus.short_name,
                    educationLevelName: unit.level_name,
                    purpose: 'biaya',
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full px-4 py-3 text-xs font-semibold bg-[#06452D] text-white rounded-md hover:opacity-92 transition-opacity inline-flex items-center justify-center gap-2"
                >
                  <MessageCircle className="w-4 h-4 text-[#C6A568]" />
                  <span>Hubungi Admin untuk Informasi Biaya</span>
                </a>
              )}
            </div>

            <div className="bg-[#FAF8F2] border border-[#172B3A]/12 rounded-lg p-6 space-y-3">
              <p className="text-xs font-medium tracking-wider uppercase text-[#172B3A]/60">
                Admin Resmi {campus.short_name}
              </p>
              {contacts.map((ct) => (
                <a
                  key={ct.id}
                  href={buildWhatsappUrl({
                    whatsappNumber: ct.whatsapp_number,
                    campusName: campus.short_name,
                    educationLevelName: unit.level_name,
                    customMessage: ct.default_message,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block p-3.5 bg-white border border-[#172B3A]/10 rounded-md hover:border-[#06452D] transition-colors"
                >
                  <p className="text-sm font-semibold text-[#172B3A]">{ct.display_name}</p>
                  <p className="font-mono-data text-xs text-[#06452D] mt-0.5 flex items-center gap-1.5">
                    <Phone className="w-3 h-3" />
                    <span>{ct.phone_number}</span>
                  </p>
                </a>
              ))}
            </div>
          </aside>
        </div>
      </section>
    </PublicLayout>
  );
}
