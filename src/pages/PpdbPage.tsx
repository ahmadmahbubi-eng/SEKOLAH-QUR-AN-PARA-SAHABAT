import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Check,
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
import { OFFICIAL_ASSETS, OFFICIAL_BROCHURE_SPMB_2027 } from '../lib/officialBranding';
import { PublicLayout } from '../components/public/PublicLayout';
import { FeeScheduleCard } from '../components/public/FeeScheduleCard';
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
  const [activeTab, setActiveTab] = useState<'register' | 'status'>(
    searchParams.get('tab') === 'status' ? 'status' : 'register'
  );
  const [step, setStep] = useState<1 | 2 | 3>(1);

  const campuses = data?.campuses || [];
  const units = data?.units || [];
  const periods = data?.admission_periods || [];
  const fees = data?.fees || [];
  const contacts = data?.contacts || [];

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

  const [lookupReg, setLookupReg] = useState('');
  const [lookupToken, setLookupToken] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupResult, setLookupResult] = useState<StatusLookupResult | null>(null);

  usePageSeo({
    title: `SPMB ${OFFICIAL_BROCHURE_SPMB_2027.academicYear} Multi-Kampus — Sekolah Qur’an Para Sahabat (SQPS)`,
    description:
      'Sistem Penerimaan Murid Baru (SPMB) online Tahun Ajaran 2027/2028 untuk SQPS Pelayangan (TK & SD), SQPS Kampung Baru (TK–SMA), dan SQPS Muara Bulian (TK–SMA).',
  });

  useEffect(() => {
    if (searchParams.get('tab') === 'status') setActiveTab('status');
  }, [searchParams]);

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
  const primaryContact = selectedCampus
    ? contacts.find((c) => c.campus_id === selectedCampus.id && c.is_active) || null
    : null;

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

  const handleSubmitSpmb = async (e: React.FormEvent) => {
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
          academic_year_label: selectedPeriod?.academic_year_label || OFFICIAL_BROCHURE_SPMB_2027.academicYear,
          wave_label: selectedPeriod?.wave_name || `SPMB Tahun Ajaran ${OFFICIAL_BROCHURE_SPMB_2027.academicYear}`,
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
      setSubmitError(err instanceof Error ? err.message : 'Gagal mengirim formulir pendaftaran SPMB.');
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
      <section className="py-10 lg:py-14 bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Header & Tabs */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-7 border-b border-[#003D25]/12">
            <div className="space-y-3">
              <img
                src={selectedCampus?.logo_url || data?.organization.logo_url || OFFICIAL_ASSETS.mainLogo}
                alt="Logo Resmi Sekolah Qur'an Para Sahabat"
                referrerPolicy="no-referrer"
                className="h-12 sm:h-14 w-auto max-w-[220px] object-contain"
              />
              <div>
                <p className="text-xs font-bold text-[#008D43]">
                  Sistem Penerimaan Murid Baru (SPMB) · TA {OFFICIAL_BROCHURE_SPMB_2027.academicYear}
                </p>
                <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#003D25] mt-1">
                  Portal SPMB Multi-Kampus SQPS
                </h1>
                <p className="text-xs sm:text-sm text-[#17251D]/75 mt-2 max-w-xl">
                  Periode resmi: <strong>{OFFICIAL_BROCHURE_SPMB_2027.registrationPeriod}</strong>. Pilihan jenjang otomatis menyesuaikan unit resmi yang tersedia di setiap kampus.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#F5F8F5] border border-[#003D25]/12 rounded-lg self-start">
              <button
                type="button"
                onClick={() => setActiveTab('register')}
                className={`px-4 py-2 text-xs font-bold rounded-md transition-colors whitespace-nowrap ${
                  activeTab === 'register'
                    ? 'bg-[#003D25] text-white'
                    : 'text-[#17251D]/75 hover:text-[#003D25]'
                }`}
              >
                Formulir SPMB Online
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('status')}
                className={`px-4 py-2 text-xs font-bold rounded-md transition-colors whitespace-nowrap ${
                  activeTab === 'status'
                    ? 'bg-[#003D25] text-white'
                    : 'text-[#17251D]/75 hover:text-[#003D25]'
                }`}
              >
                Cek Status Pendaftaran
              </button>
            </div>
          </div>

          {activeTab === 'register' ? (
            result ? (
              <div className="mt-7 bg-[#F5F8F5] border border-[#008D43]/30 rounded-xl p-6 sm:p-8 space-y-6">
                <div className="flex items-start gap-3.5">
                  <CheckCircle2 className="w-7 h-7 text-[#008D43] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-[#008D43]">Pendaftaran SPMB Diterima</p>
                    <h2 className="font-display text-2xl font-bold text-[#003D25] mt-1">
                      Simpan Nomor Pendaftaran & Kode Verifikasi Anda
                    </h2>
                    <p className="text-sm text-[#17251D]/75 mt-1.5">
                      Gunakan kedua kode di bawah ini untuk memantau status seleksi secara aman. Jangan bagikan kode verifikasi ke pihak lain.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-5 bg-white border border-[#003D25]/12 rounded-xl">
                  <div>
                    <p className="text-xs text-[#17251D]/60">Nomor Pendaftaran</p>
                    <p className="font-mono-data text-lg font-bold text-[#003D25] mt-1">
                      {result.registration_number}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#17251D]/60">Kode Verifikasi Rahasia</p>
                    <p className="font-mono-data text-lg font-bold text-[#008D43] mt-1">
                      {result.verification_code}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#17251D]/60">Kampus Tujuan</p>
                    <p className="text-sm font-bold text-[#003D25] mt-0.5">{result.campus_name}</p>
                  </div>
                  <div>
                    <p className="text-xs text-[#17251D]/60">Unit Pendidikan</p>
                    <p className="text-sm font-bold text-[#003D25] mt-0.5">{result.unit_name}</p>
                  </div>
                </div>

                <div className="pt-4 border-t border-[#003D25]/10 space-y-3">
                  <p className="text-sm font-bold text-[#003D25]">
                    Konfirmasi Tahapan Selanjutnya Bersama Admin {result.campus_name}
                  </p>
                  <div className="flex flex-wrap gap-2.5">
                    {result.campus_contacts.map((ct) => (
                      <a
                        key={ct.id}
                        href={buildWhatsappUrl({
                          whatsappNumber: ct.whatsapp_number,
                          campusName: result.campus_name,
                          customMessage: `Assalamu'alaikum warahmatullahi wabarakatuh. Saya baru saja mengirimkan formulir SPMB daring di ${result.campus_name} dan ingin mengonfirmasi tahapan berikutnya.`,
                        })}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-2.5 text-xs font-bold bg-[#008D43] text-white rounded-lg hover:bg-[#007336] inline-flex items-center gap-2"
                      >
                        <MessageCircle className="w-4 h-4 text-[#F5ED00]" />
                        <span>
                          WhatsApp {ct.display_name} ({ct.phone_number})
                        </span>
                      </a>
                    ))}
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="px-4 py-2.5 text-xs font-semibold border border-[#003D25]/20 bg-white text-[#003D25] rounded-lg hover:bg-[#F5F8F5] inline-flex items-center gap-1.5"
                    >
                      <Printer className="w-4 h-4" />
                      <span>Cetak Bukti SPMB</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLookupReg(result.registration_number);
                        setLookupToken(result.verification_code);
                        setActiveTab('status');
                      }}
                      className="px-4 py-2.5 text-xs font-bold text-[#008D43] hover:underline"
                    >
                      Cek Status Sekarang →
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitSpmb} className="mt-7 space-y-6">
                <div className="grid grid-cols-3 gap-2.5">
                  {[
                    { num: 1 as const, label: '01. Pilih Kampus & Jenjang' },
                    { num: 2 as const, label: '02. Data Siswa & Orang Tua' },
                    { num: 3 as const, label: '03. Dokumen & Persetujuan' },
                  ].map((s) => (
                    <button
                      key={s.num}
                      type="button"
                      onClick={() => setStep(s.num)}
                      className={`p-3 text-left rounded-xl border text-xs font-bold transition-colors ${
                        step === s.num
                          ? 'bg-[#003D25] text-white border-[#003D25]'
                          : 'bg-[#F5F8F5] text-[#17251D]/75 border-[#003D25]/12'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>

                {submitError && (
                  <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                    {submitError}
                  </div>
                )}

                {step === 1 && (
                  <div className="space-y-6">
                    <div className="bg-[#F5F8F5] border border-[#003D25]/12 rounded-xl p-6 space-y-5">
                      <div>
                        <label className="block text-xs font-bold text-[#003D25] mb-2">
                          1. Pilih Kampus Tujuan *
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          {campuses.map((c) => {
                            const cUnits = units.filter((u) => u.campus_id === c.id);
                            return (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() => setCampusId(c.id)}
                                className={`p-4 text-left rounded-xl border transition-colors ${
                                  campusId === c.id
                                    ? 'border-[#008D43] bg-white ring-2 ring-[#008D43]/25'
                                    : 'border-[#003D25]/12 bg-white/80 hover:border-[#008D43]/50'
                                }`}
                              >
                                <p className="font-mono-data text-[11px] font-bold text-[#008D43]">{c.code}</p>
                                <p className="text-sm font-bold text-[#003D25] mt-0.5">{c.short_name}</p>
                                <p className="text-[11px] text-[#17251D]/65 mt-0.5">
                                  Jenjang: {cUnits.map((u) => u.level_code).join(', ')}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#003D25] mb-2">
                          2. Pilih Jenjang Pendidikan di {selectedCampus?.short_name || '...'} *
                        </label>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          {campusUnits.map((u) => (
                            <button
                              key={u.id}
                              type="button"
                              onClick={() => setUnitId(u.id)}
                              className={`p-4 text-left rounded-xl border transition-colors ${
                                unitId === u.id
                                  ? 'border-[#003D25] bg-[#003D25] text-white'
                                  : 'border-[#003D25]/12 bg-white text-[#17251D] hover:border-[#008D43]'
                              }`}
                            >
                              <p className="font-display text-lg font-extrabold">{u.level_code}</p>
                              <p className={`text-[11px] mt-0.5 ${unitId === u.id ? 'text-white/85' : 'text-[#17251D]/65'}`}>
                                {u.unit_name}
                              </p>
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#003D25] mb-2">
                          3. Periode & Gelombang SPMB
                        </label>
                        {campusPeriods.length === 0 ? (
                          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 p-3 rounded-lg">
                            Gelombang SPMB daring untuk kampus ini sedang ditutup. Silakan hubungi Admin Kampus terkait.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {campusPeriods.map((p) => (
                              <label
                                key={p.id}
                                className={`block p-4 rounded-xl border cursor-pointer bg-white ${
                                  periodId === p.id ? 'border-[#008D43] ring-1 ring-[#008D43]' : 'border-[#003D25]/12'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-4">
                                  <div className="flex items-start gap-3">
                                    <input
                                      type="radio"
                                      name="period"
                                      checked={periodId === p.id}
                                      onChange={() => setPeriodId(p.id)}
                                      className="mt-1 accent-[#008D43]"
                                    />
                                    <div>
                                      <p className="text-sm font-bold text-[#003D25]">{p.wave_name}</p>
                                      <p className="text-xs text-[#17251D]/70 mt-0.5">{p.requirements}</p>
                                    </div>
                                  </div>
                                  <span className="font-mono-data text-xs font-bold text-[#008D43] shrink-0">
                                    TA {p.academic_year_label}
                                  </span>
                                </div>
                              </label>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="pt-4 border-t border-[#003D25]/10 flex justify-end">
                        <button
                          type="button"
                          disabled={!campusId || !unitId || campusPeriods.length === 0}
                          onClick={() => setStep(2)}
                          className="px-6 py-2.5 text-sm font-bold bg-[#008D43] text-white rounded-lg hover:bg-[#007336] disabled:opacity-50"
                        >
                          Lanjut ke Data Peserta Didik →
                        </button>
                      </div>
                    </div>

                    {/* Live Dynamic Fee Preview & Requirements for Chosen Campus + Unit */}
                    {selectedCampus && selectedUnit && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <FeeScheduleCard
                          campus={selectedCampus}
                          unit={selectedUnit}
                          fees={fees}
                          primaryContact={primaryContact}
                          compact
                        />
                        <div className="bg-[#F5F8F5] border border-[#003D25]/12 rounded-xl p-5 space-y-3">
                          <p className="text-xs font-bold text-[#008D43]">
                            Persyaratan SPMB {selectedUnit.unit_name}
                          </p>
                          <ul className="space-y-1.5 text-xs text-[#17251D]/85">
                            {(
                              selectedUnit.spmb_requirements
                                ?.split('\n')
                                .map((s) => s.trim())
                                .filter(Boolean) ||
                              (selectedUnit.level_code === 'TK'
                                ? OFFICIAL_BROCHURE_SPMB_2027.spmbRequirements.TK.items
                                : OFFICIAL_BROCHURE_SPMB_2027.spmbRequirements.SD.items)
                            ).map((req) => (
                              <li key={req} className="flex items-start gap-2">
                                <Check className="w-3.5 h-3.5 text-[#008D43] shrink-0 mt-0.5" />
                                <span>{req}</span>
                              </li>
                            ))}
                          </ul>
                          {selectedUnit.study_schedule && (
                            <p className="text-xs text-[#17251D]/75 pt-2 border-t border-[#003D25]/10">
                              <strong className="text-[#003D25]">Jam Belajar:</strong> {selectedUnit.study_schedule}
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {step === 2 && (
                  <div className="bg-[#F5F8F5] border border-[#003D25]/12 rounded-xl p-6 space-y-5">
                    <h2 className="font-display text-xl font-bold text-[#003D25]">
                      Data Calon Murid & Orang Tua / Wali
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-[#003D25] mb-1">
                          Nama Lengkap Calon Siswa *
                        </label>
                        <input
                          required
                          value={studentName}
                          onChange={(e) => setStudentName(e.target.value)}
                          placeholder="Sesuai akta kelahiran"
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#003D25]/20 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#003D25] mb-1">
                          Jenis Kelamin *
                        </label>
                        <select
                          value={studentGender}
                          onChange={(e) => setStudentGender(e.target.value as 'L' | 'P')}
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#003D25]/20 rounded-lg"
                        >
                          <option value="L">Laki-laki (Putra)</option>
                          <option value="P">Perempuan (Putri)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#003D25] mb-1">
                          Tanggal Lahir *
                        </label>
                        <input
                          required
                          type="date"
                          value={birthDate}
                          onChange={(e) => setBirthDate(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#003D25]/20 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#003D25] mb-1">
                          Asal Sekolah Sebelumnya (Opsional)
                        </label>
                        <input
                          value={previousSchool}
                          onChange={(e) => setPreviousSchool(e.target.value)}
                          placeholder="TK/SD/SMP asal jika ada"
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#003D25]/20 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#003D25] mb-1">
                          Nama Lengkap Orang Tua / Wali *
                        </label>
                        <input
                          required
                          value={parentName}
                          onChange={(e) => setParentName(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#003D25]/20 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#003D25] mb-1">
                          Nomor WhatsApp Orang Tua *
                        </label>
                        <input
                          required
                          value={parentPhone}
                          onChange={(e) => setParentPhone(e.target.value)}
                          placeholder="08xx-xxxx-xxxx"
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#003D25]/20 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#003D25] mb-1">
                          Email Orang Tua (Opsional)
                        </label>
                        <input
                          type="email"
                          value={parentEmail}
                          onChange={(e) => setParentEmail(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#003D25]/20 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#003D25] mb-1">
                          Domisili Singkat (Desa / Kecamatan)
                        </label>
                        <input
                          value={addressSummary}
                          onChange={(e) => setAddressSummary(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#003D25]/20 rounded-lg"
                        />
                      </div>
                    </div>

                    <div className="pt-4 border-t border-[#003D25]/10 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => setStep(1)}
                        className="px-4 py-2 text-xs font-semibold text-[#17251D]/75 hover:text-[#003D25]"
                      >
                        ← Kembali
                      </button>
                      <button
                        type="button"
                        disabled={!studentName || !birthDate || !parentName || !parentPhone}
                        onClick={() => setStep(3)}
                        className="px-6 py-2.5 text-sm font-bold bg-[#008D43] text-white rounded-lg disabled:opacity-50"
                      >
                        Lanjut ke Berkas & Persetujuan →
                      </button>
                    </div>
                  </div>
                )}

                {step === 3 && (
                  <div className="bg-[#F5F8F5] border border-[#003D25]/12 rounded-xl p-6 space-y-5">
                    <div>
                      <h2 className="font-display text-xl font-bold text-[#003D25]">
                        Dokumen Pendukung & Persetujuan Orang Tua
                      </h2>
                      <p className="text-xs text-[#17251D]/70 mt-1">
                        Berkas pendaftar disimpan secara privat dan hanya dapat diakses panitia SPMB kampus tujuan.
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
                            className="p-4 border border-dashed border-[#003D25]/25 rounded-xl bg-white cursor-pointer hover:border-[#008D43] transition-colors flex flex-col gap-2"
                          >
                            <span className="text-xs font-bold text-[#003D25] inline-flex items-center gap-1.5">
                              <FileUp className="w-4 h-4 text-[#008D43]" />
                              {docDef.label}
                            </span>
                            <input
                              type="file"
                              accept=".pdf,.jpg,.jpeg,.png,.webp"
                              onChange={(e) => handleFileAdd(e, docDef.key)}
                              className="text-xs text-[#17251D]/70"
                            />
                            {chosen && (
                              <span className="text-[11px] text-[#008D43] font-semibold">
                                Terlampir: {chosen.file_name} ({Math.ceil(chosen.file_size_bytes / 1024)} KB)
                              </span>
                            )}
                          </label>
                        );
                      })}
                    </div>

                    <div className="p-4 bg-white border border-[#003D25]/10 rounded-xl space-y-1.5 text-xs">
                      <p className="font-bold text-[#003D25]">Ringkasan Pendaftaran SPMB:</p>
                      <p>
                        Kampus & Jenjang: <strong>{selectedCampus?.short_name}</strong> —{' '}
                        <strong>{selectedUnit?.unit_name}</strong>
                      </p>
                      <p>
                        Calon Murid: <strong>{studentName}</strong> ({studentGender === 'L' ? 'Putra' : 'Putri'}, lahir {birthDate})
                      </p>
                      <p>
                        Orang Tua / Wali: <strong>{parentName}</strong> ({parentPhone})
                      </p>
                    </div>

                    <div className="p-4 bg-white border border-[#003D25]/10 rounded-xl text-xs text-[#17251D]/80 flex items-start gap-2.5">
                      <Lock className="w-4 h-4 text-[#008D43] shrink-0 mt-0.5" />
                      <span>
                        Konfirmasi administrasi dan pembayaran dilakukan langsung bersama Admin {selectedCampus?.short_name}. {OFFICIAL_BROCHURE_SPMB_2027.spmbRequirements.TK.note}
                      </span>
                    </div>

                    <label className="flex items-start gap-3 text-xs text-[#17251D]/85 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={parentConsent}
                        onChange={(e) => setParentConsent(e.target.checked)}
                        className="mt-0.5 accent-[#008D43] w-4 h-4 shrink-0"
                      />
                      <span>
                        Saya selaku orang tua/wali menyatakan data yang diisikan benar dan menyetujui pemrosesan data pribadi secara terbatas untuk keperluan seleksi SPMB di <strong>{selectedCampus?.short_name}</strong>.
                      </span>
                    </label>

                    <div className="pt-4 border-t border-[#003D25]/10 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => setStep(2)}
                        className="px-4 py-2 text-xs font-semibold text-[#17251D]/75 hover:text-[#003D25]"
                      >
                        ← Kembali
                      </button>
                      <button
                        type="submit"
                        disabled={submitting || !parentConsent}
                        className="px-6 py-2.5 text-sm font-bold bg-[#008D43] text-white rounded-lg hover:bg-[#007336] disabled:opacity-50"
                      >
                        {submitting ? 'Mengirim Pendaftaran...' : 'Kirim Pendaftaran SPMB'}
                      </button>
                    </div>
                  </div>
                )}
              </form>
            )
          ) : (
            <div className="mt-7 bg-[#F5F8F5] border border-[#003D25]/12 rounded-xl p-6 sm:p-8 space-y-6">
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-6 h-6 text-[#008D43] shrink-0 mt-0.5" />
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#003D25]">
                    Lacak Status Pendaftaran SPMB
                  </h2>
                  <p className="text-xs text-[#17251D]/70 mt-1">
                    Masukkan Nomor Pendaftaran beserta Kode Verifikasi unik yang Anda terima saat mendaftar.
                  </p>
                </div>
              </div>

              <form onSubmit={handleCheckStatus} className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                <div>
                  <label className="block text-xs font-semibold text-[#003D25] mb-1">
                    Nomor Pendaftaran *
                  </label>
                  <input
                    required
                    value={lookupReg}
                    onChange={(e) => setLookupReg(e.target.value)}
                    placeholder="PPDB-001-SD-2026-0001"
                    className="w-full px-3.5 py-2.5 text-sm font-mono-data bg-white border border-[#003D25]/20 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#003D25] mb-1">
                    Kode Verifikasi Rahasia *
                  </label>
                  <input
                    required
                    value={lookupToken}
                    onChange={(e) => setLookupToken(e.target.value)}
                    placeholder="24 karakter kode verifikasi"
                    className="w-full px-3.5 py-2.5 text-sm font-mono-data bg-white border border-[#003D25]/20 rounded-lg"
                  />
                </div>
                <button
                  type="submit"
                  disabled={lookupLoading}
                  className="px-5 py-2.5 text-sm font-bold bg-[#008D43] text-white rounded-lg hover:bg-[#007336] inline-flex items-center justify-center gap-2"
                >
                  <Search className="w-4 h-4" />
                  <span>{lookupLoading ? 'Memverifikasi...' : 'Periksa Status'}</span>
                </button>
              </form>

              {lookupError && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
                  {lookupError}
                </div>
              )}

              {lookupResult && (
                <div className="p-6 bg-white border border-[#003D25]/12 rounded-xl space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#003D25]/10">
                    <div>
                      <p className="font-mono-data text-xs text-[#17251D]/60">{lookupResult.registration_number}</p>
                      <h3 className="font-display text-xl font-bold text-[#003D25] mt-0.5">
                        {lookupResult.campus_name} — {lookupResult.unit_name}
                      </h3>
                      <p className="text-xs text-[#17251D]/65 mt-0.5">
                        Inisial Calon Murid: {lookupResult.student_initials} · {lookupResult.wave_label}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-[#17251D]/60">Status Terkini</p>
                      <p className="text-base font-bold text-[#008D43]">
                        {formatAdmissionStatus(lookupResult.status)}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <p className="text-xs font-bold text-[#003D25]">Riwayat Pembaruan Status</p>
                    {lookupResult.status_history.map((h, i) => (
                      <div key={i} className="text-xs border-b border-[#003D25]/10 pb-2.5 last:border-b-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#008D43]">{formatAdmissionStatus(h.to_status)}</span>
                          <span className="font-mono-data text-[#17251D]/55">
                            {new Date(h.created_at).toLocaleString('id-ID')}
                          </span>
                        </div>
                        <p className="text-[#17251D]/75 mt-0.5">{h.note}</p>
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
