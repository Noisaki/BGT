import { useEffect, useMemo, useState } from 'react';
import {
  AppWindow,
  ArrowUpDown,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Gamepad2,
  Megaphone,
  Pencil,
  Pin,
  Plus,
  X,
} from 'lucide-react';
import {
  formatPostDateTime,
  formatPostRelative,
  getPostCategoryMeta,
  getPostTimestamp,
  isPostMeaningfullyEdited,
  POST_CATEGORY_ORDER,
  resolvePostCategory,
  sortCommunityPosts,
  stripPostMarkdownPreview,
  type PostCategoryFilter,
  type PostSortOrder,
} from '../lib/communityPosts';
import { pickLang, type SiteLang } from '../lib/i18n';
import { sanitizeSafeHref, sanitizeSafeImageSrc } from '../lib/rules';
import type { CommunityPost, CommunityPostCategory } from '../lib/types';
import { SmartImage } from './SmartImage';

const INITIAL_VISIBLE_COUNT = 4;
const LOAD_MORE_STEP = 4;

function CategoryIcon({
  category,
  className = 'w-3 h-3 shrink-0',
}: {
  category: CommunityPostCategory;
  className?: string;
}) {
  if (category === 'app') return <AppWindow className={className} />;
  if (category === 'game') return <Gamepad2 className={className} />;
  return <Megaphone className={className} />;
}

interface TeamPostsFeedProps {
  posts: CommunityPost[];
  siteLang: SiteLang;
  isAdmin: boolean;
  onAddPost: () => void;
  onEditPost: (postId: string) => void;
  onAnnouncePost: (post: CommunityPost) => void;
}

