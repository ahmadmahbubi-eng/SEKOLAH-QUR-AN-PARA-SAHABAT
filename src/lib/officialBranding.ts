import type { ThemeSettings } from '../types/sqps';

// Official SQPS Brand Assets (exact original uploaded files — never altered or redrawn)
export const OFFICIAL_ASSETS = {
  mainLogo: '/assets/aistudio/e6e24a97-d3c0-4aee-b84e-305ee0f032c0_c54d4711.JPG',
  tkLogoDark: '/assets/aistudio/PHOTO-2026-12-04-09-58-25_5e1534e1.jpg',
  sdLogo: '/assets/aistudio/WhatsApp_Image_2021-03-10_at_07.02.07_9ec321c8.jpeg',
  smpLogo: '/assets/aistudio/WhatsApp_Image_2021-03-10_at_07.02.08__2__0e223a43.jpeg',
  spmbBrochure2027: '/assets/aistudio/SISTEM_PENERIMAAN_f50454bf.png',
} as const;

export function getOfficialUnitLogo(levelCode?: string | null): { src: string; darkBg: boolean; label: string } {
  const code = (levelCode || '').toUpperCase();
  if (code === 'TK') {
    return { src: OFFICIAL_ASSETS.tkLogoDark, darkBg: true, label: "Logo Resmi TK Qur'an Para Sahabat" };
  }
  if (code === 'SD') {
    return { src: OFFICIAL_ASSETS.sdLogo, darkBg: false, label: "Logo Resmi SD Qur'an Para Sahabat" };
  }
  if (code === 'SMP') {
    return { src: OFFICIAL_ASSETS.smpLogo, darkBg: false, label: "Logo Resmi SMP Qur'an Para Sahabat" };
  }
  return { src: OFFICIAL_ASSETS.mainLogo, darkBg: false, label: "Logo Resmi Sekolah Qur'an Para Sahabat" };
}

