const STORAGE_KEYS = {
  url: "timelapse_video_url",
  videoId: "timelapse_video_id",
  channelName: "timelapse_channel_name",
};

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000"
).replace(/\/+$/, "");

const scanResultCache = new Map();
const inFlightRequests = new Map();

export function getStoredVideo() {
  try {
    return {
      url: localStorage.getItem(STORAGE_KEYS.url) || "",
      videoId: localStorage.getItem(STORAGE_KEYS.videoId) || "",
      channelName: localStorage.getItem(STORAGE_KEYS.channelName) || "",
    };
  } catch {
    return { url: "", videoId: "", channelName: "" };
  }
}

export function saveStoredVideo({ url = "", videoId = "", channelName = "" }) {
  try {
    if (url) {
      localStorage.setItem(STORAGE_KEYS.url, url);
    } else {
      localStorage.removeItem(STORAGE_KEYS.url);
    }

    if (videoId) {
      localStorage.setItem(STORAGE_KEYS.videoId, videoId);
    } else {
      localStorage.removeItem(STORAGE_KEYS.videoId);
    }

    if (channelName) {
      localStorage.setItem(STORAGE_KEYS.channelName, channelName);
    } else {
      localStorage.removeItem(STORAGE_KEYS.channelName);
    }
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function clearStoredVideo() {
  scanResultCache.clear();
  inFlightRequests.clear();
  try {
    localStorage.removeItem(STORAGE_KEYS.url);
    localStorage.removeItem(STORAGE_KEYS.videoId);
    localStorage.removeItem(STORAGE_KEYS.channelName);
  } catch {
    // Ignore storage errors
  }
}

export async function fetchScanResults(videoId, { forceRefresh = false } = {}) {
  if (!videoId) {
    throw new Error("Video ID is required");
  }

  if (!forceRefresh && scanResultCache.has(videoId)) {
    return scanResultCache.get(videoId);
  }

  if (!forceRefresh && inFlightRequests.has(videoId)) {
    return inFlightRequests.get(videoId);
  }

  const requestPromise = fetch(`${API_BASE_URL}/scan`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ videoId, forceRefresh }),
  })
    .then(async (res) => {
      if (!res.ok) {
        throw new Error(`Server responded with ${res.status}`);
      }
      const data = await res.json();
      scanResultCache.set(videoId, data);
      return data;
    })
    .finally(() => {
      inFlightRequests.delete(videoId);
    });

  inFlightRequests.set(videoId, requestPromise);
  return requestPromise;
}

export function getYouTubeUrl(url, videoId) {
  if (url && url.trim()) return url.trim();
  if (videoId) return `https://www.youtube.com/watch?v=${videoId}`;
  return "";
}

export function timestampToSeconds(timestampStr) {
  const parts = String(timestampStr || "")
    .trim()
    .split(":")
    .map((part) => Number.parseInt(part, 10));

  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}
