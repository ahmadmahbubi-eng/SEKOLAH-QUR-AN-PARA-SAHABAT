import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, setApiAuthContext } from '../lib/api';
import { getSupabaseBrowserClient } from '../lib/supabaseBrowser';
import { OFFICIAL_ASSETS } from '../lib/officialBranding';
import type {
  Campus,
  PublicBootstrapPayload,
  ThemeSettings,
  VerifiedAdminSession,
} from '../types/sqps';

export interface PreviewAccountOption {
  id: string;
  email: string;
  full_name: string;
  account_status: string;
  assignments: Array<{
    role_code: string;
    campus_id: string | null;
    campus_slug: string | null;
    campus_name: string;
    is_active: boolean;
  }>;
}

export interface AuthModeInfo {
  mode: 'supabase' | 'preview' | 'unconfigured';
  preview_simulation_allowed: boolean;
  preview_accounts: PreviewAccountOption[];
}

interface SqpsContextValue {
  data: PublicBootstrapPayload | null;
  loading: boolean;
  error: string | null;
  refreshPublicData: () => Promise<void>;
  authMode: AuthModeInfo | null;
  adminSession: VerifiedAdminSession | null;
  allowedCampuses: Campus[];
  authLoading: boolean;
  loginWithSupabase: (email: string, password: string) => Promise<VerifiedAdminSession>;
  loginPreviewAccount: (previewUserId: string) => Promise<VerifiedAdminSession>;
  refreshAdminSession: () => Promise<VerifiedAdminSession | null>;
  logoutAdmin: () => Promise<void>;
  applyTheme: (theme?: ThemeSettings | null) => void;
}

const SqpsContext = createContext<SqpsContextValue | null>(null);

