import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowUpRight, Menu, ShieldCheck, X } from 'lucide-react';
import { useSqps } from '../../context/SqpsContext';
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
  const campuses = data?.campuses || [];
  const socialAccounts = data?.social_accounts || [];

  const navItems = activeCampus
    ? [
        { label: 'Beranda Kampus', to: `/kampus/${activeCampus.slug}` },
        { label: 'Jenjang', to: `/kampus/${activeCampus.slug}#jenjang` },
        { label: 'Kurikulum', to: `/kampus/${activeCampus.slug}#kurikulum` },
        { label: 'Galeri', to: `/galeri?kampus=${activeCampus.slug}` },
        { label: 'Kontak', to: `/kontak?kampus=${activeCampus.slug}` },
      ]
    : [
        { label: 'Beranda', to: '/' },
        { label: 'Kampus', to: '/kampus' },
        { label: 'Pendidikan', to: '/program' },
        { label: 'Galeri', to: '/galeri' },
        { label: 'Berita', to: '/berita' },
      ];

  const mobileAllLinks = [
    { label: 'Beranda', to: '/' },
    { label: 'Tentang Kami', to: '/tentang' },
    { label: 'Kampus SQPS', to: '/kampus' },
    { label: 'Program & Kurikulum', to: '/program' },
    { label: 'Galeri & Stories', to: '/galeri' },
    { label: 'Berita & Pengumuman', to: '/berita' },
    { label: 'Kalender Akademik', to: '/kalender' },
    { label: 'Brosur Digital', to: '/brosur' },
    { label: 'Kontak Resmi', to: '/kontak' },
    { label: 'Portal Admin', to: '/admin/login' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[var(--sqps-ivory)] text-[var(--sqps-navy)]">
      {/* Strict 3-Zone Editorial Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-[#FAF8F2]/95 backdrop-blur-sm border-b border-[#172B3A]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line brand wordmark */}
          <Link
            to={activeCampus ? `/kampus/${activeCampus.slug}` : '/'}
            className="font-serif-editorial text-lg sm:text-xl font-semibold tracking-tight text-[var(--sqps-primary)] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#06452D]"
          >
            {activeCampus ? activeCampus.short_name : org?.abbreviation || 'SQPS'}
          </Link>

          {/* Zone 2: Clean single-line text nav links */}
          <nav
            aria-label="Navigasi Utama"
            className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#172B3A]/80"
          >
            {navItems.map((item) => {
              const isActive = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors duration-150 ${
                    isActive
                      ? 'text-[var(--sqps-primary)] border-[var(--sqps-accent)]'
                      : 'border-transparent hover:text-[var(--sqps-primary)] hover:border-[#C6A568]/60'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Zone 3: Single primary CTA + Mobile Drawer Trigger */}
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to={activeCampus ? `/ppdb?kampus=${activeCampus.slug}` : '/ppdb'}
              className="px-4 py-2 text-sm font-medium bg-[var(--sqps-primary)] text-white rounded-md hover:opacity-92 transition-opacity duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#06452D]"
            >
              Daftar PPDB
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden p-2 min-h-[44px] min-w-[44px] flex items-center justify-center text-[#172B3A] hover:text-[var(--sqps-primary)] transition-colors"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[#172B3A]/10 bg-white px-4 py-4">
            <div className="grid grid-cols-2 gap-2">
              {mobileAllLinks.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3 py-2.5 text-sm font-medium text-[#172B3A] hover:bg-[#FAF8F2] hover:text-[var(--sqps-primary)] rounded-md transition-colors"
                >
                  {item.label}
                </Link>
              ))}
            </div>
            {campuses.length > 0 && (
              <div className="mt-4 pt-4 border-t border-[#172B3A]/10">
                <p className="text-xs font-medium text-[#172B3A]/60 mb-2 px-3">Pilih Kampus</p>
                <div className="flex flex-col gap-1">
                  {campuses.map((c) => (
                    <Link
                      key={c.id}
                      to={`/kampus/${c.slug}`}
                      onClick={() => setMobileMenuOpen(false)}
                      className="px-3 py-2 text-sm text-[var(--sqps-primary)] hover:bg-[#FAF8F2] rounded-md flex items-center justify-between"
                    >
                      <span>{c.short_name}</span>
                      <span className="text-xs text-[#172B3A]/55">{c.location_label}</span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </header>

      {/* Secondary Context Strip for Independent Campus Pages or Transparent Preview Notice */}
      {(activeCampus || data?.mode === 'preview') && (
        <div className="border-b border-[#172B3A]/8 bg-white/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-3 text-xs text-[#172B3A]/70">
            <div className="flex items-center gap-2 flex-wrap">
              {activeCampus ? (
                <>
                  <Link
                    to="/"
                    className="font-medium text-[var(--sqps-primary)] hover:underline whitespace-nowrap"
                  >
                    ← Kembali ke Website Pusat SQPS
                  </Link>
                  <span aria-hidden="true">/</span>
                  <span>{activeCampus.full_name}</span>
                  {activeUnit && (
                    <>
                      <span aria-hidden="true">/</span>
                      <span className="font-medium text-[#172B3A]">{activeUnit.level_name}</span>
                    </>
                  )}
                </>
              ) : (
                <span>
                  {org?.official_name || "Sekolah Qur'an Para Sahabat"} · {campuses.length} Kampus ·{' '}
                  {data?.units.length || 0} Unit Pendidikan
                </span>
              )}
            </div>

            {data?.mode === 'preview' && (
              <div className="flex items-center gap-3">
                <span className="text-[#172B3A]/65">
                  Mode Preview Aktif — Data awal SQPS (belum terhubung ke Supabase produksi)
                </span>
                <Link
                  to="/admin/login"
                  className="font-medium text-[var(--sqps-primary)] hover:underline whitespace-nowrap"
                >
                  Masuk Dashboard →
                </Link>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Institutional Editorial Footer */}
      <footer className="bg-[#172B3A] text-white/85 mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 pb-12 border-b border-white/12">
            {/* Brand Column */}
            <div className="lg:col-span-4 space-y-4">
              <p className="font-serif-editorial text-2xl font-semibold text-white">
                {org?.official_name || "Sekolah Qur'an Para Sahabat"}
              </p>
              <p className="font-serif-editorial italic text-[#C6A568] text-base leading-relaxed">
                “{org?.motto || 'Mencintai Allah dan Rasul Sekokoh Para Sahabat.'}”
              </p>
              <p className="text-sm text-white/70 leading-relaxed max-w-sm">
                {org?.tagline || 'Tumbuh dengan Adab, Cerdas dengan Ilmu, Mulia dengan Al-Qur’an.'}
              </p>
              <div className="pt-2 flex items-center gap-3 text-xs text-white/60">
                <span>Bahasa: Indonesia (Utama)</span>
                <span aria-hidden="true">·</span>
                <span>EN / AR Siap Ekspansi</span>
              </div>
            </div>

            {/* Dynamic Campuses */}
            <div className="lg:col-span-3 space-y-3">
              <h3 className="text-sm font-semibold text-white font-sans">Jaringan Kampus</h3>
              <ul className="space-y-2.5 text-sm">
                {campuses.map((campus) => (
                  <li key={campus.id}>
                    <Link
                      to={`/kampus/${campus.slug}`}
                      className="text-white/75 hover:text-[#C6A568] transition-colors inline-flex items-center gap-1.5"
                    >
                      <span>{campus.short_name}</span>
                      <span className="text-xs text-white/45">({campus.location_label})</span>
                    </Link>
                  </li>
                ))}
                <li className="pt-1">
                  <Link to="/kampus" className="text-xs text-[#C6A568] hover:underline">
                    Lihat semua kampus & jenjang →
                  </Link>
                </li>
              </ul>
            </div>

            {/* Academic & Public Links */}
            <div className="lg:col-span-2 space-y-3">
              <h3 className="text-sm font-semibold text-white font-sans">Informasi</h3>
              <ul className="space-y-2 text-sm text-white/75">
                <li><Link to="/tentang" className="hover:text-white transition-colors">Tentang SQPS</Link></li>
                <li><Link to="/program" className="hover:text-white transition-colors">Program Pendidikan</Link></li>
                <li><Link to="/kalender" className="hover:text-white transition-colors">Kalender Akademik</Link></li>
                <li><Link to="/brosur" className="hover:text-white transition-colors">Brosur Digital</Link></li>
                <li><Link to="/berita" className="hover:text-white transition-colors">Berita & Pengumuman</Link></li>
                <li><Link to="/ppdb" className="hover:text-white transition-colors">Pendaftaran PPDB</Link></li>
                <li><Link to="/kontak" className="hover:text-white transition-colors">Contact Center</Link></li>
              </ul>
            </div>

            {/* Official Social Media References */}
            <div className="lg:col-span-3 space-y-3">
              <h3 className="text-sm font-semibold text-white font-sans">Media Sosial Resmi</h3>
              <ul className="space-y-2 text-sm">
                {socialAccounts.map((acc) => (
                  <li key={acc.id}>
                    <a
                      href={acc.profile_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-white/75 hover:text-[#C6A568] transition-colors inline-flex items-center gap-1.5"
                    >
                      <span className="truncate">{acc.handle}</span>
                      <ArrowUpRight className="w-3.5 h-3.5 shrink-0 opacity-70" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-white/55">
            <p>
              © {new Date().getFullYear()} {org?.official_name || "Sekolah Qur'an Para Sahabat"} (SQPS). Seluruh hak cipta dilindungi.
            </p>
            <div className="flex items-center gap-5">
              <Link
                to="/admin/login"
                className="inline-flex items-center gap-1.5 text-white/75 hover:text-[#C6A568] transition-colors"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Portal Manajemen Admin</span>
              </Link>
            </div>
          </div>
        </div>
      </footer>

      {/* Smart Multi-Campus Floating WhatsApp */}
      <SmartFloatingWhatsApp activeCampus={activeCampus} activeUnit={activeUnit} />
    </div>
  );
}
