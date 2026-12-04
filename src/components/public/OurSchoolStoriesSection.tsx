import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Film, Image as ImageIcon } from 'lucide-react';
import { useSqps } from '../../context/SqpsContext';
import { MediaFrame } from './MediaFrame';
import type { Campus } from '../../types/sqps';

interface OurSchoolStoriesSectionProps {
  scopedCampus?: Campus | null;
}

export function OurSchoolStoriesSection({ scopedCampus = null }: OurSchoolStoriesSectionProps) {
  const { data } = useSqps();
  const [campusFilter, setCampusFilter] = useState<string>(scopedCampus?.id || 'all');
  const [mediaFilter, setMediaFilter] = useState<string>('all');

  const campuses = data?.campuses || [];
  const socialPosts = data?.social_posts || [];
  const socialAccounts = data?.social_accounts || [];

  const filteredPosts = useMemo(() => {
    return socialPosts.filter((post) => {
      const effectiveCampus = scopedCampus ? scopedCampus.id : campusFilter;
      if (effectiveCampus !== 'all' && post.campus_id !== effectiveCampus) return false;
      if (mediaFilter !== 'all' && post.media_type !== mediaFilter) return false;
      return post.publication_status === 'published';
    });
  }, [socialPosts, scopedCampus, campusFilter, mediaFilter]);

  const visibleAccounts = useMemo(() => {
    if (!scopedCampus) return socialAccounts;
    const campusSpecific = socialAccounts.filter((sa) => sa.campus_id === scopedCampus.id);
    return campusSpecific.length > 0 ? campusSpecific : socialAccounts;
  }, [socialAccounts, scopedCampus]);

  const leadPost = filteredPosts[0] || null;
  const secondaryPosts = filteredPosts.slice(1);

  return (
    <section aria-labelledby="stories-heading" className="py-16 lg:py-24 border-t border-[#172B3A]/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Editorial Heading Row */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#172B3A]/10">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#C6A568]">
              Our School, Our Stories
            </p>
            <h2
              id="stories-heading"
              className="font-serif-editorial text-3xl sm:text-4xl font-semibold text-[#172B3A] mt-2"
            >
              Melihat Lebih Dekat Perjalanan Pendidikan dan Keseharian Siswa Para Sahabat.
            </h2>
          </div>

          {/* Interactive Filters (Clean segmented buttons — functional controls) */}
          <div className="flex flex-wrap items-center gap-3">
            {!scopedCampus && (
              <div className="flex items-center gap-1 p-1 bg-white border border-[#172B3A]/10 rounded-lg">
                <button
                  type="button"
                  onClick={() => setCampusFilter('all')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    campusFilter === 'all'
                      ? 'bg-[var(--sqps-primary)] text-white'
                      : 'text-[#172B3A]/70 hover:text-[#172B3A]'
                  }`}
                >
                  Semua Kampus
                </button>
                {campuses.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCampusFilter(c.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      campusFilter === c.id
                        ? 'bg-[var(--sqps-primary)] text-white'
                        : 'text-[#172B3A]/70 hover:text-[#172B3A]'
                    }`}
                  >
                    {c.short_name.replace('SQPS ', '')}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-1 p-1 bg-white border border-[#172B3A]/10 rounded-lg">
              {[
                { key: 'all', label: 'Semua' },
                { key: 'story', label: 'Cerita' },
                { key: 'photo', label: 'Foto' },
                { key: 'reel', label: 'Reels / Video' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setMediaFilter(opt.key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    mediaFilter === opt.key
                      ? 'bg-[#172B3A] text-white'
                      : 'text-[#172B3A]/70 hover:text-[#172B3A]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Asymmetric Editorial Story Grid */}
        {filteredPosts.length === 0 ? (
          <div className="py-12 text-center bg-white border border-[#172B3A]/10 rounded-lg mt-8">
            <p className="text-sm text-[#172B3A]/70">
              Belum ada dokumentasi yang dipublikasikan untuk filter ini. Admin kampus dapat menambahkan tautan postingan resmi dan foto asli melalui Social Media Post Manager.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mt-10">
            {/* Lead Featured Story (7 cols) */}
            {leadPost && (
              <article className="lg:col-span-7 bg-white border border-[#172B3A]/10 rounded-lg overflow-hidden flex flex-col">
                <MediaFrame
                  src={leadPost.thumbnail_url}
                  alt={leadPost.title}
                  aspectClass="aspect-[16/10]"
                />
                <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[#172B3A]/60">
                      <span>{leadPost.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {campuses.find((c) => c.id === leadPost.campus_id)?.short_name || 'Jaringan SQPS'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{leadPost.year}</span>
                    </div>
                    <h3 className="font-serif-editorial text-2xl font-semibold text-[#172B3A] mt-2">
                      {leadPost.title}
                    </h3>
                    <p className="text-sm text-[#172B3A]/75 leading-relaxed mt-3">
                      {leadPost.description}
                    </p>
                  </div>
                  <div className="pt-4 border-t border-[#172B3A]/8 flex items-center justify-between">
                    <span className="text-xs text-[#172B3A]/55 inline-flex items-center gap-1.5">
                      {leadPost.media_type === 'reel' || leadPost.media_type === 'video' ? (
                        <Film className="w-3.5 h-3.5" />
                      ) : (
                        <ImageIcon className="w-3.5 h-3.5" />
                      )}
                      <span>Kanal Resmi ({leadPost.platform.replace('_', ' ')})</span>
                    </span>
                    <a
                      href={leadPost.post_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--sqps-primary)] hover:underline whitespace-nowrap"
                    >
                      <span>Buka Postingan Asli</span>
                      <ArrowUpRight className="w-4 h-4" />
                    </a>
                  </div>
                </div>
              </article>
            )}

            {/* Secondary Editorial Stories (5 cols) */}
            <div className="lg:col-span-5 flex flex-col gap-6">
              {secondaryPosts.map((post) => (
                <article
                  key={post.id}
                  className="bg-white border border-[#172B3A]/10 rounded-lg overflow-hidden grid grid-cols-1 sm:grid-cols-5"
                >
                  <div className="sm:col-span-2">
                    <MediaFrame
                      src={post.thumbnail_url}
                      alt={post.title}
                      aspectClass="aspect-[4/3] sm:aspect-auto sm:h-full"
                    />
                  </div>
                  <div className="sm:col-span-3 p-5 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-[#172B3A]/60">
                        <span>{post.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {campuses.find((c) => c.id === post.campus_id)?.short_name || 'SQPS'}
                        </span>
                      </div>
                      <h3 className="font-serif-editorial text-lg font-semibold text-[#172B3A] mt-1.5 leading-snug">
                        {post.title}
                      </h3>
                      <p className="text-xs text-[#172B3A]/70 mt-2 line-clamp-3 leading-relaxed">
                        {post.description}
                      </p>
                    </div>
                    <a
                      href={post.post_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[var(--sqps-primary)] hover:underline"
                    >
                      <span>Lihat di {post.platform.replace('_', ' ')}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </article>
              ))}

              {/* Official Social Channels Directory Strip */}
              <div className="bg-[#06452D] text-white rounded-lg p-6 mt-auto">
                <p className="text-xs tracking-wider uppercase text-[#C6A568]">
                  Kanal Media Sosial Resmi SQPS
                </p>
                <p className="text-sm text-white/80 mt-1.5 leading-relaxed">
                  Ikuti dokumentasi pembelajaran Al-Qur’an, kegiatan siswa, dan informasi terbaru langsung dari akun resmi kami.
                </p>
                <div className="mt-4 divide-y divide-white/10">
                  {visibleAccounts.map((acc) => (
                    <a
                      key={acc.id}
                      href={acc.profile_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="py-2.5 flex items-center justify-between gap-3 text-sm text-white/90 hover:text-[#C6A568] transition-colors"
                    >
                      <span className="truncate">{acc.handle}</span>
                      <span className="text-xs text-white/60 inline-flex items-center gap-1 shrink-0 capitalize">
                        {acc.platform}
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
