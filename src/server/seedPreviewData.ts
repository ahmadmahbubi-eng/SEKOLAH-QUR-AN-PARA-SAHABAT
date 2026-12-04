import {
  DEFAULT_OFFICIAL_THEME,
  OFFICIAL_ASSETS,
  OFFICIAL_BROCHURE_SPMB_2027,
  getOfficialUnitLogo,
} from '../lib/officialBranding.js';
import type {
  AcademicEvent,
  AdminUserAccount,
  AdmissionApplication,
  AdmissionPeriod,
  AnnouncementItem,
  ArticleItem,
  AuditLogItem,
  BrochureItem,
  Campus,
  CampusEducationUnit,
  ContactItem,
  ContentRevision,
  EducationLevel,
  FaqItem,
  FeeItem,
  MediaAsset,
  OrganizationSettings,
  PageSection,
  ProgramItem,
  SocialAccount,
  SocialPost,
  ThemeSettings,
} from '../types/sqps.js';

export interface PreviewStoreState {
  organization: OrganizationSettings;
  themes: ThemeSettings[];
  campuses: Campus[];
  education_levels: EducationLevel[];
  units: CampusEducationUnit[];
  contacts: ContactItem[];
  social_accounts: SocialAccount[];
  social_posts: SocialPost[];
  sections: PageSection[];
  programs: ProgramItem[];
  media_assets: MediaAsset[];
  articles: ArticleItem[];
  announcements: AnnouncementItem[];
  events: AcademicEvent[];
  brochures: BrochureItem[];
  faqs: FaqItem[];
  fees: FeeItem[];
  admission_periods: AdmissionPeriod[];
  admission_applications: Array<AdmissionApplication & { verification_token_hash: string }>;
  admins: AdminUserAccount[];
  revisions: ContentRevision[];
  audit_logs: AuditLogItem[];
}

const NOW = new Date().toISOString();

const CAMPUS_IDS = {
  pelayangan: '10000000-0000-4000-8000-000000000001',
  kampungbaru: '10000000-0000-4000-8000-000000000002',
  muarabulian: '10000000-0000-4000-8000-000000000003',
};

const LEVEL_IDS = {
  tk: '20000000-0000-4000-8000-000000000001',
  sd: '20000000-0000-4000-8000-000000000002',
  smp: '20000000-0000-4000-8000-000000000003',
  sma: '20000000-0000-4000-8000-000000000004',
};

// Official 10-Unit Structure: Pelayangan (TK, SD) + Kampung Baru (TK, SD, SMP, SMA) + Muara Bulian (TK, SD, SMP, SMA)
function buildInitialUnits(): CampusEducationUnit[] {
  const campusDefs: Array<{ id: string; slug: 'pelayangan' | 'kampungbaru' | 'muarabulian'; short: string; prefix: string; allowedCodes: string[] }> = [
    { id: CAMPUS_IDS.pelayangan, slug: 'pelayangan', short: 'SQPS Pelayangan', prefix: '31', allowedCodes: ['TK', 'SD'] },
    { id: CAMPUS_IDS.kampungbaru, slug: 'kampungbaru', short: 'SQPS Kampung Baru', prefix: '32', allowedCodes: ['TK', 'SD', 'SMP', 'SMA'] },
    { id: CAMPUS_IDS.muarabulian, slug: 'muarabulian', short: 'SQPS Muara Bulian', prefix: '33', allowedCodes: ['TK', 'SD', 'SMP', 'SMA'] },
  ];

  const levelDefs = [
    {
      id: LEVEL_IDS.tk,
      code: 'TK',
      slug: 'tk',
      name: 'TK',
      summary: 'Pendidikan anak usia dini Non Asrama dengan Tahfizhul Qur’an metode Talaqqi, Iqro’ metode El Mahbub, Calistung menyenangkan, dan pembiasaan adab harian.',
      targets: 'Target Tahfizh Lulusan: Hafal Juz 30.',
      spmbReq: OFFICIAL_BROCHURE_SPMB_2027.spmbRequirements.TK.items.join('\n'),
      policy: OFFICIAL_BROCHURE_SPMB_2027.spmbRequirements.TK.note,
    },
    {
      id: LEVEL_IDS.sd,
      code: 'SD',
      slug: 'sd',
      name: 'SD',
      summary: 'Pendidikan dasar Non Asrama yang memadukan kurikulum nasional, kurikulum tahfizh internal (target 1 juz/tahun), pendidikan diniyah harian, Bahasa Arab, dan pembinaan orang tua.',
      targets: 'Target Tahfizh Lulusan: 6 Juz Mutqin (target 1 juz setiap tahun).',
      spmbReq: OFFICIAL_BROCHURE_SPMB_2027.spmbRequirements.SD.items.join('\n'),
      policy: OFFICIAL_BROCHURE_SPMB_2027.spmbRequirements.SD.note,
    },
    {
      id: LEVEL_IDS.smp,
      code: 'SMP',
      slug: 'smp',
      name: 'SMP',
      summary: 'Pendidikan menengah pertama Non Asrama yang menguatkan jati diri Qur’ani, pembiasaan Bahasa Arab aktif, kemandirian, kreativitas, teknologi, dan robotik.',
      targets: 'Target Tahfizh Lulusan: 5 Juz Mutqin.',
      spmbReq: null,
      policy: null,
    },
    {
      id: LEVEL_IDS.sma,
      code: 'SMA',
      slug: 'sma',
      name: 'SMA',
      summary: 'Pendidikan menengah atas Non Asrama yang menyiapkan generasi Qur’ani berwawasan global, matang dalam adab, dan siap mengajar Al-Qur’an.',
      targets: 'Target Tahfizh Lulusan: 5 Juz Mutqin + Siap Mengajar Al-Qur’an (target berkelanjutan hingga 17 Juz Mutqin bagi siswa sejak TK).',
      spmbReq: null,
      policy: null,
    },
  ];

  const units: CampusEducationUnit[] = [];
  campusDefs.forEach((c) => {
    const hoursMap = OFFICIAL_BROCHURE_SPMB_2027.operationalHours[c.slug] as Record<string, string>;
    levelDefs
      .filter((l) => c.allowedCodes.includes(l.code))
      .forEach((l, idx) => {
        const logo = getOfficialUnitLogo(l.code);
        units.push({
          id: `${c.prefix}000000-0000-4000-8000-00000000000${idx + 1}`,
          campus_id: c.id,
          education_level_id: l.id,
          level_code: l.code,
          level_name: l.name,
          unit_name: `${l.name} ${c.short}`,
          slug: l.slug,
          logo_url: logo.src,
          profile_summary: l.summary,
          principal_name: null,
          curriculum_summary: 'Mengintegrasikan penanaman iman, Islam, ihsan, adab sebelum ilmu, tahsin & tahfizh mutqin, Bahasa Arab aktif, serta kreativitas, teknologi & robotik.',
          learning_targets: l.targets,
          study_schedule: hoursMap[l.code] || 'Menunggu pengisian jadwal resmi admin kampus',
          accreditation_label: l.code === 'SD' ? 'Akreditasi B (Menunggu Verifikasi Admin)' : null,
          accreditation_verified: false,
          full_day_enabled: l.code === 'SD' && c.slug !== 'pelayangan',
          nap_program_enabled: false,
          spmb_requirements: l.spmbReq,
          payment_policy_note: l.policy,
          operational_status: 'aktif',
          publication_status: 'published',
          sort_order: idx + 1,
          archived_at: null,
        });
      });
  });
  return units;
}

