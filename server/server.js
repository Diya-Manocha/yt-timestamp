const fs = require("fs");
const path = require("path");
const express = require("express");
const cors = require("cors");
const bodyParser = require("body-parser");
const axios = require("axios");

const envPath = path.join(__dirname, ".env");
if (fs.existsSync(envPath) && typeof process.loadEnvFile === "function") {
  process.loadEnvFile(envPath);
}

const app = express();
const PORT = Number(process.env.PORT || 5000);

app.use(cors());
app.use(bodyParser.json());
console.log("Server file loaded");

const API_KEY = process.env.YOUTUBE_API_KEY;
if (!API_KEY) {
  console.warn("Warning: YOUTUBE_API_KEY is not set. Add it to server/.env.");
}
const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_COMMENT_PAGES = Number(process.env.MAX_COMMENT_PAGES || 200);
const REPLY_CONCURRENCY = 5;
const scanCache = new Map();
const inFlightScans = new Map();

const CATEGORY_RULES = {
  funny: {
    emojis: ["😂", "🤣", "💀", "😭", "🤡", "😹", "🗿"],
    phrases: [
      "nobody:",
      "no one:",
      "me at",
      "me when",
      "bro ",
      "bro really",
      "blud",
      "lmao",
      "lmfao",
      "rofl",
      "haha",
      "hahaha",
      "plot twist",
      "i'm dead",
      "im dead",
      "crying",
      "comedy",
      "funniest",
      "hilarious",
      "pov:",
      "got me",
      "had me",
      "nahh",
      "aint no way",
      "ain't no way",
    ],
  },
  informative: {
    emojis: ["💡", "📌", "📝", "📚", "🧠", "✅", "ℹ️"],
    phrases: [
      "fun fact",
      "pro tip",
      "tip:",
      "note:",
      "note that",
      "fyi",
      "for anyone wondering",
      "for those wondering",
      "here's why",
      "here is why",
      "because",
      "actually",
      "correction",
      "remember to",
      "make sure",
      "step 1",
      "step 2",
      "reason is",
      "works by",
      "summary",
      "tl;dr",
      "tldr",
      "context:",
      "explanation",
      "tutorial",
      "resource",
      "source:",
      "http://",
      "https://",
    ],
  },
  question: {
    emojis: ["❓", "🤔", "❔"],
    phrases: [
      "anyone know",
      "does anyone",
      "what is",
      "what's the",
      "whats the",
      "how do",
      "how to",
      "how did",
      "why does",
      "why did",
      "where can",
      "where do",
      "song name",
      "name of the",
      "which one",
      "can someone",
      "could someone",
      "help me",
    ],
  },
  appreciation: {
    emojis: ["❤️", "❤", "🙏", "🔥", "👏", "💯", "🙌", "😍", "🌟"],
    phrases: [
      "thank you",
      "thanks",
      "appreciate",
      "underrated",
      "saved my",
      "lifesaver",
      "life saver",
      "masterpiece",
      "love this",
      "helped me",
      "legend",
      "goat",
      "amazing",
      "awesome",
      "brilliant",
      "subscribed",
      "best video",
      "best explanation",
    ],
  },
  critique: {
    emojis: ["👎", "⚠️", "🤦"],
    phrases: [
      "wrong",
      "incorrect",
      "misleading",
      "outdated",
      "doesn't work",
      "doesnt work",
      "didn't work",
      "didnt work",
      "too fast",
      "hard to hear",
      "audio is",
      "mic ",
      "missing",
      "forgot to",
      "should have",
      "clickbait",
      "skip to",
      "waste of time",
    ],
  },
};

function scoreCategory(text, lowerText, likeCount, rules, category) {
  let score = 0;

  for (const emoji of rules.emojis) {
    if (text.includes(emoji)) {
      score += 2.5;
    }
  }

  for (const phrase of rules.phrases) {
    if (lowerText.includes(phrase)) {
      score += 2;
    }
  }

  if (category === "question" && text.includes("?")) {
    score += 2.5;
  }

  if (category === "informative") {
    if (text.length >= 160) score += 2;
    else if (text.length >= 90) score += 1;
    if (/\b\d+[.)]\s+\w+/.test(text)) score += 2;
    if (/\b(?:\d{1,2}:)?\d{1,2}:\d{2}\b/.test(text) && text.length > 40) {
      score += 1.5;
    }
  }

  if (category === "funny") {
    if (likeCount >= 50 && text.length <= 160 && score > 0) score += 1.5;
    if (/lol|lmao|haha/i.test(lowerText)) score += 1;
  }

  return score;
}

