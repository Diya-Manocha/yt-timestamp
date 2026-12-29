# YT Timestamp Community

Extract timestamps, top keywords, and categorized comments (Funny, Informative, Questions, Appreciation, and Critique) from any YouTube video.

## Project Structure

- `timelaspe-frontend/` — React + Vite + Tailwind CSS frontend
- `server/` — Express backend calling the YouTube Data API v3

## Local Setup

1. **Backend (`server/`)**
   - Copy `server/.env.example` to `server/.env` and set `YOUTUBE_API_KEY`.
   - Install dependencies and run:
     ```bash
     cd server
     npm install
     node server.js
     ```

2. **Frontend (`timelaspe-frontend/`)**
   - Copy `timelaspe-frontend/.env.example` to `timelaspe-frontend/.env` (`VITE_API_BASE_URL=http://localhost:5000`).
   - Install dependencies and run:
     ```bash
     cd timelaspe-frontend
     npm install
     npm run dev
     ```