function buildInitialFees(units: CampusEducationUnit[]): FeeItem[] {
  const findUnit = (campusId: string, levelCode: string) =>
    units.find((u) => u.campus_id === campusId && u.level_code === levelCode)?.id || null;

  const uPelTk = findUnit(CAMPUS_IDS.pelayangan, 'TK');
  const uPelSd = findUnit(CAMPUS_IDS.pelayangan, 'SD');
  const uKbTk = findUnit(CAMPUS_IDS.kampungbaru, 'TK');
  const uKbSd = findUnit(CAMPUS_IDS.kampungbaru, 'SD');
  const uMbTk = findUnit(CAMPUS_IDS.muarabulian, 'TK');
  const uMbSd = findUnit(CAMPUS_IDS.muarabulian, 'SD');

  const fees: FeeItem[] = [];
  let seq = 1;
  const pushItem = (
    campus_id: string,
    education_unit_id: string | null,
    fee_name: string,
    amount_idr: number,
    fee_category: 'entry_component' | 'monthly_spp',
    notes: string,
    sort_order: number
  ) => {
    if (!education_unit_id) return;
    fees.push({
      id: `86000000-0000-4000-8000-${String(seq++).padStart(12, '0')}`,
      campus_id,
      education_unit_id,
      academic_year_label: '2027/2028',
      fee_name,
      fee_category,
      amount_idr,
      billing_cycle: fee_category === 'monthly_spp' ? 'bulanan' : 'sekali_masuk',
      notes,
      discount_notes: null,
      scholarship_notes: null,
      payment_policy_note: 'Uang yang sudah diserahkan tidak dapat dikembalikan.',
      publication_status: 'published',
      sort_order,
    });
  };

  // TK Pelayangan: Total Masuk Rp1.300.000, SPP Bulanan Rp100.000
  pushItem(CAMPUS_IDS.pelayangan, uPelTk, 'Seragam 3 Stel', 500000, 'entry_component', 'Paket seragam resmi TK Qur’an Para Sahabat', 1);
  pushItem(CAMPUS_IDS.pelayangan, uPelTk, 'Buku Metode El Mahbub', 25000, 'entry_component', 'Buku pembelajaran metode El Mahbub', 2);
  pushItem(CAMPUS_IDS.pelayangan, uPelTk, 'SPP Bulan Pertama', 100000, 'entry_component', 'Termasuk dalam total biaya masuk (tidak dihitung dua kali)', 3);
  pushItem(CAMPUS_IDS.pelayangan, uPelTk, 'Uang Pembangunan', 675000, 'entry_component', 'Pengembangan sarana belajar TK Pelayangan', 4);
  pushItem(CAMPUS_IDS.pelayangan, uPelTk, 'SPP Bulanan', 100000, 'monthly_spp', 'Iuran rutin bulanan TK Pelayangan', 5);

  // SD Pelayangan: Total Masuk Rp1.500.000, SPP Bulanan Rp100.000
  pushItem(CAMPUS_IDS.pelayangan, uPelSd, 'Seragam 3 Stel', 600000, 'entry_component', 'Paket seragam resmi SD Qur’an Para Sahabat', 1);
  pushItem(CAMPUS_IDS.pelayangan, uPelSd, 'Buku Metode El Mahbub', 25000, 'entry_component', 'Buku pembelajaran metode El Mahbub', 2);
  pushItem(CAMPUS_IDS.pelayangan, uPelSd, 'SPP Bulan Pertama', 100000, 'entry_component', 'Termasuk dalam total biaya masuk (tidak dihitung dua kali)', 3);
  pushItem(CAMPUS_IDS.pelayangan, uPelSd, 'Uang Pembangunan', 775000, 'entry_component', 'Pengembangan sarana belajar SD Pelayangan', 4);
  pushItem(CAMPUS_IDS.pelayangan, uPelSd, 'SPP Bulanan', 100000, 'monthly_spp', 'Iuran rutin bulanan SD Pelayangan', 5);

  // TK Kampung Baru (Independent): Total Masuk Rp1.750.000, SPP Bulanan Rp200.000
  pushItem(CAMPUS_IDS.kampungbaru, uKbTk, 'Biaya Pendaftaran', 50000, 'entry_component', 'Administrasi pendaftaran SPMB', 1);
  pushItem(CAMPUS_IDS.kampungbaru, uKbTk, 'Seragam 3 Stel', 600000, 'entry_component', 'Paket seragam resmi TK Qur’an Para Sahabat', 2);
  pushItem(CAMPUS_IDS.kampungbaru, uKbTk, "Buku Iqro' El Mahbub", 25000, 'entry_component', "Buku Iqro' metode El Mahbub", 3);
  pushItem(CAMPUS_IDS.kampungbaru, uKbTk, 'Buku Tema', 125000, 'entry_component', 'Paket buku tema pembelajaran TK', 4);
  pushItem(CAMPUS_IDS.kampungbaru, uKbTk, 'SPP Bulan Pertama', 200000, 'entry_component', 'Termasuk dalam total biaya masuk (tidak dihitung dua kali)', 5);
  pushItem(CAMPUS_IDS.kampungbaru, uKbTk, 'Uang Pembangunan', 750000, 'entry_component', 'Pengembangan sarana belajar TK Kampung Baru', 6);
  pushItem(CAMPUS_IDS.kampungbaru, uKbTk, 'SPP Bulanan', 200000, 'monthly_spp', 'Iuran rutin bulanan TK Kampung Baru', 7);

  // SD Kampung Baru (Independent): Total Masuk Rp2.650.000, SPP Bulanan Rp200.000
  pushItem(CAMPUS_IDS.kampungbaru, uKbSd, 'Biaya Pendaftaran', 100000, 'entry_component', 'Administrasi pendaftaran SPMB', 1);
  pushItem(CAMPUS_IDS.kampungbaru, uKbSd, 'Seragam 3 Stel', 700000, 'entry_component', 'Paket seragam resmi SD Qur’an Para Sahabat', 2);
  pushItem(CAMPUS_IDS.kampungbaru, uKbSd, "Buku Iqro' El Mahbub", 30000, 'entry_component', "Buku Iqro' metode El Mahbub", 3);
  pushItem(CAMPUS_IDS.kampungbaru, uKbSd, 'SPP Bulan Pertama', 200000, 'entry_component', 'Termasuk dalam total biaya masuk (tidak dihitung dua kali)', 4);
  pushItem(CAMPUS_IDS.kampungbaru, uKbSd, 'Buku Hafalan', 20000, 'entry_component', 'Buku mutaba’ah dan catatan hafalan', 5);
  pushItem(CAMPUS_IDS.kampungbaru, uKbSd, 'Uang Pembangunan', 1600000, 'entry_component', 'Pengembangan sarana belajar SD Kampung Baru', 6);
  pushItem(CAMPUS_IDS.kampungbaru, uKbSd, 'SPP Bulanan', 200000, 'monthly_spp', 'Iuran rutin bulanan SD Kampung Baru', 7);

  // TK Muara Bulian (Independent): Total Masuk Rp1.750.000, SPP Bulanan Rp200.000
  pushItem(CAMPUS_IDS.muarabulian, uMbTk, 'Biaya Pendaftaran', 50000, 'entry_component', 'Administrasi pendaftaran SPMB', 1);
  pushItem(CAMPUS_IDS.muarabulian, uMbTk, 'Seragam 3 Stel', 600000, 'entry_component', 'Paket seragam resmi TK Qur’an Para Sahabat', 2);
  pushItem(CAMPUS_IDS.muarabulian, uMbTk, "Buku Iqro' El Mahbub", 25000, 'entry_component', "Buku Iqro' metode El Mahbub", 3);
  pushItem(CAMPUS_IDS.muarabulian, uMbTk, 'Buku Tema', 125000, 'entry_component', 'Paket buku tema pembelajaran TK', 4);
  pushItem(CAMPUS_IDS.muarabulian, uMbTk, 'SPP Bulan Pertama', 200000, 'entry_component', 'Termasuk dalam total biaya masuk (tidak dihitung dua kali)', 5);
  pushItem(CAMPUS_IDS.muarabulian, uMbTk, 'Uang Pembangunan', 750000, 'entry_component', 'Pengembangan sarana belajar TK Muara Bulian', 6);
  pushItem(CAMPUS_IDS.muarabulian, uMbTk, 'SPP Bulanan', 200000, 'monthly_spp', 'Iuran rutin bulanan TK Muara Bulian', 7);

  // SD Muara Bulian (Independent): Total Masuk Rp2.650.000, SPP Bulanan Rp200.000
  pushItem(CAMPUS_IDS.muarabulian, uMbSd, 'Biaya Pendaftaran', 100000, 'entry_component', 'Administrasi pendaftaran SPMB', 1);
  pushItem(CAMPUS_IDS.muarabulian, uMbSd, 'Seragam 3 Stel', 700000, 'entry_component', 'Paket seragam resmi SD Qur’an Para Sahabat', 2);
  pushItem(CAMPUS_IDS.muarabulian, uMbSd, "Buku Iqro' El Mahbub", 30000, 'entry_component', "Buku Iqro' metode El Mahbub", 3);
  pushItem(CAMPUS_IDS.muarabulian, uMbSd, 'SPP Bulan Pertama', 200000, 'entry_component', 'Termasuk dalam total biaya masuk (tidak dihitung dua kali)', 4);
  pushItem(CAMPUS_IDS.muarabulian, uMbSd, 'Buku Hafalan', 20000, 'entry_component', 'Buku mutaba’ah dan catatan hafalan', 5);
  pushItem(CAMPUS_IDS.muarabulian, uMbSd, 'Uang Pembangunan', 1600000, 'entry_component', 'Pengembangan sarana belajar SD Muara Bulian', 6);
  pushItem(CAMPUS_IDS.muarabulian, uMbSd, 'SPP Bulanan', 200000, 'monthly_spp', 'Iuran rutin bulanan SD Muara Bulian', 7);

  // Note: SMP & SMA intentionally have ZERO fee items -> displays "Hubungi Admin Kampus untuk Informasi Biaya."
  return fees;
}