function classifyComment(commentObj) {
  const text = String(commentObj.comment || "");
  const lowerText = text.toLowerCase();
  const likeCount = Number(commentObj.likeCount || 0);

  const scores = {};
  const tags = [];

  for (const [category, rules] of Object.entries(CATEGORY_RULES)) {
    const score = scoreCategory(text, lowerText, likeCount, rules, category);
    scores[category] = score;
    if (score >= 2) {
      tags.push(category);
    }
  }

  let bestCategory = "general";
  let bestScore = 0;

  for (const [category, score] of Object.entries(scores)) {
    if (score > bestScore) {
      bestScore = score;
      bestCategory = category;
    }
  }

  if (bestScore < 2) {
    bestCategory = "general";
  }

  return {
    ...commentObj,
    category: bestCategory,
    tags: tags.length > 0 ? tags : ["general"],
    categoryScore: Number(bestScore.toFixed(1)),
  };
}

function buildCategoryCounts(classifiedComments) {
  const counts = {
    all: classifiedComments.length,
    funny: 0,
    informative: 0,
    question: 0,
    appreciation: 0,
    critique: 0,
    general: 0,
  };

  for (const item of classifiedComments) {
    const tags = Array.isArray(item.tags) ? item.tags : [item.category];
    let countedSpecific = false;
    for (const tag of tags) {
      if (tag !== "general" && Object.hasOwn(counts, tag)) {
        counts[tag] += 1;
        countedSpecific = true;
      }
    }
    if (!countedSpecific) {
      counts.general += 1;
    }
  }

  return counts;
}

function mapCommentSnippet(id, snippet, isReply = false) {
  return {
    id,
    author: snippet.authorDisplayName,
    comment: snippet.textDisplay,
    profileImage: snippet.authorProfileImageUrl,
    likeCount: snippet.likeCount || 0,
    publishedAt: snippet.publishedAt,
    isReply,
  };
}

async function fetchRemainingReplies(parentId, apiKey) {
  const url = "https://www.googleapis.com/youtube/v3/comments";
  const replies = [];
  let nextPageToken = "";

  try {
    do {
      const params = {
        part: "snippet",
        parentId,
        maxResults: 100,
        textFormat: "plainText",
        key: apiKey,
        ...(nextPageToken ? { pageToken: nextPageToken } : {}),
      };

      const response = await axios.get(url, { params });
      for (const item of response.data.items || []) {
        replies.push(mapCommentSnippet(item.id, item.snippet, true));
      }
      nextPageToken = response.data.nextPageToken || null;
    } while (nextPageToken);
  } catch (error) {
    console.warn(
      `Error fetching replies for thread ${parentId}:`,
      error.response?.data?.error?.message || error.message
    );
  }

  return replies;
}

async function fetchComments(videoId, apiKey) {
  const url = "https://www.googleapis.com/youtube/v3/commentThreads";
  const uniqueCommentsMap = new Map();
  const threadsWithMoreReplies = [];
  let nextPageToken = "";
  let pageCount = 0;

  try {
    do {
      const params = {
        part: "snippet,replies",
        videoId: videoId,
        maxResults: 100,
        order: "time",
        key: apiKey,
        textFormat: "plainText",
        ...(nextPageToken ? { pageToken: nextPageToken } : {}),
      };

      const response = await axios.get(url, { params });

      for (const item of response.data.items || []) {
        const topLevel = item.snippet?.topLevelComment;
        if (topLevel?.snippet) {
          uniqueCommentsMap.set(
            topLevel.id || item.id,
            mapCommentSnippet(topLevel.id || item.id, topLevel.snippet, false)
          );
        }

        const inlineReplies = item.replies?.comments || [];
        for (const reply of inlineReplies) {
          if (reply?.snippet) {
            uniqueCommentsMap.set(
              reply.id,
              mapCommentSnippet(reply.id, reply.snippet, true)
            );
          }
        }

        const totalReplyCount = item.snippet?.totalReplyCount || 0;
        if (totalReplyCount > inlineReplies.length && item.id) {
          threadsWithMoreReplies.push(item.id);
        }
      }

      nextPageToken = response.data.nextPageToken || null;
      pageCount++;

      if (pageCount >= MAX_COMMENT_PAGES) {
        console.warn(`Reached safety page limit (${MAX_COMMENT_PAGES} pages)`);
        break;
      }
    } while (nextPageToken);
  } catch (error) {
    console.error(
      "Error fetching comment threads:",
      error.response?.data?.error?.message || error.message
    );
  }

  for (let i = 0; i < threadsWithMoreReplies.length; i += REPLY_CONCURRENCY) {
    const batch = threadsWithMoreReplies.slice(i, i + REPLY_CONCURRENCY);
    const batchResults = await Promise.all(
      batch.map((threadId) => fetchRemainingReplies(threadId, apiKey))
    );
    for (const replies of batchResults) {
      for (const reply of replies) {
        uniqueCommentsMap.set(reply.id, reply);
      }
    }
  }

  console.log(
    `Fetched ${uniqueCommentsMap.size} comments across ${pageCount} thread pages (+${threadsWithMoreReplies.length} expanded reply threads)`
  );
  return Array.from(uniqueCommentsMap.values());
}

