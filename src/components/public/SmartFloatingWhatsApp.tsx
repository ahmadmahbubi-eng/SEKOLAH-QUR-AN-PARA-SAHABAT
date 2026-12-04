import React, { useMemo, useState } from 'react';
import { ChevronLeft, ExternalLink, MessageCircle, Phone, X } from 'lucide-react';
import { useSqps } from '../../context/SqpsContext';
import { buildWhatsappUrl } from '../../lib/api';
import type { Campus, CampusEducationUnit } from '../../types/sqps';

interface SmartFloatingWhatsAppProps {
  activeCampus?: Campus | null;
  activeUnit?: CampusEducationUnit | null;
}

export function SmartFloatingWhatsApp({ activeCampus = null, activeUnit = null }: SmartFloatingWhatsAppProps) {
  const { data } = useSqps();
  const [open, setOpen] = useState(false);
  const [selectedCampusId, setSelectedCampusId] = useState<string | null>(null);

  const campuses = data?.campuses || [];
  const allContacts = data?.contacts || [];

  const targetCampus = useMemo(() => {
    if (activeCampus) return activeCampus;
    if (selectedCampusId) return campuses.find((c) => c.id === selectedCampusId) || null;
    return null;
  }, [activeCampus, selectedCampusId, campuses]);

  const campusContacts = useMemo(() => {
    if (!targetCampus) return [];
    const activeForCampus = allContacts.filter((c) => c.campus_id === targetCampus.id && c.is_active);
    if (activeUnit) {
      const unitSpecific = activeForCampus.filter((c) => c.education_unit_id === activeUnit.id);
      if (unitSpecific.length > 0) return unitSpecific;
    }
    return activeForCampus;
  }, [targetCampus, allContacts, activeUnit]);

  const singleWhatsappUrl = useMemo(() => {
    if (activeCampus && campusContacts.length === 1 && !open) {
      const single = campusContacts[0];
      return buildWhatsappUrl({
        whatsappNumber: single.whatsapp_number,
        campusName: activeCampus.short_name,
        educationLevelName: activeUnit?.level_name,
        customMessage: single.default_message,
      });
    }
    return null;
  }, [activeCampus, campusContacts, open, activeUnit]);

  const handlePrimaryButtonClick = () => {
    setOpen((prev) => !prev);
  };

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end">
      {open && (
        <div
          role="dialog"
          aria-label="Layanan WhatsApp Resmi SQPS"
          className="mb-3 w-[320px] sm:w-[350px] max-w-[calc(100vw-2rem)] bg-white border border-[#003D25]/15 rounded-xl shadow-xl overflow-hidden"
        >
          <div className="bg-[#003D25] text-white px-5 py-4 flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold text-[#F5ED00]">Layanan Admin Resmi SQPS</p>
              <p className="font-display text-base font-bold mt-0.5 leading-snug">
                Assalamu’alaikum, ada yang bisa kami bantu?
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Tutup panel WhatsApp"
              className="p-1 text-white/75 hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 max-h-[60vh] overflow-y-auto">
            {!targetCampus ? (
              <div className="space-y-3">
                <p className="text-xs text-[#17251D]/75">
                  Pilih kampus SQPS untuk terhubung langsung dengan Admin resmi SPMB & informasi biaya.
                </p>
                {campuses.length === 0 ? (
                  <p className="text-xs text-[#17251D]/60 py-4 text-center">Daftar kampus belum tersedia.</p>
                ) : (
                  <div className="divide-y divide-[#003D25]/10 border border-[#003D25]/12 rounded-lg overflow-hidden">
                    {campuses.map((campus) => {
                      const count = allContacts.filter((c) => c.campus_id === campus.id && c.is_active).length;
                      return (
                        <button
                          key={campus.id}
                          type="button"
                          onClick={() => setSelectedCampusId(campus.id)}
                          className="w-full px-4 py-3 text-left bg-white hover:bg-[#F5F8F5] transition-colors flex items-center justify-between gap-3"
                        >
                          <div>
                            <p className="text-sm font-bold text-[#003D25]">{campus.short_name}</p>
                            <p className="text-xs text-[#17251D]/65">{campus.location_label}</p>
                          </div>
                          <span className="text-xs text-[#008D43] font-semibold whitespace-nowrap">
                            {count} Admin →
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {!activeCampus && (
                  <button
                    type="button"
                    onClick={() => setSelectedCampusId(null)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#008D43] hover:underline"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Ganti Kampus</span>
                  </button>
                )}

                <div>
                  <p className="text-sm font-bold text-[#003D25]">
                    {targetCampus.short_name}
                    {activeUnit ? ` — ${activeUnit.level_name}` : ''}
                  </p>
                  <p className="text-xs text-[#17251D]/65 mt-0.5">
                    Pilih admin resmi untuk informasi SPMB 2027/2028 dan rincian biaya.
                  </p>
                </div>

                {campusContacts.length === 0 ? (
                  <div className="p-4 rounded-lg bg-[#F5F8F5] text-xs text-[#17251D]/70">
                    Kontak WhatsApp {targetCampus.short_name} belum tersedia.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {campusContacts.map((contact) => {
                      const waUrl = buildWhatsappUrl({
                        whatsappNumber: contact.whatsapp_number,
                        campusName: targetCampus.short_name,
                        educationLevelName: activeUnit?.level_name,
                        customMessage: contact.default_message,
                      });
                      return (
                        <a
                          key={contact.id}
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between gap-3 p-3 rounded-lg border border-[#003D25]/12 hover:border-[#008D43] hover:bg-[#F5F8F5] transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[#003D25] truncate">{contact.display_name}</p>
                            <p className="text-xs font-mono-data text-[#008D43] mt-0.5 flex items-center gap-1.5">
                              <Phone className="w-3 h-3 shrink-0" />
                              <span>{contact.phone_number}</span>
                            </p>
                            <p className="text-[11px] text-[#17251D]/60 mt-0.5 truncate">{contact.service_hours}</p>
                          </div>
                          <ExternalLink className="w-4 h-4 text-[#008D43] shrink-0" />
                        </a>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {singleWhatsappUrl ? (
        <a
          href={singleWhatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Hubungi Admin Resmi SQPS via WhatsApp"
          className="h-12 px-4 rounded-full bg-[#008D43] text-white shadow-lg hover:bg-[#007336] transition-colors inline-flex items-center gap-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#003D25]"
        >
          <MessageCircle className="w-5 h-5 text-[#F5ED00] shrink-0" />
          <span className="hidden sm:inline whitespace-nowrap">
            {activeCampus ? `WhatsApp ${activeCampus.short_name}` : 'WhatsApp Admin'}
          </span>
        </a>
      ) : (
        <button
          type="button"
          onClick={handlePrimaryButtonClick}
          aria-label="Hubungi Admin Resmi SQPS via WhatsApp"
          className="h-12 px-4 rounded-full bg-[#008D43] text-white shadow-lg hover:bg-[#007336] transition-colors inline-flex items-center gap-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#003D25]"
        >
          <MessageCircle className="w-5 h-5 text-[#F5ED00] shrink-0" />
          <span className="hidden sm:inline whitespace-nowrap">
            {activeCampus ? `WhatsApp ${activeCampus.short_name}` : 'WhatsApp Admin'}
          </span>
        </button>
      )}
    </div>
  );
}
