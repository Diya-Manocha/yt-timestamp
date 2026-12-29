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

const RANK_BADGE_STYLES = [
  "bg-amber-500/20 text-amber-300 border-amber-400/40",
  "bg-emerald-500/20 text-emerald-300 border-emerald-400/40",
  "bg-sky-500/20 text-sky-300 border-sky-400/40",
];

const Keywords = () => {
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

  const [keywords, setKeywords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (!videoId) return;

    let cancelled = false;
    setLoading(true);
    setError("");

    fetchScanResults(videoId, { forceRefresh: retryCount > 0 })
      .then((data) => {
        if (cancelled) return;
        setKeywords(data.keywords || []);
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
        console.error("Error fetching keywords:", err);
        setError("Could not load keywords. Make sure the backend is running.");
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
    setKeywords([]);
    setSearchQuery("");
    setError("");
  };

  const filteredKeywords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return keywords;
    return keywords.filter((item) =>
      String(item.word || "")
        .toLowerCase()
        .includes(q)
    );
  }, [keywords, searchQuery]);

  const maxFreq = useMemo(
    () => keywords.reduce((max, item) => Math.max(max, item.freq || 0), 1),
    [keywords]
  );

  const totalMentions = useMemo(
    () => keywords.reduce((sum, item) => sum + (item.freq || 0), 0),
    [keywords]
  );

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950/60 text-slate-100">
      {/* Ambient background glow */}
      <div className="pointer-events-none absolute -left-24 top-0 h-96 w-96 rounded-full bg-emerald-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 bottom-0 h-96 w-96 rounded-full bg-cyan-500/10 blur-3xl" />

      <div className="relative z-10 w-full px-4 py-8 sm:px-8 lg:px-12">
        <PageHeader
          title="Extracted Keywords"
          subtitle="Most frequently discussed topics and terms in the video comments."
          activeTab="keywords"
          videoId={videoId}
          videoUrl={videoUrl}
          channelName={channelName}
          statLabel={
            videoId ? `${keywords.length} Top Keywords` : "No Active Video"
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
            {/* Search + Summary Bar */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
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
                  placeholder="Filter keywords..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-white/5 py-2.5 pl-10 pr-10 text-sm text-white placeholder-slate-400 backdrop-blur-md transition focus:border-emerald-400/60 focus:bg-white/10 focus:outline-none focus:ring-2 focus:ring-emerald-400/20"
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

              {!loading && keywords.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                  <span className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5">
                    Top:{" "}
                    <strong className="text-emerald-300">
                      {keywords[0].word}
                    </strong>
                  </span>
                  <span className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5">
                    Total mentions:{" "}
                    <strong className="text-white">{totalMentions}</strong>
                  </span>
                </div>
              )}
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
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {Array.from({ length: 9 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-28 animate-pulse rounded-2xl border border-white/10 bg-white/[0.04] p-4"
                  />
                ))}
              </div>
            ) : filteredKeywords.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-10 text-center text-slate-400">
                {keywords.length === 0
                  ? "No keywords could be extracted from this video's comments."
                  : `No keywords match "${searchQuery}".`}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {filteredKeywords.map((item, idx) => {
                  const globalRank = keywords.indexOf(item);
                  const rank = globalRank >= 0 ? globalRank : idx;
                  const rankStyle =
                    RANK_BADGE_STYLES[rank] ||
                    "bg-white/10 text-slate-300 border-white/15";
                  const barPercent = Math.max(
                    8,
                    Math.round(((item.freq || 0) / maxFreq) * 100)
                  );

                  return (
                    <Motion.div
                      key={`${item.word}-${rank}`}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25, delay: Math.min(idx * 0.03, 0.35) }}
                      className="group rounded-2xl border border-white/10 bg-white/[0.04] p-4 shadow-lg backdrop-blur-md transition hover:border-emerald-400/35 hover:bg-white/[0.07]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={`inline-flex h-7 min-w-[2rem] items-center justify-center rounded-lg border px-2 text-xs font-bold ${rankStyle}`}
                          >
                            #{rank + 1}
                          </span>
                          <h3 className="truncate text-lg font-semibold capitalize text-white">
                            {item.word}
                          </h3>
                        </div>
                        <span className="shrink-0 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/30">
                          {item.freq} {item.freq === 1 ? "mention" : "mentions"}
                        </span>
                      </div>

                      <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-white/10">
                        <Motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${barPercent}%` }}
                          transition={{ duration: 0.5, delay: Math.min(idx * 0.03, 0.35) }}
                          className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400"
                        />
                      </div>
                    </Motion.div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default Keywords;