async function fetchVideosDetails(videoId, apiKey) {
  const url = "https://www.googleapis.com/youtube/v3/videos";
  const params = {
    part: "snippet,statistics",
    id: videoId,
    key: apiKey,
  };

  const response = await axios.get(url, { params });
  const video = response.data.items?.[0];

  if (video) {
    return {
      channelName: video.snippet.channelTitle,
      totalCommentCount: Number(video.statistics?.commentCount || 0),
    };
  }
  return {
    channelName: "Unknown Channel",
    totalCommentCount: 0,
  };
}

function extractTimestamps(comments) {
  const timestampPattern = /\b(?:\d{1,2}:)?\d{1,2}:\d{2}\b/g;
  const allTimestamp = [];
  const seen = new Set();

  for (const comment of comments) {
    const matches = comment.comment.match(timestampPattern);
    if (matches) {
      matches.forEach((match) => {
        const key = `${match}-${comment.comment}`;
        if (!seen.has(key)) {
          seen.add(key);
          allTimestamp.push({
            timestamp: match,
            comment: comment.comment,
          });
        }
      });
    }
  }
  return allTimestamp;
}

function extractTopKeywords(comments, topN = 20) {
  const stopWords = new Set([
    "the",
    "is",
    "in",
    "at",
    "which",
    "on",
    "and",
    "a",
    "to",
    "for",
    "of",
    "with",
    "i",
    "it",
    "this",
    "that",
    "was",
    "but",
    "are",
    "not",
    "be",
    "have",
    "you",
    "they",
    "from",
    "or",
    "as",
    "an",
    "my",
    "so",
    "me",
    "we",
    "your",
    "just",
    "if",
  ]);

  const wordFrequency = {};

  comments.forEach((comment) => {
    const words = comment.comment
      .toLowerCase()
      .replace(/[^a-z0-9\s]/gi, "")
      .split(/\s+/);

    words.forEach((word) => {
      if (word && !stopWords.has(word)) {
        wordFrequency[word] = (wordFrequency[word] || 0) + 1;
      }
    });
  });

  const sorted = Object.entries(wordFrequency).sort((a, b) => b[1] - a[1]);
  return sorted.slice(0, topN).map(([word, freq]) => ({ word, freq }));
}

app.post("/scan", async (req, res) => {
  console.log("/scan endpoint hit");
  const { videoId, forceRefresh } = req.body;

  if (!videoId) {
    return res.status(400).json({ error: "VideoId is required" });
  }

  if (!API_KEY) {
    return res.status(500).json({
      error: "Server is missing YOUTUBE_API_KEY in server/.env",
    });
  }

  console.log("Received video ID:", videoId);

  const cached = scanCache.get(videoId);
  if (!forceRefresh && cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) {
    console.log("Serving cached scan results for:", videoId);
    return res.json(cached.payload);
  }

  try {
    let scanPromise = !forceRefresh ? inFlightScans.get(videoId) : null;

    if (!scanPromise) {
      scanPromise = (async () => {
        const [rawComments, videoDetails] = await Promise.all([
          fetchComments(videoId, API_KEY),
          fetchVideosDetails(videoId, API_KEY),
        ]);

        console.log("Fetched comments count:", rawComments.length);

        const comments = rawComments.map(classifyComment);
        const categoryCounts = buildCategoryCounts(comments);

        const timestamps = extractTimestamps(comments);
        console.log("Extracted timestamps:", timestamps.length);

        const keywords = extractTopKeywords(comments);
        console.log("keywords", keywords.length);

        const { channelName, totalCommentCount } = videoDetails;
        console.log("channelName", channelName);

        const payload = {
          timestamps,
          comments,
          keywords,
          channelName,
          totalCommentCount,
          categoryCounts,
        };

        scanCache.set(videoId, { payload, cachedAt: Date.now() });
        return payload;
      })();

      inFlightScans.set(videoId, scanPromise);
      scanPromise.finally(() => {
        if (inFlightScans.get(videoId) === scanPromise) {
          inFlightScans.delete(videoId);
        }
      });
    }

    const payload = await scanPromise;
    res.json(payload);
  } catch (error) {
    console.error("Error fetching comments or timestamps:", error.message);

    if (!res.headersSent) {
      res.status(500).json({ error: "Failed to fetch comments or timestamps" });
    }
  }
});

app.get("/", (req, res) => {
  res.json({ status: "ok", message: "YT Timestamp backend is running" });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server running at port ${PORT}`);
  });
}

module.exports = app;
