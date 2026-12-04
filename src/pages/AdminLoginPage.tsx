import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Lock, ShieldCheck, UserCheck } from 'lucide-react';
import { useSqps } from '../context/SqpsContext';
import { OFFICIAL_ASSETS } from '../lib/officialBranding';
import { usePageSeo } from '../lib/seo';
import { getSupabaseBrowserClient } from '../lib/supabaseBrowser';
import type { VerifiedAdminSession } from '../types/sqps';

export function AdminLoginPage() {
  const navigate = useNavigate();
  const { authMode, data, loginWithSupabase, loginPreviewAccount, authLoading } = useSqps();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetMode, setResetMode] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  usePageSeo({
    title: 'Login Portal Admin — SQPS Digital Ecosystem',
    description: 'Satu gerbang login resmi untuk Super Admin Pusat dan Admin Kampus Sekolah Qur’an Para Sahabat.',
    noindex: true,
  });

  const showPreviewSimulator =
    authMode?.mode === 'preview' &&
    authMode.preview_simulation_allowed === true &&
    authMode.preview_accounts.length > 0;

  const logoSrc = data?.organization.logo_url || OFFICIAL_ASSETS.mainLogo;

  const redirectAfterLogin = (session: VerifiedAdminSession) => {
    if (session.is_super_admin) {
      navigate('/admin', { replace: true });
      return;
    }
    const primaryAssignment = session.assignments.find((a) => a.is_active);
    const campusSlug = data?.campuses.find((c) => c.id === primaryAssignment?.campus_id)?.slug;
    if (campusSlug) {
      navigate(`/admin/kampus/${campusSlug}`, { replace: true });
    } else {
      setError('Akun Anda tidak memiliki penugasan kampus aktif. Hubungi Super Admin Pusat.');
    }
  };

  const handleSupabaseLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResetMessage(null);
    try {
      const session = await loginWithSupabase(email, password);
      redirectAfterLogin(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login gagal.');
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResetMessage(null);
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError('Reset password Supabase Auth tersedia setelah konfigurasi Supabase produksi diaktifkan.');
      return;
    }
    const { error: resetErr } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/admin/login`,
    });
    if (resetErr) {
      setError(resetErr.message);
    } else {
      setResetMessage('Tautan reset password telah dikirim apabila email terdaftar di Supabase Auth.');
    }
  };

  const handlePreviewSignIn = async (previewUserId: string) => {
    setError(null);
    try {
      const session = await loginPreviewAccount(previewUserId);
      redirectAfterLogin(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Simulasi role gagal.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F8F5] flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className={`${showPreviewSimulator ? 'max-w-5xl' : 'max-w-lg'} w-full mx-auto space-y-6`}>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#003D25] hover:text-[#008D43] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Kembali ke Website Publik SQPS</span>
        </Link>

        <div className={`grid grid-cols-1 ${showPreviewSimulator ? 'lg:grid-cols-12' : ''} gap-8 items-start`}>
          {/* Primary Supabase Auth Login Card */}
          <div
            className={`${
              showPreviewSimulator ? 'lg:col-span-6' : ''
            } bg-white border border-[#003D25]/14 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6`}
          >
            <div className="space-y-4 pb-5 border-b border-[#003D25]/10">
              <div className="flex items-center justify-between gap-4">
                <img
                  src={logoSrc}
                  alt="Logo Resmi Sekolah Qur'an Para Sahabat"
                  referrerPolicy="no-referrer"
                  className="h-14 sm:h-16 w-auto max-w-[235px] object-contain"
                />
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#003D25]">
                  <ShieldCheck className="w-4 h-4 text-[#008D43]" />
                  <span>Central Access</span>
                </span>
              </div>
              <div>
                <h1 className="font-display text-2xl font-extrabold text-[#003D25]">
                  {resetMode ? 'Reset Password Admin' : 'Portal Manajemen SQPS'}
                </h1>
                <p className="text-xs text-[#17251D]/70 mt-1.5 leading-relaxed">
                  Gerbang login resmi untuk Super Admin Pusat, Admin Kampus, Admin Unit, Editor Konten, dan Admin SPMB. Hak akses diverifikasi langsung dari database Supabase.
                </p>
              </div>
            </div>

            {error && (
              <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {resetMessage && (
              <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                {resetMessage}
              </div>
            )}

            {!resetMode ? (
              <form onSubmit={handleSupabaseLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#003D25] mb-1.5">
                    Email Admin Resmi
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@sekolahquranparasahabat.sch.id"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#003D25]/20 rounded-lg focus:outline-none focus:border-[#008D43]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#003D25] mb-1.5">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#003D25]/20 rounded-lg focus:outline-none focus:border-[#008D43]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-3 px-4 text-sm font-semibold bg-[#008D43] text-white rounded-lg hover:bg-[#007336] transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Lock className="w-4 h-4" />
                  <span>{authLoading ? 'Memverifikasi Akses...' : 'Masuk Portal Admin'}</span>
                </button>

                <div className="flex items-center justify-between pt-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setResetMode(true);
                      setError(null);
                    }}
                    className="text-[#008D43] font-medium hover:underline"
                  >
                    Lupa password?
                  </button>
                  <span className="text-[#17251D]/55">Akun dikelola oleh Super Admin Pusat</span>
                </div>
              </form>
            ) : (
              <form onSubmit={handlePasswordReset} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#003D25] mb-1.5">
                    Email Akun Admin
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#003D25]/20 rounded-lg focus:outline-none focus:border-[#008D43]"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 px-4 text-sm font-semibold bg-[#008D43] text-white rounded-lg hover:bg-[#007336] transition-colors"
                >
                  Kirim Tautan Reset Password
                </button>
                <button
                  type="button"
                  onClick={() => setResetMode(false)}
                  className="text-xs text-[#003D25] font-medium hover:underline"
                >
                  ← Kembali ke Login
                </button>
              </form>
            )}
          </div>

          {/* Strictly Local-Dev Only Simulator — NEVER rendered when Supabase is configured */}
          {showPreviewSimulator && (
            <div className="lg:col-span-6 bg-white border border-[#003D25]/14 rounded-2xl p-6 sm:p-8 space-y-5">
              <div>
                <p className="font-mono-data text-[11px] font-semibold text-[#C4A353] uppercase tracking-wider">
                  Mode Development Lokal — Simulasi Role
                </p>
                <h2 className="font-display text-xl font-bold text-[#003D25] mt-1">
                  Pengujian Lokal Multi-Kampus & RBAC
                </h2>
                <p className="text-xs text-[#17251D]/70 mt-1.5 leading-relaxed">
                  Environment Supabase produksi tidak terhubung di sesi lokal ini. Panel ini otomatis disembunyikan dan dinonaktifkan sepenuhnya saat Supabase produksi aktif di Vercel.
                </p>
              </div>

              <div className="divide-y divide-[#003D25]/10 border border-[#003D25]/12 rounded-xl overflow-hidden">
                {authMode.preview_accounts.map((acc) => {
                  const first = acc.assignments[0];
                  return (
                    <div
                      key={acc.id}
                      className="p-4 bg-white hover:bg-[#F5F8F5] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#17251D] truncate">{acc.full_name}</p>
                        <p className="text-xs text-[#17251D]/65 mt-0.5">
                          Role: <span className="font-mono-data text-[#003D25] font-semibold">{first?.role_code || '-'}</span> · Lingkup:{' '}
                          <span>{first?.campus_name || 'Global'}</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={authLoading}
                        onClick={() => handlePreviewSignIn(acc.id)}
                        className="px-3.5 py-2 text-xs font-semibold bg-[#003D25] text-white rounded-lg hover:bg-[#005233] transition-colors inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap"
                      >
                        <UserCheck className="w-3.5 h-3.5 text-[#F5ED00]" />
                        <span>Masuk Dev</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