export function TeamPostsFeed({
  posts,
  siteLang,
  isAdmin,
  onAddPost,
  onEditPost,
  onAnnouncePost,
}: TeamPostsFeedProps) {
  const t = <T,>(values: { th: T; en: T; ja: T; ko?: T; zh?: T }) =>
    pickLang(siteLang, values);

  const [categoryFilter, setCategoryFilter] = useState<PostCategoryFilter>('all');
  const [sortOrder, setSortOrder] = useState<PostSortOrder>('newest');
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_COUNT);
  const [selectedPost, setSelectedPost] = useState<CommunityPost | null>(null);

  // Close detail modal on Escape
  useEffect(() => {
    if (!selectedPost) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedPost(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedPost]);

  // Keep selectedPost fresh if posts update (e.g. after admin edit or delete)
  useEffect(() => {
    if (!selectedPost) return;
    const fresh = posts.find((p) => p.id === selectedPost.id);
    if (!fresh) {
      setSelectedPost(null);
    } else if (fresh !== selectedPost) {
      setSelectedPost(fresh);
    }
  }, [posts, selectedPost]);

  const counts = useMemo(() => {
    const result: Record<PostCategoryFilter, number> = {
      all: posts.length,
      game: 0,
      app: 0,
      general: 0,
    };
    for (const post of posts) {
      const cat = resolvePostCategory(post);
      result[cat] += 1;
    }
    return result;
  }, [posts]);

  const filteredAndSorted = useMemo(() => {
    const filtered =
      categoryFilter === 'all'
        ? posts
        : posts.filter((p) => resolvePostCategory(p) === categoryFilter);
    return sortCommunityPosts(filtered, sortOrder);
  }, [posts, categoryFilter, sortOrder]);

  const visiblePosts = filteredAndSorted.slice(0, visibleCount);
  const remainingCount = Math.max(0, filteredAndSorted.length - visiblePosts.length);

  if (posts.length === 0 && !isAdmin) return null;

  const handleFilterChange = (next: PostCategoryFilter) => {
    setCategoryFilter(next);
    setVisibleCount(INITIAL_VISIBLE_COUNT);
  };

  const handleToggleSort = () => {
    setSortOrder((prev) => (prev === 'newest' ? 'oldest' : 'newest'));
    setVisibleCount(INITIAL_VISIBLE_COUNT);
  };

  return (
    <section className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="text-[11px] font-bold tracking-wide text-emerald-600 dark:text-emerald-400">
            TEAM ANNOUNCEMENTS
          </span>
          <h2 className="font-display font-bold text-xl sm:text-2xl text-slate-900 dark:text-white flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-emerald-500 shrink-0" />
            <span>
              {t({
                th: 'ข่าวสาร & โพสต์อัปเดตจากทีมแปล',
                en: 'News & Team Updates',
                ja: 'ニュース・翻訳チーム更新情報',
                ko: '소식 및 번역 팀 업데이트',
                zh: '新闻与翻译团队动态',
              })}
            </span>
            {posts.length > 0 && (
              <span className="font-num text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-500/12 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300">
                {posts.length}
              </span>
            )}
          </h2>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={onAddPost}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-700 dark:text-amber-300 text-xs font-bold cursor-pointer transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>
              {t({
                th: 'เพิ่มโพสต์',
                en: 'New Post',
                ja: '新規投稿',
                ko: '새 게시물',
                zh: '发布动态',
              })}
            </span>
          </button>
        )}
      </div>

      {/* Filter & Sort Controls */}
      {posts.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1 bgt-scroll max-w-full">
            <button
              type="button"
              onClick={() => handleFilterChange('all')}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                categoryFilter === 'all'
                  ? 'bg-emerald-500 text-slate-950 shadow-sm'
                  : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] text-slate-600 dark:text-slate-300 hover:border-emerald-500/40'
              }`}
            >
              <span>
                {t({ th: 'ทั้งหมด', en: 'All', ja: 'すべて', ko: '전체', zh: '全部' })}
              </span>
              <span
                className={`font-num text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
                  categoryFilter === 'all'
                    ? 'bg-slate-950/15 text-slate-950'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                {counts.all}
              </span>
            </button>

            {POST_CATEGORY_ORDER.map((catId) => {
              const meta = getPostCategoryMeta(catId);
              const active = categoryFilter === catId;
              const count = counts[catId];
              if (count === 0 && !isAdmin) return null;
              return (
                <button
                  key={catId}
                  type="button"
                  onClick={() => handleFilterChange(catId)}
                  className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                    active
                      ? meta.activeTabClass
                      : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                  }`}
                >
                  <CategoryIcon category={catId} className="w-3.5 h-3.5 shrink-0" />
                  <span>{pickLang(siteLang, meta.shortLabel)}</span>
                  <span
                    className={`font-num text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
                      active
                        ? 'bg-black/15 text-current'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleToggleSort}
            className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] hover:border-emerald-500/40 text-slate-600 dark:text-slate-300 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
            title={t({
              th: 'สลับลำดับการแสดงผลโพสต์ (โพสต์ปักหมุดจะอยู่ด้านบนเสมอ)',
              en: 'Toggle sort order (pinned posts always stay on top)',
              ja: '並び順を切り替え（固定投稿は常に先頭）',
              ko: '정렬 순서 전환 (고정 게시물은 항상 상단)',
              zh: '切换排序（置顶动态始终保持在顶部）',
            })}
          >
            <ArrowUpDown className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span>
              {sortOrder === 'newest'
                ? t({
                    th: 'ใหม่ล่าสุดก่อน',
                    en: 'Newest First',
                    ja: '新しい順',
                    ko: '최신순',
                    zh: '最新发布',
                  })
                : t({
                    th: 'เก่าสุดก่อน',
                    en: 'Oldest First',
                    ja: '古い順',
                    ko: '오래된순',
                    zh: '最早发布',
                  })}
            </span>
          </button>
        </div>
      )}

      {/* Body */}
      {posts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500">
          {t({
            th: 'ยังไม่มีโพสต์ข่าวสาร — แอดมินสามารถกดปุ่ม "เพิ่มโพสต์" เพื่อใส่ประเภท ลิงก์ และรูปภาพได้เลย',
            en: 'No announcements yet—Admins can click "New Post" to share updates.',
            ja: 'まだお知らせはありません。管理者は「新規投稿」から追加できます。',
            ko: '아직 공지 게시물이 없습니다. 관리자는 "새 게시물" 버튼으로 소식을 올릴 수 있습니다.',
            zh: '暂无公告动态——管理员可点击“发布动态”分享最新消息。',
          })}
        </div>
      ) : filteredAndSorted.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/60 dark:bg-[#111A2E]/60 p-6 text-center space-y-2.5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t({
              th: 'ยังไม่มีโพสต์ในหมวดหมู่นี้',
              en: 'No posts in this category yet.',
              ja: 'このカテゴリの投稿はまだありません。',
              ko: '이 카테고리의 게시물이 아직 없습니다.',
              zh: '该分类下暂无动态。',
            })}
          </p>
          <button
            type="button"
            onClick={() => handleFilterChange('all')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 text-xs font-bold cursor-pointer transition-colors"
          >
            {t({
              th: 'แสดงทั้งหมด',
              en: 'Show All Posts',
              ja: 'すべて表示',
              ko: '전체 보기',
              zh: '显示全部',
            })}
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {visiblePosts.map((post) => {
              const category = resolvePostCategory(post);
              const meta = getPostCategoryMeta(category);
              const safeImg = sanitizeSafeImageSrc(post.image);
              const safeLink = sanitizeSafeHref(post.linkUrl);
              const ts = getPostTimestamp(post);
              const dateLabel = formatPostDateTime(ts, siteLang);
              const relLabel = formatPostRelative(ts, siteLang);
              const wasEdited = isPostMeaningfullyEdited(post);
              const cleanExcerpt = stripPostMarkdownPreview(post.body);

              return (
                <article
                  key={post.id}
                  className="group h-full min-w-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] hover:border-emerald-400/50 overflow-hidden flex flex-col shadow-sm hover:shadow-md transition-all"
                >
                  {safeImg ? (
                    <button
                      type="button"
                      onClick={() => setSelectedPost(post)}
                      className="relative aspect-[16/9] max-h-[120px] w-full overflow-hidden bg-slate-900 cursor-pointer block text-left shrink-0"
                      aria-label={post.title}
                    >
                      <SmartImage
                        src={post.image}
                        alt={post.title}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-slate-950/25 pointer-events-none" />
                      <div className="absolute top-1.5 left-1.5 right-1.5 flex items-center justify-between gap-1 pointer-events-none">
                        <span
                          className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border text-[9.5px] font-bold leading-none whitespace-nowrap min-w-0 ${meta.overlayBadgeClass}`}
                        >
                          <CategoryIcon category={category} className="w-2.5 h-2.5 shrink-0" />
                          <span className="truncate">{pickLang(siteLang, meta.shortLabel)}</span>
                        </span>
                        {post.pinned && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-amber-400/55 bg-slate-950/80 text-amber-300 text-[9.5px] font-bold leading-none whitespace-nowrap shrink-0 backdrop-blur-sm">
                            <Pin className="w-2 h-2 shrink-0" />
                            <span>
                              {t({
                                th: 'ปักหมุด',
                                en: 'Pinned',
                                ja: '固定',
                                ko: '고정',
                                zh: '置顶',
                              })}
                            </span>
                          </span>
                        )}
                      </div>
                    </button>
                  ) : (
                    <div className={`h-1 w-full shrink-0 ${meta.accentBarClass}`} aria-hidden="true" />
                  )}

                  <div className="p-2.5 sm:p-3 flex-1 flex flex-col gap-1.5 min-w-0">
                    {!safeImg && (
                      <div className="flex flex-wrap items-center gap-1 min-w-0">
                        <span
                          className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border text-[9.5px] font-bold leading-none whitespace-nowrap ${meta.badgeClass}`}
                        >
                          <CategoryIcon category={category} className="w-2.5 h-2.5 shrink-0" />
                          <span>{pickLang(siteLang, meta.shortLabel)}</span>
                        </span>
                        {post.pinned && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-amber-400/45 bg-amber-500/12 text-amber-700 dark:text-amber-300 text-[9.5px] font-bold leading-none whitespace-nowrap">
                            <Pin className="w-2 h-2 shrink-0" />
                            <span>
                              {t({
                                th: 'ปักหมุด',
                                en: 'Pinned',
                                ja: '固定',
                                ko: '고정',
                                zh: '置顶',
                              })}
                            </span>
                          </span>
                        )}
                      </div>
                    )}

                    {/* Date & order metadata */}
                    {(dateLabel || relLabel) && (
                      <div className="flex items-center gap-1 text-[9.5px] text-slate-500 dark:text-slate-400 min-w-0">
                        <span className="inline-flex items-center gap-1 font-num min-w-0 truncate">
                          <Clock className="w-2.5 h-2.5 shrink-0 text-slate-400" />
                          <span className="truncate">
                            {relLabel ? (
                              <>
                                <span className="font-semibold text-slate-600 dark:text-slate-300">
                                  {relLabel}
                                </span>
                                <span className="mx-1" aria-hidden="true">•</span>
                                <span>{dateLabel}</span>
                              </>
                            ) : (
                              dateLabel
                            )}
                          </span>
                        </span>
                        {wasEdited && (
                          <span className="text-[9px] text-slate-400 dark:text-slate-500 shrink-0">
                            {t({
                              th: '(แก้ไข)',
                              en: '(edited)',
                              ja: '(編集済)',
                              ko: '(수정)',
                              zh: '(已编辑)',
                            })}
                          </span>
                        )}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => setSelectedPost(post)}
                      className="text-left cursor-pointer group/title min-w-0"
                    >
                      <h3 className="font-display font-bold text-[13px] text-slate-900 dark:text-white group-hover/title:text-emerald-600 dark:group-hover/title:text-emerald-300 leading-snug line-clamp-2 min-h-[2.25rem] break-words transition-colors">
                        {post.title}
                      </h3>
                    </button>

                    {cleanExcerpt ? (
                      <p className="text-[10.5px] text-slate-600 dark:text-slate-300 leading-snug line-clamp-2 break-words min-h-[1.9rem]">
                        {cleanExcerpt}
                      </p>
                    ) : (
                      <div className="min-h-[1.9rem]" aria-hidden="true" />
                    )}

                    {/* Footer actions */}
                    <div className="mt-auto pt-2 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-1 min-w-0">
                      <div className="flex items-center gap-1 min-w-0">
                        <button
                          type="button"
                          onClick={() => setSelectedPost(post)}
                          className="shrink-0 inline-flex items-center gap-0.5 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 hover:border-emerald-400/50 bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 text-[10px] font-semibold cursor-pointer transition-colors whitespace-nowrap"
                        >
                          <span>
                            {t({
                              th: 'อ่านเพิ่มเติม',
                              en: 'Read more',
                              ja: '続きを読む',
                              ko: '더 보기',
                              zh: '阅读全文',
                            })}
                          </span>
                        </button>
                        {safeLink && (
                          <a
                            href={safeLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-0.5 px-1.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-semibold transition-colors min-w-0 max-w-[88px]"
                            title={post.linkLabel || t({ th: 'เปิดลิงก์', en: 'Open Link', ja: 'リンク', ko: '링크', zh: '打开链接' })}
                          >
                            <span className="truncate">
                              {post.linkLabel ||
                                t({
                                  th: 'ลิงก์',
                                  en: 'Link',
                                  ja: 'リンク',
                                  ko: '링크',
                                  zh: '链接',
                                })}
                            </span>
                            <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                          </a>
                        )}
                      </div>

                      {isAdmin && (
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onAnnouncePost(post)}
                            title={t({
                              th: 'ประกาศโพสต์นี้ลง Discord',
                              en: 'Announce this post to Discord',
                              ja: 'この投稿をDiscordに告知',
                              ko: '이 게시물을 Discord에 공지',
                              zh: '发布此动态到 Discord',
                            })}
                            aria-label={t({
                              th: 'ประกาศโพสต์นี้ลง Discord',
                              en: 'Announce this post to Discord',
                              ja: 'この投稿をDiscordに告知',
                              ko: '이 게시물을 Discord에 공지',
                              zh: '发布此动态到 Discord',
                            })}
                            className="p-1 rounded-md bg-[#5865F2]/12 hover:bg-[#5865F2]/25 border border-indigo-400/40 text-indigo-600 dark:text-indigo-300 cursor-pointer transition-colors"
                          >
                            <Megaphone className="w-3 h-3 shrink-0" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditPost(post.id)}
                            title={t({
                              th: 'แก้ไขโพสต์',
                              en: 'Edit post',
                              ja: '投稿を編集',
                              ko: '게시물 편집',
                              zh: '编辑动态',
                            })}
                            aria-label={t({
                              th: 'แก้ไขโพสต์',
                              en: 'Edit post',
                              ja: '投稿を編集',
                              ko: '게시물 편집',
                              zh: '编辑动态',
                            })}
                            className="p-1 rounded-md text-amber-500 hover:bg-amber-500/10 cursor-pointer shrink-0 transition-colors"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Pagination / Collapse Controls */}
          {filteredAndSorted.length > INITIAL_VISIBLE_COUNT && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {remainingCount > 0 && (
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + LOAD_MORE_STEP)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] hover:border-emerald-400/50 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer transition-colors shadow-sm"
                >
                  <ChevronDown className="w-4 h-4 text-emerald-500" />
                  <span>
                    {t({
                      th: `ดูโพสต์เพิ่มเติม (+${Math.min(remainingCount, LOAD_MORE_STEP)} / เหลืออีก ${remainingCount})`,
                      en: `Show more (+${Math.min(remainingCount, LOAD_MORE_STEP)} / ${remainingCount} left)`,
                      ja: `さらに表示 (+${Math.min(remainingCount, LOAD_MORE_STEP)} / 残り${remainingCount})`,
                      ko: `더 보기 (+${Math.min(remainingCount, LOAD_MORE_STEP)} / ${remainingCount}개 남음)`,
                      zh: `展开更多 (+${Math.min(remainingCount, LOAD_MORE_STEP)} / 剩余 ${remainingCount})`,
                    })}
                  </span>
                </button>
              )}
              {visibleCount > INITIAL_VISIBLE_COUNT && (
                <button
                  type="button"
                  onClick={() => setVisibleCount(INITIAL_VISIBLE_COUNT)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold cursor-pointer transition-colors"
                >
                  <ChevronUp className="w-4 h-4" />
                  <span>
                    {t({
                      th: 'ย่อรายการ',
                      en: 'Show less',
                      ja: '折りたたむ',
                      ko: '접기',
                      zh: '收起',
                    })}
                  </span>
                </button>
              )}
            </div>
          )}
        </>
      )}

      {/* Post Detail Modal */}
      {selectedPost && (() => {
        const category = resolvePostCategory(selectedPost);
        const meta = getPostCategoryMeta(category);
        const safeImg = sanitizeSafeImageSrc(selectedPost.image);
        const safeLink = sanitizeSafeHref(selectedPost.linkUrl);
        const postedAt = formatPostDateTime(getPostTimestamp(selectedPost), siteLang);
        const editedAt = isPostMeaningfullyEdited(selectedPost)
          ? formatPostDateTime(selectedPost.updatedAt, siteLang)
          : '';

        return (
          <div
            className="fixed inset-0 z-[85] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
            onClick={() => setSelectedPost(null)}
            role="dialog"
            aria-modal="true"
            aria-label={selectedPost.title}
          >
            <div
              className="relative w-full max-w-2xl max-h-[88vh] rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] shadow-2xl overflow-hidden flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              {!safeImg && (
                <div className={`h-1.5 w-full shrink-0 ${meta.accentBarClass}`} aria-hidden="true" />
              )}

              <button
                type="button"
                onClick={() => setSelectedPost(null)}
                aria-label={t({
                  th: 'ปิดหน้าต่าง',
                  en: 'Close',
                  ja: '閉じる',
                  ko: '닫기',
                  zh: '关闭',
                })}
                className="absolute top-3 right-3 z-10 p-2 rounded-full bg-slate-950/70 hover:bg-slate-900 text-white border border-white/15 backdrop-blur-sm cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="overflow-y-auto bgt-scroll flex-1">
                {safeImg && (
                  <div className="w-full max-h-[340px] overflow-hidden bg-slate-950">
                    <SmartImage
                      src={selectedPost.image}
                      alt={selectedPost.title}
                      className="w-full h-full max-h-[340px] object-contain"
                    />
                  </div>
                )}

                <div className="p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center gap-2 pr-8">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md border text-[11px] font-bold ${meta.badgeClass}`}
                    >
                      <CategoryIcon category={category} className="w-3.5 h-3.5 shrink-0" />
                      <span>{pickLang(siteLang, meta.label)}</span>
                    </span>
                    {selectedPost.pinned && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md border border-amber-400/45 bg-amber-500/12 text-amber-700 dark:text-amber-300 text-[11px] font-bold">
                        <Pin className="w-3 h-3 shrink-0" />
                        <span>
                          {t({
                            th: 'ปักหมุด',
                            en: 'Pinned',
                            ja: '固定',
                            ko: '고정',
                            zh: '置顶',
                          })}
                        </span>
                      </span>
                    )}
                  </div>

                  <div className="space-y-2">
                    <h3 className="font-display font-bold text-xl sm:text-2xl text-slate-900 dark:text-white leading-snug">
                      {selectedPost.title}
                    </h3>
                    {(postedAt || editedAt) && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400 font-num">
                        {postedAt && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {t({
                                th: `โพสต์เมื่อ ${postedAt}`,
                                en: `Posted ${postedAt}`,
                                ja: `投稿日: ${postedAt}`,
                                ko: `게시: ${postedAt}`,
                                zh: `发布于 ${postedAt}`,
                              })}
                            </span>
                          </span>
                        )}
                        {editedAt && (
                          <span className="text-[11px] text-slate-400 dark:text-slate-500">
                            {t({
                              th: `(แก้ไขล่าสุด ${editedAt})`,
                              en: `(Edited ${editedAt})`,
                              ja: `(最終編集: ${editedAt})`,
                              ko: `(수정: ${editedAt})`,
                              zh: `(编辑于 ${editedAt})`,
                            })}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {selectedPost.body ? (
                    <p className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-line leading-relaxed break-words">
                      {selectedPost.body}
                    </p>
                  ) : (
                    <p className="text-xs italic text-slate-400">
                      {t({
                        th: 'ไม่มีรายละเอียดเพิ่มเติม',
                        en: 'No additional details.',
                        ja: '詳細はありません。',
                        ko: '추가 내용이 없습니다.',
                        zh: '无更多详情。',
                      })}
                    </p>
                  )}
                </div>
              </div>

              <div className="shrink-0 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {safeLink && (
                    <a
                      href={safeLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors"
                    >
                      <span>
                        {selectedPost.linkLabel ||
                          t({
                            th: 'เปิดลิงก์',
                            en: 'Open Link',
                            ja: 'リンクを開く',
                            ko: '링크 열기',
                            zh: '打开链接',
                          })}
                      </span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  {isAdmin && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          const target = selectedPost;
                          setSelectedPost(null);
                          onAnnouncePost(target);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#5865F2] hover:bg-[#4752C4] text-white text-xs font-bold cursor-pointer transition-colors"
                      >
                        <Megaphone className="w-3.5 h-3.5" />
                        <span>
                          {t({
                            th: 'ประกาศ Discord',
                            en: 'Discord',
                            ja: 'Discord告知',
                            ko: 'Discord 공지',
                            zh: 'Discord 通知',
                          })}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const targetId = selectedPost.id;
                          setSelectedPost(null);
                          onEditPost(targetId);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-amber-400/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 text-xs font-bold cursor-pointer transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>
                          {t({
                            th: 'แก้ไข',
                            en: 'Edit',
                            ja: '編集',
                            ko: '편집',
                            zh: '编辑',
                          })}
                        </span>
                      </button>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPost(null)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                >
                  {t({
                    th: 'ปิด',
                    en: 'Close',
                    ja: '閉じる',
                    ko: '닫기',
                    zh: '关闭',
                  })}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </section>
  );
}
