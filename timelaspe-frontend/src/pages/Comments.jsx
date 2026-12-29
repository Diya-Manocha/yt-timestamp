import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { motion as Motion } from "framer-motion";
import PageHeader from "../components/PageHeader";
import EmptyLinkState from "../components/EmptyLinkState";
import {
  clearStoredVideo,
  fetchScanResults,
  getStoredVideo,
  getYouTubeUrl,
  saveStoredVideo,
} from "../utils/videoStorage";

const CATEGORIES = [
  {
    key: "all",
    label: "All Comments",
    activeClass: "bg-white text-slate-950 shadow-lg shadow-white/15",
    barClass: "bg-slate-400",
    badgeClass: "bg-white/10 text-slate-200 border-white/15",
  },
  {
    key: "funny",
    label: "Funny",
    activeClass: "bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/25",
    barClass: "bg-amber-400",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-400/30",
  },
  {
    key: "informative",
    label: "Informative",
    activeClass: "bg-sky-500 text-slate-950 shadow-lg shadow-sky-500/25",
    barClass: "bg-sky-400",
    badgeClass: "bg-sky-500/15 text-sky-300 border-sky-400/30",
  },
  {
    key: "question",
    label: "Questions",
    activeClass: "bg-violet-500 text-white shadow-lg shadow-violet-500/25",
    barClass: "bg-violet-400",
    badgeClass: "bg-violet-500/15 text-violet-300 border-violet-400/30",
  },
  {
    key: "appreciation",
    label: "Appreciation",
    activeClass: "bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/25",
    barClass: "bg-emerald-400",
    badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-400/30",
  },
  {
    key: "critique",
    label: "Critique",
    activeClass: "bg-rose-500 text-white shadow-lg shadow-rose-500/25",
    barClass: "bg-rose-400",
    badgeClass: "bg-rose-500/15 text-rose-300 border-rose-400/30",
  },
];

const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.key, c]));

const TIMESTAMP_REGEX = /\b(?:\d{1,2}:)?\d{1,2}:\d{2}\b/;

function formatDate(isoDate) {
  if (!isoDate) return "";
  try {
    return new Date(isoDate).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return "";
  }
}

const PAGE_SIZE = 60;

