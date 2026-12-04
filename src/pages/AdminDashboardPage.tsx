import React, { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  ClipboardList,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  LogOut,
  Palette,
  Phone,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { useSqps } from '../context/SqpsContext';
import { OFFICIAL_ASSETS } from '../lib/officialBranding';
import { usePageSeo } from '../lib/seo';
import { AdminFeesModule } from '../components/admin/AdminFeesModule';
import {
  AdminAccountsModule,
  CampusManagementModule,
  EducationUnitsModule,
  OverviewModule,
} from '../components/admin/AdminModulesA';
import {
  AuditBackupModule,
  ContactCenterModule,
  MediaCenterModule,
  NewsProgramsModule,
  PpdbAdminModule,
  SocialMediaModule,
  VisualCmsModule,
} from '../components/admin/AdminModulesB';

type AdminTab =
  | 'overview'
  | 'campuses'
  | 'units'
  | 'fees'
  | 'admins'
  | 'cms'
  | 'contacts'
  | 'social'
  | 'media'
  | 'news'
  | 'ppdb'
  | 'audit';

export function AdminDashboardPage() {
  const { campusSlug } = useParams<{ campusSlug?: string }>();
  const navigate = useNavigate();
  const { data, adminSession, allowedCampuses, refreshPublicData, refreshAdminSession, logoutAdmin } = useSqps();
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');

  usePageSeo({
    title: adminSession?.is_super_admin
      ? 'SQPS Central Command Center — Super Admin'
      : 'Dashboard Kampus — SQPS Digital Ecosystem',
    description: 'Dashboard manajemen terpusat Sekolah Qur’an Para Sahabat.',
    noindex: true,
  });

  useEffect(() => {
    if (adminSession) {
      void refreshAdminSession();
    }
  }, [campusSlug]);

  if (!adminSession) {
    return <Navigate to="/admin/login" replace />;
  }

  const activeCampus = useMemo(() => {
    if (!campusSlug) return null;
    return allowedCampuses.find((c) => c.slug === campusSlug) || null;
  }, [campusSlug, allowedCampuses]);

  // Strict Cross-Campus & Global Scope Route Protection (Frontend guard paired with HTTP 403 backend)
  const isUnauthorizedGlobal = !campusSlug && !adminSession.is_super_admin;
  const isUnauthorizedCampusUrl = Boolean(campusSlug && !activeCampus);

  if (isUnauthorizedGlobal || isUnauthorizedCampusUrl) {
    const firstAllowedSlug = allowedCampuses[0]?.slug;
    return (
      <div className="min-h-screen bg-[#F5F8F5] flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white border border-red-200 rounded-2xl p-8 space-y-5 text-center">
          <ShieldAlert className="w-10 h-10 text-red-700 mx-auto" />
          <div>
            <p className="font-mono-data text-xs text-red-700 font-semibold">HTTP 403 · ACCESS DENIED</p>
            <h1 className="font-display text-2xl font-extrabold text-[#003D25] mt-1">
              Akses Dashboard Ditolak
            </h1>
            <p className="text-xs text-[#17251D]/75 mt-2 leading-relaxed">
              {isUnauthorizedGlobal
                ? 'Halaman Website Pusat dan SQPS Central Command Center hanya dapat diakses oleh Super Admin Pusat.'
                : `Akun Anda (${adminSession.primary_role}) tidak memiliki penugasan aktif untuk mengelola kampus "/admin/kampus/${campusSlug}". Isolasi data antar kampus ditegakkan pada antarmuka maupun backend API.`}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {firstAllowedSlug && (
              <Link
                to={`/admin/kampus/${firstAllowedSlug}`}
                className="px-4 py-2.5 text-xs font-semibold bg-[#008D43] text-white rounded-lg"
              >
                Kembali ke Dashboard Kampus Saya
              </Link>
            )}
            <Link
              to="/"
              className="px-4 py-2.5 text-xs font-semibold border border-[#003D25]/20 rounded-lg text-[#003D25]"
            >
              Ke Website Publik
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const selectedCampusId = activeCampus?.id || null;
  const canSwitchCampuses = adminSession.is_super_admin || allowedCampuses.length > 1;
  const canViewPpdb =
    adminSession.is_super_admin ||
    adminSession.assignments.some(
      (a) => a.is_active && (a.role_code === 'CAMPUS_ADMIN' || a.role_code === 'PPDB_ADMIN')
    );
  const canManageFees =
    adminSession.is_super_admin ||
    adminSession.assignments.some(
      (a) =>
        a.is_active &&
        (a.role_code === 'CAMPUS_ADMIN' || a.role_code === 'EDUCATION_ADMIN' || a.role_code === 'PPDB_ADMIN')
    );

  const sidebarItems: Array<{
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    visible: boolean;
  }> = [
    { id: 'overview', label: activeCampus ? 'Ringkasan Kampus' : 'Dashboard Pusat', icon: LayoutDashboard, visible: true },
    { id: 'campuses', label: adminSession.is_super_admin ? 'Manajemen Kampus' : 'Edit Profil Kampus', icon: Building2, visible: true },
    { id: 'units', label: 'Unit Pendidikan', icon: Layers, visible: true },
    { id: 'fees', label: 'Biaya Pendidikan', icon: Wallet, visible: canManageFees },
    { id: 'admins', label: 'Admin & Hak Akses RBAC', icon: Users, visible: adminSession.is_super_admin },
    { id: 'cms', label: 'Tema, Logo & Visual CMS', icon: Palette, visible: adminSession.primary_role !== 'PPDB_ADMIN' },
    { id: 'contacts', label: 'Contact Center & WA', icon: Phone, visible: adminSession.primary_role !== 'CONTENT_EDITOR' },
    { id: 'social', label: 'Social Media Center', icon: Share2, visible: adminSession.primary_role !== 'PPDB_ADMIN' },
    { id: 'media', label: 'Smart Media Center', icon: ImageIcon, visible: adminSession.primary_role !== 'PPDB_ADMIN' },
    { id: 'news', label: 'Berita, Brosur & Program', icon: FileText, visible: adminSession.primary_role !== 'PPDB_ADMIN' },
    { id: 'ppdb', label: 'SPMB Center 2027/2028', icon: ClipboardList, visible: canViewPpdb },
    { id: 'audit', label: 'Audit Logs & Backup', icon: ShieldCheck, visible: adminSession.is_super_admin || adminSession.primary_role === 'CAMPUS_ADMIN' },
  ];

  const handleCampusSwitch = (targetValue: string) => {
    if (targetValue === 'central') {
      navigate('/admin');
    } else {
      navigate(`/admin/kampus/${targetValue}`);
    }
  };

  const handleDataMutated = async () => {
    await Promise.all([refreshPublicData(), refreshAdminSession()]);
  };

  const sidebarLogoSrc = activeCampus?.logo_url || data?.organization.logo_url || OFFICIAL_ASSETS.mainLogo;

  return (
    <div className="min-h-screen bg-[#F5F8F5] flex flex-col lg:flex-row">
      {/* Left Enterprise Sidebar — Official SQPS Primary Green */}
      <aside className="lg:w-72 shrink-0 bg-[#003D25] text-white flex flex-col border-r border-white/10">
        <div className="p-5 border-b border-white/10 space-y-3">
          <div className="bg-white rounded-xl px-3.5 py-2.5 flex items-center justify-center shadow-sm">
            <img
              src={sidebarLogoSrc}
              alt="Logo Resmi Sekolah Qur'an Para Sahabat"
              referrerPolicy="no-referrer"
              className="h-12 w-auto max-w-full object-contain"
            />
          </div>
          <div>
            <p className="font-mono-data text-[10px] uppercase tracking-[0.16em] text-[#C4A353]">
              {adminSession.is_super_admin ? 'SQPS Central Command Center' : 'SQPS Campus Dashboard'}
            </p>
            <p className="font-display text-base font-bold leading-snug mt-0.5">
              {activeCampus ? activeCampus.short_name : "Sekolah Qur'an Para Sahabat"}
            </p>
            <p className="text-[11px] text-white/75 truncate mt-0.5">
              {adminSession.full_name} · <span className="font-mono-data text-[#F5ED00]">{adminSession.primary_role}</span>
            </p>
          </div>
        </div>

        {/* Dynamic Campus Switcher */}
        {canSwitchCampuses && (
          <div className="p-4 border-b border-white/10 space-y-1.5">
            <label className="block text-[11px] uppercase tracking-wider text-white/60 font-semibold">
              Campus Switcher
            </label>
            <select
              aria-label="Pilih kampus yang dikelola"
              value={activeCampus ? activeCampus.slug : 'central'}
              onChange={(e) => handleCampusSwitch(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[#002918] text-white border border-white/20 rounded-lg"
            >
              {adminSession.is_super_admin && (
                <option value="central">Website Pusat & Semua Kampus</option>
              )}
              {allowedCampuses.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.short_name} ({c.code})
                </option>
              ))}
            </select>
          </div>
        )}

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {sidebarItems
            .filter((item) => item.visible)
            .map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full px-3 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2.5 transition-colors text-left ${
                    isActive
                      ? 'bg-[#008D43] text-white shadow-sm'
                      : 'text-white/80 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#F5ED00]' : 'text-[#C4A353]'}`} />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-2 text-xs">
          <Link
            to={activeCampus ? `/kampus/${activeCampus.slug}` : '/'}
            className="w-full px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-white inline-flex items-center justify-between font-medium"
          >
            <span>Lihat Website Publik</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
          <button
            type="button"
            onClick={async () => {
              await logoutAdmin();
              navigate('/admin/login');
            }}
            className="w-full px-3 py-2 rounded-lg text-white/75 hover:text-white hover:bg-white/10 inline-flex items-center gap-2 font-medium"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar Sesi Admin</span>
          </button>
        </div>
      </aside>

      {/* Main Dashboard Viewport */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-[#003D25]/10 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#17251D]/65">
              Anda sedang mengelola:{' '}
              <strong className="text-[#003D25]">
                {activeCampus ? activeCampus.full_name : 'Website Pusat & Seluruh Ekosistem SQPS'}
              </strong>
            </p>
            <p className="text-[11px] text-[#17251D]/55 mt-0.5">
              Mode: <span className="font-mono-data font-semibold text-[#008D43]">{adminSession.mode}</span> · Sesi terverifikasi server-side
            </p>
          </div>

          <div className="flex items-center gap-3">
            {adminSession.is_super_admin && activeCampus && (
              <button
                type="button"
                onClick={() => navigate('/admin')}
                className="px-3.5 py-2 text-xs font-semibold border border-[#003D25]/25 text-[#003D25] rounded-lg hover:bg-[#F5F8F5] inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali ke Dashboard Pusat</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-8 max-w-6xl w-full">
          {activeTab === 'overview' && (
            <OverviewModule
              session={adminSession}
              selectedCampusId={selectedCampusId}
              onNavigateTab={(tab) => setActiveTab(tab as AdminTab)}
            />
          )}
          {activeTab === 'campuses' && (
            <CampusManagementModule
              session={adminSession}
              selectedCampusId={selectedCampusId}
              onMutated={handleDataMutated}
            />
          )}
          {activeTab === 'units' && (
            <EducationUnitsModule
              session={adminSession}
              campuses={allowedCampuses}
              selectedCampusId={selectedCampusId}
              onMutated={handleDataMutated}
            />
          )}
          {activeTab === 'fees' && canManageFees && (
            <AdminFeesModule
              session={adminSession}
              campuses={allowedCampuses}
              selectedCampusId={selectedCampusId}
              onMutated={handleDataMutated}
            />
          )}
          {activeTab === 'admins' && adminSession.is_super_admin && (
            <AdminAccountsModule campuses={allowedCampuses} />
          )}
          {activeTab === 'cms' && (
            <VisualCmsModule
              session={adminSession}
              selectedCampusId={selectedCampusId}
              onMutated={handleDataMutated}
            />
          )}
          {activeTab === 'contacts' && (
            <ContactCenterModule
              campuses={allowedCampuses}
              selectedCampusId={selectedCampusId}
              onMutated={handleDataMutated}
            />
          )}
          {activeTab === 'social' && (
            <SocialMediaModule
              session={adminSession}
              campuses={allowedCampuses}
              selectedCampusId={selectedCampusId}
              onMutated={handleDataMutated}
            />
          )}
          {activeTab === 'media' && (
            <MediaCenterModule campuses={allowedCampuses} selectedCampusId={selectedCampusId} />
          )}
          {activeTab === 'news' && (
            <NewsProgramsModule
              campuses={allowedCampuses}
              selectedCampusId={selectedCampusId}
              onMutated={handleDataMutated}
            />
          )}
          {activeTab === 'ppdb' && (
            <PpdbAdminModule campuses={allowedCampuses} selectedCampusId={selectedCampusId} />
          )}
          {activeTab === 'audit' && (
            <AuditBackupModule
              session={adminSession}
              campuses={allowedCampuses}
              selectedCampusId={selectedCampusId}
            />
          )}
        </main>
      </div>
    </div>
  );
}