// Structured Official Content Extracted Directly from Official SQPS Brochures
export const OFFICIAL_BROCHURE_SPMB_2027 = {
  academicYear: '2027/2028',
  registrationPeriod: '22 November 2026 – 30 Juni 2027',
  timezoneLabel: 'WIB (Asia/Jakarta)',
  modelLabel: 'TK · SD · SMP · SMA | Non Asrama',
  qualitySlogan: 'Fasilitas Berkembang, Kualitas Diutamakan.',
  whyChooseUs: [
    {
      num: '01',
      title: 'Penanaman Iman, Islam & Ihsan sejak Dini',
      description: 'Menumbuhkan akidah yang kokoh, cinta kepada Allah dan Rasul, serta kesadaran beribadah dalam keseharian.',
    },
    {
      num: '02',
      title: 'Pembiasaan Adab dan Akhlak Setiap Hari',
      description: 'Membiasakan adab kepada orang tua, guru, teman, dan lingkungan sebagai fondasi utama sebelum ilmu.',
    },
    {
      num: '03',
      title: 'Tahsin & Tahfizh Berjenjang, Terukur dan Mutqin',
      description: 'Pembinaan bacaan tartil dan hafalan Al-Qur’an bertahap dari TK hingga SMA dengan evaluasi terukur.',
    },
    {
      num: '04',
      title: 'Pembiasaan Bahasa Arab Aktif',
      description: 'Memperkenalkan dan membiasakan komunikasi Bahasa Arab sebagai kunci memahami Al-Qur’an dan ilmu Islam.',
    },
    {
      num: '05',
      title: 'Pengembangan Kreativitas, Teknologi & Robotik',
      description: 'Menyiapkan generasi Qur’ani yang kreatif, adaptif terhadap teknologi, serta terlatih bernalar ilmiah.',
    },
  ],
  tahfizhTargets: [
    {
      levelCode: 'TK',
      title: "TK Qur'an Para Sahabat",
      target: 'Hafal Juz 30',
      detail: 'Tahfizhul Qur’an metode Talaqqi, Iqro’ metode El Mahbub, pembiasaan adab harian, dan hafalan Juz 30.',
      logo: OFFICIAL_ASSETS.tkLogoDark,
      logoDarkBg: true,
    },
    {
      levelCode: 'SD',
      title: "SD Qur'an Para Sahabat",
      target: '6 Juz Mutqin',
      detail: 'Target 1 juz per tahun dengan tahsin & tahfizh terukur, kurikulum nasional + tahfizh internal, serta Bahasa Arab.',
      logo: OFFICIAL_ASSETS.sdLogo,
      logoDarkBg: false,
    },
    {
      levelCode: 'SMP',
      title: "SMP Qur'an Para Sahabat",
      target: '5 Juz Mutqin',
      detail: 'Penguatan karakter remaja Qur’ani, hafalan 5 Juz Mutqin, Bahasa Arab aktif, teknologi, dan robotik.',
      logo: OFFICIAL_ASSETS.smpLogo,
      logoDarkBg: false,
    },
    {
      levelCode: 'SMA',
      title: "SMA Qur'an Para Sahabat",
      target: '5 Juz Mutqin + Siap Mengajar Al-Qur’an',
      detail: 'Tahfizh 5 Juz Mutqin disertai pembekalan metodologi mengajar Al-Qur’an, kepemimpinan, dan kesiapan studi lanjut.',
      logo: OFFICIAL_ASSETS.mainLogo,
      logoDarkBg: false,
    },
  ],
  continuousTargetTitle: 'Target Berkelanjutan Hingga 17 Juz Mutqin',
  continuousTargetNote:
    'Berlaku bagi siswa yang mengikuti seluruh jenjang sejak TK dan mencapai target hafalan sebelumnya. Angka ini merupakan target pendidikan terukur, bukan jaminan capaian seragam bagi setiap siswa.',
  educationCommitments: [
    {
      num: '01',
      title: 'Adab Sebelum Ilmu',
      description: 'Menempatkan adab kepada Allah, Rasul, orang tua, guru, dan sesama sebagai fondasi seluruh proses belajar.',
    },
    {
      num: '02',
      title: 'Mendidik dengan Keteladanan',
      description: 'Pendidik hadir sebagai teladan keseharian yang hangat, sabar, ramah anak, dan konsisten dalam akhlak.',
    },
    {
      num: '03',
      title: 'Membimbing Sesuai Potensi Anak',
      description: 'Menghargai fitrah, minat, dan ritme tumbuh kembang tiap peserta didik di bidang Qur’ani dan akademik.',
    },
    {
      num: '04',
      title: 'Menumbuhkan Kemandirian & Tanggung Jawab',
      description: 'Membentuk pribadi yang disiplin, percaya diri, peduli, dan siap berkontribusi di tengah masyarakat.',
    },
  ],
  tkPrograms: [
    "Tahfizhul Qur'an dengan metode Talaqqi",
    "Iqro' dengan metode El Mahbub",
    'Belajar Calistung dengan mudah dan menyenangkan',
    'Pendidikan diniyah',
    'Dzikir pagi',
    'Pembiasaan shalat',
    'Hafalan hadits pendek',
    'Pembelajaran bahasa Arab',
    'Pembiasaan berbagi',
    'Kegiatan leadership',
    'Kunjungan edukasi',
    'Market Day',
    'Cooking Class',
  ],
  sdPrograms: [
    "Tahsin dan Tahfizhul Qur'an",
    'Target hafalan satu juz setiap tahun',
    'Kurikulum nasional',
    'Kurikulum tahfizh internal',
    'Pendidikan diniyah harian',
    'Dzikir pagi',
    'Shalat Dhuha',
    'Bahasa Arab',
    'Hafalan hadits',
    'Pengembangan minat dan bakat',
    'Pembinaan orang tua melalui tahsin',
    'Parenting',
    'Tenaga pendidik berpengalaman',
    'Ijazah nasional',
  ],
  spmbRequirements: {
    TK: {
      items: [
        'Mengisi formulir pendaftaran',
        'Fotokopi akta kelahiran',
        'Fotokopi kartu keluarga',
        'Pas foto 3x4 sebanyak 4 lembar',
        'Fotokopi KTP kedua orang tua, masing-masing 2 lembar',
      ],
      note: 'Uang yang sudah diserahkan tidak dapat dikembalikan.',
    },
    SD: {
      items: [
        'Fotokopi KTP kedua orang tua',
        'Fotokopi kartu keluarga',
        'Pas foto 3x4 berwarna',
        'Map Biola warna biru',
        'Fotokopi akta kelahiran',
        'Fotokopi PKH (jika ada)',
        'Fotokopi KIS (jika ada)',
      ],
      note: 'Masing-masing persyaratan sebanyak 4 lembar dan dimasukkan ke dalam map Biola warna biru sebanyak 4 buah. Uang yang sudah diserahkan tidak dapat dikembalikan.',
    },
  },
  operationalHours: {
    pelayangan: {
      TK: 'Senin–Jumat: 07.30–11.00 WIB',
      SD: 'Kelas 1: Senin–Jumat 07.30–11.00 WIB (kelas lainnya menunggu pengisian admin)',
    },
    kampungbaru: {
      TK: 'Senin–Kamis: 07.30–11.00 WIB · Jumat: 07.30–10.00 WIB',
      SD: 'Senin–Kamis: 07.30–14.00 WIB · Jumat: 07.30–11.00 WIB',
      SMP: 'Menunggu pengisian jadwal resmi admin kampus',
      SMA: 'Menunggu pengisian jadwal resmi admin kampus',
    },
    muarabulian: {
      TK: 'Senin–Kamis: 07.30–11.00 WIB · Jumat: 07.30–10.00 WIB',
      SD: 'Senin–Kamis: 07.30–14.00 WIB · Jumat: 07.30–11.00 WIB',
      SMP: 'Menunggu pengisian jadwal resmi admin kampus',
      SMA: 'Menunggu pengisian jadwal resmi admin kampus',
    },
  },
  verifiedAddresses: {
    pelayangan: 'RT 001 Desa Pelayangan, Kecamatan Muara Tembesi, Kabupaten Batang Hari, Jambi',
    'kampung-baru': 'RT 008 Kelurahan Kampung Baru, Kecamatan Muara Tembesi, Kabupaten Batang Hari, Jambi (Belakang Kantor Camat)',
    'muara-bulian': 'Jl. Prof. Dr. Sri Soedewi, Kelurahan Rengas Condong, Kecamatan Muara Bulian, Kabupaten Batang Hari, Jambi (Depan RSUD Hamba Muara Bulian)',
  },
} as const;

