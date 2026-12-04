import DOMPurify from 'dompurify';

export interface AuthHeadersContext {
  bearerToken: string | null;
  previewUserId: string | null;
}

let activeAuthContext: AuthHeadersContext = {
  bearerToken: null,
  previewUserId: null,
};

// Keep session tokens strictly in JS memory (never localStorage)
export function setApiAuthContext(ctx: AuthHeadersContext): void {
  activeAuthContext = ctx;
}

export function buildAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (activeAuthContext.bearerToken) {
    headers.Authorization = `Bearer ${activeAuthContext.bearerToken}`;
  }
  if (activeAuthContext.previewUserId) {
    headers['x-sqps-preview-user-id'] = activeAuthContext.previewUserId;
  }
  return headers;
}

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      ...buildAuthHeaders(),
      ...(init?.headers || {}),
    },
  });

  const contentType = response.headers.get('content-type') || '';
  if (!response.ok) {
    if (contentType.includes('application/json')) {
      const errBody = (await response.json()) as { error?: string; message?: string };
      throw new ApiError(
        response.status,
        errBody.error || 'REQUEST_FAILED',
        errBody.message || `Permintaan gagal (${response.status}).`
      );
    }
    throw new ApiError(response.status, 'REQUEST_FAILED', `Permintaan gagal (${response.status}).`);
  }

  if (contentType.includes('application/json')) {
    return (await response.json()) as T;
  }
  return (await response.text()) as unknown as T;
}

export function sanitizeHtmlForRender(dirtyHtml: string): string {
  return DOMPurify.sanitize(dirtyHtml, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'style', 'form'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover'],
  });
}

export function buildWhatsappUrl(params: {
  whatsappNumber: string;
  campusName: string;
  educationLevelName?: string | null;
  customMessage?: string | null;
  purpose?: 'ppdb' | 'biaya' | 'umum';
}): string {
  const cleanNumber = params.whatsappNumber.replace(/\D/g, '');
  let message = params.customMessage?.trim() || '';

  if (!message) {
    const levelClause = params.educationLevelName ? ` jenjang ${params.educationLevelName}` : '';
    if (params.purpose === 'biaya') {
      message = `Assalamu'alaikum warahmatullahi wabarakatuh. Saya mendapatkan informasi dari website resmi SQPS dan ingin mengetahui informasi biaya pendidikan${levelClause} di ${params.campusName}.`;
    } else {
      message = `Assalamu'alaikum warahmatullahi wabarakatuh. Saya mendapatkan informasi dari website resmi SQPS dan ingin mengetahui lebih lanjut mengenai pendaftaran siswa baru${levelClause} di ${params.campusName}.`;
    }
  }

  return `https://wa.me/${cleanNumber}?text=${encodeURIComponent(message)}`;
}

export function formatAdmissionStatus(status: string): string {
  const labels: Record<string, string> = {
    pendaftaran_diterima: 'Pendaftaran Diterima',
    verifikasi_dokumen: 'Verifikasi Dokumen',
    dokumen_belum_lengkap: 'Dokumen Belum Lengkap',
    jadwal_seleksi: 'Jadwal Seleksi',
    diterima: 'Diterima',
    daftar_ulang: 'Daftar Ulang',
    selesai: 'Selesai',
    tidak_diterima: 'Tidak Diterima',
  };
  return labels[status] || status;
}

export function formatOperationalStatus(status: string): string {
  const labels: Record<string, string> = {
    aktif: 'Aktif',
    dalam_persiapan: 'Dalam Persiapan',
    nonaktif: 'Nonaktif',
    diarsipkan: 'Diarsipkan',
  };
  return labels[status] || status;
}
