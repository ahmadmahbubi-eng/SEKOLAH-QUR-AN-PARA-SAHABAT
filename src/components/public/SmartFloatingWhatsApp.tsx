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
    // Prefer education-unit specific contacts if available, otherwise fall back to campus active contacts
    const activeForCampus = allContacts.filter((c) => c.campus_id === targetCampus.id && c.is_active);
    if (activeUnit) {
      const unitSpecific = activeForCampus.filter((c) => c.education_unit_id === activeUnit.id);
      if (unitSpecific.length > 0) return unitSpecific;
    }
    return activeForCampus;
  }, [targetCampus, allContacts, activeUnit]);

  const handlePrimaryButtonClick = () => {
    // On a campus page with exactly 1 active contact, open WhatsApp directly or toggle panel smoothly
    if (activeCampus && campusContacts.length === 1 && !open) {
      const single = campusContacts[0];
      const url = buildWhatsappUrl({
        whatsappNumber: single.whatsapp_number,
        campusName: activeCampus.short_name,
        educationLevelName: activeUnit?.level_name,
        customMessage: single.default_message,
      });
      window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }
    setOpen((prev) => !prev);
  };

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end">
      {open && (
        <div
          role="dialog"
          aria-label="SQPS Customer Care WhatsApp"
          className="mb-3 w-[320px] sm:w-[350px] max-w-[calc(100vw-2.5rem)] bg-white border border-[#172B3A]/15 rounded-xl shadow-xl overflow-hidden"
        >
          {/* Header */}
          <div className="bg-[var(--sqps-primary)] text-white px-5 py-4 flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium tracking-wider uppercase text-[#C6A568]">
                SQPS Customer Care
              </p>
              <p className="font-serif-editorial text-base font-semibold mt-0.5 leading-snug">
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

          {/* Body */}
          <div className="p-4 max-h-[60vh] overflow-y-auto">
            {!targetCampus ? (
              <div className="space-y-3">
                <p className="text-xs text-[#172B3A]/70">
                  Silakan pilih kampus tujuan Anda untuk terhubung langsung dengan Admin resmi kampus terkait.
                </p>
                {campuses.length === 0 ? (
                  <p className="text-xs text-[#172B3A]/60 py-4 text-center">
                    Daftar kampus belum tersedia.
                  </p>
                ) : (
                  <div className="divide-y divide-[#172B3A]/10 border border-[#172B3A]/10 rounded-lg overflow-hidden">
                    {campuses.map((campus) => {
                      const count = allContacts.filter((c) => c.campus_id === campus.id && c.is_active).length;
                      return (
                        <button
                          key={campus.id}
                          type="button"
                          onClick={() => setSelectedCampusId(campus.id)}
                          className="w-full px-4 py-3 text-left bg-white hover:bg-[#FAF8F2] transition-colors flex items-center justify-between gap-3"
                        >
                          <div>
                            <p className="text-sm font-semibold text-[#172B3A]">{campus.short_name}</p>
                            <p className="text-xs text-[#172B3A]/60">{campus.location_label}</p>
                          </div>
                          <span className="text-xs text-[var(--sqps-primary)] font-medium whitespace-nowrap">
                            {count} Kontak →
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
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--sqps-primary)] hover:underline"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Ganti Kampus Tujuan</span>
                  </button>
                )}

                <div>
                  <p className="text-sm font-semibold text-[#172B3A]">
                    {targetCampus.short_name}
                    {activeUnit ? ` — Jenjang ${activeUnit.level_name}` : ''}
                  </p>
                  <p className="text-xs text-[#172B3A]/65 mt-0.5">
                    Pilih petugas admin resmi untuk konsultasi pendidikan atau PPDB.
                  </p>
                </div>

                {campusContacts.length === 0 ? (
                  <div className="p-4 rounded-lg bg-[#FAF8F2] text-xs text-[#172B3A]/70">
                    Informasi kontak WhatsApp untuk {targetCampus.short_name} belum tersedia saat ini.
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
                          className="flex items-center justify-between gap-3 p-3 rounded-lg border border-[#172B3A]/12 hover:border-[var(--sqps-primary)] hover:bg-[#FAF8F2] transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#172B3A] truncate">
                              {contact.display_name}
                            </p>
                            <p className="text-xs font-mono-data text-[#172B3A]/70 mt-0.5 flex items-center gap-1.5">
                              <Phone className="w-3 h-3 shrink-0 text-[var(--sqps-primary)]" />
                              <span>{contact.phone_number}</span>
                            </p>
                            <p className="text-[11px] text-[#172B3A]/55 mt-0.5 truncate">
                              {contact.service_hours}
                            </p>
                          </div>
                          <ExternalLink className="w-4 h-4 text-[var(--sqps-primary)] shrink-0" />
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

      {/* Minimalist Floating Trigger */}
      <button
        type="button"
        onClick={handlePrimaryButtonClick}
        aria-label="Hubungi SQPS Customer Care via WhatsApp"
        className="h-12 px-4 rounded-full bg-[var(--sqps-primary)] text-white shadow-lg hover:opacity-95 transition-all duration-150 inline-flex items-center gap-2.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#06452D]"
      >
        <MessageCircle className="w-5 h-5 text-[#C6A568] shrink-0" />
        <span className="hidden sm:inline whitespace-nowrap">
          {activeCampus ? `Hubungi ${activeCampus.short_name}` : 'Customer Care'}
        </span>
      </button>
    </div>
  );
}
