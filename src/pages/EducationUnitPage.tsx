import React, { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Clock,
  MessageCircle,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { useSqps } from '../context/SqpsContext';
import { usePageSeo } from '../lib/seo';
import { buildWhatsappUrl, formatOperationalStatus } from '../lib/api';
import { OFFICIAL_BROCHURE_SPMB_2027, getOfficialUnitLogo } from '../lib/officialBranding';
import { PublicLayout } from '../components/public/PublicLayout';
import { FeeScheduleCard } from '../components/public/FeeScheduleCard';

const LEVEL_BANNER_MAP: Record<string, { eyebrow: string; characterLabel: string }> = {
  TK: {
    eyebrow: 'Pendidikan Anak Usia Dini · Ceria, Hangat & Ramah Anak',
    characterLabel: 'Ceria, hangat, ramah anak',
  },
  SD: {
    eyebrow: 'Pendidikan Dasar Qur’ani · Aktif, Kreatif & Menyenangkan',
    characterLabel: 'Aktif, kreatif, menyenangkan',
  },
  SMP: {
    eyebrow: 'Pendidikan Menengah Pertama · Berkarakter, Dinamis & Inspiratif',
    characterLabel: 'Berkarakter, dinamis, inspiratif',
  },
  SMA: {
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
        <div className="max-w-7xl mx-auto px-4 py-16">
          <div className="h-8 w-1/3 bg-[#003D25]/10 rounded animate-pulse" />
        </div>
      </PublicLayout>
    );
  }

  if (!campus || !unit) {
    return (
      <PublicLayout>
        <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
          <h1 className="font-display text-3xl font-bold text-[#003D25]">
            Unit Pendidikan Tidak Ditemukan
          </h1>
          <p className="text-sm text-[#17251D]/70">
            Jenjang pendidikan yang Anda cari tidak tersedia pada kampus ini atau belum dipublikasikan.
          </p>
          <Link
            to="/kampus"
            className="px-5 py-2.5 text-sm font-semibold bg-[#008D43] text-white rounded-lg inline-block"
          >
            Lihat Semua Kampus
          </Link>
        </div>
      </PublicLayout>
    );
  }

  const levelTone = LEVEL_BANNER_MAP[unit.level_code] || LEVEL_BANNER_MAP.SD;
  const logoInfo = getOfficialUnitLogo(unit.level_code);
  const primaryContact = contacts[0] || null;
  const fees = data?.fees || [];
  const levelPrograms =
    unit.level_code === 'TK'
      ? OFFICIAL_BROCHURE_SPMB_2027.tkPrograms
      : unit.level_code === 'SD'
      ? OFFICIAL_BROCHURE_SPMB_2027.sdPrograms
      : [];

  return (
    <PublicLayout activeCampus={campus} activeUnit={unit}>
      {/* Unit Hero Banner */}
      <section className="bg-[#003D25] text-white py-10 sm:py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8 space-y-4">
              <Link
                to={`/kampus/${campus.slug}`}
                className="inline-flex items-center gap-1.5 text-xs text-white/80 hover:text-[#F5ED00] transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali ke {campus.short_name}</span>
              </Link>

              <p className="text-xs font-bold text-[#F5ED00]">{levelTone.eyebrow}</p>
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold leading-tight">
                {unit.unit_name}
              </h1>
              <p className="text-sm sm:text-base text-white/85 max-w-2xl leading-relaxed">
                {unit.profile_summary}
              </p>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/85">
                <span>Lokasi: {campus.location_label}</span>
                <span aria-hidden="true">·</span>
                <span>Status: {formatOperationalStatus(unit.operational_status)}</span>
                {unit.accreditation_verified && unit.accreditation_label && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-[#F5ED00] font-semibold">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      {unit.accreditation_label}
                    </span>
                  </>
                )}
              </div>

              <div className="pt-2 flex flex-wrap gap-3">
                <Link
                  to={`/spmb?kampus=${campus.slug}&jenjang=${unit.slug}`}
                  className="px-5 py-2.5 text-sm font-bold bg-[#F5ED00] text-[#003D25] rounded-lg hover:opacity-95 transition-opacity whitespace-nowrap"
                >
                  Daftar SPMB {unit.level_code} {campus.short_name}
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
                    className="px-5 py-2.5 text-sm font-semibold border border-white/30 text-white rounded-lg hover:bg-white/10 transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4 text-[#F5ED00]" />
                    <span>Konsultasi Jenjang {unit.level_code}</span>
                  </a>
                )}
              </div>
            </div>

            <div className="lg:col-span-4 flex justify-start lg:justify-end">
              <div className="bg-white rounded-2xl p-5 w-full max-w-xs text-center space-y-3 text-[#17251D]">
                <div className={`py-2 px-3 rounded-xl inline-flex items-center justify-center ${logoInfo.darkBg ? 'bg-[#003D25]' : 'bg-white'}`}>
                  <img
                    src={unit.logo_url || logoInfo.src}
                    alt={`Logo ${unit.unit_name}`}
                    referrerPolicy="no-referrer"
                    className="h-14 w-auto object-contain"
                  />
                </div>
                {unit.study_schedule && (
                  <div className="text-xs text-[#17251D]/80 pt-2 border-t border-[#003D25]/10">
                    <p className="font-bold text-[#008D43] inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Jam Operasional</span>
                    </p>
                    <p className="mt-1">{unit.study_schedule}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Sibling Level Switcher Bar */}
      <div className="bg-[#F5F8F5] border-b border-[#003D25]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center gap-2 overflow-x-auto">
          <span className="text-xs font-semibold text-[#17251D]/70 mr-1 shrink-0">
            Jenjang di {campus.short_name}:
          </span>
          {siblingUnits.map((sib) => (
            <Link
              key={sib.id}
              to={`/kampus/${campus.slug}/${sib.slug}`}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-lg whitespace-nowrap transition-colors ${
                sib.id === unit.id
                  ? 'bg-[#003D25] text-white'
                  : 'bg-white border border-[#003D25]/12 text-[#003D25] hover:border-[#008D43]'
              }`}
            >
              {sib.level_code}
            </Link>
          ))}
        </div>
      </div>

      {/* Main Content */}
      <section className="py-12 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-[#F5F8F5] border border-[#003D25]/12 rounded-xl p-6 space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold text-[#008D43]">
                <BookOpen className="w-4 h-4" />
                <span>Kurikulum & Target Pembelajaran</span>
              </div>
              <h2 className="font-display text-2xl font-bold text-[#003D25]">
                Fokus Pembinaan {unit.unit_name}
              </h2>
              <p className="text-sm text-[#17251D]/85 leading-relaxed">
                {unit.curriculum_summary ||
                  'Mengintegrasikan pendidikan iman, Islam, ihsan, adab sebelum ilmu, tahsin & tahfizh terukur, serta penguatan akademik.'}
              </p>

              {unit.learning_targets && (
                <div className="pt-3 border-t border-[#003D25]/10">
                  <h3 className="text-xs font-bold text-[#008D43]">Target Capaian Pendidikan & Tahfizh</h3>
                  <p className="text-sm text-[#17251D]/85 mt-1 leading-relaxed">{unit.learning_targets}</p>
                </div>
              )}

              {(unit.full_day_enabled || unit.nap_program_enabled) && (
                <div className="pt-3 border-t border-[#003D25]/10 text-xs text-[#003D25] space-y-1">
                  <p className="font-bold text-[#008D43]">Pengaturan Layanan Belajar Unit</p>
                  <p>
                    {unit.full_day_enabled ? 'Program Full Day aktif sesuai jadwal sekolah.' : ''}
                    {unit.full_day_enabled && unit.nap_program_enabled ? ' · ' : ''}
                    {unit.nap_program_enabled ? 'Program Tidur Siang terjadwal aktif untuk kelas yang sesuai.' : ''}
                  </p>
                </div>
              )}
            </div>

            {levelPrograms.length > 0 && (
              <div className="bg-white border border-[#003D25]/12 rounded-xl p-6 space-y-4">
                <h2 className="font-display text-xl font-bold text-[#003D25]">
                  Program Unggulan {unit.level_code} Qur’an Para Sahabat ({levelPrograms.length} Program)
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {levelPrograms.map((item, idx) => (
                    <div
                      key={item}
                      className="p-3 bg-[#F5F8F5] rounded-lg border border-[#003D25]/8 flex items-start gap-2.5 text-xs text-[#17251D]"
                    >
                      <span className="font-mono-data font-bold text-[#008D43] shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {unit.spmb_requirements && (
              <div className="bg-[#F5F8F5] border border-[#003D25]/12 rounded-xl p-6 space-y-3">
                <h2 className="font-display text-xl font-bold text-[#003D25]">
                  Persyaratan SPMB {unit.level_code}
                </h2>
                <ul className="space-y-2 text-sm text-[#17251D]/85">
                  {unit.spmb_requirements
                    .split('\n')
                    .map((line) => line.trim())
                    .filter(Boolean)
                    .map((line) => (
                      <li key={line} className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-[#008D43] shrink-0 mt-0.5" />
                        <span>{line}</span>
                      </li>
                    ))}
                </ul>
                {unit.payment_policy_note && (
                  <p className="text-xs text-[#17251D]/70 pt-3 border-t border-[#003D25]/10">
                    Catatan kebijakan: <strong>{unit.payment_policy_note}</strong>
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Right Sidebar: Dynamic Fees Card & Contacts */}
          <aside className="lg:col-span-5 space-y-5">
            <FeeScheduleCard
              campus={campus}
              unit={unit}
              fees={fees}
              primaryContact={primaryContact}
            />

            <div className="bg-[#F5F8F5] border border-[#003D25]/12 rounded-xl p-5 space-y-3">
              <p className="text-xs font-bold text-[#008D43]">Admin Resmi {campus.short_name}</p>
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
                  className="block p-3.5 bg-white border border-[#003D25]/12 rounded-lg hover:border-[#008D43] transition-colors"
                >
                  <p className="text-sm font-bold text-[#003D25]">{ct.display_name}</p>
                  <p className="font-mono-data text-xs font-semibold text-[#008D43] mt-0.5 flex items-center gap-1.5">
                    <Phone className="w-3 h-3" />
                    <span>{ct.phone_number}</span>
                  </p>
                  <p className="text-[11px] text-[#17251D]/60 mt-0.5">{ct.service_hours}</p>
                </a>
              ))}
            </div>
          </aside>
        </div>
      </section>
    </PublicLayout>
  );
}
