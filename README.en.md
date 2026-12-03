# Sky Log — Sky Observation Platform

> A sky-imaging journal for photographers and stargazers — record every glance upward, predict the next sunset glow.

**Course project · Vue 3 + Spring Boot + Node BFF**

## Features

- **Sky album** — upload a photo, parse EXIF (hand-written, zero-dependency), auto-bind historical weather
- **Check-in heatmap** — GitHub-style contribution grid of your observation habit
- **Data analysis** — cloud trend, weather pie, monthly heatmap, Pearson correlation, best shooting days
- **Sunset forecast** — explainable rule engine (cloud 45% + rain 25% + wind 15% + visibility 15%), AI only narrates
- **Dual-engine AI** — DeepSeek with a local rule-engine fallback (5s timeout), works offline
- **Annual report** — story-style cards with downloadable share image
- **Key isolation** — third-party keys live only in the Node BFF process; zero keys in the frontend bundle

## Tech stack

| Layer | Choice |
|---|---|
| Frontend | Vue 3 + Vite 5 + Element Plus + ECharts |
| Main backend | Spring Boot 3.3.5 + Java 17 + MyBatis-Plus |
| BFF | Node 20 + Fastify 5 + TypeScript (strict) |
| Database | H2 file DB (default) / MySQL |
| Deploy | GitHub Pages + Render |

## Architecture

```mermaid
flowchart TB
  B[Browser Vue3 SPA] -->|BFF routes| F[Node BFF Fastify:8787]
  B -->|business routes| S[Spring Boot:8080]
  F --> D[DeepSeek]
  S --> DB[(H2)]
  S --> O[Open-Meteo]
```

## Run locally

```bash
# main backend
cd backend && mvn spring-boot:run
# BFF (optional, for AI/map)
cd server && npm install && npm run dev
# frontend
cd frontend && npm install && npm run dev   # http://127.0.0.1:5173
```

First backend start seeds 300 real-weather demo records (from Open-Meteo archive) and 24 WebP covers.
Demo accounts: `admin / admin123`, `demo / demo123`.

## Data sources

- Weather: [Open-Meteo](https://open-meteo.com/) (CC BY 4.0, no key)
- AI: [DeepSeek](https://www.deepseek.com/) (optional)
- Map: [AMap](https://www.amap.com/) (optional)
- Demo covers: programmatically generated, not real photos — see `docs/credits.md`

Full docs: [README.md](README.md) · [docs/DEPLOY.md](docs/DEPLOY.md)

## License

MIT — see [LICENSE](LICENSE).
