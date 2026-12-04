import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowUpRight, Menu, ShieldCheck, X } from 'lucide-react';
import { useSqps } from '../../context/SqpsContext';
import { OFFICIAL_ASSETS, OFFICIAL_BROCHURE_SPMB_2027 } from '../../lib/officialBranding';
import { SmartFloatingWhatsApp } from './SmartFloatingWhatsApp';
import type { Campus, CampusEducationUnit } from '../../types/sqps';

interface PublicLayoutProps {
  children: React.ReactNode;
  activeCampus?: Campus | null;
  activeUnit?: CampusEducationUnit | null;
}

export function PublicLayout({ children, activeCampus = null, activeUnit = null }: PublicLayoutProps) {
  const { data } = useSqps();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const org = data?.organization;
  const globalTheme = data?.themes.find((t) => t.scope === 'global');
  const campusTheme = activeCampus
    ? data?.themes.find((t) => t.scope === 'campus' && t.campus_id === activeCampus.id)
    : null;
  const campuses = data?.campuses || [];
  const socialAccounts = data?.social_accounts || [];

  const headerLogo =
    activeUnit?.logo_url ||
    campusTheme?.logo_url ||
    activeCampus?.logo_url ||
    globalTheme?.logo_url ||
    org?.logo_url ||
    OFFICIAL_ASSETS.mainLogo;

  const footerLogo =
    globalTheme?.footer_logo_url ||
    globalTheme?.logo_url ||
    org?.logo_url ||
    OFFICIAL_ASSETS.mainLogo;

  const navItems = activeCampus
    ? [
        { label: 'Profil Kampus', to: `/kampus/${activeCampus.slug}` },
        { label: 'Jenjang', to: `/kampus/${activeCampus.slug}#jenjang` },
        { label: 'Biaya', to: `/kampus/${activeCampus.slug}#biaya` },
        { label: 'Galeri', to: `/galeri?kampus=${activeCampus.slug}` },
        { label: 'Kontak', to: `/kontak?kampus=${activeCampus.slug}` },
      ]
    : [
        { label: 'Beranda', to: '/' },
        { label: 'Kampus', to: '/kampus' },
        { label: 'Program', to: '/program' },
        { label: 'Brosur', to: '/brosur' },
        { label: 'Berita', to: '/berita' },
      ];

  const mobileAllLinks = [
    { label: 'Beranda', to: '/' },
    { label: 'Tentang SQPS', to: '/tentang' },
    { label: 'Jaringan Kampus', to: '/kampus' },
    { label: 'Program & Kurikulum', to: '/program' },
    { label: 'Galeri Kegiatan', to: '/galeri' },
    { label: 'Berita & Pengumuman', to: '/berita' },
    { label: 'Kalender Akademik', to: '/kalender' },
    { label: 'Brosur Digital', to: '/brosur' },
    { label: 'SPMB 2027/2028', to: '/spmb' },
    { label: 'Kontak Resmi', to: '/kontak' },
    { label: 'Portal Admin', to: '/admin/login' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[var(--sqps-bg)] text-[var(--sqps-ink)]">
      {/* Top SPMB Announcement Strip (non-sticky so mobile sticky height stays strictly compact) */}
      <div className="bg-[#003D25] text-white text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-semibold text-[#F5ED00]">SPMB {OFFICIAL_BROCHURE_SPMB_2027.academicYear} Dibuka</span>
            <span aria-hidden="true" className="text-white/40">·</span>
            <span className="text-white/90">{OFFICIAL_BROCHURE_SPMB_2027.registrationPeriod}</span>
            <span aria-hidden="true" className="hidden sm:inline text-white/40">·</span>
            <span className="hidden sm:inline text-white/80">TK, SD, SMP & SMA Non Asrama</span>
          </div>
          <Link
            to={activeCampus ? `/spmb?kampus=${activeCampus.slug}` : '/spmb'}
            className="font-semibold text-[#F5ED00] hover:underline whitespace-nowrap"
          >
            Daftar SPMB Online →
          </Link>
        </div>
      </div>

      {/* Crisp White 3-Zone Top Bar */}
      <header
        className="sticky top-0 z-40 border-b border-[#003D25]/10 bg-white/95 backdrop-blur-sm"
        style={{ backgroundColor: 'var(--sqps-header)' }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[68px] sm:h-[72px] flex items-center justify-between gap-6">
          {/* Zone 1: Official SQPS Logo (Full Horizontal Wordmark, Never Distorted) */}
          <Link
            to={activeCampus ? `/kampus/${activeCampus.slug}` : '/'}
            className="inline-flex items-center gap-3 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#003D25]"
          >
            <img
              src={headerLogo}
              alt={activeCampus ? `Logo ${activeCampus.short_name}` : "Logo Resmi Sekolah Qur'an Para Sahabat"}
              referrerPolicy="no-referrer"
              className="h-11 sm:h-12 w-auto max-w-[175px] sm:max-w-[205px] object-contain"
            />
            {activeCampus && (
              <span className="hidden sm:inline-flex items-center gap-2 pl-3 border-l border-[#003D25]/15 font-display text-sm font-bold tracking-tight text-[#003D25]">
                {activeCampus.short_name}
              </span>
            )}
          </Link>

          {/* Zone 2: Clean Single-Line Nav Links */}
          <nav
            aria-label="Navigasi Utama"
            className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#17251D]/80"
          >
            {navItems.map((item) => {
              const isActive = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors duration-150 ${
                    isActive
                      ? 'text-[#003D25] font-semibold border-[#008D43]'
                      : 'border-transparent hover:text-[#003D25] hover:border-[#C4A353]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary SPMB CTA + Mobile Trigger */}
          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              to={activeCampus ? `/spmb?kampus=${activeCampus.slug}` : '/spmb'}
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-white rounded-lg hover:opacity-95 transition-opacity whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#003D25]"
              style={{ backgroundColor: 'var(--sqps-button)' }}
            >
              Daftar SPMB
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden p-2 min-h-[44px] min-w-[44px] flex items-center justify-center text-[#003D25] hover:bg-[#F5F8F5] rounded-lg transition-colors"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[#003D25]/10 bg-white px-4 py-4 shadow-lg">
            <div className="grid grid-cols-2 gap-1.5">
              {mobileAllLinks.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3 py-2.5 text-sm font-medium text-[#17251D] hover:bg-[#F5F8F5] hover:text-[#003D25] rounded-lg transition-colors"
                >
                  {item.label}
                </Link>
              ))}
            </div>
            {campuses.length > 0 && (
              <div className="mt-4 pt-3 border-t border-[#003D25]/10">
                <p className="text-xs font-semibold text-[#17251D]/60 mb-2 px-3">Jaringan Kampus SQPS</p>
                <div className="flex flex-col gap-1">
                  {campuses.map((c) => (
                    <Link
                      key={c.id}
                      to={`/kampus/${c.slug}`}
                      onClick={() => setMobileMenuOpen(false)}
                      className="px-3 py-2 text-sm font-medium text-[#003D25] hover:bg-[#F5F8F5] rounded-lg flex items-center justify-between gap-2"
                    >
                      <span>{c.short_name}</span>
                      <span className="text-xs text-[#17251D]/60 truncate">{c.location_label}</span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </header>

      {/* Secondary Context Breadcrumb on Campus / Unit Pages */}
      {activeCampus && (
        <div className="border-b border-[#003D25]/10 bg-[#F5F8F5]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#17251D]/75">
            <div className="flex items-center gap-2 flex-wrap">
              <Link to="/" className="font-semibold text-[#003D25] hover:underline whitespace-nowrap">
                ← Website Pusat SQPS
              </Link>
              <span aria-hidden="true">/</span>
              <Link to={`/kampus/${activeCampus.slug}`} className="hover:text-[#003D25]">
                {activeCampus.full_name}
              </Link>
              {activeUnit && (
                <>
                  <span aria-hidden="true">/</span>
                  <span className="font-semibold text-[#008D43]">{activeUnit.level_name}</span>
                </>
              )}
            </div>
            <Link
              to={`/spmb?kampus=${activeCampus.slug}${activeUnit ? `&jenjang=${activeUnit.slug}` : ''}`}
              className="font-semibold text-[#008D43] hover:underline whitespace-nowrap"
            >
              SPMB {activeCampus.short_name} →
            </Link>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Official Green Institutional Footer */}
      <footer className="text-white/90 mt-14" style={{ backgroundColor: 'var(--sqps-footer)' }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 pb-10 border-b border-white/15">
            {/* Official Brand Column */}
            <div className="lg:col-span-4 space-y-3.5">
              <div className="inline-flex items-center bg-white rounded-xl px-4 py-2.5 shadow-sm">
                <img
                  src={footerLogo}
                  alt="Logo Resmi Sekolah Qur'an Para Sahabat"
                  referrerPolicy="no-referrer"
                  className="h-14 sm:h-16 w-auto max-w-[240px] object-contain"
                />
              </div>
              <p className="font-display text-lg font-bold text-white">
                {org?.official_name || "Sekolah Qur'an Para Sahabat"}
              </p>
              <p className="text-sm text-[#F5ED00] font-medium">
                “{org?.motto || 'Mencintai Allah dan Rasul Sekokoh Para Sahabat'}”
              </p>
              <p className="text-xs text-white/80 leading-relaxed max-w-sm">
                {org?.tagline || 'Tumbuh dengan Adab, Cerdas dengan Ilmu, Mulia dengan Al-Qur’an.'} · Fasilitas Berkembang, Kualitas Diutamakan.
              </p>
              <p className="text-xs text-white/65">TK, SD, SMP dan SMA Non Asrama · Bahasa Indonesia (EN / AR Siap Ekspansi)</p>
            </div>

            {/* Dynamic Multi-Campus Directory */}
            <div className="lg:col-span-4 space-y-3">
              <h3 className="text-sm font-bold text-[#C4A353]">Jaringan Kampus SQPS</h3>
              <ul className="space-y-3 text-xs text-white/80">
                {campuses.map((campus) => (
                  <li key={campus.id} className="leading-relaxed">
                    <Link
                      to={`/kampus/${campus.slug}`}
                      className="text-sm font-semibold text-white hover:text-[#F5ED00] transition-colors block"
                    >
                      {campus.short_name}
                    </Link>
                    <p className="text-white/70 mt-0.5">{campus.address || campus.location_label}</p>
                  </li>
                ))}
              </ul>
            </div>

            {/* Navigation Links */}
            <div className="lg:col-span-2 space-y-3">
              <h3 className="text-sm font-bold text-[#C4A353]">Navigasi</h3>
              <ul className="space-y-2 text-xs sm:text-sm text-white/80">
                <li><Link to="/tentang" className="hover:text-[#F5ED00] transition-colors">Tentang SQPS</Link></li>
                <li><Link to="/kampus" className="hover:text-[#F5ED00] transition-colors">Daftar Kampus</Link></li>
                <li><Link to="/program" className="hover:text-[#F5ED00] transition-colors">Program Pendidikan</Link></li>
                <li><Link to="/brosur" className="hover:text-[#F5ED00] transition-colors">Brosur Digital</Link></li>
                <li><Link to="/spmb" className="hover:text-[#F5ED00] transition-colors">SPMB 2027/2028</Link></li>
                <li><Link to="/berita" className="hover:text-[#F5ED00] transition-colors">Berita & Agenda</Link></li>
                <li><Link to="/kontak" className="hover:text-[#F5ED00] transition-colors">Contact Center</Link></li>
              </ul>
            </div>

            {/* Official Social Channels */}
            <div className="lg:col-span-2 space-y-3">
              <h3 className="text-sm font-bold text-[#C4A353]">Media Sosial Resmi</h3>
              <ul className="space-y-2 text-xs text-white/80">
                {socialAccounts.map((acc) => (
                  <li key={acc.id}>
                    <a
                      href={acc.profile_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[#F5ED00] transition-colors inline-flex items-center gap-1"
                    >
                      <span className="truncate max-w-[170px]">{acc.handle}</span>
                      <ArrowUpRight className="w-3.5 h-3.5 shrink-0 opacity-75" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="pt-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-white/65">
            <p>
              © {new Date().getFullYear()} {org?.official_name || "Sekolah Qur'an Para Sahabat"} (SQPS). Hak cipta dilindungi.
            </p>
            <Link
              to="/admin/login"
              className="inline-flex items-center gap-1.5 text-white/80 hover:text-[#F5ED00] transition-colors"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Portal Manajemen Admin</span>
            </Link>
          </div>
        </div>
      </footer>

      <SmartFloatingWhatsApp activeCampus={activeCampus} activeUnit={activeUnit} />
    </div>
  );
}