const PROGRAMS_SEED: Array<{ code: string; title: string; summary: string; status: 'published' | 'draft' }> = [
  { code: '01', title: 'Penanaman Iman, Islam & Ihsan sejak Dini', summary: 'Pembinaan akidah yang lurus, kesadaran ibadah harian, dan penghayatan ihsan dalam keseharian peserta didik.', status: 'published' },
  { code: '02', title: 'Pembiasaan Adab dan Akhlak Setiap Hari', summary: 'Mengutamakan adab sebelum ilmu melalui keteladanan guru dan pembiasaan akhlak mulia terhadap orang tua, guru, dan sesama.', status: 'published' },
  { code: '03', title: 'Tahsin & Tahfizh Berjenjang, Terukur & Mutqin', summary: 'Pembelajaran membaca Al-Qur’an tartil (Talaqqi & Metode El Mahbub) serta target hafalan berjenjang TK hingga SMA.', status: 'published' },
  { code: '04', title: 'Pembiasaan Bahasa Arab Aktif', summary: 'Pengenalan dan pembiasaan Bahasa Arab aktif sebagai jembatan memahami Al-Qur’an dan khazanah keilmuan Islam.', status: 'published' },
  { code: '05', title: 'Pengembangan Kreativitas, Teknologi & Robotik', summary: 'Pembelajaran kreatif, literasi teknologi, dan pengenalan robotik untuk menyiapkan generasi Qur’ani yang adaptif.', status: 'published' },
  { code: '06', title: 'Kurikulum Nasional & Kurikulum Tahfizh Internal', summary: 'Integrasi kurikulum nasional dengan kurikulum tahfizh internal, pendidikan diniyah harian, serta ijazah nasional.', status: 'published' },
  { code: '07', title: 'Calistung Menyenangkan & Leadership Anak (TK)', summary: 'Calistung mudah dan menyenangkan, kegiatan leadership, kunjungan edukasi, Market Day, dan Cooking Class.', status: 'published' },
  { code: '08', title: 'Dzikir Pagi, Shalat Dhuha & Hafalan Hadits', summary: 'Pembiasaan ibadah harian meliputi dzikir pagi, pembiasaan shalat/Dhuha, hafalan hadits pendek, dan pembiasaan berbagi.', status: 'published' },
  { code: '09', title: 'Pembinaan Orang Tua (Tahsin) & Parenting', summary: 'Sinergi erat bersama orang tua melalui pembinaan tahsin dan kegiatan parenting untuk keselarasan pendidikan di rumah.', status: 'published' },
  { code: '10', title: 'Pengembangan Minat, Bakat & Kemandirian', summary: 'Membimbing sesuai potensi unik setiap anak serta menumbuhkan kemandirian dan tanggung jawab.', status: 'published' },
  { code: '11', title: 'Program Full Day & Tidur Siang (Konfigurasi Per Kampus)', summary: 'Pengaturan program full day dan tidur siang disesuaikan secara independen berdasarkan kampus, jenjang, dan kelas.', status: 'draft' },
];

