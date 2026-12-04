import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  FileUp,
  Lock,
  MessageCircle,
  Printer,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { useSqps } from '../context/SqpsContext';
import { usePageSeo } from '../lib/seo';
import { apiRequest, buildWhatsappUrl, formatAdmissionStatus } from '../lib/api';
import { PublicLayout } from '../components/public/PublicLayout';
import type { ContactItem } from '../types/sqps';

interface SubmissionResult {
  registration_number: string;
  verification_code: string;
  campus_name: string;
  unit_name: string;
  status: string;
  submitted_at: string;
  campus_contacts: ContactItem[];
}

interface StatusLookupResult {
  registration_number: string;
  student_initials: string;
  campus_name: string;
  unit_name: string;
  academic_year_label: string;
  wave_label: string;
  status: string;
  updated_at: string;
  status_history: Array<{
    from_status: string | null;
    to_status: string;
    note: string;
    changed_by_label: string;
    created_at: string;
  }>;
}

export function PpdbPage() {
  const { data } = useSqps();
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<'register' | 'status'>('register');
  const [step, setStep] = useState<1 | 2 | 3>(1);

  const campuses = data?.campuses || [];
  const units = data?.units || [];
  const periods = data?.admission_periods || [];

  const [campusId, setCampusId] = useState('');
  const [unitId, setUnitId] = useState('');
  const [periodId, setPeriodId] = useState('');
  const [studentName, setStudentName] = useState('');
  const [studentGender, setStudentGender] = useState<'L' | 'P'>('L');
  const [birthDate, setBirthDate] = useState('');
  const [previousSchool, setPreviousSchool] = useState('');
  const [parentName, setParentName] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [parentEmail, setParentEmail] = useState('');
  const [addressSummary, setAddressSummary] = useState('');
  const [parentConsent, setParentConsent] = useState(false);
  const [selectedDocs, setSelectedDocs] = useState<
    Array<{ document_type: string; file_name: string; mime_type: string; file_size_bytes: number }>
  >([]);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<SubmissionResult | null>(null);

  // Status tracking state
  const [lookupReg, setLookupReg] = useState('');
  const [lookupToken, setLookupToken] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupResult, setLookupResult] = useState<StatusLookupResult | null>(null);

  usePageSeo({
    title: 'PPDB Multi-Kampus — Sekolah Qur’an Para Sahabat (SQPS)',
    description:
      'Pendaftaran Peserta Didik Baru (PPDB) online jenjang TK, SD, SMP, dan SMA untuk SQPS Pelayangan, SQPS Kampung Baru, dan SQPS Muara Bulian.',
  });

  // Pre-select campus & level from query string (?kampus=pelayangan&jenjang=sd)
  useEffect(() => {
    if (!campuses.length) return;
    const qCampus = searchParams.get('kampus');
    const matchedCampus = qCampus ? campuses.find((c) => c.slug === qCampus) : campuses[0];
    if (matchedCampus && !campusId) {
      setCampusId(matchedCampus.id);
    }
  }, [campuses, searchParams, campusId]);

  const campusUnits = useMemo(
    () => units.filter((u) => u.campus_id === campusId),
    [units, campusId]
  );

  const campusPeriods = useMemo(
    () => periods.filter((p) => p.campus_id === campusId && p.is_open),
    [periods, campusId]
  );

  useEffect(() => {
    if (!campusUnits.length) {
      setUnitId('');
      return;
    }
    const qLevel = searchParams.get('jenjang');
    const matchedUnit = qLevel ? campusUnits.find((u) => u.slug === qLevel) : null;
    if (matchedUnit) {
      setUnitId(matchedUnit.id);
    } else if (!campusUnits.some((u) => u.id === unitId)) {
      setUnitId(campusUnits[0].id);
    }
  }, [campusUnits, searchParams, unitId]);

  useEffect(() => {
    if (campusPeriods.length > 0 && !campusPeriods.some((p) => p.id === periodId)) {
      setPeriodId(campusPeriods[0].id);
    }
  }, [campusPeriods, periodId]);

  const selectedCampus = campuses.find((c) => c.id === campusId) || null;
  const selectedUnit = campusUnits.find((u) => u.id === unitId) || null;
  const selectedPeriod = campusPeriods.find((p) => p.id === periodId) || null;

  const handleFileAdd = (e: React.ChangeEvent<HTMLInputElement>, docType: string) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedDocs((prev) => [
      ...prev.filter((d) => d.document_type !== docType),
      {
        document_type: docType,
        file_name: file.name,
        mime_type: file.type || 'application/pdf',
        file_size_bytes: file.size,
      },
    ]);
  };

  const handleSubmitPpdb = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!parentConsent) {
      setSubmitError('Persetujuan orang tua/wali wajib dicentang sebelum mengirim pendaftaran.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiRequest<SubmissionResult>('/api/public/ppdb/apply', {
        method: 'POST',
        body: JSON.stringify({
          campus_id: campusId,
          education_unit_id: unitId,
          admission_period_id: periodId || null,
          academic_year_label: selectedPeriod?.academic_year_label || '2026/2027',
          wave_label: selectedPeriod?.wave_name || 'Gelombang 1 — Tahun Ajaran 2026/2027',
          student_full_name: studentName,
          student_gender: studentGender,
          student_birth_date: birthDate,
          previous_school: previousSchool || null,
          parent_name: parentName,
          parent_phone: parentPhone,
          parent_email: parentEmail || null,
          address_summary: addressSummary || null,
          parent_consent_accepted: true,
          uploaded_documents: selectedDocs,
        }),
      });
      setResult(res);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal mengirim formulir pendaftaran.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError(null);
    setLookupResult(null);
    setLookupLoading(true);
    try {
      const res = await apiRequest<StatusLookupResult>('/api/public/ppdb/status', {
        method: 'POST',
        body: JSON.stringify({
          registration_number: lookupReg,
          verification_code: lookupToken,
        }),
      });
      setLookupResult(res);
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Gagal memeriksa status pendaftaran.');
    } finally {
      setLookupLoading(false);
    }
  };

  return (
    <PublicLayout activeCampus={selectedCampus}>
      <section className="py-12 lg:py-16">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Header & Tabs */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#172B3A]/10">
            <div>
              <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#C6A568]">
                Penerimaan Peserta Didik Baru (PPDB)
              </p>
              <h1 className="font-serif-editorial text-3xl sm:text-4xl font-semibold text-[#172B3A] mt-2">
                Portal PPDB Multi-Kampus SQPS
              </h1>
              <p className="text-sm text-[#172B3A]/70 mt-2 max-w-xl">
                Data pendaftar dikelola secara terisolasi per kampus dan dilindungi sesuai prinsip privasi data anak dan orang tua.
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-white border border-[#172B3A]/12 rounded-lg self-start">
              <button
                type="button"
                onClick={() => setActiveTab('register')}
                className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  activeTab === 'register'
                    ? 'bg-[#06452D] text-white'
                    : 'text-[#172B3A]/70 hover:text-[#172B3A]'
                }`}
              >
                Formulir Pendaftaran
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('status')}
                className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  activeTab === 'status'
                    ? 'bg-[#06452D] text-white'
                    : 'text-[#172B3A]/70 hover:text-[#172B3A]'
                }`}
              >
                Cek Status Pendaftaran
              </button>
            </div>
          </div>

          {activeTab === 'register' ? (
            result ? (
              /* Confirmation & Printable Proof */
              <div className="mt-8 bg-white border border-[#06452D]/30 rounded-lg p-6 sm:p-10 space-y-6">
                <div className="flex items-start gap-4">
                  <CheckCircle2 className="w-8 h-8 text-[#06452D] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-[#06452D]">
                      Pendaftaran Diterima
                    </p>
                    <h2 className="font-serif-editorial text-2xl sm:text-3xl font-semibold text-[#172B3A] mt-1">
                      Simpan Nomor Pendaftaran & Kode Verifikasi Anda
                    </h2>
                    <p className="text-sm text-[#172B3A]/75 mt-2">
                      Kedua kode di bawah ini diperlukan untuk melacak status seleksi secara aman. Jangan bagikan kode verifikasi ke pihak lain.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-5 bg-[#FAF8F2] border border-[#172B3A]/12 rounded-lg">
                  <div>
                    <p className="text-xs text-[#172B3A]/60">Nomor Pendaftaran</p>
                    <p className="font-mono-data text-lg font-semibold text-[#06452D] mt-1">
                      {result.registration_number}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#172B3A]/60">Kode Verifikasi Rahasia</p>
                    <p className="font-mono-data text-lg font-semibold text-[#172B3A] mt-1">
                      {result.verification_code}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#172B3A]/60">Kampus Tujuan</p>
                    <p className="text-sm font-semibold text-[#172B3A] mt-0.5">{result.campus_name}</p>
                  </div>
                  <div>
                    <p className="text-xs text-[#172B3A]/60">Unit Pendidikan</p>
                    <p className="text-sm font-semibold text-[#172B3A] mt-0.5">{result.unit_name}</p>
                  </div>
                </div>

                {/* Safe Campus WhatsApp Follow-Up (Zero PII passed in WA query!) */}
                <div className="pt-4 border-t border-[#172B3A]/10 space-y-3">
                  <p className="text-sm font-semibold text-[#172B3A]">
                    Langkah Berikutnya: Konfirmasi dengan Admin {result.campus_name}
                  </p>
                  <p className="text-xs text-[#172B3A]/65">
                    Demi keamanan data anak, tautan WhatsApp di bawah ini tidak menyertakan data pribadi siswa di URL.
                  </p>
                  <div className="flex flex-wrap gap-3 pt-1">
                    {result.campus_contacts.map((ct) => (
                      <a
                        key={ct.id}
                        href={buildWhatsappUrl({
                          whatsappNumber: ct.whatsapp_number,
                          campusName: result.campus_name,
                          customMessage: `Assalamu'alaikum warahmatullahi wabarakatuh. Saya baru saja mengirimkan pendaftaran PPDB daring di ${result.campus_name} dan ingin mengonfirmasi tahapan selanjutnya.`,
                        })}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-2.5 text-xs font-semibold bg-[#06452D] text-white rounded-md hover:opacity-92 inline-flex items-center gap-2"
                      >
                        <MessageCircle className="w-4 h-4 text-[#C6A568]" />
                        <span>
                          Hubungi {ct.display_name} ({ct.phone_number})
                        </span>
                      </a>
                    ))}
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="px-4 py-2.5 text-xs font-medium border border-[#172B3A]/20 text-[#172B3A] rounded-md hover:bg-[#FAF8F2] inline-flex items-center gap-1.5"
                    >
                      <Printer className="w-4 h-4" />
                      <span>Cetak Bukti Pendaftaran</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLookupReg(result.registration_number);
                        setLookupToken(result.verification_code);
                        setActiveTab('status');
                      }}
                      className="px-4 py-2.5 text-xs font-medium text-[#06452D] hover:underline"
                    >
                      Cek Status Sekarang →
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              /* Multi-Step PPDB Form */
              <form onSubmit={handleSubmitPpdb} className="mt-8 space-y-6">
                {/* Step Indicator */}
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { num: 1 as const, label: '01. Pilih Kampus & Jenjang' },
                    { num: 2 as const, label: '02. Data Siswa & Orang Tua' },
                    { num: 3 as const, label: '03. Dokumen & Persetujuan' },
                  ].map((s) => (
                    <button
                      key={s.num}
                      type="button"
                      onClick={() => setStep(s.num)}
                      className={`p-3 text-left rounded-lg border text-xs font-medium transition-colors ${
                        step === s.num
                          ? 'bg-[#06452D] text-white border-[#06452D]'
                          : 'bg-white text-[#172B3A]/75 border-[#172B3A]/12'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>

                {submitError && (
                  <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                    {submitError}
                  </div>
                )}

                {step === 1 && (
                  <div className="bg-white border border-[#172B3A]/12 rounded-lg p-6 sm:p-8 space-y-6">
                    <div>
                      <label className="block text-xs font-semibold text-[#172B3A] mb-2">
                        1. Pilih Kampus Tujuan *
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {campuses.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => setCampusId(c.id)}
                            className={`p-4 text-left rounded-lg border transition-colors ${
                              campusId === c.id
                                ? 'border-[#06452D] bg-[#FAF8F2] ring-1 ring-[#06452D]'
                                : 'border-[#172B3A]/12 hover:border-[#06452D]/40'
                            }`}
                          >
                            <p className="font-mono-data text-[11px] text-[#C6A568]">{c.code}</p>
                            <p className="text-sm font-semibold text-[#172B3A] mt-0.5">{c.short_name}</p>
                            <p className="text-xs text-[#172B3A]/60 mt-0.5">{c.location_label}</p>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#172B3A] mb-2">
                        2. Pilih Jenjang Pendidikan ({selectedCampus?.short_name || '...'}) *
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {campusUnits.map((u) => (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() => setUnitId(u.id)}
                            className={`p-4 text-left rounded-lg border transition-colors ${
                              unitId === u.id
                                ? 'border-[#06452D] bg-[#06452D] text-white'
                                : 'border-[#172B3A]/12 bg-white text-[#172B3A] hover:border-[#06452D]/50'
                            }`}
                          >
                            <p className="font-serif-editorial text-lg font-semibold">{u.level_code}</p>
                            <p
                              className={`text-[11px] mt-1 ${
                                unitId === u.id ? 'text-white/80' : 'text-[#172B3A]/60'
                              }`}
                            >
                              {u.unit_name}
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#172B3A] mb-2">
                        3. Tahun Ajaran & Gelombang Pendaftaran
                      </label>
                      {campusPeriods.length === 0 ? (
                        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 p-3 rounded-md">
                          Gelombang pendaftaran daring untuk kampus ini belum dibuka. Silakan hubungi Admin Kampus terkait.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {campusPeriods.map((p) => (
                            <label
                              key={p.id}
                              className={`block p-4 rounded-lg border cursor-pointer ${
                                periodId === p.id ? 'border-[#06452D] bg-[#FAF8F2]' : 'border-[#172B3A]/12'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-4">
                                <div className="flex items-start gap-3">
                                  <input
                                    type="radio"
                                    name="period"
                                    checked={periodId === p.id}
                                    onChange={() => setPeriodId(p.id)}
                                    className="mt-1 accent-[#06452D]"
                                  />
                                  <div>
                                    <p className="text-sm font-semibold text-[#172B3A]">{p.wave_name}</p>
                                    <p className="text-xs text-[#172B3A]/65 mt-0.5">{p.requirements}</p>
                                  </div>
                                </div>
                                <span className="font-mono-data text-xs text-[#06452D] shrink-0">
                                  Sisa Kuota: {Math.max(0, p.quota - p.registered_count)}
                                </span>
                              </div>
                            </label>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="pt-4 border-t border-[#172B3A]/10 flex justify-end">
                      <button
                        type="button"
                        disabled={!campusId || !unitId || campusPeriods.length === 0}
                        onClick={() => setStep(2)}
                        className="px-6 py-2.5 text-sm font-semibold bg-[#06452D] text-white rounded-md disabled:opacity-50"
                      >
                        Lanjut ke Data Peserta Didik →
                      </button>
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div className="bg-white border border-[#172B3A]/12 rounded-lg p-6 sm:p-8 space-y-5">
                    <h2 className="font-serif-editorial text-xl font-semibold text-[#172B3A]">
                      Data Calon Peserta Didik & Orang Tua / Wali
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-[#172B3A] mb-1">
                          Nama Lengkap Calon Siswa *
                        </label>
                        <input
                          required
                          value={studentName}
                          onChange={(e) => setStudentName(e.target.value)}
                          placeholder="Sesuai akta kelahiran"
                          className="w-full px-3.5 py-2.5 text-sm border border-[#172B3A]/20 rounded-md"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#172B3A] mb-1">
                          Jenis Kelamin *
                        </label>
                        <select
                          value={studentGender}
                          onChange={(e) => setStudentGender(e.target.value as 'L' | 'P')}
                          className="w-full px-3.5 py-2.5 text-sm border border-[#172B3A]/20 rounded-md bg-white"
                        >
                          <option value="L">Laki-laki (Putra)</option>
                          <option value="P">Perempuan (Putri)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#172B3A] mb-1">
                          Tanggal Lahir *
                        </label>
                        <input
                          required
                          type="date"
                          value={birthDate}
                          onChange={(e) => setBirthDate(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm border border-[#172B3A]/20 rounded-md"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#172B3A] mb-1">
                          Asal Sekolah Sebelumnya (Opsional)
                        </label>
                        <input
                          value={previousSchool}
                          onChange={(e) => setPreviousSchool(e.target.value)}
                          placeholder="Jika pindahan / melanjutkan jenjang"
                          className="w-full px-3.5 py-2.5 text-sm border border-[#172B3A]/20 rounded-md"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#172B3A] mb-1">
                          Nama Lengkap Orang Tua / Wali *
                        </label>
                        <input
                          required
                          value={parentName}
                          onChange={(e) => setParentName(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm border border-[#172B3A]/20 rounded-md"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#172B3A] mb-1">
                          Nomor WhatsApp / Telepon Orang Tua *
                        </label>
                        <input
                          required
                          value={parentPhone}
                          onChange={(e) => setParentPhone(e.target.value)}
                          placeholder="08xx-xxxx-xxxx"
                          className="w-full px-3.5 py-2.5 text-sm border border-[#172B3A]/20 rounded-md"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#172B3A] mb-1">
                          Email Orang Tua (Opsional)
                        </label>
                        <input
                          type="email"
                          value={parentEmail}
                          onChange={(e) => setParentEmail(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm border border-[#172B3A]/20 rounded-md"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#172B3A] mb-1">
                          Domisili Singkat (Kecamatan / Desa)
                        </label>
                        <input
                          value={addressSummary}
                          onChange={(e) => setAddressSummary(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm border border-[#172B3A]/20 rounded-md"
                        />
                      </div>
                    </div>

                    <div className="pt-4 border-t border-[#172B3A]/10 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => setStep(1)}
                        className="px-4 py-2 text-xs font-medium text-[#172B3A]/75 hover:text-[#172B3A]"
                      >
                        ← Kembali
                      </button>
                      <button
                        type="button"
                        disabled={!studentName || !birthDate || !parentName || !parentPhone}
                        onClick={() => setStep(3)}
                        className="px-6 py-2.5 text-sm font-semibold bg-[#06452D] text-white rounded-md disabled:opacity-50"
                      >
                        Lanjut ke Review & Persetujuan →
                      </button>
                    </div>
                  </div>
                )}

                {step === 3 && (
                  <div className="bg-white border border-[#172B3A]/12 rounded-lg p-6 sm:p-8 space-y-6">
                    <div>
                      <h2 className="font-serif-editorial text-xl font-semibold text-[#172B3A]">
                        Dokumen Pendukung (Private Storage) & Persetujuan Orang Tua
                      </h2>
                      <p className="text-xs text-[#172B3A]/65 mt-1">
                        Seluruh berkas PPDB ditempatkan secara privat pada bucket <span className="font-mono-data">sqps-private-media</span> dan hanya dapat diakses oleh panitia PPDB kampus tujuan melalui signed URL berumur pendek.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {[
                        { key: 'akta_kelahiran', label: 'Akta Kelahiran (PDF/JPG/PNG, maks 10MB)' },
                        { key: 'kartu_keluarga', label: 'Kartu Keluarga (PDF/JPG/PNG, maks 10MB)' },
                      ].map((docDef) => {
                        const chosen = selectedDocs.find((d) => d.document_type === docDef.key);
                        return (
                          <label
                            key={docDef.key}
                            className="p-4 border border-dashed border-[#172B3A]/25 rounded-lg bg-[#FAF8F2] cursor-pointer hover:border-[#06452D] transition-colors flex flex-col gap-2"
                          >
                            <span className="text-xs font-semibold text-[#172B3A] inline-flex items-center gap-1.5">
                              <FileUp className="w-4 h-4 text-[#06452D]" />
                              {docDef.label}
                            </span>
                            <input
                              type="file"
                              accept=".pdf,.jpg,.jpeg,.png,.webp"
                              onChange={(e) => handleFileAdd(e, docDef.key)}
                              className="text-xs text-[#172B3A]/70"
                            />
                            {chosen && (
                              <span className="text-[11px] text-[#06452D] font-medium">
                                Terlampir: {chosen.file_name} ({Math.ceil(chosen.file_size_bytes / 1024)} KB)
                              </span>
                            )}
                          </label>
                        );
                      })}
                    </div>

                    {/* Review Summary */}
                    <div className="p-5 bg-[#FAF8F2] border border-[#172B3A]/10 rounded-lg space-y-2 text-xs">
                      <p className="font-semibold text-[#172B3A]">Ringkasan Pendaftaran:</p>
                      <p>
                        Kampus & Jenjang: <strong>{selectedCampus?.short_name}</strong> —{' '}
                        <strong>{selectedUnit?.unit_name}</strong>
                      </p>
                      <p>
                        Calon Peserta Didik: <strong>{studentName}</strong> ({studentGender === 'L' ? 'Putra' : 'Putri'}, lahir {birthDate})
                      </p>
                      <p>
                        Orang Tua / Wali: <strong>{parentName}</strong> ({parentPhone})
                      </p>
                    </div>

                    {/* Payment Gateway Transparency Notice */}
                    <div className="p-4 bg-[#FAF8F2] border border-[#172B3A]/10 rounded-lg text-xs text-[#172B3A]/75 flex items-start gap-2.5">
                      <Lock className="w-4 h-4 text-[#06452D] shrink-0 mt-0.5" />
                      <span>
                        Pembayaran online belum diaktifkan pada tahap ini. Informasi biaya resmi dan mekanisme administrasi disampaikan langsung oleh Admin {selectedCampus?.short_name}.
                      </span>
                    </div>

                    {/* Mandatory Parental Consent */}
                    <label className="flex items-start gap-3 text-xs text-[#172B3A]/80 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={parentConsent}
                        onChange={(e) => setParentConsent(e.target.checked)}
                        className="mt-0.5 accent-[#06452D] w-4 h-4 shrink-0"
                      />
                      <span>
                        Saya selaku orang tua/wali menyatakan bahwa data yang diisikan adalah benar, serta menyetujui pemrosesan data pribadi anak secara terbatas untuk keperluan seleksi PPDB di <strong>{selectedCampus?.short_name}</strong> sesuai kebijakan privasi dan retensi data SQPS.
                      </span>
                    </label>

                    <div className="pt-4 border-t border-[#172B3A]/10 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => setStep(2)}
                        className="px-4 py-2 text-xs font-medium text-[#172B3A]/75 hover:text-[#172B3A]"
                      >
                        ← Kembali
                      </button>
                      <button
                        type="submit"
                        disabled={submitting || !parentConsent}
                        className="px-6 py-3 text-sm font-semibold bg-[#06452D] text-white rounded-md hover:opacity-92 disabled:opacity-50"
                      >
                        {submitting ? 'Mengirim Pendaftaran...' : 'Kirim Pendaftaran PPDB'}
                      </button>
                    </div>
                  </div>
                )}
              </form>
            )
          ) : (
            /* Status Lookup Tab */
            <div className="mt-8 bg-white border border-[#172B3A]/12 rounded-lg p-6 sm:p-8 space-y-6">
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-6 h-6 text-[#06452D] shrink-0 mt-0.5" />
                <div>
                  <h2 className="font-serif-editorial text-2xl font-semibold text-[#172B3A]">
                    Lacak Status Pendaftaran Secara Aman
                  </h2>
                  <p className="text-xs text-[#172B3A]/70 mt-1">
                    Demi melindungi privasi anak, nomor pendaftaran saja tidak cukup. Masukkan Nomor Pendaftaran beserta Kode Verifikasi unik yang Anda terima saat mendaftar.
                  </p>
                </div>
              </div>

              <form onSubmit={handleCheckStatus} className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                <div>
                  <label className="block text-xs font-medium text-[#172B3A] mb-1">
                    Nomor Pendaftaran *
                  </label>
                  <input
                    required
                    value={lookupReg}
                    onChange={(e) => setLookupReg(e.target.value)}
                    placeholder="PPDB-001-SD-2026-0001"
                    className="w-full px-3.5 py-2.5 text-sm font-mono-data border border-[#172B3A]/20 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#172B3A] mb-1">
                    Kode Verifikasi Rahasia *
                  </label>
                  <input
                    required
                    value={lookupToken}
                    onChange={(e) => setLookupToken(e.target.value)}
                    placeholder="24 karakter kode verifikasi"
                    className="w-full px-3.5 py-2.5 text-sm font-mono-data border border-[#172B3A]/20 rounded-md"
                  />
                </div>
                <button
                  type="submit"
                  disabled={lookupLoading}
                  className="px-5 py-2.5 text-sm font-semibold bg-[#06452D] text-white rounded-md hover:opacity-92 inline-flex items-center justify-center gap-2"
                >
                  <Search className="w-4 h-4" />
                  <span>{lookupLoading ? 'Memverifikasi...' : 'Periksa Status'}</span>
                </button>
              </form>

              {lookupError && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-md text-xs text-red-800">
                  {lookupError}
                </div>
              )}

              {lookupResult && (
                <div className="p-6 bg-[#FAF8F2] border border-[#172B3A]/12 rounded-lg space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#172B3A]/10">
                    <div>
                      <p className="font-mono-data text-xs text-[#172B3A]/60">
                        {lookupResult.registration_number}
                      </p>
                      <h3 className="font-serif-editorial text-xl font-semibold text-[#172B3A] mt-0.5">
                        {lookupResult.campus_name} — {lookupResult.unit_name}
                      </h3>
                      <p className="text-xs text-[#172B3A]/65 mt-0.5">
                        Inisial Peserta Didik: {lookupResult.student_initials} · {lookupResult.wave_label}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-[#172B3A]/60">Status Terkini</p>
                      <p className="text-base font-semibold text-[#06452D]">
                        {formatAdmissionStatus(lookupResult.status)}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <p className="text-xs font-semibold text-[#172B3A]">Riwayat Pembaruan Status</p>
                    {lookupResult.status_history.map((h, i) => (
                      <div key={i} className="text-xs border-b border-[#172B3A]/8 pb-2.5 last:border-b-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#06452D]">
                            {formatAdmissionStatus(h.to_status)}
                          </span>
                          <span className="font-mono-data text-[#172B3A]/55">
                            {new Date(h.created_at).toLocaleString('id-ID')}
                          </span>
                        </div>
                        <p className="text-[#172B3A]/75 mt-0.5">{h.note}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </PublicLayout>
  );
}
