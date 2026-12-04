import React from 'react';
import { MessageCircle } from 'lucide-react';
import { formatRupiah } from '../../lib/officialBranding';
import { buildWhatsappUrl } from '../../lib/api';
import type { Campus, CampusEducationUnit, ContactItem, FeeItem } from '../../types/sqps';

interface FeeScheduleCardProps {
  campus: Campus;
  unit: CampusEducationUnit;
  fees: FeeItem[];
  primaryContact?: ContactItem | null;
  compact?: boolean;
}

export function FeeScheduleCard({
  campus,
  unit,
  fees,
  primaryContact = null,
  compact = false,
}: FeeScheduleCardProps) {
  const unitFees = fees
    .filter((f) => f.campus_id === campus.id && f.education_unit_id === unit.id && f.publication_status === 'published')
    .sort((a, b) => a.sort_order - b.sort_order);

  // Sum ONLY entry_component items so SPP bulan pertama is never double-counted with monthly_spp
  const entryItems = unitFees.filter((f) => f.fee_category === 'entry_component' && f.amount_idr !== null);
  const monthlySppItems = unitFees.filter((f) => f.fee_category === 'monthly_spp' && f.amount_idr !== null);

  const totalEntryIdr = entryItems.reduce((sum, item) => sum + (item.amount_idr || 0), 0);
  const monthlySpp = monthlySppItems[0] || null;
  const academicYear = unitFees[0]?.academic_year_label || '2027/2028';
  const discountNote = unitFees.find((f) => f.discount_notes)?.discount_notes || null;
  const scholarshipNote = unitFees.find((f) => f.scholarship_notes)?.scholarship_notes || null;
  const policyNote =
    unitFees.find((f) => f.payment_policy_note)?.payment_policy_note || unit.payment_policy_note || null;

  if (entryItems.length === 0 && !monthlySpp) {
    return (
      <div className="bg-[#F5F8F5] border border-[#003D25]/12 rounded-xl p-5 flex flex-col justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#008D43]">
            {unit.level_code} · {campus.short_name}
          </p>
          <h3 className="text-lg font-bold text-[#003D25] mt-1">{unit.unit_name}</h3>
          <p className="text-sm text-[#17251D]/80 mt-2 leading-relaxed">
            Hubungi Admin Kampus untuk Informasi Biaya.
          </p>
        </div>
        {primaryContact && (
          <a
            href={buildWhatsappUrl({
              whatsappNumber: primaryContact.whatsapp_number,
              campusName: campus.short_name,
              educationLevelName: unit.level_name,
              purpose: 'biaya',
            })}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#008D43] text-white rounded-lg hover:bg-[#007336] transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>Tanya Biaya {unit.level_code} ke Admin</span>
          </a>
        )}
      </div>
    );
  }

  return (
    <div className="bg-white border border-[#003D25]/14 rounded-xl overflow-hidden flex flex-col justify-between">
      <div>
        <div className="bg-[#003D25] text-white px-5 py-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs text-[#C4A353] font-medium">
              TA {academicYear} · {campus.short_name}
            </p>
            <h3 className="text-base sm:text-lg font-bold text-white mt-0.5">{unit.unit_name}</h3>
          </div>
          {totalEntryIdr > 0 && (
            <div className="text-right shrink-0">
              <p className="text-[11px] text-white/75">Total Biaya Masuk</p>
              <p className="font-mono-data text-base sm:text-lg font-bold text-[#F5ED00]">
                {formatRupiah(totalEntryIdr)}
              </p>
            </div>
          )}
        </div>

        <div className={compact ? 'p-4 space-y-3' : 'p-5 space-y-4'}>
          <div className="divide-y divide-[#003D25]/10">
            {entryItems.map((item) => (
              <div key={item.id} className="py-2 flex items-start justify-between gap-3 text-sm">
                <div className="min-w-0">
                  <p className="text-[#17251D] font-medium">{item.fee_name}</p>
                  {item.notes && <p className="text-xs text-[#17251D]/65 mt-0.5">{item.notes}</p>}
                </div>
                <span className="font-mono-data text-sm font-semibold text-[#003D25] shrink-0">
                  {formatRupiah(item.amount_idr)}
                </span>
              </div>
            ))}
          </div>

          {monthlySpp && (
            <div className="px-3.5 py-2.5 rounded-lg bg-[#F5F8F5] border border-[#008D43]/20 flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-[#003D25]">
                {monthlySpp.fee_name}
              </span>
              <span className="font-mono-data text-sm font-bold text-[#008D43]">
                {formatRupiah(monthlySpp.amount_idr)} / bulan
              </span>
            </div>
          )}

          {(discountNote || scholarshipNote || policyNote) && (
            <div className="text-xs text-[#17251D]/70 space-y-1 pt-2 border-t border-[#003D25]/10">
              {discountNote && <p>Diskon/Potongan: {discountNote}</p>}
              {scholarshipNote && <p>Beasiswa: {scholarshipNote}</p>}
              {policyNote && <p className="font-medium text-[#17251D]/85">Catatan: {policyNote}</p>}
            </div>
          )}
        </div>
      </div>

      {primaryContact && (
        <div className="px-5 pb-4 pt-1">
          <a
            href={buildWhatsappUrl({
              whatsappNumber: primaryContact.whatsapp_number,
              campusName: campus.short_name,
              educationLevelName: unit.level_name,
              purpose: 'biaya',
            })}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold border border-[#008D43] text-[#003D25] rounded-lg hover:bg-[#008D43] hover:text-white transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>Konfirmasi Biaya via WhatsApp</span>
          </a>
        </div>
      )}
    </div>
  );
}