const Comments = () => {
  const location = useLocation();
  const stored = getStoredVideo();

  const [videoId, setVideoId] = useState(
    () => location.state?.videoId || stored.videoId || ""
  );
  const [videoUrl, setVideoUrl] = useState(
    () =>
      location.state?.url ||
      stored.url ||
      getYouTubeUrl("", location.state?.videoId || stored.videoId)
  );
  const [channelName, setChannelName] = useState(
    () => location.state?.channelName || stored.channelName || ""
  );

  const [comments, setComments] = useState([]);
  const [totalCommentCount, setTotalCommentCount] = useState(0);
  const [categoryCounts, setCategoryCounts] = useState(null);
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [sortBy, setSortBy] = useState("likes");
  const [searchQuery, setSearchQuery] = useState("");
  const [onlyTimestamps, setOnlyTimestamps] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState(null);
  const [failedAvatars, setFailedAvatars] = useState({});
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (!videoId) return;

    let cancelled = false;
    setLoading(true);
    setError("");

    fetchScanResults(videoId, { forceRefresh: retryCount > 0 })
      .then((data) => {
        if (cancelled) return;
        setComments(data.comments || []);
        setTotalCommentCount(data.totalCommentCount || 0);
        setCategoryCounts(data.categoryCounts || null);
        if (data.channelName) {
          setChannelName(data.channelName);
          saveStoredVideo({
            url: getYouTubeUrl(videoUrl, videoId),
            videoId,
            channelName: data.channelName,
          });
        }
      })
      .catch((err) => {
        if (cancelled) return;
        console.error("Error fetching comments:", err);
        setError("Could not load comments. Make sure the backend is running.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [videoId, videoUrl, retryCount]);

  const handleRemoveLink = () => {
    clearStoredVideo();
    setVideoId("");
    setVideoUrl("");
    setChannelName("");
    setComments([]);
    setTotalCommentCount(0);
    setCategoryCounts(null);
    setSearchQuery("");
    setSelectedCategory("all");
    setVisibleLimit(PAGE_SIZE);
    setError("");
  };

  const handleCopyComment = async (item, idx) => {
    try {
      await navigator.clipboard.writeText(`${item.author}: ${item.comment}`);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 1500);
    } catch {
      // Clipboard API unavailable
    }
  };

  const resolvedCounts = useMemo(() => {
    if (categoryCounts) return categoryCounts;
    const fallback = {
      all: comments.length,
      funny: 0,
      informative: 0,
      question: 0,
      appreciation: 0,
      critique: 0,
    };
    comments.forEach((c) => {
      const tags = Array.isArray(c.tags) ? c.tags : [c.category];
      tags.forEach((t) => {
        if (Object.hasOwn(fallback, t)) fallback[t] += 1;
      });
    });
    return fallback;
  }, [categoryCounts, comments]);

  const filteredComments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = comments.filter((item) => {
      if (selectedCategory !== "all") {
        const tags = Array.isArray(item.tags) ? item.tags : [item.category];
        if (!tags.includes(selectedCategory)) return false;
      }

      if (onlyTimestamps && !TIMESTAMP_REGEX.test(item.comment || "")) {
        return false;
      }

      if (q) {
        const commentMatch = String(item.comment || "")
          .toLowerCase()
          .includes(q);
        const authorMatch = String(item.author || "")
          .toLowerCase()
          .includes(q);
        if (!commentMatch && !authorMatch) return false;
      }

      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "relevance") {
        const scoreDiff = (b.categoryScore || 0) - (a.categoryScore || 0);
        if (scoreDiff !== 0) return scoreDiff;
      }
      if (sortBy === "newest") {
        return (
          new Date(b.publishedAt || 0).getTime() -
          new Date(a.publishedAt || 0).getTime()
        );
      }
      return (b.likeCount || 0) - (a.likeCount || 0);
    });
  }, [comments, selectedCategory, onlyTimestamps, searchQuery, sortBy]);

  const visibleComments = useMemo(
    () => filteredComments.slice(0, visibleLimit),
    [filteredComments, visibleLimit]
  );

  const vibeTotal = useMemo(() => {
    return (
      (resolvedCounts.funny || 0) +
      (resolvedCounts.informative || 0) +
      (resolvedCounts.question || 0) +
      (resolvedCounts.appreciation || 0) +
      (resolvedCounts.critique || 0)
    );
  }, [resolvedCounts]);

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-violet-950/70 text-slate-100">
      <div className="pointer-events-none absolute -left-24 top-0 h-96 w-96 rounded-full bg-violet-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 bottom-0 h-96 w-96 rounded-full bg-amber-500/10 blur-3xl" />

      <div className="relative z-10 w-full px-4 py-8 sm:px-8 lg:px-12">
        <PageHeader
          title="Comment Explorer"
          subtitle="Discover funny, informative, helpful, and trending viewer comments."
          activeTab="comments"
          videoId={videoId}
          videoUrl={videoUrl}
          channelName={channelName}
          statLabel={
            videoId
              ? totalCommentCount > 0
                ? `${comments.length.toLocaleString()} / ${totalCommentCount.toLocaleString()} Comments`
                : `${comments.length.toLocaleString()} Comments Loaded`
              : "No Active Video"
          }
          onRemoveLink={handleRemoveLink}
        />

        {!videoId ? (
          <EmptyLinkState
            title="No Video Link Active"
            description="Your video link was removed or none has been scanned yet. Head back to paste a YouTube link."
          />
        ) : (
          <div className="space-y-6">
            {/* Vibe Breakdown Bar */}
            {!loading && vibeTotal > 0 && (
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-md">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Comment Vibe Breakdown
                  </span>
                  <span className="text-xs text-slate-400">
                    Categorized across {comments.length} comments
                  </span>
                </div>
                <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                  {CATEGORIES.filter((c) => c.key !== "all").map((cat) => {
                    const count = resolvedCounts[cat.key] || 0;
                    if (!count) return null;
                    const pct = (count / vibeTotal) * 100;
                    return (
                      <div
                        key={cat.key}
                        style={{ width: `${pct}%` }}
                        className={`${cat.barClass} transition-all`}
                        title={`${cat.label}: ${count}`}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            {/* Category Filter Pills */}
            <div className="flex flex-wrap items-center gap-2">
              {CATEGORIES.map((cat) => {
                const isActive = selectedCategory === cat.key;
                const count = resolvedCounts[cat.key] ?? 0;

                return (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(cat.key);
                      setVisibleLimit(PAGE_SIZE);
                    }}
                    className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                      isActive
                        ? `${cat.activeClass} border-transparent`
                        : "border-white/10 bg-white/[0.04] text-slate-300 hover:border-white/25 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <span>{cat.label}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        isActive
                          ? "bg-black/20 text-current"
                          : "bg-white/10 text-slate-300"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Search, Sort & Timestamp Toggle */}
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative flex-1">
                <svg
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
                <input
                  type="text"
                  placeholder="Search comments or authors..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setVisibleLimit(PAGE_SIZE);
                  }}
                  className="w-full rounded-xl border border-white/15 bg-white/5 py-2.5 pl-10 pr-14 text-sm text-white placeholder-slate-400 backdrop-blur-md transition focus:border-violet-400/60 focus:bg-white/10 focus:outline-none focus:ring-2 focus:ring-violet-400/20"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-white"
                  >
                    Clear
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setOnlyTimestamps((prev) => !prev);
                    setVisibleLimit(PAGE_SIZE);
                  }}
                  className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                    onlyTimestamps
                      ? "border-blue-400/50 bg-blue-500/20 text-blue-200"
                      : "border-white/15 bg-white/5 text-slate-300 hover:bg-white/10"
                  }`}
                >
                  With Timestamps Only
                </button>

                <select
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value);
                    setVisibleLimit(PAGE_SIZE);
                  }}
                  aria-label="Sort comments"
                  className="rounded-xl border border-white/15 bg-slate-900/90 px-3.5 py-2 text-xs font-semibold text-slate-200 focus:border-violet-400/60 focus:outline-none"
                >
                  <option value="likes">Sort: Most Liked</option>
                  <option value="relevance">Sort: Best Category Match</option>
                  <option value="newest">Sort: Newest</option>
                </select>

                {!loading && comments.length > 0 && (
                  <span className="text-xs font-medium text-slate-400">
                    Showing{" "}
                    <strong className="text-slate-200">
                      {filteredComments.length}
                    </strong>{" "}
                    of <strong className="text-slate-200">{comments.length}</strong>
                  </span>
                )}
              </div>
            </div>

            {error && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
                <span>{error}</span>
                <button
                  type="button"
                  onClick={() => setRetryCount((c) => c + 1)}
                  className="rounded-lg bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-rose-100 transition hover:bg-rose-500/30"
                >
                  Retry
                </button>
              </div>
            )}

            {loading ? (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-32 animate-pulse rounded-2xl border border-white/10 bg-white/[0.04]"
                  />
                ))}
              </div>
            ) : filteredComments.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-10 text-center text-slate-400">
                {comments.length === 0
                  ? "No comments could be loaded for this video."
                  : "No comments match the selected category and filters."}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  {visibleComments.map((item, idx) => {
                    const categoryMeta =
                      CATEGORY_MAP[item.category] || CATEGORY_MAP.all;
                    const authorName = item.author || "Viewer";
                    const commentKey = item.id || `${authorName}-${idx}`;
                    const showAvatar =
                      item.profileImage && !failedAvatars[commentKey];

                    return (
                      <Motion.div
                        key={commentKey}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: 0.2,
                          delay: Math.min((idx % PAGE_SIZE) * 0.015, 0.22),
                        }}
                        className="group flex flex-col justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4 shadow-lg backdrop-blur-md transition hover:border-violet-400/35 hover:bg-white/[0.07]"
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex min-w-0 items-center gap-3">
                              {showAvatar ? (
                                <img
                                  src={item.profileImage}
                                  alt={authorName}
                                  onError={() =>
                                    setFailedAvatars((prev) => ({
                                      ...prev,
                                      [commentKey]: true,
                                    }))
                                  }
                                  className="h-9 w-9 shrink-0 rounded-full border border-white/15 object-cover"
                                />
                              ) : (
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/10 text-xs font-bold uppercase text-white">
                                  {authorName.slice(0, 1)}
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <p className="truncate text-sm font-semibold text-white">
                                    {authorName}
                                  </p>
                                  {item.isReply && (
                                    <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-slate-300">
                                      Reply
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-slate-400">
                                  {formatDate(item.publishedAt)}
                                </p>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-2">
                              {item.category && item.category !== "general" && (
                                <span
                                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${categoryMeta.badgeClass}`}
                                >
                                  {categoryMeta.label}
                                </span>
                              )}
                              <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-xs font-semibold text-slate-200">
                                <svg
                                  className="h-3.5 w-3.5 text-rose-400"
                                  fill="currentColor"
                                  viewBox="0 0 24 24"
                                >
                                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                                </svg>
                                {item.likeCount ?? 0}
                              </span>
                            </div>
                          </div>

                          <p className="whitespace-pre-line break-words text-sm leading-relaxed text-slate-200">
                            {item.comment}
                          </p>
                        </div>

                        <div className="flex items-center justify-end">
                          <button
                            type="button"
                            onClick={() => handleCopyComment(item, idx)}
                            className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-medium text-slate-300 opacity-80 transition hover:bg-white/10 hover:text-white sm:opacity-0 sm:group-hover:opacity-100"
                          >
                            {copiedIdx === idx ? "Copied" : "Copy"}
                          </button>
                        </div>
                      </Motion.div>
                    );
                  })}
                </div>

                {visibleLimit < filteredComments.length && (
                  <div className="flex justify-center pt-2">
                    <button
                      type="button"
                      onClick={() => setVisibleLimit((prev) => prev + PAGE_SIZE)}
                      className="rounded-xl border border-white/15 bg-white/5 px-6 py-2.5 text-sm font-semibold text-white backdrop-blur-md transition hover:border-white/30 hover:bg-white/10"
                    >
                      Load More (
                      {(filteredComments.length - visibleLimit).toLocaleString()}{" "}
                      remaining)
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default Comments;
