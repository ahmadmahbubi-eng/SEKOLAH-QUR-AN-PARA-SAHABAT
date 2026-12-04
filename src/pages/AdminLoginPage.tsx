import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Lock, ShieldCheck, UserCheck } from 'lucide-react';
import { useSqps } from '../context/SqpsContext';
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
    description: 'Satu gerbang login resmi untuk Super Admin Pusat dan Admin Kampus SQPS.',
    noindex: true,
  });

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
    <div className="min-h-screen bg-[#FAF8F2] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl w-full mx-auto space-y-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#06452D] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Kembali ke Website Publik SQPS</span>
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Primary Supabase Auth Login Card */}
          <div className="lg:col-span-6 bg-white border border-[#172B3A]/12 rounded-xl p-6 sm:p-8 space-y-6">
            <div className="space-y-2 pb-5 border-b border-[#172B3A]/10">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-[#06452D]">
                <ShieldCheck className="w-4 h-4 text-[#C6A568]" />
                <span>SQPS Central Access Gateway</span>
              </div>
              <h1 className="font-serif-editorial text-2xl sm:text-3xl font-semibold text-[#172B3A]">
                {resetMode ? 'Reset Password Admin' : 'Masuk Portal Manajemen SQPS'}
              </h1>
              <p className="text-xs text-[#172B3A]/65 leading-relaxed">
                Satu halaman login terpusat untuk Super Admin Pusat, Admin Kampus, Admin Unit, Editor Konten, dan Admin PPDB. Sistem secara otomatis memverifikasi role dan penugasan dari database.
              </p>
            </div>

            {error && (
              <div className="p-3.5 rounded-md bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {resetMessage && (
              <div className="p-3.5 rounded-md bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                {resetMessage}
              </div>
            )}

            {!resetMode ? (
              <form onSubmit={handleSupabaseLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#172B3A] mb-1">
                    Email Admin Resmi
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@domain-resmi-sqps.sch.id"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#172B3A]/20 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#172B3A] mb-1">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#172B3A]/20 rounded-md"
                  />
                </div>

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-3 px-4 text-sm font-semibold bg-[#06452D] text-white rounded-md hover:opacity-92 transition-opacity inline-flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Lock className="w-4 h-4 text-[#C6A568]" />
                  <span>{authLoading ? 'Memverifikasi Akses...' : 'Masuk dengan Supabase Auth'}</span>
                </button>

                <div className="flex items-center justify-between pt-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setResetMode(true);
                      setError(null);
                    }}
                    className="text-[#06452D] hover:underline"
                  >
                    Lupa password?
                  </button>
                  <span className="text-[#172B3A]/55">Tidak ada registrasi admin publik</span>
                </div>
              </form>
            ) : (
              <form onSubmit={handlePasswordReset} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#172B3A] mb-1">
                    Email Akun Admin
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#172B3A]/20 rounded-md"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 px-4 text-sm font-semibold bg-[#06452D] text-white rounded-md"
                >
                  Kirim Tautan Reset Password
                </button>
                <button
                  type="button"
                  onClick={() => setResetMode(false)}
                  className="text-xs text-[#06452D] hover:underline"
                >
                  ← Kembali ke Login
                </button>
              </form>
            )}
          </div>

          {/* Transparent Development Preview Simulator (Strictly Disabled in Production!) */}
          <div className="lg:col-span-6 bg-white border border-[#172B3A]/12 rounded-xl p-6 sm:p-8 space-y-5">
            <div>
              <p className="font-mono-data text-[11px] text-[#C6A568] uppercase tracking-wider">
                {authMode?.preview_simulation_allowed
                  ? 'Mode Preview Development — Simulasi Role'
                  : 'Mode Produksi — Supabase Auth Wajib'}
              </p>
              <h2 className="font-serif-editorial text-xl font-semibold text-[#172B3A] mt-1">
                {authMode?.preview_simulation_allowed
                  ? 'Uji Pengalaman Dashboard & Isolasi Antar Kampus'
                  : 'Autentikasi Produksi Terlindungi'}
              </h2>
              <p className="text-xs text-[#172B3A]/70 mt-1.5 leading-relaxed">
                {authMode?.preview_simulation_allowed
                  ? 'Supabase produksi belum terhubung pada environment preview ini. Anda dapat menguji seluruh dashboard, Campus Switcher, dan verifikasi HTTP 403 cross-campus isolation menggunakan simulasi role berikut. Fitur ini otomatis nonaktif pada deployment production.'
                  : 'Simulasi role dinonaktifkan sepenuhnya pada mode production. Hanya akun resmi yang terdaftar di Supabase Auth dan tabel admin_assignments yang dapat masuk.'}
              </p>
            </div>

            {authMode?.preview_simulation_allowed && (
              <div className="divide-y divide-[#172B3A]/10 border border-[#172B3A]/10 rounded-lg overflow-hidden">
                {authMode.preview_accounts.map((acc) => {
                  const first = acc.assignments[0];
                  return (
                    <div
                      key={acc.id}
                      className="p-4 bg-white hover:bg-[#FAF8F2] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#172B3A] truncate">{acc.full_name}</p>
                        <p className="text-xs text-[#172B3A]/60 mt-0.5">
                          Role: <span className="font-mono-data text-[#06452D]">{first?.role_code || '-'}</span> · Lingkup:{' '}
                          <span>{first?.campus_name || 'Global'}</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={authLoading}
                        onClick={() => handlePreviewSignIn(acc.id)}
                        className="px-3.5 py-2 text-xs font-semibold bg-[#06452D] text-white rounded-md hover:opacity-92 inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap"
                      >
                        <UserCheck className="w-3.5 h-3.5 text-[#C6A568]" />
                        <span>Masuk Simulasi</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
