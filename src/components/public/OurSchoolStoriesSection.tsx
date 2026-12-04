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
  const secondaryPosts = filteredPosts.slice(1, 4);

  return (
    <section aria-labelledby="stories-heading" className="py-12 lg:py-16 bg-[#F5F8F5] border-t border-[#003D25]/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b border-[#003D25]/10">
          <div className="max-w-2xl">
            <p className="text-xs font-bold text-[#008D43]">Galeri Kegiatan & Kanal Resmi</p>
            <h2
              id="stories-heading"
              className="font-display text-2xl sm:text-3xl font-bold text-[#003D25] mt-1.5"
            >
              Our School, Our Stories — Keseharian Siswa Para Sahabat
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!scopedCampus && (
              <div className="flex items-center gap-1 p-1 bg-white border border-[#003D25]/12 rounded-lg">
                <button
                  type="button"
                  onClick={() => setCampusFilter('all')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    campusFilter === 'all'
                      ? 'bg-[#003D25] text-white'
                      : 'text-[#17251D]/70 hover:text-[#003D25]'
                  }`}
                >
                  Semua Kampus
                </button>
                {campuses.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCampusFilter(c.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      campusFilter === c.id
                        ? 'bg-[#003D25] text-white'
                        : 'text-[#17251D]/70 hover:text-[#003D25]'
                    }`}
                  >
                    {c.short_name.replace('SQPS ', '')}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-1 p-1 bg-white border border-[#003D25]/12 rounded-lg">
              {[
                { key: 'all', label: 'Semua' },
                { key: 'story', label: 'Cerita' },
                { key: 'photo', label: 'Foto' },
                { key: 'reel', label: 'Reels' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setMediaFilter(opt.key)}
                  className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    mediaFilter === opt.key
                      ? 'bg-[#008D43] text-white'
                      : 'text-[#17251D]/70 hover:text-[#003D25]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-7">
          {filteredPosts.length === 0 ? (
            <div className="lg:col-span-8 p-8 text-center bg-white border border-[#003D25]/10 rounded-xl flex flex-col justify-center">
              <p className="text-sm font-semibold text-[#003D25]">
                Dokumentasi Resmi Dikelola Langsung oleh Admin Kampus
              </p>
              <p className="text-xs text-[#17251D]/70 mt-2 max-w-lg mx-auto leading-relaxed">
                Belum ada tautan unggahan sosial yang dipublikasikan pada filter ini. Admin dapat menambahkan dokumentasi resmi (foto asli & tautan Instagram/Facebook/TikTok/YouTube) melalui Social Media Center & Media Center di Dashboard Admin.
              </p>
            </div>
          ) : (
            <div className="lg:col-span-8 space-y-5">
              {leadPost && (
                <article className="bg-white border border-[#003D25]/12 rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-12">
                  <div className="md:col-span-6">
                    <MediaFrame
                      src={leadPost.thumbnail_url}
                      alt={leadPost.title}
                      aspectClass="aspect-[4/3] md:h-full"
                    />
                  </div>
                  <div className="md:col-span-6 p-6 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-[#17251D]/60">
                        <span>{leadPost.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{campuses.find((c) => c.id === leadPost.campus_id)?.short_name || 'Jaringan SQPS'}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{leadPost.year}</span>
                      </div>
                      <h3 className="font-display text-xl font-bold text-[#003D25] mt-2">{leadPost.title}</h3>
                      <p className="text-sm text-[#17251D]/75 leading-relaxed mt-2">{leadPost.description}</p>
                    </div>
                    <div className="pt-3 border-t border-[#003D25]/10 flex items-center justify-between gap-3">
                      <span className="text-xs text-[#17251D]/60 inline-flex items-center gap-1.5">
                        {leadPost.media_type === 'reel' || leadPost.media_type === 'video' ? (
                          <Film className="w-3.5 h-3.5 text-[#008D43]" />
                        ) : (
                          <ImageIcon className="w-3.5 h-3.5 text-[#008D43]" />
                        )}
                        <span className="capitalize">{leadPost.platform.replace('_', ' ')}</span>
                      </span>
                      <a
                        href={leadPost.post_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#008D43] hover:underline whitespace-nowrap"
                      >
                        <span>Buka Tautan Asli</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                </article>
              )}

              {secondaryPosts.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {secondaryPosts.map((post) => (
                    <article
                      key={post.id}
                      className="bg-white border border-[#003D25]/10 rounded-xl overflow-hidden flex flex-col justify-between"
                    >
                      <div>
                        <MediaFrame src={post.thumbnail_url} alt={post.title} aspectClass="aspect-[4/3]" />
                        <div className="p-4">
                          <p className="text-[11px] text-[#17251D]/60">
                            {post.category} · {campuses.find((c) => c.id === post.campus_id)?.short_name || 'SQPS'}
                          </p>
                          <h3 className="font-display text-sm font-bold text-[#003D25] mt-1 line-clamp-2">
                            {post.title}
                          </h3>
                        </div>
                      </div>
                      <div className="px-4 pb-4">
                        <a
                          href={post.post_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#008D43] hover:underline"
                        >
                          <span>Lihat Postingan</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Official Social Channels Column */}
          <div className="lg:col-span-4 bg-[#003D25] text-white rounded-xl p-6 flex flex-col justify-between">
            <div>
              <p className="text-xs font-bold text-[#F5ED00]">Media Sosial Resmi SQPS</p>
              <h3 className="font-display text-lg font-bold text-white mt-1">
                Ikuti Dokumentasi Resmi Kampus
              </h3>
              <p className="text-xs text-white/80 mt-2 leading-relaxed">
                Seluruh kanal di bawah ini merupakan akun resmi Sekolah Qur’an Para Sahabat. Pengelola dapat menambahkan tautan unggahan resmi melalui Social Media Center.
              </p>
              <div className="mt-4 divide-y divide-white/15">
                {visibleAccounts.map((acc) => (
                  <a
                    key={acc.id}
                    href={acc.profile_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2.5 flex items-center justify-between gap-2 text-xs sm:text-sm text-white/95 hover:text-[#F5ED00] transition-colors"
                  >
                    <span className="truncate font-medium">{acc.handle}</span>
                    <span className="text-[11px] text-[#C4A353] inline-flex items-center gap-1 shrink-0 capitalize">
                      {acc.platform}
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </span>
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
