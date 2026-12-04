import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Compass,
  FileText,
  GraduationCap,
  HeartHandshake,
  MapPin,
  MessageCircle,
  Phone,
  Sparkles,
} from 'lucide-react';
import { useSqps } from '../context/SqpsContext';
import { usePageSeo } from '../lib/seo';
import { buildWhatsappUrl, formatOperationalStatus } from '../lib/api';
import { PublicLayout } from '../components/public/PublicLayout';
import { MediaFrame } from '../components/public/MediaFrame';
import { OurSchoolStoriesSection } from '../components/public/OurSchoolStoriesSection';

const EDITORIAL_QURAN_IMG = '/src/assets/images/sqps_quran_study_1796345999555.jpg';
const EDITORIAL_CRAFT_IMG = '/src/assets/images/sqps_learning_craft_1796346000989.jpg';

export function HomePage() {
  const { data, loading } = useSqps();
  const [selectedCampusId, setSelectedCampusId] = useState<string | null>(null);

  const org = data?.organization;
  const campuses = data?.campuses || [];
  const levels = data?.education_levels || [];
  const units = data?.units || [];
  const contacts = data?.contacts || [];
  const programs = data?.programs || [];
  const articles = data?.articles || [];
  const announcements = data?.announcements || [];
  const sections = data?.sections || [];

  usePageSeo({
    title: `${org?.official_name || "Sekolah Qur'an Para Sahabat"} (${org?.abbreviation || 'SQPS'}) — Jaringan Pendidikan Islam Berbasis Al-Qur'an`,
    description:
      org?.description ||
      'Jaringan sekolah Islam berbasis Al-Qur’an jenjang TK, SD, SMP, dan SMA di Pelayangan, Kampung Baru, dan Muara Bulian.',
  });

  const activeCampusPreview = useMemo(() => {
    if (selectedCampusId) {
      return campuses.find((c) => c.id === selectedCampusId) || campuses[0] || null;
    }
    return campuses[0] || null;
  }, [campuses, selectedCampusId]);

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
    'Pendidikan yang menumbuhkan iman, membentuk karakter, mengembangkan potensi, dan mendekatkan anak kepada Al-Qur’an.';

  // Custom published rich-text sections added via Smart CMS
  const customPublishedSections = sections.filter(
    (s) => s.campus_id === null && s.section_type === 'rich_text' && s.publication_status === 'published'
  );

  if (loading && !data) {
    return (
      <PublicLayout>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 space-y-6">
          <div className="h-10 w-2/3 bg-[#172B3A]/8 rounded animate-pulse" />
          <div className="h-5 w-1/2 bg-[#172B3A]/6 rounded animate-pulse" />
          <div className="h-[380px] w-full bg-[#172B3A]/6 rounded-lg animate-pulse" />
        </div>
      </PublicLayout>
    );
  }

  return (
    <PublicLayout>
      {/* 01. CINEMATIC HERO SECTION */}
      <section className="relative overflow-hidden bg-[#06452D] text-white">
        {/* Background Media with Measured Contrast Scrim */}
        <div className="absolute inset-0">
          {org?.hero_mode === 'video' && org.hero_video_url ? (
            <video
              src={org.hero_video_url}
              poster={org.hero_desktop_image_url}
              autoPlay
              muted
              loop
              playsInline
              className="w-full h-full object-cover"
            />
          ) : (
            <img
              src={org?.hero_desktop_image_url || '/src/assets/images/sqps_hero_editorial_1796345998956.jpg'}
              alt="Ilustrasi editorial arsitektur pendidikan Sekolah Qur'an Para Sahabat"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          )}
          <div
            className="absolute inset-0 bg-gradient-to-r from-[#042D1D]/92 via-[#06452D]/75 to-[#06452D]/35"
            aria-hidden="true"
          />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28 lg:py-32">
          <div className="max-w-3xl">
            <p className="text-xs sm:text-sm font-medium tracking-[0.16em] uppercase text-[#C6A568]">
              {org?.official_name || "Sekolah Qur'an Para Sahabat"} · {org?.positioning || 'Premium Islamic Education Network'}
            </p>
            <h1 className="font-serif-editorial text-3xl sm:text-5xl lg:text-[3.4rem] font-semibold leading-[1.14] text-white mt-4">
              {heroHeadline}
            </h1>
            <p className="text-base sm:text-lg text-white/85 leading-relaxed mt-6 max-w-2xl">
              {heroSubheadline}
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <a
                href="#pilih-kampus"
                className="px-6 py-3.5 text-sm font-semibold bg-[#C6A568] text-[#172B3A] rounded-md hover:bg-[#d3b67c] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
              >
                <span>{heroPayload.primaryCta || 'Pilih Kampus'}</span>
                <ArrowRight className="w-4 h-4" />
              </a>
              <Link
                to="/ppdb"
                className="px-6 py-3.5 text-sm font-semibold bg-white/12 text-white border border-white/30 rounded-md hover:bg-white/20 transition-colors whitespace-nowrap"
              >
                {heroPayload.secondaryCta || 'Daftar Sekarang'}
              </Link>
            </div>
          </div>
        </div>

        {/* Actual Database Structural Strip (Zero Fabricated Metrics) */}
        <div className="relative border-t border-white/15 bg-[#042D1D]/80 backdrop-blur-sm">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <p className="font-mono-data text-2xl font-medium text-[#C6A568]">{campuses.length}</p>
              <p className="text-xs text-white/75 mt-0.5">Kampus Terintegrasi</p>
            </div>
            <div>
              <p className="font-mono-data text-2xl font-medium text-[#C6A568]">{units.length}</p>
              <p className="text-xs text-white/75 mt-0.5">Unit Pendidikan Aktif (TK–SMA)</p>
            </div>
            <div>
              <p className="font-mono-data text-2xl font-medium text-[#C6A568]">{levels.length}</p>
              <p className="text-xs text-white/75 mt-0.5">Jenjang Berkesinambungan</p>
            </div>
            <div>
              <p className="font-mono-data text-2xl font-medium text-[#C6A568]">{contacts.length}</p>
              <p className="text-xs text-white/75 mt-0.5">Kontak Admin Resmi Terverifikasi</p>
            </div>
          </div>
        </div>
      </section>

      {/* 02. EDITORIAL MOTTO & INSTITUTIONAL IDENTITY */}
      <section className="py-16 lg:py-24 bg-[#FAF8F2]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
            <div className="lg:col-span-5">
              <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#C6A568]">
                Identitas & Motto Pendidikan
              </p>
              <blockquote className="mt-4 pt-6 pb-6 border-y border-[#172B3A]/15">
                <p className="font-serif-editorial italic text-2xl sm:text-3xl text-[#06452D] leading-snug">
                  “{org?.motto || 'Mencintai Allah dan Rasul Sekokoh Para Sahabat.'}”
                </p>
              </blockquote>
              <p className="mt-5 text-sm font-semibold text-[#172B3A]">
                {org?.tagline || 'Tumbuh dengan Adab, Cerdas dengan Ilmu, Mulia dengan Al-Qur’an.'}
              </p>
            </div>

            <div className="lg:col-span-7 space-y-5">
              <h2 className="font-serif-editorial text-2xl sm:text-3xl font-semibold text-[#172B3A]">
                Satu Jaringan Pendidikan Al-Qur’an, Beragam Kampus, Satu Standar Pengasuhan.
              </h2>
              <p className="text-base text-[#172B3A]/80 leading-relaxed max-w-prose">
                {org?.description}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 border-t border-[#172B3A]/10">
                <div>
                  <p className="font-mono-data text-xs text-[#C6A568]">01</p>
                  <h3 className="font-sans text-sm font-semibold text-[#172B3A] mt-1">Adab Sebelum Ilmu</h3>
                  <p className="text-xs text-[#172B3A]/70 mt-1.5 leading-relaxed">
                    Menempatkan akhlak, adab kepada Allah, Rasul, orang tua, dan guru sebagai fondasi belajar.
                  </p>
                </div>
                <div>
                  <p className="font-mono-data text-xs text-[#C6A568]">02</p>
                  <h3 className="font-sans text-sm font-semibold text-[#172B3A] mt-1">Keteladanan Pendidik</h3>
                  <p className="text-xs text-[#172B3A]/70 mt-1.5 leading-relaxed">
                    Pembinaan karakter tumbuh melalui contoh nyata keseharian guru yang hangat dan ramah anak.
                  </p>
                </div>
                <div>
                  <p className="font-mono-data text-xs text-[#C6A568]">03</p>
                  <h3 className="font-sans text-sm font-semibold text-[#172B3A] mt-1">Sesuai Tahapan Usia</h3>
                  <p className="text-xs text-[#172B3A]/70 mt-1.5 leading-relaxed">
                    Pendekatan belajar dirancang proporsional dari TK, SD, SMP, hingga SMA bersama orang tua.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 03. PREMIUM INTERACTIVE MULTI-CAMPUS SELECTOR */}
      <section id="pilih-kampus" className="py-16 lg:py-24 bg-white border-y border-[#172B3A]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#172B3A]/10">
            <div>
              <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#C6A568]">
                Pilih Kampus SQPS
              </p>
              <h2 className="font-serif-editorial text-3xl sm:text-4xl font-semibold text-[#172B3A] mt-2">
                Jaringan Kampus Sekolah Qur’an Para Sahabat
              </h2>
            </div>
            <p className="text-sm text-[#172B3A]/70 max-w-md">
              Setiap kampus memiliki halaman resmi, unit pendidikan TK–SMA, dan layanan admin tersendiri dalam satu ekosistem terpadu.
            </p>
          </div>

          {/* Interactive Campus Tabs + Detailed Asymmetric Showcase */}
          <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            {/* Campus List Selector (5 cols) */}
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
                    className={`w-full text-left p-5 rounded-lg border transition-all duration-150 ${
                      isSelected
                        ? 'bg-[#06452D] text-white border-[#06452D]'
                        : 'bg-[#FAF8F2] text-[#172B3A] border-[#172B3A]/12 hover:border-[#06452D]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span
                        className={`font-mono-data text-xs ${
                          isSelected ? 'text-[#C6A568]' : 'text-[#172B3A]/55'
                        }`}
                      >
                        {campus.code} · {campus.location_label}
                      </span>
                      <span
                        className={`text-xs ${
                          isSelected ? 'text-white/80' : 'text-[#06452D]'
                        }`}
                      >
                        {formatOperationalStatus(campus.operational_status)}
                      </span>
                    </div>
                    <h3
                      className={`font-serif-editorial text-xl font-semibold mt-1.5 ${
                        isSelected ? 'text-white' : 'text-[#172B3A]'
                      }`}
                    >
                      {campus.short_name}
                    </h3>
                    <div
                      className={`mt-3 flex flex-wrap items-center gap-2 text-xs ${
                        isSelected ? 'text-white/80' : 'text-[#172B3A]/65'
                      }`}
                    >
                      <span>Jenjang: {campusUnits.map((u) => u.level_code).join(' · ') || 'Belum tersedia'}</span>
                      <span aria-hidden="true">/</span>
                      <span>{campusContacts.length} Kontak Admin</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Selected Campus Spotlight Panel (7 cols) */}
            {activeCampusPreview && (
              <div className="lg:col-span-7 bg-[#FAF8F2] border border-[#172B3A]/12 rounded-lg overflow-hidden flex flex-col">
                <MediaFrame
                  src={activeCampusPreview.hero_image_url}
                  alt={`Ilustrasi editorial ${activeCampusPreview.full_name}`}
                  aspectClass="aspect-[16/8]"
                />
                <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between gap-6">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#172B3A]/60">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#06452D]" />
                        {activeCampusPreview.location_label}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-data">{activeCampusPreview.code}</span>
                    </div>
                    <h3 className="font-serif-editorial text-2xl sm:text-3xl font-semibold text-[#172B3A] mt-2">
                      {activeCampusPreview.full_name}
                    </h3>
                    <p className="text-sm text-[#172B3A]/75 leading-relaxed mt-3">
                      {activeCampusPreview.description}
                    </p>

                    {/* Dynamic Education Units for this Campus */}
                    <div className="mt-6">
                      <p className="text-xs font-medium text-[#172B3A]/60 mb-2.5">
                        Unit Pendidikan di {activeCampusPreview.short_name}
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        {units
                          .filter((u) => u.campus_id === activeCampusPreview.id)
                          .map((unit) => (
                            <Link
                              key={unit.id}
                              to={`/kampus/${activeCampusPreview.slug}/${unit.slug}`}
                              className="px-3.5 py-2.5 bg-white border border-[#172B3A]/12 rounded-md hover:border-[#06452D] transition-colors flex flex-col"
                            >
                              <span className="text-sm font-semibold text-[#06452D]">{unit.level_code}</span>
                              <span className="text-[11px] text-[#172B3A]/60 mt-0.5">
                                {formatOperationalStatus(unit.operational_status)}
                              </span>
                            </Link>
                          ))}
                      </div>
                    </div>
                  </div>

                  {/* Direct Campus Actions & Official Contacts */}
                  <div className="pt-5 border-t border-[#172B3A]/10 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <Link
                        to={`/kampus/${activeCampusPreview.slug}`}
                        className="px-5 py-2.5 text-sm font-medium bg-[#06452D] text-white rounded-md hover:opacity-92 transition-opacity inline-flex items-center gap-2 whitespace-nowrap"
                      >
                        <span>Kunjungi Website Kampus</span>
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                      <Link
                        to={`/ppdb?kampus=${activeCampusPreview.slug}`}
                        className="px-4 py-2.5 text-sm font-medium border border-[#06452D]/30 text-[#06452D] rounded-md hover:bg-white transition-colors whitespace-nowrap"
                      >
                        Daftar PPDB Kampus Ini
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
                          className="text-xs font-medium text-[#06452D] hover:underline inline-flex items-center gap-1.5"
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
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 04. EDUCATION LEVELS CONTINUUM (TK, SD, SMP, SMA) */}
      <section className="py-16 lg:py-24 bg-[#FAF8F2]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#C6A568]">
              Jenjang Pendidikan Berkesinambungan
            </p>
            <h2 className="font-serif-editorial text-3xl sm:text-4xl font-semibold text-[#172B3A] mt-2">
              Pendampingan Bertahap Sesuai Fitrah dan Usia Peserta Didik
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {levels.map((level, idx) => {
              const matchingUnitsCount = units.filter((u) => u.education_level_id === level.id).length;
              return (
                <div
                  key={level.id}
                  className="bg-white border border-[#172B3A]/10 rounded-lg p-6 flex flex-col justify-between gap-5"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs text-[#172B3A]/55">
                      <span className="font-mono-data">0{idx + 1}</span>
                      <span>{matchingUnitsCount} Kampus</span>
                    </div>
                    <h3 className="font-serif-editorial text-2xl font-semibold text-[#06452D] mt-3">
                      {level.name}
                    </h3>
                    <p className="text-xs font-medium text-[#C6A568] mt-1">{level.age_character}</p>
                    <p className="text-sm text-[#172B3A]/75 leading-relaxed mt-3">
                      {level.description}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-[#172B3A]/8 flex flex-wrap gap-2">
                    {campuses.map((c) => (
                      <Link
                        key={c.id}
                        to={`/kampus/${c.slug}/${level.slug}`}
                        className="text-xs text-[#06452D] hover:underline"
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

      {/* 05. PENDIDIKAN AL-QUR'AN, ADAB & INOVASI (ASYMMETRIC EDITORIAL SPREAD) */}
      <section className="py-16 lg:py-24 bg-white border-t border-[#172B3A]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          {/* Spread A: Pendidikan Al-Qur'an & Adab */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6">
              <MediaFrame
                src={EDITORIAL_QURAN_IMG}
                alt="Ilustrasi editorial mushaf Al-Qur'an dan pembelajaran di SQPS"
                aspectClass="aspect-[4/3]"
                caption="Ilustrasi editorial pembelajaran Al-Qur'an — dapat diganti dengan dokumentasi resmi melalui Media Center."
              />
            </div>
            <div className="lg:col-span-6 space-y-5">
              <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#C6A568]">
                Pendidikan Al-Qur’an & Adab
              </p>
              <h2 className="font-serif-editorial text-3xl font-semibold text-[#172B3A]">
                Mendekatkan Hati Anak kepada Al-Qur’an dengan Keteladanan dan Kasih Sayang
              </h2>
              <p className="text-sm sm:text-base text-[#172B3A]/75 leading-relaxed">
                Tahsin dan tahfizh di SQPS dibangun tanpa tekanan yang merusak kecintaan belajar anak. Setiap peserta didik dibimbing mengenal makhraj dengan benar, mencintai tilawah, serta menumbuhkan adab Qur’ani terhadap orang tua, guru, dan teman sebaya.
              </p>
              <ul className="space-y-3 pt-2 text-sm text-[#172B3A]/80">
                <li className="flex items-start gap-3">
                  <BookOpen className="w-4 h-4 text-[#06452D] mt-1 shrink-0" />
                  <span>Tahsin Al-Qur’an bertahap dan tahfizh yang menghormati ritme perkembangan setiap anak.</span>
                </li>
                <li className="flex items-start gap-3">
                  <HeartHandshake className="w-4 h-4 text-[#06452D] mt-1 shrink-0" />
                  <span>Pendidikan ramah anak, budaya pencegahan bullying, dan komunikasi terbuka bersama orang tua.</span>
                </li>
                <li className="flex items-start gap-3">
                  <GraduationCap className="w-4 h-4 text-[#06452D] mt-1 shrink-0" />
                  <span>Penguatan Bahasa Arab dan pendidikan akademik yang terarah menuju kesiapan masa depan.</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="sqps-hairline-gold" aria-hidden="true" />

          {/* Spread B: Inovasi Pendidikan & Pengembangan Potensi */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 order-2 lg:order-1 space-y-5">
              <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#C6A568]">
                Kurikulum & Pengembangan Potensi
              </p>
              <h2 className="font-serif-editorial text-3xl font-semibold text-[#172B3A]">
                Menumbuhkan Nalar Ilmiah, Kreativitas, dan Kemandirian Hidup
              </h2>
              <p className="text-sm sm:text-base text-[#172B3A]/75 leading-relaxed">
                Selain penguatan iman dan adab, jaringan SQPS mengembangkan program akademik, life skills, olahraga, kreativitas, hingga arsitektur program inovasi seperti STEAM, robotik, dan literasi digital yang diaktifkan secara bertahap sesuai kesiapan setiap kampus.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                {programs.slice(0, 6).map((prog) => (
                  <div
                    key={prog.id}
                    className="p-3.5 bg-[#FAF8F2] border border-[#172B3A]/10 rounded-md"
                  >
                    <p className="font-mono-data text-[11px] text-[#C6A568]">{prog.category_code}</p>
                    <p className="text-sm font-semibold text-[#172B3A] mt-0.5">{prog.title}</p>
                  </div>
                ))}
              </div>
              <div className="pt-2">
                <Link
                  to="/program"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#06452D] hover:underline"
                >
                  <span>Pelajari seluruh program pendidikan SQPS</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
            <div className="lg:col-span-6 order-1 lg:order-2">
              <MediaFrame
                src={EDITORIAL_CRAFT_IMG}
                alt="Ilustrasi editorial ruang belajar kreatif dan eksplorasi sains anak"
                aspectClass="aspect-[4/3]"
                caption="Ilustrasi editorial kegiatan eksplorasi dan kreativitas anak."
              />
            </div>
          </div>
        </div>
      </section>

      {/* Dynamic Published Custom Sections Created via Smart CMS */}
      {customPublishedSections.length > 0 && (
        <section className="py-12 bg-[#FAF8F2] border-t border-[#172B3A]/10">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            {customPublishedSections.map((sec) => {
              const payload = (sec.published_payload || {}) as { bodyText?: string };
              return (
                <div key={sec.id} className="bg-white border border-[#172B3A]/10 rounded-lg p-6 sm:p-8">
                  <h2 className="font-serif-editorial text-2xl font-semibold text-[#172B3A]">
                    {sec.title}
                  </h2>
                  {sec.subtitle && <p className="text-sm text-[#172B3A]/65 mt-1">{sec.subtitle}</p>}
                  {payload.bodyText && (
                    <p className="text-sm sm:text-base text-[#172B3A]/80 mt-4 leading-relaxed whitespace-pre-line">
                      {payload.bodyText}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 06. OUR SCHOOL, OUR STORIES */}
      <OurSchoolStoriesSection />

      {/* 07. BERITA, PENGUMUMAN & AGENDA */}
      <section className="py-16 lg:py-24 bg-white border-t border-[#172B3A]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-[#172B3A]/10">
            <div>
              <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#C6A568]">
                Berita & Pengumuman
              </p>
              <h2 className="font-serif-editorial text-3xl font-semibold text-[#172B3A] mt-2">
                Kabar Terbaru dari Jaringan Kampus SQPS
              </h2>
            </div>
            <Link
              to="/berita"
              className="text-sm font-medium text-[#06452D] hover:underline inline-flex items-center gap-1.5"
            >
              <span>Lihat Semua Berita</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8 divide-y divide-[#172B3A]/10">
              {articles.slice(0, 4).map((art) => (
                <article key={art.id} className="py-6 first:pt-0 flex flex-col sm:flex-row gap-5">
                  <div className="sm:w-48 shrink-0">
                    <MediaFrame
                      src={art.featured_image_url}
                      alt={art.title}
                      aspectClass="aspect-[4/3]"
                      className="rounded-md"
                    />
                  </div>
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#172B3A]/55">
                      <span>{art.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {campuses.find((c) => c.id === art.campus_id)?.short_name || 'Website Pusat SQPS'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {new Date(art.published_at || art.created_at).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                    <h3 className="font-serif-editorial text-xl font-semibold text-[#172B3A] mt-1.5">
                      <Link to={`/berita?artikel=${art.slug}`} className="hover:text-[#06452D] transition-colors">
                        {art.title}
                      </Link>
                    </h3>
                    <p className="text-sm text-[#172B3A]/75 mt-2 line-clamp-2 leading-relaxed">
                      {art.excerpt}
                    </p>
                  </div>
                </article>
              ))}
            </div>

            {/* Right Column: Official Announcements + Quick Academic Links */}
            <div className="lg:col-span-4 space-y-6">
              <div className="bg-[#FAF8F2] border border-[#172B3A]/12 rounded-lg p-6">
                <p className="text-xs font-medium tracking-wider uppercase text-[#C6A568]">
                  Pengumuman Resmi
                </p>
                <div className="mt-4 space-y-4 divide-y divide-[#172B3A]/10">
                  {announcements.map((ann) => (
                    <div key={ann.id} className="pt-4 first:pt-0">
                      <h3 className="text-sm font-semibold text-[#172B3A]">{ann.title}</h3>
                      <p className="text-xs text-[#172B3A]/75 mt-1.5 leading-relaxed">{ann.body}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3">
                <Link
                  to="/kalender"
                  className="p-4 bg-white border border-[#172B3A]/12 rounded-lg hover:border-[#06452D] transition-colors flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <Calendar className="w-5 h-5 text-[#06452D]" />
                    <div>
                      <p className="text-sm font-semibold text-[#172B3A]">Kalender Akademik</p>
                      <p className="text-xs text-[#172B3A]/60">Agenda pendidikan & jadwal PPDB</p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#06452D]" />
                </Link>
                <Link
                  to="/brosur"
                  className="p-4 bg-white border border-[#172B3A]/12 rounded-lg hover:border-[#06452D] transition-colors flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <FileText className="w-5 h-5 text-[#06452D]" />
                    <div>
                      <p className="text-sm font-semibold text-[#172B3A]">Brosur Digital</p>
                      <p className="text-xs text-[#172B3A]/60">Informasi per kampus & jenjang</p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#06452D]" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 08. DYNAMIC MULTI-CAMPUS CONTACT CENTER & PPDB CTA */}
      <section className="py-16 lg:py-24 bg-[#FAF8F2] border-t border-[#172B3A]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#C6A568]">
                Contact Center Multi-Kampus
              </p>
              <h2 className="font-serif-editorial text-3xl font-semibold text-[#172B3A]">
                Konsultasikan Pendidikan Putra-Putri Anda Bersama Admin Resmi Kampus
              </h2>
              <p className="text-sm text-[#172B3A]/75 leading-relaxed">
                Pilih kampus terdekat untuk mendapatkan informasi lengkap penerimaan peserta didik baru, jadwal silaturahmi, maupun rincian biaya pendidikan yang resmi dikonfirmasi.
              </p>
              <div className="pt-3 flex flex-wrap gap-3">
                <Link
                  to="/ppdb"
                  className="px-5 py-3 text-sm font-semibold bg-[#06452D] text-white rounded-md hover:opacity-92 transition-opacity whitespace-nowrap"
                >
                  Mulai Pendaftaran PPDB Online
                </Link>
                <Link
                  to="/kontak"
                  className="px-5 py-3 text-sm font-medium border border-[#172B3A]/20 text-[#172B3A] rounded-md hover:bg-white transition-colors whitespace-nowrap"
                >
                  Lihat Semua Kontak
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 md:grid-cols-3 gap-4">
              {campuses.map((campus) => {
                const campusContacts = contacts.filter((c) => c.campus_id === campus.id && c.is_active);
                return (
                  <div
                    key={campus.id}
                    className="bg-white border border-[#172B3A]/12 rounded-lg p-5 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <p className="font-mono-data text-[11px] text-[#172B3A]/55">{campus.code}</p>
                      <h3 className="font-serif-editorial text-lg font-semibold text-[#172B3A] mt-0.5">
                        {campus.short_name}
                      </h3>
                      <p className="text-xs text-[#172B3A]/60 mt-0.5">{campus.location_label}</p>
                    </div>
                    <div className="space-y-2 pt-3 border-t border-[#172B3A]/8">
                      {campusContacts.length === 0 ? (
                        <p className="text-xs text-[#172B3A]/55">Kontak belum tersedia.</p>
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
                            className="flex items-center justify-between gap-2 text-xs py-1.5 px-2.5 rounded bg-[#FAF8F2] hover:bg-[#06452D] hover:text-white transition-colors group"
                          >
                            <span className="font-medium truncate">{ct.display_name}</span>
                            <span className="font-mono-data shrink-0 inline-flex items-center gap-1 text-[#06452D] group-hover:text-[#C6A568]">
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
        </div>
      </section>
    </PublicLayout>
  );
}
