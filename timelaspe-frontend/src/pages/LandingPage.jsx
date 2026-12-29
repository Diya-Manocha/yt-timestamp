import { useState } from "react";
import bgVideo from "../assets/video-bg.mp4";
import { AnimatePresence, motion as Motion } from "framer-motion";
import { useLocation, useNavigate } from "react-router-dom";
import {
  clearStoredVideo,
  fetchScanResults,
  getStoredVideo,
  getYouTubeUrl,
  saveStoredVideo,
} from "../utils/videoStorage";

const FEATURE_CARDS = [
  {
    title: "Timestamp Finder",
    description: "Pull every viewer-shared moment and jump straight to YouTube.",
    accent: "from-blue-500/20 to-indigo-500/10 border-blue-400/20 text-blue-300",
  },
  {
    title: "Keyword Insights",
    description: "Spot the most discussed topics and recurring words in comments.",
    accent:
      "from-emerald-500/20 to-teal-500/10 border-emerald-400/20 text-emerald-300",
  },
  {
    title: "Funny & Informative",
    description: "Filter jokes, explanations, questions, and top viewer feedback.",
    accent: "from-violet-500/20 to-fuchsia-500/10 border-violet-400/20 text-violet-300",
  },
];

const LandingPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const stored = getStoredVideo();

  const [url, setUrl] = useState(
    () => location.state?.url ?? stored.url ?? ""
  );
  const [channelName, setChannelName] = useState(
    () => location.state?.channelName ?? stored.channelName ?? ""
  );
  const [videoId, setVideoId] = useState(
    () => location.state?.videoId ?? stored.videoId ?? ""
  );
  const [showModel, setShowModel] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState("");

  const extractVideoId = (rawUrl) => {
    try {
      const ytUrl = new URL(rawUrl.trim());
      if (ytUrl.hostname.includes("youtube.com")) {
        return ytUrl.searchParams.get("v");
      } else if (ytUrl.hostname === "youtu.be") {
        return ytUrl.pathname.slice(1);
      }
      return null;
    } catch {
      return null;
    }
  };

  const handleUrlChange = (nextUrl) => {
    setUrl(nextUrl);
    setError("");
    if (!nextUrl.trim()) {
      clearStoredVideo();
      setVideoId("");
      setChannelName("");
    } else {
      saveStoredVideo({ url: nextUrl, videoId, channelName });
    }
  };

  const handleRemoveLink = () => {
    clearStoredVideo();
    setUrl("");
    setVideoId("");
    setChannelName("");
    setShowModel(false);
    setError("");
  };

  const handleScan = async () => {
    if (scanning) return;
    const extractedId = extractVideoId(url);

    if (!extractedId) {
      setError("Please enter a valid YouTube video URL.");
      return;
    }

    setScanning(true);
    setError("");

    try {
      setVideoId(extractedId);
      const data = await fetchScanResults(extractedId);
      const resolvedChannel = data.channelName || "";
      setChannelName(resolvedChannel);
      saveStoredVideo({
        url: url.trim(),
        videoId: extractedId,
        channelName: resolvedChannel,
      });
      setShowModel(true);
    } catch (err) {
      console.error("Error fetching scan results", err);
      setError("Failed to scan video. Ensure the backend server is running.");
    } finally {
      setScanning(false);
    }
  };

  const activeUrl = getYouTubeUrl(url, videoId);
  const navState = { videoId, url: activeUrl, channelName };
  const title = "YOUTUBE TIMESTAMP COMMUNITY";

  const container = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.035 },
    },
  };

  const letter = {
    hidden: { opacity: 0, y: 18 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.35 } },
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-950 text-white">
      {/* Background Video */}
      <video
        autoPlay
        loop
        muted
        playsInline
        className="absolute inset-0 z-0 h-full w-full object-cover"
      >
        <source src={bgVideo} type="video/mp4" />
      </video>

      {/* Atmospheric Gradient Scrim & Glows */}
      <div className="absolute inset-0 z-10 bg-gradient-to-b from-slate-950/75 via-slate-950/60 to-slate-950/90" />
      <div className="pointer-events-none absolute -left-24 top-1/4 z-10 h-96 w-96 rounded-full bg-blue-600/20 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 bottom-1/4 z-10 h-96 w-96 rounded-full bg-emerald-500/15 blur-3xl" />

      {/* Main Content */}
      <div className="relative z-20 mx-auto flex min-h-screen max-w-5xl flex-col items-center justify-center px-4 py-12 sm:px-6">
        <Motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-slate-200 backdrop-blur-md"
        >
          <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
          YouTube Comment Intelligence
        </Motion.div>

        <Motion.h1
          className="mb-4 flex max-w-4xl flex-wrap justify-center gap-x-3 gap-y-1 text-center text-3xl font-extrabold tracking-tight sm:gap-x-4 sm:text-5xl md:text-6xl"
          variants={container}
          initial="hidden"
          animate="visible"
        >
          {title.split(" ").map((word, wordIndex) => (
            <span key={wordIndex} className="inline-flex whitespace-nowrap">
              {word.split("").map((char, charIndex) => (
                <Motion.span
                  key={`${wordIndex}-${charIndex}`}
                  variants={letter}
                  className="bg-gradient-to-b from-white via-slate-100 to-slate-300 bg-clip-text text-transparent drop-shadow"
                >
                  {char}
                </Motion.span>
              ))}
            </span>
          ))}
        </Motion.h1>

        <Motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.2 }}
          className="mb-8 max-w-2xl text-center text-sm text-slate-300 sm:text-base"
        >
          Paste any YouTube video link to uncover viewer-submitted timestamps
          and top discussion keywords in seconds.
        </Motion.p>

        {/* Glass Search Bar */}
        <Motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.3 }}
          className="w-full max-w-2xl"
        >
          <div className="flex flex-col gap-2 rounded-2xl border border-white/15 bg-white/[0.08] p-2 shadow-2xl backdrop-blur-xl transition focus-within:border-blue-400/60 focus-within:ring-2 focus-within:ring-blue-400/20 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-3 pl-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-500/20 text-red-400 ring-1 ring-red-500/30">
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                </svg>
              </div>
              <input
                type="text"
                placeholder="Paste Your YouTube Video Link Here..."
                value={url}
                onChange={(e) => handleUrlChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleScan();
                }}
                className="min-w-0 flex-1 bg-transparent py-2.5 text-sm text-white placeholder-slate-400 focus:outline-none sm:text-base"
              />
              {url && (
                <button
                  type="button"
                  onClick={handleRemoveLink}
                  title="Remove Link"
                  className="shrink-0 rounded-xl border border-rose-400/30 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/25"
                >
                  Remove
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleScan}
              disabled={scanning}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-600/30 transition hover:from-blue-500 hover:to-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {scanning ? (
                <>
                  <svg
                    className="h-4 w-4 animate-spin"
                    viewBox="0 0 24 24"
                    fill="none"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                    />
                  </svg>
                  Scanning...
                </>
              ) : (
                <>
                  Find Stamps
                  <svg
                    className="h-4 w-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M13 7l5 5m0 0l-5 5m5-5H6"
                    />
                  </svg>
                </>
              )}
            </button>
          </div>
        </Motion.div>

        {error && (
          <Motion.p
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-3 rounded-xl border border-rose-500/40 bg-rose-950/70 px-4 py-2 text-sm font-medium text-rose-200 backdrop-blur-md"
          >
            {error}
          </Motion.p>
        )}

        {/* Active Saved Video Bar */}
        {videoId && !showModel && (
          <Motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-5 flex w-full max-w-2xl flex-col gap-3 rounded-2xl border border-white/15 bg-white/[0.06] p-4 shadow-xl backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Active Video
              </p>
              <p className="truncate text-sm font-semibold text-white">
                {channelName || activeUrl || videoId}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => navigate("/timestamps", { state: navState })}
                className="rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-md shadow-blue-600/25 transition hover:bg-blue-500"
              >
                View Timestamps
              </button>
              <button
                type="button"
                onClick={() => navigate("/keywords", { state: navState })}
                className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-md shadow-emerald-600/25 transition hover:bg-emerald-500"
              >
                View Keywords
              </button>
              <button
                type="button"
                onClick={() => navigate("/comments", { state: navState })}
                className="rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white shadow-md shadow-violet-600/25 transition hover:bg-violet-500"
              >
                View Comments
              </button>
              <button
                type="button"
                onClick={handleRemoveLink}
                className="rounded-xl border border-rose-400/35 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/25"
              >
                Remove Link
              </button>
            </div>
          </Motion.div>
        )}

        {/* Feature Highlights */}
        <Motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.4 }}
          className="mt-10 grid w-full max-w-3xl grid-cols-1 gap-3.5 sm:grid-cols-3"
        >
          {FEATURE_CARDS.map((feature) => (
            <div
              key={feature.title}
              className={`rounded-2xl border bg-gradient-to-br p-4 backdrop-blur-md ${feature.accent}`}
            >
              <h3 className="text-sm font-bold text-white">{feature.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                {feature.description}
              </p>
            </div>
          ))}
        </Motion.div>

        {/* Glassmorphic Result Modal */}
        <AnimatePresence>
          {showModel && (
            <Motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
            >
              <Motion.div
                initial={{ opacity: 0, scale: 0.94, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.94, y: 10 }}
                transition={{ duration: 0.2 }}
                className="relative w-full max-w-md rounded-3xl border border-white/15 bg-slate-900/95 p-6 text-center shadow-2xl backdrop-blur-2xl"
              >
                <button
                  type="button"
                  onClick={() => setShowModel(false)}
                  aria-label="Close modal"
                  className="absolute right-4 top-4 rounded-xl border border-white/10 bg-white/5 p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
                >
                  <svg
                    className="h-4 w-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>

                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-500/30">
                  <svg
                    className="h-6 w-6"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                </div>

                <p className="text-xs font-semibold uppercase tracking-widest text-emerald-400">
                  Channel Found
                </p>
                <h2 className="mt-1 text-2xl font-bold text-white">
                  {channelName || "YouTube Video"}
                </h2>
                {activeUrl && (
                  <p className="mt-1 truncate text-xs text-slate-400">
                    {activeUrl}
                  </p>
                )}

                <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <button
                    type="button"
                    className="rounded-xl bg-blue-600 px-3 py-3 text-xs font-semibold text-white shadow-lg shadow-blue-600/25 transition hover:bg-blue-500 sm:text-sm"
                    onClick={() => navigate("/timestamps", { state: navState })}
                  >
                    Timestamps
                  </button>
                  <button
                    type="button"
                    className="rounded-xl bg-emerald-600 px-3 py-3 text-xs font-semibold text-white shadow-lg shadow-emerald-600/25 transition hover:bg-emerald-500 sm:text-sm"
                    onClick={() => navigate("/keywords", { state: navState })}
                  >
                    Keywords
                  </button>
                  <button
                    type="button"
                    className="rounded-xl bg-violet-600 px-3 py-3 text-xs font-semibold text-white shadow-lg shadow-violet-600/25 transition hover:bg-violet-500 sm:text-sm"
                    onClick={() => navigate("/comments", { state: navState })}
                  >
                    Comments
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleRemoveLink}
                  className="mt-4 text-xs font-medium text-rose-300 transition hover:text-rose-200 hover:underline"
                >
                  Remove this link
                </button>
              </Motion.div>
            </Motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default LandingPage;
