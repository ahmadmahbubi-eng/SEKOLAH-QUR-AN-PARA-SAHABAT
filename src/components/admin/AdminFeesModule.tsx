import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  History,
  Pencil,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Wallet,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatRupiah, OFFICIAL_BROCHURE_SPMB_2027 } from '../../lib/officialBranding';
import type {
  Campus,
  CampusEducationUnit,
  ContentRevision,
  FeeItem,
  PublicationStatus,
  VerifiedAdminSession,
} from '../../types/sqps';

interface AdminFeesModuleProps {
  session: VerifiedAdminSession;
  campuses: Campus[];
  selectedCampusId: string | null;
  onMutated: () => Promise<void>;
}

const DEFAULT_POLICY_NOTE = 'Uang yang sudah diserahkan tidak dapat dikembalikan.';

export function AdminFeesModule({
  session,
  campuses,
  selectedCampusId,
  onMutated,
}: AdminFeesModuleProps) {
  const [units, setUnits] = useState<CampusEducationUnit[]>([]);
  const [fees, setFees] = useState<FeeItem[]>([]);
  const [history, setHistory] = useState<ContentRevision[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Scope selectors
  const [campusFilter, setCampusFilter] = useState<string>(selectedCampusId || campuses[0]?.id || '');
  const [unitFilter, setUnitFilter] = useState<string>('');
  const [academicYearFilter, setAcademicYearFilter] = useState<string>(OFFICIAL_BROCHURE_SPMB_2027.academicYear);

  // Add / Edit form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [feeName, setFeeName] = useState('');
  const [feeCategory, setFeeCategory] = useState<'entry_component' | 'monthly_spp'>('entry_component');
  const [amountInput, setAmountInput] = useState('');
  const [billingCycle, setBillingCycle] = useState<FeeItem['billing_cycle']>('sekali_masuk');
  const [notes, setNotes] = useState('');
  const [discountNotes, setDiscountNotes] = useState('');
  const [scholarshipNotes, setScholarshipNotes] = useState('');
  const [paymentPolicyNote, setPaymentPolicyNote] = useState(DEFAULT_POLICY_NOTE);
  const [publicationStatus, setPublicationStatus] = useState<PublicationStatus>('published');
  const [sortOrder, setSortOrder] = useState('1');

  // Duplicate year & Copy campus tools
  const [dupFromYear, setDupFromYear] = useState<string>(OFFICIAL_BROCHURE_SPMB_2027.academicYear);
  const [dupToYear, setDupToYear] = useState<string>('2028/2029');
  const [dupPublish, setDupPublish] = useState(false);

  const [copySourceCampusId, setCopySourceCampusId] = useState<string>(campuses[0]?.id || '');
  const [copyTargetCampusId, setCopyTargetCampusId] = useState<string>(campuses[1]?.id || campuses[0]?.id || '');
  const [copyYear, setCopyYear] = useState<string>(OFFICIAL_BROCHURE_SPMB_2027.academicYear);
  const [copyPublish, setCopyPublish] = useState(false);

  useEffect(() => {
    if (selectedCampusId) {
      setCampusFilter(selectedCampusId);
    } else if (!campusFilter && campuses[0]) {
      setCampusFilter(campuses[0].id);
    }
  }, [selectedCampusId, campuses]);

  const loadData = async (activeCampusId: string) => {
    if (!activeCampusId) return;
    setLoading(true);
    setError(null);
    try {
      const qs = `?campus_id=${encodeURIComponent(activeCampusId)}`;
      const [unitRes, feeRes, histRes] = await Promise.all([
        apiRequest<{ units: CampusEducationUnit[] }>(`/api/admin/units${qs}`),
        apiRequest<{ fees: FeeItem[] }>(`/api/admin/fees${qs}`),
        apiRequest<{ revisions: ContentRevision[] }>(`/api/admin/fees/history${qs}`),
      ]);
      const activeUnits = unitRes.units.filter((u) => !u.archived_at);
      setUnits(activeUnits);
      setFees(feeRes.fees);
      setHistory(histRes.revisions);

      setUnitFilter((prev) => {
        if (prev && activeUnits.some((u) => u.id === prev)) return prev;
        return activeUnits[0]?.id || '';
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data biaya pendidikan.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (campusFilter) {
      void loadData(campusFilter);
    }
  }, [campusFilter]);

  const availableYears = useMemo(() => {
    const set = new Set<string>([OFFICIAL_BROCHURE_SPMB_2027.academicYear, academicYearFilter]);
    fees.forEach((f) => set.add(f.academic_year_label));
    return Array.from(set).sort().reverse();
  }, [fees, academicYearFilter]);

  const scopedFees = useMemo(() => {
    return fees
      .filter(
        (f) =>
          f.campus_id === campusFilter &&
          (!unitFilter || f.education_unit_id === unitFilter) &&
          f.academic_year_label === academicYearFilter
      )
      .sort((a, b) => a.sort_order - b.sort_order);
  }, [fees, campusFilter, unitFilter, academicYearFilter]);

  // Sum ONLY entry_component items so SPP bulan pertama is never double-counted with monthly_spp
  const totalEntryAll = useMemo(
    () =>
      scopedFees
        .filter((f) => f.fee_category === 'entry_component' && f.amount_idr !== null)
        .reduce((sum, item) => sum + (item.amount_idr || 0), 0),
    [scopedFees]
  );

  const totalEntryPublished = useMemo(
    () =>
      scopedFees
        .filter((f) => f.fee_category === 'entry_component' && f.publication_status === 'published' && f.amount_idr !== null)
        .reduce((sum, item) => sum + (item.amount_idr || 0), 0),
    [scopedFees]
  );

  const monthlySppItem = useMemo(
    () => scopedFees.find((f) => f.fee_category === 'monthly_spp') || null,
    [scopedFees]
  );

  const activeCampus = campuses.find((c) => c.id === campusFilter) || null;
  const activeUnit = units.find((u) => u.id === unitFilter) || null;

  const resetForm = () => {
    setEditingId(null);
    setFeeName('');
    setFeeCategory('entry_component');
    setAmountInput('');
    setBillingCycle('sekali_masuk');
    setNotes('');
    setDiscountNotes('');
    setScholarshipNotes('');
    setPaymentPolicyNote(DEFAULT_POLICY_NOTE);
    setPublicationStatus('published');
    setSortOrder(String(scopedFees.length + 1));
  };

  const startEdit = (item: FeeItem) => {
    setEditingId(item.id);
    setFeeName(item.fee_name);
    setFeeCategory(item.fee_category);
    setAmountInput(item.amount_idr === null ? '' : String(item.amount_idr));
    setBillingCycle(item.billing_cycle);
    setNotes(item.notes || '');
    setDiscountNotes(item.discount_notes || '');
    setScholarshipNotes(item.scholarship_notes || '');
    setPaymentPolicyNote(item.payment_policy_note || '');
    setPublicationStatus(item.publication_status);
    setSortOrder(String(item.sort_order));
  };

  const handleSaveFee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campusFilter || !unitFilter) {
      setError('Pilih kampus dan unit pendidikan terlebih dahulu.');
      return;
    }
    setError(null);
    setFeedback(null);

    const parsedAmount = amountInput.trim() === '' ? null : Number(amountInput.replace(/[^0-9]/g, ''));
    if (parsedAmount !== null && (Number.isNaN(parsedAmount) || parsedAmount < 0)) {
      setError('Nominal biaya harus berupa angka bulat Rupiah yang valid.');
      return;
    }

    try {
      if (editingId) {
        await apiRequest(`/api/admin/fees/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify({
            academic_year_label: academicYearFilter,
            fee_name: feeName.trim(),
            fee_category: feeCategory,
            amount_idr: parsedAmount,
            billing_cycle: billingCycle,
            notes: notes.trim() || null,
            discount_notes: discountNotes.trim() || null,
            scholarship_notes: scholarshipNotes.trim() || null,
            payment_policy_note: paymentPolicyNote.trim() || null,
            publication_status: publicationStatus,
            sort_order: Number(sortOrder) || 1,
          }),
        });
        setFeedback(`Komponen biaya "${feeName}" berhasil diperbarui (hanya berlaku untuk ${activeUnit?.unit_name || 'unit ini'}).`);
      } else {
        await apiRequest('/api/admin/fees', {
          method: 'POST',
          body: JSON.stringify({
            campus_id: campusFilter,
            education_unit_id: unitFilter,
            academic_year_label: academicYearFilter,
            fee_name: feeName.trim(),
            fee_category: feeCategory,
            amount_idr: parsedAmount,
            billing_cycle: billingCycle,
            notes: notes.trim() || null,
            discount_notes: discountNotes.trim() || null,
            scholarship_notes: scholarshipNotes.trim() || null,
            payment_policy_note: paymentPolicyNote.trim() || null,
            publication_status: publicationStatus,
            sort_order: Number(sortOrder) || scopedFees.length + 1,
          }),
        });
        setFeedback(`Komponen biaya "${feeName}" berhasil ditambahkan pada ${activeUnit?.unit_name || 'unit ini'}.`);
      }
      resetForm();
      await loadData(campusFilter);
      await onMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan komponen biaya.');
    }
  };

  const handleTogglePublish = async (item: FeeItem) => {
    setError(null);
    try {
      const next: PublicationStatus = item.publication_status === 'published' ? 'draft' : 'published';
      await apiRequest(`/api/admin/fees/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ publication_status: next }),
      });
      setFeedback(`Status "${item.fee_name}" diubah menjadi ${next}.`);
      await loadData(campusFilter);
      await onMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah status publikasi.');
    }
  };

  const handleDeleteFee = async (item: FeeItem) => {
    setError(null);
    try {
      await apiRequest(`/api/admin/fees/${item.id}`, { method: 'DELETE' });
      setFeedback(`Komponen "${item.fee_name}" dihapus dari ${activeUnit?.unit_name || 'unit'}.`);
      if (editingId === item.id) resetForm();
      await loadData(campusFilter);
      await onMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus komponen biaya.');
    }
  };

  const handleDuplicateYear = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      const res = await apiRequest<{ fees: FeeItem[] }>('/api/admin/fees/duplicate-year', {
        method: 'POST',
        body: JSON.stringify({
          campus_id: campusFilter,
          education_unit_id: unitFilter || null,
          from_academic_year: dupFromYear.trim(),
          to_academic_year: dupToYear.trim(),
          publish_immediately: dupPublish,
        }),
      });
      setAcademicYearFilter(dupToYear.trim());
      setFeedback(`Berhasil menduplikasi ${res.fees.length} komponen biaya ke Tahun Ajaran ${dupToYear.trim()}.`);
      await loadData(campusFilter);
      await onMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menduplikasi biaya tahun ajaran.');
    }
  };

  const handleCopyCampus = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      const res = await apiRequest<{ fees: FeeItem[] }>('/api/admin/fees/copy-campus', {
        method: 'POST',
        body: JSON.stringify({
          source_campus_id: copySourceCampusId,
          target_campus_id: copyTargetCampusId,
          academic_year_label: copyYear.trim(),
          publish_immediately: copyPublish,
        }),
      });
      setFeedback(
        `Berhasil menyalin ${res.fees.length} komponen biaya sebagai baris independen ke kampus tujuan. Perubahan selanjutnya tetap terpisah per kampus.`
      );
      await loadData(campusFilter);
      await onMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyalin biaya antar kampus.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-[#003D25]">
            Manajemen Biaya Pendidikan Multi-Kampus
          </h2>
          <p className="text-xs text-[#17251D]/70 mt-1">
            Setiap kampus & jenjang menyimpan komponen biaya secara independen di database. Mengubah biaya Kampung Baru tidak memengaruhi Muara Bulian atau Pelayangan.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData(campusFilter)}
          className="px-3.5 py-2 text-xs font-semibold border border-[#003D25]/20 text-[#003D25] bg-white rounded-lg hover:bg-[#F5F8F5] inline-flex items-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Muat Ulang</span>
        </button>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Filter Bar: Campus + Unit + Academic Year */}
      <div className="bg-white border border-[#003D25]/12 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-semibold text-[#003D25] mb-1">Kampus</label>
          <select
            disabled={Boolean(selectedCampusId)}
            value={campusFilter}
            onChange={(e) => setCampusFilter(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg bg-white disabled:bg-[#F5F8F5]"
          >
            {campuses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.short_name} ({c.code})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#003D25] mb-1">Unit Pendidikan</label>
          <select
            value={unitFilter}
            onChange={(e) => {
              setUnitFilter(e.target.value);
              setEditingId(null);
            }}
            className="w-full px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg bg-white"
          >
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.unit_name} ({u.level_code})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#003D25] mb-1">Tahun Ajaran</label>
          <select
            value={academicYearFilter}
            onChange={(e) => setAcademicYearFilter(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg bg-white font-mono-data"
          >
            {availableYears.map((yr) => (
              <option key={yr} value={yr}>
                TA {yr}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Auto-Calculated Live Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#003D25] text-white rounded-xl p-5">
          <p className="text-xs text-[#C4A353] font-medium">
            Total Biaya Masuk ({activeUnit?.level_code || '-'} · TA {academicYearFilter})
          </p>
          <p className="font-mono-data text-2xl font-bold text-[#F5ED00] mt-1">
            {totalEntryPublished > 0 ? formatRupiah(totalEntryPublished) : 'Belum Dipublikasikan'}
          </p>
          <p className="text-[11px] text-white/75 mt-1">
            Total termasuk draft: {formatRupiah(totalEntryAll)} · Hanya menjumlahkan kategori Biaya Masuk (SPP Bulanan tidak dihitung ganda).
          </p>
        </div>

        <div className="bg-white border border-[#003D25]/12 rounded-xl p-5">
          <p className="text-xs text-[#17251D]/65 font-medium">SPP Bulanan Terdaftar</p>
          <p className="font-mono-data text-2xl font-bold text-[#008D43] mt-1">
            {monthlySppItem?.amount_idr ? `${formatRupiah(monthlySppItem.amount_idr)} / bln` : 'Belum Diisi'}
          </p>
          <p className="text-[11px] text-[#17251D]/60 mt-1">
            Ditampilkan terpisah di bawah rincian biaya masuk.
          </p>
        </div>

        <div className="bg-white border border-[#003D25]/12 rounded-xl p-5">
          <p className="text-xs text-[#17251D]/65 font-medium">Status Tampilan Publik</p>
          <p className="text-base font-bold text-[#003D25] mt-1">
            {scopedFees.filter((f) => f.publication_status === 'published').length} Published ·{' '}
            {scopedFees.filter((f) => f.publication_status === 'draft').length} Draft
          </p>
          <p className="text-[11px] text-[#17251D]/60 mt-1">
            {scopedFees.filter((f) => f.publication_status === 'published').length === 0
              ? 'Publik menampilkan: "Hubungi Admin Kampus untuk Informasi Biaya."'
              : `Aktif tampil di halaman ${activeCampus?.short_name || 'kampus'} & SPMB.`}
          </p>
        </div>
      </div>

      {/* Add / Edit Fee Component Form */}
      <form
        onSubmit={handleSaveFee}
        className="bg-white border border-[#003D25]/14 rounded-xl p-5 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-[#003D25]/10 pb-3">
          <h3 className="text-sm font-bold text-[#003D25] inline-flex items-center gap-2">
            <Wallet className="w-4 h-4 text-[#008D43]" />
            <span>
              {editingId
                ? `Edit Komponen Biaya — ${activeUnit?.unit_name || ''}`
                : `Tambah Komponen Biaya Baru — ${activeUnit?.unit_name || ''} (TA ${academicYearFilter})`}
            </span>
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs text-[#17251D]/65 hover:underline"
            >
              Batal Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#003D25] mb-1">Nama Komponen Biaya *</label>
            <input
              required
              value={feeName}
              onChange={(e) => setFeeName(e.target.value)}
              placeholder="Contoh: Biaya Pendaftaran / Seragam 3 Stel / SPP Bulanan"
              className="w-full px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#003D25] mb-1">Kategori Perhitungan *</label>
            <select
              value={feeCategory}
              onChange={(e) => {
                const next = e.target.value as 'entry_component' | 'monthly_spp';
                setFeeCategory(next);
                setBillingCycle(next === 'monthly_spp' ? 'bulanan' : 'sekali_masuk');
              }}
              className="w-full px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg bg-white"
            >
              <option value="entry_component">Komponen Biaya Masuk (Dihitung ke Total)</option>
              <option value="monthly_spp">SPP Bulanan (Terpisah, Tidak Dihitung Ganda)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#003D25] mb-1">Nominal (IDR)</label>
            <input
              type="number"
              min={0}
              step={1000}
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="Contoh: 200000"
              className="w-full px-3 py-2 text-xs font-mono-data border border-[#003D25]/20 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#003D25] mb-1">Siklus Pembayaran</label>
            <select
              value={billingCycle}
              onChange={(e) => setBillingCycle(e.target.value as FeeItem['billing_cycle'])}
              className="w-full px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg bg-white"
            >
              <option value="sekali_masuk">Sekali Masuk</option>
              <option value="bulanan">Bulanan</option>
              <option value="tahunan">Tahunan</option>
              <option value="opsional">Opsional</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#003D25] mb-1">Status Publikasi</label>
            <select
              value={publicationStatus}
              onChange={(e) => setPublicationStatus(e.target.value as PublicationStatus)}
              className="w-full px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg bg-white"
            >
              <option value="published">Published (Tampil di Website)</option>
              <option value="draft">Draft (Disembunyikan)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#003D25] mb-1">Urutan Tampil</label>
            <input
              type="number"
              min={1}
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono-data border border-[#003D25]/20 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#003D25] mb-1">Keterangan Komponen</label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Opsional (mis: Termasuk dalam total masuk)"
              className="w-full px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#003D25] mb-1">Catatan Diskon / Potongan</label>
            <input
              value={discountNotes}
              onChange={(e) => setDiscountNotes(e.target.value)}
              placeholder="Opsional"
              className="w-full px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#003D25] mb-1">Catatan Beasiswa</label>
            <input
              value={scholarshipNotes}
              onChange={(e) => setScholarshipNotes(e.target.value)}
              placeholder="Opsional"
              className="w-full px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#003D25] mb-1">Catatan Kebijakan Pembayaran</label>
            <input
              value={paymentPolicyNote}
              onChange={(e) => setPaymentPolicyNote(e.target.value)}
              placeholder={DEFAULT_POLICY_NOTE}
              className="w-full px-3 py-2 text-xs border border-[#003D25]/20 rounded-lg"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="submit"
            className="px-4 py-2 text-xs font-semibold bg-[#008D43] text-white rounded-lg hover:bg-[#007336] transition-colors inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{editingId ? 'Simpan Perubahan Biaya' : 'Tambah Komponen Biaya'}</span>
          </button>
        </div>
      </form>

      {/* Current Unit Fee Table */}
      <div className="bg-white border border-[#003D25]/12 rounded-xl overflow-x-auto">
        {loading ? (
          <div className="p-8 text-center text-xs text-[#17251D]/60">Memuat komponen biaya...</div>
        ) : scopedFees.length === 0 ? (
          <div className="p-8 text-center space-y-1.5">
            <p className="text-sm font-semibold text-[#003D25]">
              Belum ada komponen biaya untuk {activeUnit?.unit_name || 'unit ini'} (TA {academicYearFilter}).
            </p>
            <p className="text-xs text-[#17251D]/65">
              Pada website publik, jenjang tanpa data biaya otomatis menampilkan: “Hubungi Admin Kampus untuk Informasi Biaya.” beserta tombol WhatsApp resmi kampus.
            </p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#003D25]/10 bg-[#F5F8F5] text-[#003D25]">
                <th className="py-3 px-4 font-semibold">#</th>
                <th className="py-3 px-4 font-semibold">Komponen Biaya</th>
                <th className="py-3 px-4 font-semibold">Kategori</th>
                <th className="py-3 px-4 font-semibold text-right">Nominal</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#003D25]/8">
              {scopedFees.map((item) => (
                <tr key={item.id} className="hover:bg-[#F5F8F5]/60">
                  <td className="py-3 px-4 font-mono-data text-[#17251D]/60">{item.sort_order}</td>
                  <td className="py-3 px-4">
                    <p className="font-semibold text-[#17251D]">{item.fee_name}</p>
                    {item.notes && <p className="text-[11px] text-[#17251D]/60 mt-0.5">{item.notes}</p>}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={
                        item.fee_category === 'monthly_spp'
                          ? 'font-semibold text-[#008D43]'
                          : 'text-[#17251D]/80'
                      }
                    >
                      {item.fee_category === 'monthly_spp' ? 'SPP Bulanan' : 'Biaya Masuk'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono-data font-bold text-[#003D25]">
                    {formatRupiah(item.amount_idr)}
                  </td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => void handleTogglePublish(item)}
                      className={`font-semibold hover:underline ${
                        item.publication_status === 'published' ? 'text-[#008D43]' : 'text-amber-700'
                      }`}
                    >
                      {item.publication_status === 'published' ? 'Published' : 'Draft'}
                    </button>
                  </td>
                  <td className="py-3 px-4 text-right space-x-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      className="text-[#003D25] hover:text-[#008D43] font-semibold inline-flex items-center gap-1"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteFee(item)}
                      aria-label={`Hapus ${item.fee_name}`}
                      className="text-red-700 hover:underline inline-flex items-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Utility Tools: Duplicate Academic Year + Super Admin Copy Between Campuses */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleDuplicateYear}
          className="bg-white border border-[#003D25]/12 rounded-xl p-5 space-y-3"
        >
          <h3 className="text-sm font-bold text-[#003D25] inline-flex items-center gap-1.5">
            <Copy className="w-4 h-4 text-[#008D43]" />
            <span>Duplikasi Biaya ke Tahun Ajaran Berikutnya</span>
          </h3>
          <p className="text-xs text-[#17251D]/65">
            Salin komponen biaya {activeUnit?.unit_name || 'kampus ini'} ke tahun ajaran baru sebagai draft untuk disunting.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#003D25] mb-1">Dari Tahun Ajaran</label>
              <input
                required
                value={dupFromYear}
                onChange={(e) => setDupFromYear(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono-data border border-[#003D25]/20 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#003D25] mb-1">Ke Tahun Ajaran</label>
              <input
                required
                value={dupToYear}
                onChange={(e) => setDupToYear(e.target.value)}
                placeholder="2028/2029"
                className="w-full px-3 py-2 text-xs font-mono-data border border-[#003D25]/20 rounded-lg"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs text-[#17251D]/80 cursor-pointer">
            <input
              type="checkbox"
              checked={dupPublish}
              onChange={(e) => setDupPublish(e.target.checked)}
              className="accent-[#008D43]"
            />
            <span>Langsung publikasikan (jika tidak dicentang, disimpan sebagai Draft)</span>
          </label>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-semibold bg-[#003D25] text-white rounded-lg hover:bg-[#005233] transition-colors"
          >
            Duplikasi Tahun Ajaran
          </button>
        </form>

        {session.is_super_admin && campuses.length >= 2 && (
          <form
            onSubmit={handleCopyCampus}
            className="bg-white border border-[#003D25]/12 rounded-xl p-5 space-y-3"
          >
            <h3 className="text-sm font-bold text-[#003D25] inline-flex items-center gap-1.5">
              <Copy className="w-4 h-4 text-[#C4A353]" />
              <span>Salin Struktur Biaya Antar Kampus (Super Admin)</span>
            </h3>
            <p className="text-xs text-[#17251D]/65">
              Menyalin baris biaya ke kampus tujuan secara independen sesuai jenjang yang cocok. Tidak ada relasi bersama antar kampus.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#003D25] mb-1">Kampus Sumber</label>
                <select
                  value={copySourceCampusId}
                  onChange={(e) => setCopySourceCampusId(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs border border-[#003D25]/20 rounded-lg bg-white"
                >
                  {campuses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.short_name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#003D25] mb-1">Kampus Tujuan</label>
                <select
                  value={copyTargetCampusId}
                  onChange={(e) => setCopyTargetCampusId(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs border border-[#003D25]/20 rounded-lg bg-white"
                >
                  {campuses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.short_name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#003D25] mb-1">Tahun Ajaran</label>
                <input
                  required
                  value={copyYear}
                  onChange={(e) => setCopyYear(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs font-mono-data border border-[#003D25]/20 rounded-lg"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs text-[#17251D]/80 cursor-pointer">
              <input
                type="checkbox"
                checked={copyPublish}
                onChange={(e) => setCopyPublish(e.target.checked)}
                className="accent-[#008D43]"
              />
              <span>Langsung publikasikan hasil salinan</span>
            </label>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold bg-[#003D25] text-white rounded-lg hover:bg-[#005233] transition-colors"
            >
              Salin Struktur Biaya
            </button>
          </form>
        )}
      </div>

      {/* Fee Revision History */}
      <div className="bg-white border border-[#003D25]/12 rounded-xl p-5">
        <h3 className="text-sm font-bold text-[#003D25] inline-flex items-center gap-1.5 mb-3">
          <History className="w-4 h-4 text-[#008D43]" />
          <span>Riwayat Perubahan Biaya Pendidikan</span>
        </h3>
        {history.length === 0 ? (
          <p className="text-xs text-[#17251D]/60">
            Setiap penambahan atau perubahan nominal biaya otomatis tercatat di sini beserta identitas admin.
          </p>
        ) : (
          <div className="divide-y divide-[#003D25]/8 text-xs max-h-64 overflow-y-auto">
            {history.map((rev) => (
              <div key={rev.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-[#17251D]">{rev.change_summary}</p>
                  <p className="font-mono-data text-[11px] text-[#17251D]/55">
                    v{rev.version_number} · {rev.actor_email}
                  </p>
                </div>
                <span className="font-mono-data text-[11px] text-[#17251D]/55 shrink-0">
                  {new Date(rev.created_at).toLocaleString('id-ID')}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
