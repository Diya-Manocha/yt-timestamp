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
  timestampToSeconds,
} from "../utils/videoStorage";

const Timestamps = () => {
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

  const [timestamps, setTimestamps] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedIdx, setCopiedIdx] = useState(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (!videoId) return;

    let cancelled = false;
    setLoading(true);
    setError("");

    fetchScanResults(videoId, { forceRefresh: retryCount > 0 })
      .then((data) => {
        if (cancelled) return;
        setTimestamps(data.timestamps || []);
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
        console.error("Error fetching timestamps:", err);
        setError("Could not load timestamps. Make sure the backend is running.");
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
    setTimestamps([]);
    setSearchQuery("");
    setError("");
  };

  const handleCopyItem = async (item, idx) => {
    try {
      await navigator.clipboard.writeText(`${item.timestamp} - ${item.comment}`);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 1500);
    } catch {
      // Clipboard API unavailable
    }
  };

  const filteredTimestamps = useMemo(() => {
    const queryDigits = searchQuery.replace(/\D/g, "");
    if (!queryDigits) return timestamps;

    return timestamps.filter((item) => {
      const timestampDigits = String(item.timestamp ?? "").replace(/\D/g, "");
      return timestampDigits.includes(queryDigits);
    });
  }, [timestamps, searchQuery]);

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-slate-100">
      {/* Ambient background glow */}
      <div className="pointer-events-none absolute -left-24 top-0 h-96 w-96 rounded-full bg-blue-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 bottom-0 h-96 w-96 rounded-full bg-indigo-500/10 blur-3xl" />

      <div className="relative z-10 w-full px-4 py-8 sm:px-8 lg:px-12">
        <PageHeader
          title="Extracted Timestamps"
          subtitle="Jump straight to moments mentioned by viewers in the comments."
          activeTab="timestamps"
          videoId={videoId}
          videoUrl={videoUrl}
          channelName={channelName}
          statLabel={
            videoId
              ? `${timestamps.length} Timestamps Found`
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
            {/* Search & Match Count */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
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
                  placeholder="Search timestamps (e.g. 3:29 or 329)..."
                  value={searchQuery}
                  onChange={(e) => {
                    const sanitized = e.target.value.replace(/[^\d:]/g, "");
                    setSearchQuery(sanitized);
                  }}
                  className="w-full rounded-xl border border-white/15 bg-white/5 py-2.5 pl-10 pr-12 text-sm text-white placeholder-slate-400 backdrop-blur-md transition focus:border-blue-400/60 focus:bg-white/10 focus:outline-none focus:ring-2 focus:ring-blue-400/20"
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

              {!loading && timestamps.length > 0 && (
                <p className="text-xs font-medium text-slate-400">
                  Showing{" "}
                  <span className="text-slate-200">
                    {filteredTimestamps.length}
                  </span>{" "}
                  of{" "}
                  <span className="text-slate-200">{timestamps.length}</span>{" "}
                  timestamps
                </p>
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
              <div className="space-y-3">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-24 animate-pulse rounded-2xl border border-white/10 bg-white/[0.04]"
                  />
                ))}
              </div>
            ) : filteredTimestamps.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-10 text-center text-slate-400">
                {timestamps.length === 0
                  ? "No timestamps were found in the comments for this video."
                  : `No timestamps match "${searchQuery}".`}
              </div>
            ) : (
              <div className="space-y-3">
                {filteredTimestamps.map((item, idx) => {
                  const seconds = timestampToSeconds(item.timestamp);
                  const jumpUrl = `https://www.youtube.com/watch?v=${videoId}&t=${seconds}s`;

                  return (
                    <Motion.div
                      key={`${item.timestamp}-${idx}`}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.22,
                        delay: Math.min(idx * 0.025, 0.3),
                      }}
                      className="group flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4 shadow-lg backdrop-blur-md transition hover:border-blue-400/35 hover:bg-white/[0.07] sm:flex-row sm:items-start sm:justify-between"
                    >
                      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start">
                        <a
                          href={jumpUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={`Open on YouTube at ${item.timestamp}`}
                          className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-xl border border-blue-400/30 bg-blue-500/20 px-3 py-1.5 font-mono text-sm font-bold text-blue-300 transition hover:border-blue-300/60 hover:bg-blue-500/30 hover:text-white"
                        >
                          <svg
                            className="h-3.5 w-3.5"
                            fill="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path d="M8 5v14l11-7z" />
                          </svg>
                          {item.timestamp}
                        </a>

                        <p className="whitespace-pre-line break-words text-sm leading-relaxed text-slate-200 sm:pt-1">
                          {item.comment}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleCopyItem(item, idx)}
                        className="shrink-0 self-end rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-300 opacity-80 transition hover:bg-white/10 hover:text-white sm:self-start sm:opacity-0 sm:group-hover:opacity-100"
                      >
                        {copiedIdx === idx ? "Copied" : "Copy"}
                      </button>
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

export default Timestamps;