export function SqpsProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<PublicBootstrapPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [authMode, setAuthMode] = useState<AuthModeInfo | null>(null);
  const [adminSession, setAdminSession] = useState<VerifiedAdminSession | null>(null);
  const [allowedCampuses, setAllowedCampuses] = useState<Campus[]>([]);
  const [authLoading, setAuthLoading] = useState(false);

  const applyTheme = useCallback((theme?: ThemeSettings | null) => {
    if (!theme) return;
    const root = document.documentElement;
    root.style.setProperty('--sqps-primary', theme.primary_color || '#003D25');
    root.style.setProperty('--sqps-secondary', theme.secondary_color || '#008D43');
    root.style.setProperty('--sqps-accent', theme.accent_color || '#C4A353');
    root.style.setProperty('--sqps-bg', theme.background_color || '#FFFFFF');
    root.style.setProperty('--sqps-surface', theme.surface_color || '#F5F8F5');
    root.style.setProperty('--sqps-ink', theme.ink_color || '#17251D');
    root.style.setProperty('--sqps-heading', theme.heading_color || theme.primary_color || '#003D25');
    root.style.setProperty('--sqps-header', theme.header_color || '#FFFFFF');
    root.style.setProperty('--sqps-footer', theme.footer_color || theme.primary_color || '#003D25');
    root.style.setProperty('--sqps-sidebar', theme.sidebar_color || theme.primary_color || '#003D25');
    root.style.setProperty('--sqps-button', theme.button_color || theme.secondary_color || '#008D43');
    root.style.setProperty('--sqps-base-size', `${theme.base_font_size || 16}px`);

    if (theme.display_font) {
      root.style.setProperty('--sqps-display-font', `"${theme.display_font}", "Plus Jakarta Sans", system-ui, sans-serif`);
    }
    if (theme.body_font) {
      root.style.setProperty('--sqps-body-font', `"${theme.body_font}", "Manrope", system-ui, sans-serif`);
    }

    const faviconHref = theme.favicon_url || OFFICIAL_ASSETS.mainLogo;
    const iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (iconLink && faviconHref) {
      iconLink.href = faviconHref;
    }
  }, []);

  const refreshPublicData = useCallback(async () => {
    try {
      const payload = await apiRequest<PublicBootstrapPayload>('/api/public/bootstrap');
      setData(payload);
      setError(null);
      const globalTheme = payload.themes.find((t) => t.scope === 'global');
      if (globalTheme) applyTheme(globalTheme);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data SQPS.');
    } finally {
      setLoading(false);
    }
  }, [applyTheme]);

  const loadAuthMode = useCallback(async () => {
    try {
      const info = await apiRequest<AuthModeInfo>('/api/auth/mode');
      setAuthMode(info);
    } catch {
      setAuthMode({ mode: 'unconfigured', preview_simulation_allowed: false, preview_accounts: [] });
    }
  }, []);

  useEffect(() => {
    void refreshPublicData();
    void loadAuthMode();
  }, [refreshPublicData, loadAuthMode]);

  const refreshAdminSession = useCallback(async (): Promise<VerifiedAdminSession | null> => {
    try {
      const res = await apiRequest<{ session: VerifiedAdminSession; allowed_campuses: Campus[] }>(
        '/api/admin/me'
      );
      setAdminSession(res.session);
      setAllowedCampuses(res.allowed_campuses);
      return res.session;
    } catch {
      setAdminSession(null);
      setAllowedCampuses([]);
      return null;
    }
  }, []);

  const loginWithSupabase = useCallback(
    async (email: string, password: string): Promise<VerifiedAdminSession> => {
      setAuthLoading(true);
      try {
        const supabase = getSupabaseBrowserClient();
        if (!supabase) {
          throw new Error(
            'Supabase Auth belum dikonfigurasi pada environment. Silakan atur VITE_SUPABASE_URL dan VITE_SUPABASE_PUBLISHABLE_KEY.'
          );
        }
        const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInError || !signInData.session?.access_token) {
          throw new Error(signInError?.message || 'Email atau password tidak valid.');
        }

        setApiAuthContext({
          bearerToken: signInData.session.access_token,
          previewUserId: null,
        });

        const verified = await refreshAdminSession();
        if (!verified) {
          await supabase.auth.signOut();
          setApiAuthContext({ bearerToken: null, previewUserId: null });
          throw new Error(
            'Akun Anda belum memiliki penugasan aktif atau sedang dinonaktifkan. Hubungi Super Admin Pusat.'
          );
        }
        return verified;
      } finally {
        setAuthLoading(false);
      }
    },
    [refreshAdminSession]
  );

  const loginPreviewAccount = useCallback(
    async (previewUserId: string): Promise<VerifiedAdminSession> => {
      setAuthLoading(true);
      try {
        setApiAuthContext({ bearerToken: null, previewUserId });
        const verified = await refreshAdminSession();
        if (!verified) {
          setApiAuthContext({ bearerToken: null, previewUserId: null });
          throw new Error('Akun simulasi ini sedang dinonaktifkan atau tidak memiliki penugasan aktif.');
        }
        return verified;
      } finally {
        setAuthLoading(false);
      }
    },
    [refreshAdminSession]
  );

  const logoutAdmin = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut().catch(() => {});
    }
    setApiAuthContext({ bearerToken: null, previewUserId: null });
    setAdminSession(null);
    setAllowedCampuses([]);
  }, []);

  return (
    <SqpsContext.Provider
      value={{
        data,
        loading,
        error,
        refreshPublicData,
        authMode,
        adminSession,
        allowedCampuses,
        authLoading,
        loginWithSupabase,
        loginPreviewAccount,
        refreshAdminSession,
        logoutAdmin,
        applyTheme,
      }}
    >
      {children}
    </SqpsContext.Provider>
  );
}

export function useSqps(): SqpsContextValue {
  const ctx = useContext(SqpsContext);
  if (!ctx) {
    throw new Error('useSqps must be used inside SqpsProvider');
  }
  return ctx;
}
