import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { ApiHealthResponse } from '../types/sqps.js';

export function isSupabaseEnvConfigured(): boolean {
  return Boolean(
    process.env.SUPABASE_URL &&
      process.env.SUPABASE_SERVICE_ROLE_KEY &&
      process.env.SUPABASE_URL.startsWith('https://')
  );
}

export function isPreviewModeAllowed(): boolean {
  // Never allow preview auth/data in production deployments or when Supabase is configured
  if (isSupabaseEnvConfigured()) return false;
  if (process.env.VERCEL === '1' || process.env.VERCEL_ENV === 'production') return false;
  if (process.env.NODE_ENV === 'production' && process.env.ENABLE_PREVIEW_MODE !== 'true') {
    return false;
  }
  return true;
}

let cachedServiceClient: SupabaseClient | null = null;

export function getSupabaseServiceClient(): SupabaseClient | null {
  if (!isSupabaseEnvConfigured()) return null;
  if (!cachedServiceClient) {
    cachedServiceClient = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );
  }
  return cachedServiceClient;
}

export async function runHealthDiagnostics(): Promise<ApiHealthResponse> {
  const timestamp = new Date().toISOString();
  const envConfigured = isSupabaseEnvConfigured();

  if (!envConfigured) {
    return {
      status: 'env_incomplete',
      mode: 'preview',
      timestamp,
      checks: {
        api: 'ok',
        env: 'incomplete',
        database: 'not_configured',
        schema: 'not_checked',
      },
    };
  }

  const client = getSupabaseServiceClient();
  if (!client) {
    return {
      status: 'env_incomplete',
      mode: 'preview',
      timestamp,
      checks: {
        api: 'ok',
        env: 'incomplete',
        database: 'not_configured',
        schema: 'not_checked',
      },
    };
  }

  try {
    const { error } = await client.from('campuses').select('id').limit(1);
    if (error) {
      const missingTable =
        error.code === '42P01' ||
        error.message.toLowerCase().includes('relation') ||
        error.message.toLowerCase().includes('does not exist');
      return {
        status: missingTable ? 'schema_missing' : 'db_unreachable',
        mode: 'supabase',
        timestamp,
        checks: {
          api: 'ok',
          env: 'complete',
          database: missingTable ? 'connected' : 'unreachable',
          schema: missingTable ? 'missing' : 'not_checked',
        },
      };
    }

    return {
      status: 'ready',
      mode: 'supabase',
      timestamp,
      checks: {
        api: 'ok',
        env: 'complete',
        database: 'connected',
        schema: 'ready',
      },
    };
  } catch {
    return {
      status: 'db_unreachable',
      mode: 'supabase',
      timestamp,
      checks: {
        api: 'ok',
        env: 'complete',
        database: 'unreachable',
        schema: 'not_checked',
      },
    };
  }
}
