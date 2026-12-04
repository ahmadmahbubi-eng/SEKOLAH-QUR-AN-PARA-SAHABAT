import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  Clock,
  Download,
  FileText,
  GraduationCap,
  MapPin,
  MessageCircle,
  Phone,
  Search,
} from 'lucide-react';
import { useSqps } from '../context/SqpsContext';
import { usePageSeo } from '../lib/seo';
import { buildWhatsappUrl, formatOperationalStatus } from '../lib/api';
import {
  OFFICIAL_ASSETS,
  OFFICIAL_BROCHURE_SPMB_2027,
  getOfficialUnitLogo,
} from '../lib/officialBranding';
import { PublicLayout } from '../components/public/PublicLayout';
import { MediaFrame } from '../components/public/MediaFrame';
import { OurSchoolStoriesSection } from '../components/public/OurSchoolStoriesSection';
import { FeeScheduleCard } from '../components/public/FeeScheduleCard';

export function HomePage() {
  const { data, loading } = useSqps();
  const [selectedCampusId, setSelectedCampusId] = useState<string | null>(null);
  const [feeCampusId, setFeeCampusId] = useState<string | null>(null);
  const [programTab, setProgramTab] = useState<'TK' | 'SD'>('TK');

  const org = data?.organization;
  const campuses = data?.campuses || [];
  const levels = data?.education_levels || [];
  const units = data?.units || [];
  const contacts = data?.contacts || [];
  const fees = data?.fees || [];
  const brochures = data?.brochures || [];
  const articles = data?.articles || [];
  const announcements = data?.announcements || [];
  const sections = data?.sections || [];

  usePageSeo({
    title: `${org?.official_name || "Sekolah Qur'an Para Sahabat"} (${org?.abbreviation || 'SQPS'}) — TK, SD, SMP & SMA Non Asrama`,
    description:
      org?.description ||
      'Jaringan sekolah Islam berbasis Al-Qur’an jenjang TK, SD, SMP, dan SMA Non Asrama di Pelayangan, Kampung Baru, dan Muara Bulian. SPMB 2027/2028 dibuka.',
  });

  const activeCampusPreview = useMemo(() => {
    if (selectedCampusId) {
      return campuses.find((c) => c.id === selectedCampusId) || campuses[0] || null;
    }
    return campuses[0] || null;
  }, [campuses, selectedCampusId]);

  const activeFeeCampus = useMemo(() => {
    if (feeCampusId) {
      return campuses.find((c) => c.id === feeCampusId) || campuses[0] || null;
    }
    return campuses[0] || null;
  }, [campuses, feeCampusId]);

  const heroSection = sections.find((s) => s.section_type === 'hero');
  const heroPayload = (heroSection?.published_payload || {}) as {
    headline?: string;
    subheadline?: string;
    primaryCta?: string;
    secondaryCta?: string;
  };

  const heroHeadline =
    heroPayload.headline ||
    org?.hero_headline ||
    'Membangun Generasi Qur’ani, Beradab, Cerdas, dan Siap Menghadapi Masa Depan.';
  const heroSubheadline =
    heroPayload.subheadline ||
    org?.hero_subheadline ||
    'Sekolah Qur’an Para Sahabat (SQPS) menyelenggarakan pendidikan TK, SD, SMP, dan SMA Non Asrama yang memadukan adab, tahsin & tahfizh terukur, bahasa Arab aktif, akademik, dan pengembangan karakter.';

  const customPublishedSections = sections.filter(
    (s) => s.campus_id === null && s.section_type === 'rich_text' && s.publication_status === 'published'
  );

  if (loading && !data) {
    return (
      <PublicLayout>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-5">
          <div className="h-9 w-2/3 bg-[#003D25]/10 rounded animate-pulse" />
          <div className="h-5 w-1/2 bg-[#003D25]/8 rounded animate-pulse" />
          <div className="h-[320px] w-full bg-[#F5F8F5] rounded-xl animate-pulse" />
        </div>
      </PublicLayout>
    );
  }

  return (
    <PublicLayout>
      {/* 01. BRIGHT PREMIUM HERO SECTION */}
      <section className="relative bg-white border-b border-[#003D25]/10 overflow-hidden">
        <div
          className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#003D25] via-[#008D43] to-[#C4A353]"
          aria-hidden="true"
        />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Hero Editorial Copy (7 cols) */}
            <div className="lg:col-span-7 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
                <img
                  src={org?.logo_url || OFFICIAL_ASSETS.mainLogo}
                  alt="Logo Resmi Sekolah Qur'an Para Sahabat (TK - SD - SMP - SMA)"
                  referrerPolicy="no-referrer"
                  className="h-14 sm:h-16 w-auto max-w-[250px] object-contain self-start"
                />
                <div className="sm:pl-4 sm:border-l sm:border-[#003D25]/15 space-y-0.5">
                  <p className="text-xs font-bold text-[#008D43]">
                    TK, SD, SMP & SMA Non Asrama
                  </p>
                  <p className="text-xs font-semibold text-[#003D25]">
                    SPMB Tahun Ajaran {OFFICIAL_BROCHURE_SPMB_2027.academicYear}
                  </p>
                </div>
              </div>

              <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.85rem] font-extrabold leading-[1.15] text-[#003D25]">
                {heroHeadline}
              </h1>

              <p className="text-sm sm:text-base text-[#17251D]/80 leading-relaxed max-w-2xl">
                {heroSubheadline}
              </p>

              <div className="py-3.5 px-4 rounded-xl bg-[#F5F8F5] border border-[#003D25]/10 space-y-1">
                <p className="text-sm font-bold text-[#003D25]">
                  “{org?.motto || 'Mencintai Allah dan Rasul Sekokoh Para Sahabat'}”
                </p>
                <p className="text-xs text-[#17251D]/75">
                  {org?.tagline || 'Tumbuh dengan Adab, Cerdas dengan Ilmu, Mulia dengan Al-Qur’an.'} ·{' '}
                  <strong className="text-[#008D43]">{OFFICIAL_BROCHURE_SPMB_2027.qualitySlogan}</strong>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to="/spmb"
                  className="px-6 py-3 text-sm font-bold bg-[#008D43] text-white rounded-lg hover:bg-[#007336] transition-colors inline-flex items-center gap-2 whitespace-nowrap shadow-sm"
                >
                  <span>{heroPayload.secondaryCta || `Daftar SPMB ${OFFICIAL_BROCHURE_SPMB_2027.academicYear}`}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href="#pilih-kampus"
                  className="px-5 py-3 text-sm font-semibold border border-[#003D25]/25 text-[#003D25] bg-white rounded-lg hover:bg-[#F5F8F5] transition-colors whitespace-nowrap"
                >
                  {heroPayload.primaryCta || 'Pilih Kampus SQPS'}
                </a>
                <a
                  href="#biaya-pendidikan"
                  className="px-4 py-3 text-sm font-semibold text-[#008D43] hover:underline whitespace-nowrap"
                >
                  Lihat Rincian Biaya
                </a>
              </div>
            </div>

            {/* Hero Focal Visual Anchor: Official SPMB 2027/2028 Brochure Card (5 cols) */}
            <div className="lg:col-span-5">
              <div className="bg-[#003D25] rounded-2xl p-4 sm:p-5 text-white border border-[#003D25]/15">
                <div className="flex items-center justify-between gap-3 mb-3">
                  <div>
                    <p className="text-[11px] font-bold text-[#F5ED00]">
                      Brosur Resmi SPMB {OFFICIAL_BROCHURE_SPMB_2027.academicYear}
                    </p>
                    <p className="text-xs text-white/80 mt-0.5">
                      {OFFICIAL_BROCHURE_SPMB_2027.registrationPeriod}
                    </p>
                  </div>
                  <div className="bg-white rounded-lg px-2.5 py-1.5 shrink-0 shadow-sm">
                    <img
                      src={org?.logo_url || OFFICIAL_ASSETS.mainLogo}
                      alt="Logo Resmi Sekolah Qur'an Para Sahabat"
                      referrerPolicy="no-referrer"
                      className="h-10 sm:h-11 w-auto max-w-[155px] object-contain"
                    />
                  </div>
                </div>
                <div className="rounded-xl overflow-hidden bg-white aspect-[4/3] sm:aspect-[16/11]">
                  <img
                    src={org?.hero_desktop_image_url || OFFICIAL_ASSETS.spmbBrochure2027}
                    alt="Brosur Resmi SPMB Sekolah Qur'an Para Sahabat Tahun Ajaran 2027/2028"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                <div className="mt-3.5 flex items-center justify-between gap-3 text-xs">
                  <a
                    href={OFFICIAL_ASSETS.spmbBrochure2027}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-semibold text-[#F5ED00] hover:underline"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Lihat / Unduh Brosur Penuh</span>
                  </a>
                  <Link to="/spmb" className="font-semibold text-white hover:text-[#F5ED00]">
                    Formulir Online →
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* Verified Live Database Structural Summary Strip (Zero Fabricated Counts) */}
          <div className="mt-8 pt-6 border-t border-[#003D25]/10 grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-3.5 rounded-xl bg-[#F5F8F5] border border-[#003D25]/8">
              <p className="font-mono-data text-2xl font-bold text-[#003D25]">{campuses.length}</p>
              <p className="text-xs text-[#17251D]/75 mt-0.5">Kampus Resmi di Batang Hari</p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F5F8F5] border border-[#003D25]/8">
              <p className="font-mono-data text-2xl font-bold text-[#003D25]">{units.length}</p>
              <p className="text-xs text-[#17251D]/75 mt-0.5">Unit Pendidikan Aktif (TK–SMA)</p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F5F8F5] border border-[#003D25]/8">
              <p className="font-mono-data text-2xl font-bold text-[#008D43]">{levels.length}</p>
              <p className="text-xs text-[#17251D]/75 mt-0.5">Jenjang Non Asrama Berjenjang</p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F5F8F5] border border-[#003D25]/8">
              <p className="font-mono-data text-2xl font-bold text-[#008D43]">{contacts.length}</p>
              <p className="text-xs text-[#17251D]/75 mt-0.5">Admin WhatsApp Terverifikasi</p>
            </div>
          </div>
        </div>
      </section>

      {/* 02. KENAPA MEMILIH SQPS (5 KEUNGGULAN RESMI) */}
      <section className="py-12 lg:py-16 bg-[#F5F8F5] border-b border-[#003D25]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-bold text-[#008D43]">Kenapa Memilih Kami</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#003D25] mt-1">
              Lima Pilar Utama Pendidikan Sekolah Qur’an Para Sahabat
            </h2>
          </div>

          <div className="mt-7 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            {OFFICIAL_BROCHURE_SPMB_2027.whyChooseUs.map((item, idx) => (
              <div
                key={item.title}
                className="bg-white border border-[#003D25]/10 rounded-xl p-5 flex flex-col justify-between gap-3"
              >
                <div>
                  <span className="font-mono-data text-xs font-bold text-[#C4A353]">0{idx + 1}</span>
                  <h3 className="font-display text-sm font-bold text-[#003D25] mt-2 leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#17251D]/75 mt-2 leading-relaxed">{item.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 03. JARINGAN MULTI-KAMPUS SQPS (INTERACTIVE SELECTOR) */}
      <section id="pilih-kampus" className="py-12 lg:py-16 bg-white border-b border-[#003D25]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#003D25]/10">
            <div>
              <p className="text-xs font-bold text-[#008D43]">Jaringan Multi-Kampus Resmi</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#003D25] mt-1">
                Pilih Kampus Sekolah Qur’an Para Sahabat
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[#17251D]/70 max-w-md">
              SQPS Pelayangan menyelenggarakan jenjang TK & SD. SQPS Kampung Baru dan SQPS Muara Bulian menyelenggarakan jenjang lengkap TK, SD, SMP, dan SMA.
            </p>
          </div>

          <div className="mt-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Campus Selector List (5 cols) */}
            <div className="lg:col-span-5 flex flex-col gap-3">
              {campuses.map((campus) => {
                const campusUnits = units.filter((u) => u.campus_id === campus.id);
                const campusContacts = contacts.filter((ct) => ct.campus_id === campus.id);
                const isSelected = activeCampusPreview?.id === campus.id;
                return (
                  <button
                    key={campus.id}
                    type="button"
                    onClick={() => setSelectedCampusId(campus.id)}
                    className={`w-full text-left p-5 rounded-xl border transition-colors ${
                      isSelected
                        ? 'bg-[#003D25] text-white border-[#003D25]'
                        : 'bg-[#F5F8F5] text-[#17251D] border-[#003D25]/12 hover:border-[#008D43]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className={`font-mono-data ${isSelected ? 'text-[#F5ED00]' : 'text-[#008D43] font-semibold'}`}>
                        {campus.code} · {campus.location_label}
                      </span>
                      <span className={isSelected ? 'text-white/80' : 'text-[#17251D]/65'}>
                        {formatOperationalStatus(campus.operational_status)}
                      </span>
                    </div>
                    <h3 className={`font-display text-lg font-bold mt-1.5 ${isSelected ? 'text-white' : 'text-[#003D25]'}`}>
                      {campus.short_name}
                    </h3>
                    <p className={`text-xs mt-1 line-clamp-2 ${isSelected ? 'text-white/80' : 'text-[#17251D]/70'}`}>
                      {campus.address || campus.location_label}
                    </p>
                    <div className={`mt-3 text-xs font-medium ${isSelected ? 'text-[#C4A353]' : 'text-[#003D25]'}`}>
                      Jenjang: {campusUnits.map((u) => u.level_code).join(' · ')} ({campusContacts.length} Admin)
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Campus Detail Card (7 cols) */}
            {activeCampusPreview && (
              <div className="lg:col-span-7 bg-[#F5F8F5] border border-[#003D25]/12 rounded-xl p-6 sm:p-7 flex flex-col justify-between gap-5">
                <div className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold text-[#008D43] inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        <span>{activeCampusPreview.location_label}</span>
                      </p>
                      <h3 className="font-display text-2xl font-bold text-[#003D25] mt-1">
                        {activeCampusPreview.full_name}
                      </h3>
                    </div>
                    <img
                      src={activeCampusPreview.logo_url || OFFICIAL_ASSETS.mainLogo}
                      alt={`Logo ${activeCampusPreview.short_name}`}
                      referrerPolicy="no-referrer"
                      className="h-12 w-auto object-contain bg-white rounded-lg p-1.5 border border-[#003D25]/10"
                    />
                  </div>

                  <p className="text-sm text-[#17251D]/80 leading-relaxed">
                    {activeCampusPreview.description}
                  </p>

                  {activeCampusPreview.address && (
                    <p className="text-xs text-[#17251D]/75 bg-white px-4 py-3 rounded-lg border border-[#003D25]/10">
                      <strong className="text-[#003D25]">Alamat Resmi:</strong> {activeCampusPreview.address}
                    </p>
                  )}

                  {/* Units grid for chosen campus */}
                  <div>
                    <p className="text-xs font-bold text-[#003D25] mb-2.5">
                      Jenjang Pendidikan di {activeCampusPreview.short_name}
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {units
                        .filter((u) => u.campus_id === activeCampusPreview.id)
                        .map((unit) => {
                          const logoInfo = getOfficialUnitLogo(unit.level_code);
                          return (
                            <Link
                              key={unit.id}
                              to={`/kampus/${activeCampusPreview.slug}/${unit.slug}`}
                              className="p-3 bg-white border border-[#003D25]/12 rounded-lg hover:border-[#008D43] transition-colors flex flex-col items-start gap-2"
                            >
                              <div className={`h-8 w-full flex items-center ${logoInfo.darkBg ? 'bg-[#003D25] rounded px-1.5' : ''}`}>
                                <img
                                  src={unit.logo_url || logoInfo.src}
                                  alt={unit.unit_name}
                                  referrerPolicy="no-referrer"
                                  className="h-7 w-auto object-contain"
                                />
                              </div>
                              <div>
                                <span className="text-sm font-bold text-[#003D25] block">{unit.level_code}</span>
                                <span className="text-[11px] text-[#008D43]">
                                  {formatOperationalStatus(unit.operational_status)}
                                </span>
                              </div>
                            </Link>
                          );
                        })}
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-[#003D25]/10 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Link
                      to={`/kampus/${activeCampusPreview.slug}`}
                      className="px-5 py-2.5 text-xs sm:text-sm font-bold bg-[#003D25] text-white rounded-lg hover:opacity-95 transition-opacity inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <span>Buka Halaman Kampus</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                    <Link
                      to={`/spmb?kampus=${activeCampusPreview.slug}`}
                      className="px-4 py-2.5 text-xs sm:text-sm font-semibold border border-[#008D43] text-[#003D25] bg-white rounded-lg hover:bg-[#008D43] hover:text-white transition-colors whitespace-nowrap"
                    >
                      Daftar SPMB Kampus Ini
                    </Link>
                  </div>

                  {(() => {
                    const primaryContact = contacts.find((ct) => ct.campus_id === activeCampusPreview.id && ct.is_active);
                    if (!primaryContact) return null;
                    return (
                      <a
                        href={buildWhatsappUrl({
                          whatsappNumber: primaryContact.whatsapp_number,
                          campusName: activeCampusPreview.short_name,
                          customMessage: primaryContact.default_message,
                        })}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-semibold text-[#008D43] hover:underline inline-flex items-center gap-1.5"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>
                          {primaryContact.display_name}: {primaryContact.phone_number}
                        </span>
                      </a>
                    );
                  })()}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 04. TARGET TAHFIZH BERJENJANG (TK -> SD -> SMP -> SMA + 17 JUZ MUTQIN) */}
      <section className="py-12 lg:py-16 bg-[#003D25] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-7 border-b border-white/15">
            <div className="max-w-2xl">
              <p className="text-xs font-bold text-[#F5ED00]">Target Tahfizh Lulusan</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
                Tahsin & Tahfizh Berjenjang, Terukur, dan Mutqin dari TK hingga SMA
              </h2>
            </div>
            <div className="bg-white/10 border border-[#C4A353]/40 rounded-xl px-4 py-3 max-w-md">
              <p className="text-xs font-bold text-[#F5ED00]">
                {OFFICIAL_BROCHURE_SPMB_2027.continuousTargetTitle}
              </p>
              <p className="text-xs text-white/85 mt-1 leading-relaxed">
                {OFFICIAL_BROCHURE_SPMB_2027.continuousTargetNote}
              </p>
            </div>
          </div>

          <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {OFFICIAL_BROCHURE_SPMB_2027.tahfizhTargets.map((item, idx) => {
              const logoInfo = getOfficialUnitLogo(item.levelCode);
              const levelObj = levels.find((l) => l.code === item.levelCode);
              const availableCampuses = campuses.filter((c) =>
                units.some((u) => u.campus_id === c.id && u.level_code === item.levelCode)
              );
              return (
                <div
                  key={item.levelCode}
                  className="bg-white text-[#17251D] rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-data text-xs font-bold text-[#C4A353]">Tahap 0{idx + 1}</span>
                      <span className="text-xs font-semibold text-[#008D43]">{availableCampuses.length} Kampus</span>
                    </div>
                    <div className={`mt-3 h-11 flex items-center ${logoInfo.darkBg ? 'bg-[#003D25] rounded-lg px-2.5' : ''}`}>
                      <img
                        src={logoInfo.src}
                        alt={`Logo ${item.levelCode} Qur'an Para Sahabat`}
                        referrerPolicy="no-referrer"
                        className="h-9 w-auto object-contain"
                      />
                    </div>
                    <h3 className="font-display text-lg font-bold text-[#003D25] mt-3">
                      {levelObj?.full_name || `${item.levelCode} Qur'an Para Sahabat`}
                    </h3>
                    <p className="text-sm font-bold text-[#008D43] mt-1">{item.target}</p>
                    <p className="text-xs text-[#17251D]/75 mt-1.5 leading-relaxed">{item.detail}</p>
                  </div>

                  <div className="pt-3 border-t border-[#003D25]/10 flex flex-wrap gap-2 text-xs">
                    {availableCampuses.map((c) => (
                      <Link
                        key={c.id}
                        to={`/kampus/${c.slug}/${item.levelCode.toLowerCase()}`}
                        className="font-semibold text-[#003D25] hover:text-[#008D43] hover:underline"
                      >
                        {c.short_name.replace('SQPS ', '')} →
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 05. PROGRAM UNGGULAN TK (13 PROGRAM) & SD (14 PROGRAM) + JAM OPERASIONAL */}
      <section className="py-12 lg:py-16 bg-white border-b border-[#003D25]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#003D25]/10">
            <div>
              <p className="text-xs font-bold text-[#008D43]">Program Pendidikan Resmi</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#003D25] mt-1">
                Program Unggulan TK & SD Qur’an Para Sahabat
              </h2>
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#F5F8F5] border border-[#003D25]/12 rounded-lg self-start">
              <button
                type="button"
                onClick={() => setProgramTab('TK')}
                className={`px-4 py-2 text-xs font-bold rounded-md transition-colors whitespace-nowrap ${
                  programTab === 'TK' ? 'bg-[#003D25] text-white' : 'text-[#17251D]/75 hover:text-[#003D25]'
                }`}
              >
                Program TK ({OFFICIAL_BROCHURE_SPMB_2027.tkPrograms.length})
              </button>
              <button
                type="button"
                onClick={() => setProgramTab('SD')}
                className={`px-4 py-2 text-xs font-bold rounded-md transition-colors whitespace-nowrap ${
                  programTab === 'SD' ? 'bg-[#003D25] text-white' : 'text-[#17251D]/75 hover:text-[#003D25]'
                }`}
              >
                Program SD ({OFFICIAL_BROCHURE_SPMB_2027.sdPrograms.length})
              </button>
            </div>
          </div>

          <div className="mt-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(programTab === 'TK' ? OFFICIAL_BROCHURE_SPMB_2027.tkPrograms : OFFICIAL_BROCHURE_SPMB_2027.sdPrograms).map(
                (prog, idx) => (
                  <div
                    key={prog}
                    className="p-3.5 rounded-xl bg-[#F5F8F5] border border-[#003D25]/10 flex items-start gap-3"
                  >
                    <span className="font-mono-data text-xs font-bold text-[#008D43] mt-0.5 shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="text-sm font-medium text-[#17251D] leading-snug">{prog}</span>
                  </div>
                )
              )}
            </div>

            {/* Official Operational Hours & Commitments Box */}
            <div className="lg:col-span-4 space-y-4">
              <div className="bg-[#F5F8F5] border border-[#003D25]/12 rounded-xl p-5 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-[#008D43]">
                  <Clock className="w-4 h-4" />
                  <span>Jam Operasional Belajar Resmi</span>
                </div>
                <div className="space-y-2.5 text-xs text-[#17251D]/85">
                  <div className="p-3 bg-white rounded-lg border border-[#003D25]/10">
                    <p className="font-bold text-[#003D25]">TK Qur’an Para Sahabat</p>
                    <p className="mt-0.5">
                      Pelayangan: {OFFICIAL_BROCHURE_SPMB_2027.operationalHours.pelayangan.TK} · Kampung Baru & Muara Bulian: {OFFICIAL_BROCHURE_SPMB_2027.operationalHours.kampungbaru.TK}
                    </p>
                  </div>
                  <div className="p-3 bg-white rounded-lg border border-[#003D25]/10">
                    <p className="font-bold text-[#003D25]">SD Qur’an Para Sahabat</p>
                    <p className="mt-0.5">
                      Kampung Baru & Muara Bulian: {OFFICIAL_BROCHURE_SPMB_2027.operationalHours.kampungbaru.SD} · Pelayangan: {OFFICIAL_BROCHURE_SPMB_2027.operationalHours.pelayangan.SD}
                    </p>
                  </div>
                  <div className="p-3 bg-white rounded-lg border border-[#003D25]/10">
                    <p className="font-bold text-[#003D25]">SMP & SMA Qur’an Para Sahabat</p>
                    <p className="mt-0.5">
                      Kampung Baru & Muara Bulian: {OFFICIAL_BROCHURE_SPMB_2027.operationalHours.kampungbaru.SMP}
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-[#003D25] text-white rounded-xl p-5 space-y-3">
                <p className="text-xs font-bold text-[#F5ED00]">Komitmen Pendidikan Kami</p>
                <ul className="space-y-2 text-sm">
                  {OFFICIAL_BROCHURE_SPMB_2027.educationCommitments.map((c) => (
                    <li key={c.num} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-[#F5ED00] shrink-0 mt-0.5" />
                      <span className="text-white/95">{c.title}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  to="/program"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F5ED00] hover:underline pt-1"
                >
                  <span>Pelajari Selengkapnya di Halaman Program</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 06. RINCIAN BIAYA PENDIDIKAN DINAMIS PER KAMPUS (SUPABASE DRIVEN) */}
      <section id="biaya-pendidikan" className="py-12 lg:py-16 bg-[#F5F8F5] border-b border-[#003D25]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-[#003D25]/10">
            <div>
              <p className="text-xs font-bold text-[#008D43]">Transparansi Biaya SPMB {OFFICIAL_BROCHURE_SPMB_2027.academicYear}</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#003D25] mt-1">
                Rincian Biaya Pendidikan Independen Per Kampus
              </h2>
              <p className="text-xs sm:text-sm text-[#17251D]/70 mt-1 max-w-2xl">
                Setiap kampus mengelola struktur biaya secara mandiri dari database resmi. Total biaya masuk sudah mencakup SPP bulan pertama sesuai rincian masing-masing unit.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-[#003D25]/12 rounded-lg self-start">
              {campuses.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setFeeCampusId(c.id)}
                  className={`px-3.5 py-2 text-xs font-bold rounded-md transition-colors whitespace-nowrap ${
                    activeFeeCampus?.id === c.id
                      ? 'bg-[#003D25] text-white'
                      : 'text-[#17251D]/75 hover:text-[#003D25]'
                  }`}
                >
                  {c.short_name.replace('SQPS ', '')}
                </button>
              ))}
            </div>
          </div>

          {activeFeeCampus && (
            <div className="mt-7 grid grid-cols-1 md:grid-cols-2 gap-5">
              {units
                .filter((u) => u.campus_id === activeFeeCampus.id)
                .map((unit) => {
                  const primaryContact =
                    contacts.find((ct) => ct.campus_id === activeFeeCampus.id && ct.is_active) || null;
                  return (
                    <FeeScheduleCard
                      key={unit.id}
                      campus={activeFeeCampus}
                      unit={unit}
                      fees={fees}
                      primaryContact={primaryContact}
                      compact
                    />
                  );
                })}
            </div>
          )}
        </div>
      </section>

      {/* Dynamic Published Custom Sections Created via Visual Smart CMS */}
      {customPublishedSections.length > 0 && (
        <section className="py-10 bg-white border-b border-[#003D25]/10">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            {customPublishedSections.map((sec) => {
              const payload = (sec.published_payload || {}) as { bodyText?: string };
              return (
                <div key={sec.id} className="bg-[#F5F8F5] border border-[#003D25]/10 rounded-xl p-6">
                  <h2 className="font-display text-xl font-bold text-[#003D25]">{sec.title}</h2>
                  {sec.subtitle && <p className="text-xs text-[#17251D]/70 mt-1">{sec.subtitle}</p>}
                  {payload.bodyText && (
                    <p className="text-sm text-[#17251D]/85 mt-3 leading-relaxed whitespace-pre-line">
                      {payload.bodyText}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 07. SPMB 2027/2028 ACTION BANNER (5 CTA BUTTONS + PERSYARATAN RESMI) */}
      <section className="py-12 lg:py-16 bg-white border-b border-[#003D25]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-[#003D25] text-white rounded-2xl p-6 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <p className="text-xs font-bold text-[#F5ED00]">
                Sistem Penerimaan Murid Baru (SPMB) · TA {OFFICIAL_BROCHURE_SPMB_2027.academicYear}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white leading-tight">
                Telah Dibuka Pendaftaran Murid Baru TK, SD, SMP & SMA Non Asrama
              </h2>
              <p className="text-sm text-white/85 leading-relaxed">
                Periode pendaftaran resmi: <strong className="text-[#F5ED00]">{OFFICIAL_BROCHURE_SPMB_2027.registrationPeriod}</strong>. Daftarkan putra-putri Anda secara daring dengan pilihan kampus dan jenjang yang sesuai.
              </p>

              {/* 5 Actionable SPMB CTA Buttons */}
              <div className="pt-2 flex flex-wrap items-center gap-2.5">
                <Link
                  to="/spmb"
                  className="px-5 py-2.5 text-xs sm:text-sm font-bold bg-[#F5ED00] text-[#003D25] rounded-lg hover:opacity-95 transition-opacity inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <span>Daftar SPMB Online</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/spmb?tab=status"
                  className="px-4 py-2.5 text-xs sm:text-sm font-semibold bg-white/15 text-white rounded-lg hover:bg-white/25 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>Cek Status</span>
                </Link>
                <a
                  href={OFFICIAL_ASSETS.spmbBrochure2027}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2.5 text-xs sm:text-sm font-semibold border border-white/30 text-white rounded-lg hover:bg-white/10 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh Brosur</span>
                </a>
                <Link
                  to="/brosur"
                  className="px-4 py-2.5 text-xs sm:text-sm font-semibold border border-white/30 text-white rounded-lg hover:bg-white/10 transition-colors whitespace-nowrap"
                >
                  Brosur Per Kampus
                </Link>
                <Link
                  to="/kontak"
                  className="px-4 py-2.5 text-xs sm:text-sm font-semibold border border-[#C4A353]/60 text-[#F5ED00] rounded-lg hover:bg-white/10 transition-colors whitespace-nowrap"
                >
                  Hubungi Admin
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white text-[#17251D] rounded-xl p-5 space-y-3">
              <p className="text-xs font-bold text-[#008D43]">Ringkasan Persyaratan SPMB TK & SD</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <p className="font-bold text-[#003D25] mb-1.5">Persyaratan TK</p>
                  <ul className="space-y-1 text-[#17251D]/80">
                    {OFFICIAL_BROCHURE_SPMB_2027.spmbRequirements.TK.items.map((req) => (
                      <li key={req} className="flex items-start gap-1.5">
                        <Check className="w-3.5 h-3.5 text-[#008D43] shrink-0 mt-0.5" />
                        <span>{req}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="font-bold text-[#003D25] mb-1.5">Persyaratan SD</p>
                  <ul className="space-y-1 text-[#17251D]/80">
                    {OFFICIAL_BROCHURE_SPMB_2027.spmbRequirements.SD.items.map((req) => (
                      <li key={req} className="flex items-start gap-1.5">
                        <Check className="w-3.5 h-3.5 text-[#008D43] shrink-0 mt-0.5" />
                        <span>{req}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <p className="text-[11px] text-[#17251D]/70 pt-2 border-t border-[#003D25]/10">
                Catatan kebijakan: <strong>{OFFICIAL_BROCHURE_SPMB_2027.spmbRequirements.TK.note}</strong>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 08. GALERI KEGIATAN & OUR SCHOOL, OUR STORIES */}
      <OurSchoolStoriesSection />

      {/* 09. BERITA, PENGUMUMAN & BROSUR DIGITAL */}
      <section className="py-12 lg:py-16 bg-white border-t border-[#003D25]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#003D25]/10">
            <div>
              <p className="text-xs font-bold text-[#008D43]">Berita & Pengumuman Resmi</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#003D25] mt-1">
                Kabar Terbaru dari Jaringan Kampus SQPS
              </h2>
            </div>
            <Link
              to="/berita"
              className="text-xs sm:text-sm font-semibold text-[#008D43] hover:underline inline-flex items-center gap-1"
            >
              <span>Lihat Semua Berita</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="mt-7 grid grid-cols-1 lg:grid-cols-12 gap-7">
            <div className="lg:col-span-8 divide-y divide-[#003D25]/10">
              {articles.slice(0, 3).map((art) => (
                <article key={art.id} className="py-5 first:pt-0 flex flex-col sm:flex-row gap-4">
                  <div className="sm:w-44 shrink-0">
                    <MediaFrame
                      src={art.featured_image_url}
                      alt={art.title}
                      aspectClass="aspect-[4/3]"
                      className="rounded-lg"
                    />
                  </div>
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#17251D]/60">
                      <span className="font-semibold text-[#008D43]">{art.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{campuses.find((c) => c.id === art.campus_id)?.short_name || 'Website Pusat SQPS'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {new Date(art.published_at || art.created_at).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-[#003D25] mt-1">
                      <Link to={`/berita?artikel=${art.slug}`} className="hover:text-[#008D43] transition-colors">
                        {art.title}
                      </Link>
                    </h3>
                    <p className="text-xs sm:text-sm text-[#17251D]/75 mt-1.5 line-clamp-2 leading-relaxed">
                      {art.excerpt}
                    </p>
                  </div>
                </article>
              ))}
            </div>

            <div className="lg:col-span-4 space-y-4">
              <div className="bg-[#F5F8F5] border border-[#003D25]/12 rounded-xl p-5">
                <p className="text-xs font-bold text-[#008D43]">Pengumuman Resmi</p>
                <div className="mt-3 space-y-3 divide-y divide-[#003D25]/10">
                  {announcements.map((ann) => (
                    <div key={ann.id} className="pt-3 first:pt-0">
                      <h3 className="text-sm font-bold text-[#003D25]">{ann.title}</h3>
                      <p className="text-xs text-[#17251D]/75 mt-1 leading-relaxed">{ann.body}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                <Link
                  to="/kalender"
                  className="p-4 bg-white border border-[#003D25]/12 rounded-xl hover:border-[#008D43] transition-colors flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <Calendar className="w-5 h-5 text-[#008D43]" />
                    <div>
                      <p className="text-sm font-bold text-[#003D25]">Kalender Akademik</p>
                      <p className="text-xs text-[#17251D]/65">Agenda pendidikan & jadwal SPMB</p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#008D43]" />
                </Link>
                <Link
                  to="/brosur"
                  className="p-4 bg-white border border-[#003D25]/12 rounded-xl hover:border-[#008D43] transition-colors flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <FileText className="w-5 h-5 text-[#008D43]" />
                    <div>
                      <p className="text-sm font-bold text-[#003D25]">Brosur Digital ({brochures.length})</p>
                      <p className="text-xs text-[#17251D]/65">Brosur resmi TA {OFFICIAL_BROCHURE_SPMB_2027.academicYear}</p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#008D43]" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 10. CONTACT CENTER MULTI-KAMPUS RESMI */}
      <section className="py-12 lg:py-16 bg-[#F5F8F5] border-t border-[#003D25]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#003D25]/10">
            <div>
              <p className="text-xs font-bold text-[#008D43]">Contact Center Multi-Kampus</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#003D25] mt-1">
                Hubungi Admin Resmi Setiap Kampus SQPS
              </h2>
            </div>
            <Link
              to="/kontak"
              className="text-xs sm:text-sm font-semibold text-[#008D43] hover:underline inline-flex items-center gap-1"
            >
              <span>Lihat Semua Kontak & Peta</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="mt-7 grid grid-cols-1 md:grid-cols-3 gap-5">
            {campuses.map((campus) => {
              const campusContacts = contacts.filter((c) => c.campus_id === campus.id && c.is_active);
              const campusUnits = units.filter((u) => u.campus_id === campus.id);
              return (
                <div
                  key={campus.id}
                  className="bg-white border border-[#003D25]/12 rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs text-[#17251D]/60">
                      <span className="font-mono-data font-semibold text-[#008D43]">{campus.code}</span>
                      <span>{campusUnits.map((u) => u.level_code).join(' · ')}</span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-[#003D25] mt-1">{campus.short_name}</h3>
                    <p className="text-xs text-[#17251D]/75 mt-1 leading-relaxed">
                      {campus.address || campus.location_label}
                    </p>
                  </div>
                  <div className="space-y-2 pt-3 border-t border-[#003D25]/10">
                    {campusContacts.length === 0 ? (
                      <p className="text-xs text-[#17251D]/60">Kontak belum tersedia.</p>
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
                          className="flex items-center justify-between gap-2 text-xs py-2 px-3 rounded-lg bg-[#F5F8F5] hover:bg-[#008D43] hover:text-white transition-colors group"
                        >
                          <span className="font-semibold truncate">{ct.display_name}</span>
                          <span className="font-mono-data shrink-0 inline-flex items-center gap-1 text-[#003D25] group-hover:text-[#F5ED00]">
                            <Phone className="w-3 h-3" />
                            {ct.phone_number}
                          </span>
                        </a>
                      ))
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