// Official V2.0 Theme Presets Derived Directly from Official SQPS Brochures & Logos
export interface ThemePresetDefinition {
  id: string;
  name: string;
  description: string;
  values: Pick<
    ThemeSettings,
    | 'primary_color'
    | 'secondary_color'
    | 'accent_color'
    | 'background_color'
    | 'surface_color'
    | 'ink_color'
    | 'heading_color'
    | 'header_color'
    | 'footer_color'
    | 'sidebar_color'
    | 'button_color'
    | 'display_font'
    | 'body_font'
    | 'base_font_size'
    | 'border_radius_style'
    | 'preset_name'
  >;
}

export const OFFICIAL_THEME_PRESETS: ThemePresetDefinition[] = [
  {
    id: 'sqps-v2-official',
    name: 'SQPS V2.0 Resmi (Rekomendasi)',
    description: 'Putih bersih dominan, Primary Green #003D25, Brand Green #008D43, Elegant Gold #C4A353, dan Accent Yellow #F5ED00.',
    values: {
      primary_color: '#008D43',
      secondary_color: '#003D25',
      accent_color: '#C4A353',
      background_color: '#F5F8F5',
      surface_color: '#FFFFFF',
      ink_color: '#17251D',
      heading_color: '#003D25',
      header_color: '#FFFFFF',
      footer_color: '#003D25',
      sidebar_color: '#FFFFFF',
      button_color: '#008D43',
      display_font: 'Plus Jakarta Sans',
      body_font: 'Manrope',
      base_font_size: 16,
      border_radius_style: 'refined',
      preset_name: 'SQPS V2.0 Resmi',
    },
  },
  {
    id: 'sqps-bright-editorial',
    name: 'SQPS Editorial Cerah',
    description: 'Kanvas putih murni dengan kontras hijau lembut dan aksen emas hangat untuk tampilan modern nan ringan.',
    values: {
      primary_color: '#008D43',
      secondary_color: '#0B4F33',
      accent_color: '#C4A353',
      background_color: '#FFFFFF',
      surface_color: '#F5F8F5',
      ink_color: '#17251D',
      heading_color: '#003D25',
      header_color: '#FFFFFF',
      footer_color: '#0D2E1E',
      sidebar_color: '#FFFFFF',
      button_color: '#008D43',
      display_font: 'Manrope',
      body_font: 'Plus Jakarta Sans',
      base_font_size: 16,
      border_radius_style: 'refined',
      preset_name: 'SQPS Editorial Cerah',
    },
  },
  {
    id: 'sqps-warm-child-friendly',
    name: 'SQPS Ramah Anak (TK & SD)',
    description: 'Nuansa hangat dan ceria untuk kampus atau unit TK–SD dengan sudut membulat ramah anak.',
    values: {
      primary_color: '#00994A',
      secondary_color: '#004A2D',
      accent_color: '#C4A353',
      background_color: '#FBFBF6',
      surface_color: '#FFFFFF',
      ink_color: '#17251D',
      heading_color: '#003D25',
      header_color: '#FFFFFF',
      footer_color: '#003D25',
      sidebar_color: '#FFFFFF',
      button_color: '#008D43',
      display_font: 'Plus Jakarta Sans',
      body_font: 'Plus Jakarta Sans',
      base_font_size: 16,
      border_radius_style: 'soft',
      preset_name: 'SQPS Ramah Anak',
    },
  },
];

export const DEFAULT_OFFICIAL_THEME: Omit<ThemeSettings, 'id' | 'scope' | 'campus_id' | 'updated_at'> = {
  ...OFFICIAL_THEME_PRESETS[0].values,
  logo_url: OFFICIAL_ASSETS.mainLogo,
  favicon_url: OFFICIAL_ASSETS.mainLogo,
  footer_logo_url: OFFICIAL_ASSETS.mainLogo,
  hero_background_url: OFFICIAL_ASSETS.spmbBrochure2027,
  theme_status: 'published',
  draft_config: null,
};

export function formatRupiah(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return '-';
  return `Rp${amount.toLocaleString('id-ID')}`;
}