export function createInitialPreviewStore(): PreviewStoreState {
  const units = buildInitialUnits();
  const fees = buildInitialFees(units);

  return {
    organization: {
      id: '00000000-0000-4000-8000-000000000001',
      official_name: "Sekolah Qur'an Para Sahabat",
      abbreviation: 'SQPS',
      motto: 'Mencintai Allah dan Rasul Sekokoh Para Sahabat',
      tagline: 'Tumbuh dengan Adab, Cerdas dengan Ilmu, Mulia dengan Al-Qur’an.',
      vision: 'Fasilitas Berkembang, Kualitas Diutamakan.',
      positioning: 'TK · SD · SMP · SMA Non Asrama',
      description:
        'Jaringan sekolah Islam berbasis Al-Qur’an (TK, SD, SMP, dan SMA Non Asrama) di Kabupaten Batang Hari, Jambi yang mengintegrasikan penanaman iman, Islam, ihsan, pembiasaan adab & akhlak, tahsin & tahfizh mutqin, Bahasa Arab aktif, serta kreativitas, teknologi, dan robotik.',
      default_language: 'id',
      supported_languages: ['id', 'en', 'ar'],
      logo_url: OFFICIAL_ASSETS.mainLogo,
      favicon_url: OFFICIAL_ASSETS.mainLogo,
      hero_headline: 'Membangun Generasi Qur’ani, Beradab, Cerdas, dan Siap Menghadapi Masa Depan.',
      hero_subheadline:
        'Pendidikan TK, SD, SMP, dan SMA Non Asrama yang menumbuhkan iman, membiasakan adab setiap hari, dan membina tahfizh Al-Qur’an berjenjang secara terukur dan mutqin.',
      hero_mode: 'image',
      hero_desktop_image_url: OFFICIAL_ASSETS.spmbBrochure2027,
      hero_mobile_image_url: OFFICIAL_ASSETS.spmbBrochure2027,
      hero_video_url: null,
      hero_overlay_opacity: 0.1,
      publication_status: 'published',
      updated_at: NOW,
    },
    themes: [
      {
        id: 'theme-global-001',
        scope: 'global',
        campus_id: null,
        ...DEFAULT_OFFICIAL_THEME,
        updated_at: NOW,
      },
    ],
    campuses: [
      {
        id: CAMPUS_IDS.pelayangan,
        code: 'SQPS-001',
        slug: 'pelayangan',
        short_name: 'SQPS Pelayangan',
        full_name: "Sekolah Qur'an Para Sahabat Pelayangan",
        location_label: 'Desa Pelayangan, Kec. Muara Tembesi',
        address: OFFICIAL_BROCHURE_SPMB_2027.verifiedAddresses.pelayangan,
        province: 'Jambi',
        regency_city: 'Kabupaten Batang Hari',
        district: 'Kecamatan Muara Tembesi',
        google_maps_url: null,
        whatsapp_primary: '6282299165290',
        email: null,
        logo_url: OFFICIAL_ASSETS.mainLogo,
        building_image_url: null,
        hero_image_url: null,
        principal_name: null,
        principal_photo_url: null,
        principal_welcome: null,
        description:
          'Kampus Sekolah Qur’an Para Sahabat di RT 001 Desa Pelayangan, Kecamatan Muara Tembesi, Kabupaten Batang Hari, Jambi yang menyelenggarakan jenjang TK dan SD Non Asrama.',
        history: null,
        vision: 'Mewujudkan generasi Qur’ani yang mencintai Allah dan Rasul, beradab mulia, serta siap bertumbuh bersama ilmu.',
        mission: 'Menyelenggarakan pembinaan adab sebelum ilmu, tahsin dan tahfizh mutqin, Bahasa Arab aktif, serta pembelajaran ramah anak untuk jenjang TK dan SD.',
        theme_mode: 'inherit',
        operational_status: 'aktif',
        publication_status: 'published',
        sort_order: 1,
        archived_at: null,
        created_at: NOW,
        updated_at: NOW,
      },
      {
        id: CAMPUS_IDS.kampungbaru,
        code: 'SQPS-002',
        slug: 'kampungbaru',
        short_name: 'SQPS Kampung Baru',
        full_name: "Sekolah Qur'an Para Sahabat Kampung Baru",
        location_label: 'Kel. Kampung Baru, Kec. Muara Tembesi',
        address: OFFICIAL_BROCHURE_SPMB_2027.verifiedAddresses['kampung-baru'],
        province: 'Jambi',
        regency_city: 'Kabupaten Batang Hari',
        district: 'Kecamatan Muara Tembesi',
        google_maps_url: null,
        whatsapp_primary: '6281261757985',
        email: null,
        logo_url: OFFICIAL_ASSETS.mainLogo,
        building_image_url: null,
        hero_image_url: null,
        principal_name: null,
        principal_photo_url: null,
        principal_welcome: null,
        description:
          'Kampus Sekolah Qur’an Para Sahabat di RT 008 Kelurahan Kampung Baru (Belakang Kantor Camat), Kecamatan Muara Tembesi, Kabupaten Batang Hari, Jambi yang menyelenggarakan jenjang TK, SD, SMP, dan SMA Non Asrama.',
        history: null,
        vision: 'Menumbuhkan generasi beriman, berakhlak mulia, dan cakap ilmu dengan Al-Qur’an sebagai cahaya pembelajaran.',
        mission: 'Membangun suasana belajar yang hangat, mendidik dengan keteladanan, dan menumbuhkan kemandirian serta tanggung jawab anak dari TK hingga SMA.',
        theme_mode: 'inherit',
        operational_status: 'aktif',
        publication_status: 'published',
        sort_order: 2,
        archived_at: null,
        created_at: NOW,
        updated_at: NOW,
      },
      {
        id: CAMPUS_IDS.muarabulian,
        code: 'SQPS-003',
        slug: 'muarabulian',
        short_name: 'SQPS Muara Bulian',
        full_name: "Sekolah Qur'an Para Sahabat Muara Bulian",
        location_label: 'Kel. Rengas Condong, Kec. Muara Bulian',
        address: OFFICIAL_BROCHURE_SPMB_2027.verifiedAddresses['muara-bulian'],
        province: 'Jambi',
        regency_city: 'Kabupaten Batang Hari',
        district: 'Kecamatan Muara Bulian',
        google_maps_url: null,
        whatsapp_primary: '6288267123258',
        email: null,
        logo_url: OFFICIAL_ASSETS.mainLogo,
        building_image_url: null,
        hero_image_url: null,
        principal_name: null,
        principal_photo_url: null,
        principal_welcome: null,
        description:
          'Kampus Sekolah Qur’an Para Sahabat di Jl. Prof. Dr. Sri Soedewi, Kelurahan Rengas Condong (Depan RSUD Hamba Muara Bulian), Kecamatan Muara Bulian, Kabupaten Batang Hari, Jambi untuk jenjang TK, SD, SMP, dan SMA Non Asrama.',
        history: null,
        vision: 'Menghadirkan pendidikan Islam berbasis Al-Qur’an yang membentuk adab kokoh, kecerdasan ilmu, dan karakter mulia.',
        mission: 'Mengintegrasikan pembinaan tahsin-tahfizh mutqin, Bahasa Arab aktif, kreativitas, teknologi, robotik, dan sinergi bersama orang tua.',
        theme_mode: 'inherit',
        operational_status: 'aktif',
        publication_status: 'published',
        sort_order: 3,
        archived_at: null,
        created_at: NOW,
        updated_at: NOW,
      },
    ],
    education_levels: [
      {
        id: LEVEL_IDS.tk,
        code: 'TK',
        slug: 'tk',
        name: 'TK',
        full_name: "TK Qur'an Para Sahabat",
        age_character: 'Ramah anak · Target: Hafal Juz 30',
        description: 'Tahfizhul Qur’an metode Talaqqi, Iqro’ metode El Mahbub, Calistung menyenangkan, pendidikan diniyah, leadership, dan target Juz 30.',
        is_default: true,
        is_active: true,
        sort_order: 1,
      },
      {
        id: LEVEL_IDS.sd,
        code: 'SD',
        slug: 'sd',
        name: 'SD',
        full_name: "SD Qur'an Para Sahabat",
        age_character: 'Terukur · Target: 6 Juz Mutqin (1 Juz/Tahun)',
        description: 'Kurikulum nasional + tahfizh internal, pendidikan diniyah harian, Bahasa Arab, pengembangan bakat, pembinaan tahsin orang tua, dan ijazah nasional.',
        is_default: true,
        is_active: true,
        sort_order: 2,
      },
      {
        id: LEVEL_IDS.smp,
        code: 'SMP',
        slug: 'smp',
        name: 'SMP',
        full_name: "SMP Qur'an Para Sahabat",
        age_character: 'Berkarakter · Target: 5 Juz Mutqin',
        description: 'Menguatkan identitas remaja Qur’ani dengan target 5 Juz Mutqin, Bahasa Arab aktif, kemandirian, kreativitas, teknologi, dan robotik.',
        is_default: true,
        is_active: true,
        sort_order: 3,
      },
      {
        id: LEVEL_IDS.sma,
        code: 'SMA',
        slug: 'sma',
        name: 'SMA',
        full_name: "SMA Qur'an Para Sahabat",
        age_character: 'Visioner · Target: 5 Juz Mutqin + Siap Mengajar',
        description: 'Menyiapkan lulusan dengan target 5 Juz Mutqin + siap mengajar Al-Qur’an (target berkelanjutan hingga 17 Juz Mutqin bagi siswa sejak TK).',
        is_default: true,
        is_active: true,
        sort_order: 4,
      },
    ],
    units,
    contacts: [
      {
        id: '40000000-0000-4000-8000-000000000001',
        campus_id: CAMPUS_IDS.pelayangan,
        education_unit_id: null,
        display_name: 'Admin SQPS Pelayangan',
        phone_number: '0822-9916-5290',
        whatsapp_number: '6282299165290',
        position: 'Admin Resmi Kampus Pelayangan (TK & SD)',
        photo_url: null,
        service_hours: 'Senin–Jumat, 07.30–11.00 WIB',
        default_message: null,
        is_primary: true,
        is_active: true,
        sort_order: 1,
      },
      {
        id: '40000000-0000-4000-8000-000000000003',
        campus_id: CAMPUS_IDS.kampungbaru,
        education_unit_id: null,
        display_name: 'Admin Utama Kampung Baru',
        phone_number: '0812-6175-7985',
        whatsapp_number: '6281261757985',
        position: 'Admin Utama Kampus Kampung Baru',
        photo_url: null,
        service_hours: 'Senin–Kamis 07.30–14.00 WIB · Jumat 07.30–11.00 WIB',
        default_message: null,
        is_primary: true,
        is_active: true,
        sort_order: 1,
      },
      {
        id: '40000000-0000-4000-8000-000000000004',
        campus_id: CAMPUS_IDS.kampungbaru,
        education_unit_id: null,
        display_name: 'Admin 2 Kampung Baru',
        phone_number: '0858-4082-9386',
        whatsapp_number: '6285840829386',
        position: 'Admin Tambahan Kampus Kampung Baru',
        photo_url: null,
        service_hours: 'Senin–Kamis 07.30–14.00 WIB · Jumat 07.30–11.00 WIB',
        default_message: null,
        is_primary: false,
        is_active: true,
        sort_order: 2,
      },
      {
        id: '40000000-0000-4000-8000-000000000005',
        campus_id: CAMPUS_IDS.muarabulian,
        education_unit_id: null,
        display_name: 'Admin SQPS Muara Bulian',
        phone_number: '0882-6712-3258',
        whatsapp_number: '6288267123258',
        position: 'Admin Resmi Kampus Muara Bulian',
        photo_url: null,
        service_hours: 'Senin–Kamis 07.30–14.00 WIB · Jumat 07.30–11.00 WIB',
        default_message: null,
        is_primary: true,
        is_active: true,
        sort_order: 1,
      },
    ],
    social_accounts: [
      {
        id: '50000000-0000-4000-8000-000000000001',
        campus_id: null,
        education_unit_id: null,
        platform: 'instagram',
        handle: '@tk_quran_parasahabat',
        display_label: "Instagram TK Qur'an Para Sahabat",
        profile_url: 'https://www.instagram.com/tk_quran_parasahabat/',
        ownership_verified: false,
        is_active: true,
        sort_order: 1,
        sync_configured: false,
      },
      {
        id: '50000000-0000-4000-8000-000000000002',
        campus_id: null,
        education_unit_id: null,
        platform: 'instagram',
        handle: '@sd_quran_parasahabat',
        display_label: "Instagram SD Qur'an Para Sahabat",
        profile_url: 'https://www.instagram.com/sd_quran_parasahabat/',
        ownership_verified: false,
        is_active: true,
        sort_order: 2,
        sync_configured: false,
      },
      {
        id: '50000000-0000-4000-8000-000000000003',
        campus_id: CAMPUS_IDS.muarabulian,
        education_unit_id: null,
        platform: 'instagram',
        handle: '@parasahabatbulian',
        display_label: 'Instagram Para Sahabat Muara Bulian',
        profile_url: 'https://www.instagram.com/parasahabatbulian/',
        ownership_verified: false,
        is_active: true,
        sort_order: 3,
        sync_configured: false,
      },
      {
        id: '50000000-0000-4000-8000-000000000004',
        campus_id: null,
        education_unit_id: null,
        platform: 'instagram',
        handle: '@tksdquranparasahabat',
        display_label: "Instagram TK-SD Qur'an Para Sahabat",
        profile_url: 'https://www.instagram.com/tksdquranparasahabat/',
        ownership_verified: false,
        is_active: true,
        sort_order: 4,
        sync_configured: false,
      },
      {
        id: '50000000-0000-4000-8000-000000000005',
        campus_id: null,
        education_unit_id: null,
        platform: 'facebook',
        handle: "Sekolah Qur'an Para Sahabat",
        display_label: 'Facebook Resmi SQPS',
        profile_url: 'https://www.facebook.com/share/1DyiPFtw8x/',
        ownership_verified: false,
        is_active: true,
        sort_order: 5,
        sync_configured: false,
      },
    ],
    social_posts: [
      {
        id: '51000000-0000-4000-8000-000000000001',
        social_account_id: '50000000-0000-4000-8000-000000000001',
        campus_id: CAMPUS_IDS.pelayangan,
        education_unit_id: units[0].id,
        category: 'SPMB 2027/2028',
        platform: 'instagram',
        post_url: 'https://www.instagram.com/tk_quran_parasahabat/',
        title: 'Dokumentasi Resmi TK Qur’an Para Sahabat',
        description: 'Kunjungi kanal Instagram resmi TK Qur’an Para Sahabat untuk melihat kegiatan harian, hafalan Talaqqi, Market Day, dan Cooking Class.',
        thumbnail_url: OFFICIAL_ASSETS.spmbBrochure2027,
        media_type: 'story',
        year: 2026,
        is_featured: true,
        publication_status: 'published',
        sort_order: 1,
        created_at: NOW,
      },
      {
        id: '51000000-0000-4000-8000-000000000002',
        social_account_id: '50000000-0000-4000-8000-000000000002',
        campus_id: CAMPUS_IDS.kampungbaru,
        education_unit_id: units.find((u) => u.campus_id === CAMPUS_IDS.kampungbaru && u.level_code === 'SD')?.id || null,
        category: 'Tahsin & Tahfizh',
        platform: 'instagram',
        post_url: 'https://www.instagram.com/sd_quran_parasahabat/',
        title: 'Kanal Resmi SD Qur’an Para Sahabat',
        description: 'Aktivitas belajar, tahsin & tahfizh target 1 juz/tahun, dan pembinaan orang tua SD Qur’an Para Sahabat.',
        thumbnail_url: OFFICIAL_ASSETS.sdLogo,
        media_type: 'photo',
        year: 2026,
        is_featured: false,
        publication_status: 'published',
        sort_order: 2,
        created_at: NOW,
      },
      {
        id: '51000000-0000-4000-8000-000000000003',
        social_account_id: '50000000-0000-4000-8000-000000000003',
        campus_id: CAMPUS_IDS.muarabulian,
        education_unit_id: null,
        category: 'Kehidupan Kampus',
        platform: 'instagram',
        post_url: 'https://www.instagram.com/parasahabatbulian/',
        title: 'Aktivitas Resmi SQPS Muara Bulian',
        description: 'Dokumentasi kegiatan belajar dan informasi SPMB resmi SQPS Muara Bulian.',
        thumbnail_url: OFFICIAL_ASSETS.mainLogo,
        media_type: 'reel',
        year: 2026,
        is_featured: false,
        publication_status: 'published',
        sort_order: 3,
        created_at: NOW,
      },
    ],
    sections: [
      {
        id: 'sec-home-01',
        page_slug: 'home',
        campus_id: null,
        section_type: 'hero',
        title: 'Hero Utama SQPS',
        subtitle: 'Bagian pembuka utama website pusat SQPS',
        draft_payload: {
          headline: 'Membangun Generasi Qur’ani, Beradab, Cerdas, dan Siap Menghadapi Masa Depan.',
          subheadline: 'Pendidikan TK, SD, SMP, dan SMA Non Asrama yang menumbuhkan iman, membiasakan adab setiap hari, dan membina tahfizh Al-Qur’an secara terukur.',
          primaryCta: 'Daftar Sekarang',
          secondaryCta: 'Pilih Kampus',
        },
        published_payload: {
          headline: 'Membangun Generasi Qur’ani, Beradab, Cerdas, dan Siap Menghadapi Masa Depan.',
          subheadline: 'Pendidikan TK, SD, SMP, dan SMA Non Asrama yang menumbuhkan iman, membiasakan adab setiap hari, dan membina tahfizh Al-Qur’an secara terukur.',
          primaryCta: 'Daftar Sekarang',
          secondaryCta: 'Pilih Kampus',
        },
        is_visible: true,
        publication_status: 'published',
        sort_order: 1,
        updated_at: NOW,
      },
      {
        id: 'sec-home-02',
        page_slug: 'home',
        campus_id: null,
        section_type: 'campus_selector',
        title: 'Pilihan Tiga Kampus SQPS',
        subtitle: 'SQPS Pelayangan (TK–SD), SQPS Kampung Baru (TK–SMA), dan SQPS Muara Bulian (TK–SMA).',
        draft_payload: {},
        published_payload: {},
        is_visible: true,
        publication_status: 'published',
        sort_order: 2,
        updated_at: NOW,
      },
      {
        id: 'sec-home-03',
        page_slug: 'home',
        campus_id: null,
        section_type: 'curriculum',
        title: 'Perjalanan Pendidikan & Target Tahfizh',
        subtitle: 'TK → SD → SMP → SMA dengan target berkelanjutan hingga 17 Juz Mutqin.',
        draft_payload: {},
        published_payload: {},
        is_visible: true,
        publication_status: 'published',
        sort_order: 3,
        updated_at: NOW,
      },
      {
        id: 'sec-home-04',
        page_slug: 'home',
        campus_id: null,
        section_type: 'social_media_feed',
        title: 'Galeri & Cerita Sekolah',
        subtitle: 'Dokumentasi kegiatan resmi dari kanal media sosial Sekolah Qur’an Para Sahabat.',
        draft_payload: {},
        published_payload: {},
        is_visible: true,
        publication_status: 'published',
        sort_order: 4,
        updated_at: NOW,
      },
      {
        id: 'sec-home-05',
        page_slug: 'home',
        campus_id: null,
        section_type: 'contact',
        title: 'Kontak Resmi Multi-Kampus',
        subtitle: 'Terhubung langsung dengan admin resmi masing-masing kampus SQPS.',
        draft_payload: {},
        published_payload: {},
        is_visible: true,
        publication_status: 'published',
        sort_order: 5,
        updated_at: NOW,
      },
    ],
    programs: PROGRAMS_SEED.map((p, idx) => ({
      id: `60000000-0000-4000-8000-0000000000${String(idx + 1).padStart(2, '0')}`,
      campus_id: null,
      education_unit_id: null,
      category_code: p.code,
      title: p.title,
      summary: p.summary,
      details: p.summary,
      is_featured: idx < 6,
      publication_status: p.status,
      sort_order: idx + 1,
    })),
    media_assets: [
      {
        id: '70000000-0000-4000-8000-000000000001',
        campus_id: null,
        education_unit_id: null,
        title: "Logo Resmi Sekolah Qur'an Para Sahabat (Utama)",
        description: 'Logo resmi pusat SQPS (TK - SD - SMP - SMA).',
        alt_text: "Logo Resmi Sekolah Qur'an Para Sahabat",
        category: 'Identitas Resmi',
        media_type: 'logo',
        storage_bucket: 'sqps-public-media',
        storage_path: 'official/sqps-main-logo.jpg',
        preview_url: OFFICIAL_ASSETS.mainLogo,
        external_url: null,
        child_consent_verified: true,
        publication_status: 'published',
        sort_order: 1,
        created_at: NOW,
      },
      {
        id: '70000000-0000-4000-8000-000000000002',
        campus_id: null,
        education_unit_id: null,
        title: 'Brosur Resmi SPMB SQPS Tahun Ajaran 2027/2028',
        description: 'Brosur resmi Sistem Penerimaan Murid Baru (SPMB) SQPS TA 2027/2028 (TK · SD · SMP · SMA | Non Asrama).',
        alt_text: 'Brosur Resmi SPMB Sekolah Qur’an Para Sahabat 2027/2028',
        category: 'Brosur Resmi',
        media_type: 'image',
        storage_bucket: 'sqps-public-media',
        storage_path: 'official/spmb-2027-2028.png',
        preview_url: OFFICIAL_ASSETS.spmbBrochure2027,
        external_url: null,
        child_consent_verified: true,
        publication_status: 'published',
        sort_order: 2,
        created_at: NOW,
      },
    ],
    articles: [
      {
        id: '80000000-0000-4000-8000-000000000001',
        campus_id: null,
        education_unit_id: null,
        category: 'SPMB 2027/2028',
        title: 'Telah Dibuka SPMB Sekolah Qur’an Para Sahabat Tahun Ajaran 2027/2028',
        slug: 'spmb-sqps-tahun-ajaran-2027-2028',
        excerpt: 'Pendaftaran peserta didik baru periode 22 November 2026 – 30 Juni 2027 (WIB) untuk SQPS Pelayangan (TK–SD), SQPS Kampung Baru (TK–SMA), dan SQPS Muara Bulian (TK–SMA).',
        content_html:
          '<p>Sekolah Qur’an Para Sahabat membuka Sistem Penerimaan Murid Baru (SPMB) Tahun Ajaran 2027/2028 mulai <strong>22 November 2026 hingga 30 Juni 2027 (Asia/Jakarta)</strong> untuk program <strong>Non Asrama</strong>.</p><p>Rincian biaya resmi TK dan SD telah tersedia secara transparan per kampus, sementara informasi biaya jenjang SMP dan SMA dapat dikonfirmasi langsung bersama Admin Kampus tujuan.</p>',
        featured_image_url: OFFICIAL_ASSETS.spmbBrochure2027,
        author_name: 'Tim Pusat SQPS',
        tags: ['SPMB 2027/2028', 'Biaya Pendidikan', 'Tahfizh 17 Juz'],
        seo_title: 'SPMB Sekolah Qur’an Para Sahabat Tahun Ajaran 2027/2028',
        meta_description: 'Informasi resmi SPMB SQPS 2027/2028 untuk 3 kampus di Kabupaten Batang Hari, Jambi.',
        is_featured: true,
        publication_status: 'published',
        published_at: NOW,
        created_at: NOW,
      },
    ],
    announcements: [
      {
        id: '81000000-0000-4000-8000-000000000001',
        campus_id: null,
        education_unit_id: null,
        title: 'SPMB TA 2027/2028 Dibuka: 22 November 2026 – 30 Juni 2027 (WIB)',
        body: 'Sistem Penerimaan Murid Baru TK, SD, SMP & SMA Non Asrama di SQPS Pelayangan, SQPS Kampung Baru, dan SQPS Muara Bulian.',
        priority: 'penting',
        publication_status: 'published',
        created_at: NOW,
      },
    ],
    events: [
      {
        id: '82000000-0000-4000-8000-000000000001',
        campus_id: null,
        education_unit_id: null,
        title: 'Periode Pendaftaran SPMB Tahun Ajaran 2027/2028',
        category: 'ppdb',
        start_date: '2026-11-22',
        end_date: '2027-06-30',
        description: 'Pendaftaran resmi SPMB Sekolah Qur’an Para Sahabat (Asia/Jakarta).',
        publication_status: 'published',
      },
    ],
    brochures: [
      {
        id: '83000000-0000-4000-8000-000000000001',
        campus_id: CAMPUS_IDS.pelayangan,
        education_unit_id: null,
        academic_year_label: '2027/2028',
        title: 'Brosur Resmi SPMB 2027/2028 — SQPS Pelayangan (TK & SD)',
        description: 'Informasi resmi keunggulan program, rincian biaya TK (Rp1.300.000) & SD (Rp1.500.000), jam operasional, persyaratan SPMB, dan kontak resmi SQPS Pelayangan.',
        file_url: OFFICIAL_ASSETS.spmbBrochure2027,
        cover_image_url: OFFICIAL_ASSETS.spmbBrochure2027,
        is_active: true,
        publication_status: 'published',
      },
      {
        id: '83000000-0000-4000-8000-000000000002',
        campus_id: CAMPUS_IDS.kampungbaru,
        education_unit_id: null,
        academic_year_label: '2027/2028',
        title: 'Brosur Resmi SPMB 2027/2028 — SQPS Kampung Baru (TK–SMA)',
        description: 'Informasi resmi SPMB TA 2027/2028, rincian biaya TK (Rp1.750.000) & SD (Rp2.650.000), target tahfizh hingga 17 Juz Mutqin, dan kontak resmi SQPS Kampung Baru.',
        file_url: OFFICIAL_ASSETS.spmbBrochure2027,
        cover_image_url: OFFICIAL_ASSETS.spmbBrochure2027,
        is_active: true,
        publication_status: 'published',
      },
      {
        id: '83000000-0000-4000-8000-000000000003',
        campus_id: CAMPUS_IDS.muarabulian,
        education_unit_id: null,
        academic_year_label: '2027/2028',
        title: 'Brosur Resmi SPMB 2027/2028 — SQPS Muara Bulian (TK–SMA)',
        description: 'Informasi resmi SPMB TA 2027/2028, rincian biaya TK (Rp1.750.000) & SD (Rp2.650.000), target tahfizh hingga 17 Juz Mutqin, dan kontak resmi SQPS Muara Bulian.',
        file_url: OFFICIAL_ASSETS.spmbBrochure2027,
        cover_image_url: OFFICIAL_ASSETS.spmbBrochure2027,
        is_active: true,
        publication_status: 'published',
      },
    ],
    faqs: [
      {
        id: '84000000-0000-4000-8000-000000000001',
        campus_id: null,
        education_unit_id: null,
        question: 'Jenjang apa saja yang tersedia di masing-masing kampus SQPS?',
        answer: 'SQPS Pelayangan menyelenggarakan jenjang TK dan SD (2 unit). SQPS Kampung Baru dan SQPS Muara Bulian masing-masing menyelenggarakan TK, SD, SMP, dan SMA (4 unit per kampus). Seluruh jenjang berkonsep Non Asrama.',
        category: 'Umum',
        publication_status: 'published',
        sort_order: 1,
      },
      {
        id: '84000000-0000-4000-8000-000000000002',
        campus_id: null,
        education_unit_id: null,
        question: 'Apakah SPP bulan pertama dihitung lagi di luar total biaya masuk?',
        answer: 'Tidak. Pada seluruh rincian biaya resmi TK dan SD, SPP bulan pertama sudah termasuk satu kali di dalam Total Biaya Masuk, sedangkan SPP bulanan berlaku mulai bulan berikutnya.',
        category: 'Biaya Pendidikan',
        publication_status: 'published',
        sort_order: 2,
      },
      {
        id: '84000000-0000-4000-8000-000000000003',
        campus_id: null,
        education_unit_id: null,
        question: 'Bagaimana informasi biaya untuk jenjang SMP dan SMA?',
        answer: 'Rincian biaya SMP dan SMA sedang dalam penyusunan resmi. Silakan menghubungi Admin Kampus Kampung Baru atau Admin Kampus Muara Bulian untuk informasi biaya terbaru.',
        category: 'Biaya Pendidikan',
        publication_status: 'published',
        sort_order: 3,
      },
    ],
    fees,
    admission_periods: [
      {
        id: '85000000-0000-4000-8000-000000000001',
        campus_id: CAMPUS_IDS.pelayangan,
        education_unit_id: null,
        academic_year_label: '2027/2028',
        wave_name: 'SPMB Tahun Ajaran 2027/2028',
        start_date: '2026-11-22',
        end_date: '2027-06-30',
        quota: 120,
        registered_count: 0,
        requirements: 'Mengisi formulir SPMB, menyerahkan fotokopi Akta Kelahiran, KK, KTP orang tua, dan pas foto 3x4 sesuai ketentuan jenjang TK/SD.',
        selection_schedule: 'Diinformasikan resmi oleh Admin SQPS Pelayangan setelah verifikasi berkas.',
        reregistration_schedule: 'Mengikuti pengumuman resmi SQPS Pelayangan.',
        is_open: true,
        publication_status: 'published',
      },
      {
        id: '85000000-0000-4000-8000-000000000002',
        campus_id: CAMPUS_IDS.kampungbaru,
        education_unit_id: null,
        academic_year_label: '2027/2028',
        wave_name: 'SPMB Tahun Ajaran 2027/2028',
        start_date: '2026-11-22',
        end_date: '2027-06-30',
        quota: 160,
        registered_count: 0,
        requirements: 'Mengisi formulir SPMB, menyerahkan persyaratan administrasi sesuai jenjang TK/SD/SMP/SMA.',
        selection_schedule: 'Diinformasikan resmi oleh Admin SQPS Kampung Baru setelah verifikasi berkas.',
        reregistration_schedule: 'Mengikuti pengumuman resmi SQPS Kampung Baru.',
        is_open: true,
        publication_status: 'published',
      },
      {
        id: '85000000-0000-4000-8000-000000000003',
        campus_id: CAMPUS_IDS.muarabulian,
        education_unit_id: null,
        academic_year_label: '2027/2028',
        wave_name: 'SPMB Tahun Ajaran 2027/2028',
        start_date: '2026-11-22',
        end_date: '2027-06-30',
        quota: 160,
        registered_count: 0,
        requirements: 'Mengisi formulir SPMB, menyerahkan persyaratan administrasi sesuai jenjang TK/SD/SMP/SMA.',
        selection_schedule: 'Diinformasikan resmi oleh Admin SQPS Muara Bulian setelah verifikasi berkas.',
        reregistration_schedule: 'Mengikuti pengumuman resmi SQPS Muara Bulian.',
        is_open: true,
        publication_status: 'published',
      },
    ],
    admission_applications: [],
    // Strictly dev-only preview accounts (NEVER returned when Supabase is configured or in production)
    admins: [
      {
        id: '90000000-0000-4000-8000-000000000001',
        email: 'superadmin.dev@sqps.local',
        full_name: 'Super Admin Pusat (Dev Lokal)',
        phone: null,
        account_status: 'ACTIVE',
        mfa_enforced: true,
        created_at: NOW,
        assignments: [
          {
            id: '91000000-0000-4000-8000-000000000001',
            user_id: '90000000-0000-4000-8000-000000000001',
            role_code: 'SUPER_ADMIN',
            campus_id: null,
            education_unit_id: null,
            is_active: true,
            created_by: null,
            created_at: NOW,
          },
        ],
      },
      {
        id: '90000000-0000-4000-8000-000000000002',
        email: 'admin.pelayangan.dev@sqps.local',
        full_name: 'Admin SQPS Pelayangan (Dev Lokal)',
        phone: '0822-9916-5290',
        account_status: 'ACTIVE',
        mfa_enforced: false,
        created_at: NOW,
        assignments: [
          {
            id: '91000000-0000-4000-8000-000000000002',
            user_id: '90000000-0000-4000-8000-000000000002',
            role_code: 'CAMPUS_ADMIN',
            campus_id: CAMPUS_IDS.pelayangan,
            education_unit_id: null,
            is_active: true,
            created_by: '90000000-0000-4000-8000-000000000001',
            created_at: NOW,
          },
        ],
      },
      {
        id: '90000000-0000-4000-8000-000000000003',
        email: 'admin.kampungbaru.dev@sqps.local',
        full_name: 'Admin SQPS Kampung Baru (Dev Lokal)',
        phone: '0812-6175-7985',
        account_status: 'ACTIVE',
        mfa_enforced: false,
        created_at: NOW,
        assignments: [
          {
            id: '91000000-0000-4000-8000-000000000003',
            user_id: '90000000-0000-4000-8000-000000000003',
            role_code: 'CAMPUS_ADMIN',
            campus_id: CAMPUS_IDS.kampungbaru,
            education_unit_id: null,
            is_active: true,
            created_by: '90000000-0000-4000-8000-000000000001',
            created_at: NOW,
          },
        ],
      },
      {
        id: '90000000-0000-4000-8000-000000000004',
        email: 'admin.muarabulian.dev@sqps.local',
        full_name: 'Admin SQPS Muara Bulian (Dev Lokal)',
        phone: '0882-6712-3258',
        account_status: 'ACTIVE',
        mfa_enforced: false,
        created_at: NOW,
        assignments: [
          {
            id: '91000000-0000-4000-8000-000000000004',
            user_id: '90000000-0000-4000-8000-000000000004',
            role_code: 'CAMPUS_ADMIN',
            campus_id: CAMPUS_IDS.muarabulian,
            education_unit_id: null,
            is_active: true,
            created_by: '90000000-0000-4000-8000-000000000001',
            created_at: NOW,
          },
        ],
      },
      {
        id: '90000000-0000-4000-8000-000000000005',
        email: 'ppdb.pelayangan.dev@sqps.local',
        full_name: 'Admin SPMB Pelayangan (Dev Lokal)',
        phone: null,
        account_status: 'ACTIVE',
        mfa_enforced: false,
        created_at: NOW,
        assignments: [
          {
            id: '91000000-0000-4000-8000-000000000005',
            user_id: '90000000-0000-4000-8000-000000000005',
            role_code: 'PPDB_ADMIN',
            campus_id: CAMPUS_IDS.pelayangan,
            education_unit_id: null,
            is_active: true,
            created_by: '90000000-0000-4000-8000-000000000001',
            created_at: NOW,
          },
        ],
      },
      {
        id: '90000000-0000-4000-8000-000000000006',
        email: 'editor.kampungbaru.dev@sqps.local',
        full_name: 'Editor Konten Kampung Baru (Dev Lokal)',
        phone: null,
        account_status: 'ACTIVE',
        mfa_enforced: false,
        created_at: NOW,
        assignments: [
          {
            id: '91000000-0000-4000-8000-000000000006',
            user_id: '90000000-0000-4000-8000-000000000006',
            role_code: 'CONTENT_EDITOR',
            campus_id: CAMPUS_IDS.kampungbaru,
            education_unit_id: null,
            is_active: true,
            created_by: '90000000-0000-4000-8000-000000000001',
            created_at: NOW,
          },
        ],
      },
    ],
    revisions: [],
    audit_logs: [
      {
        id: '99000000-0000-4000-8000-000000000001',
        actor_user_id: null,
        actor_email: 'system@sqps.local',
        actor_role: 'SYSTEM',
        campus_id: null,
        action: 'SYSTEM_INITIALIZED',
        resource_type: 'ecosystem',
        resource_id: null,
        summary: 'Ekosistem SQPS V2.0 dimuat dengan 3 kampus, 10 unit pendidikan (Pelayangan TK–SD; Kampung Baru TK–SMA; Muara Bulian TK–SMA), dan rincian biaya resmi TA 2027/2028.',
        created_at: NOW,
      },
    ],
  };
}
