<p align="center">
  <img src="docs/images/jatayu_logo.jpg" alt="JATAYU Logo" width="220" />
</p>

<h1 align="center">JATAYU</h1>
<p align="center"><b>AI-Powered Disaster Intelligence & Tactical Response Platform</b></p>
<p align="center"><i>Predict. Prepare. Respond.</i></p>

> **Tactical early warning, meteorological telemetry, indicative flood risk assessment, hazard-aware evacuation routing, multilingual situational intelligence, and civil defense response orchestration.**

---

## ⚡ Quick Start (How to Run the Website in Under 2 Minutes)

JATAYU is designed with **zero-configuration out of the box** — no paid API keys or complex setups are required to evaluate the core platform. Live meteorological telemetry (Open-Meteo), hazard routing (OSRM), interactive maps (MapLibre), disaster replay scenarios, and grounded emergency assistance work immediately.

### Prerequisites
- **Node.js**: `v20.x` or `v22.x` (verified with `v22.13.0`+)
- **npm**: `v10.x` or higher

---

### Method 1: Standard Run (Recommended — Windows, macOS, Linux)

Run these two commands from the repository root:

```bash
# 1. Install all dependencies across frontend and backend workspaces
npm install

# 2. Launch both Backend API (port 5000) and Frontend Console (port 3000) concurrently
npm run dev
```

Once running, open your browser:
- 🌐 **Web Console**: [http://localhost:3000](http://localhost:3000)
- 🔌 **Backend API**: [http://localhost:5000](http://localhost:5000)
- 🩺 **Health Check**: [http://localhost:5000/api/health](http://localhost:5000/api/health)

---

### Method 2: One-Click Windows PowerShell Runner

If you are on Windows, you can also start both services in the background using the provided script:

```powershell
.\Start-Jatayu.ps1
```
- Launches the web console at [http://localhost:3001](http://localhost:3001) with backend on port `5001`.
- Runtime logs are saved to `.runtime/backend.log` and `.runtime/frontend.log`.

---

### Method 3: Running Frontend & Backend in Separate Terminals

If you prefer dedicated terminal windows for clarity:

**Terminal 1 — Backend Server:**
```bash
cd backend
npm install
npm run dev
```
*(Runs on `http://localhost:5000`)*

**Terminal 2 — Frontend Application:**
```bash
cd frontend
npm install
npm run dev
```
*(Runs on `http://localhost:3000` with reverse proxy to backend `/api`)*

---

### Method 4: Docker Container Stack (Production / Staging)

To run the full stack containerized with Nginx reverse proxy:

```bash
docker compose up -d --build
```
- Web Application: [http://localhost:8080](http://localhost:8080)
- API Health Check: [http://localhost:8080/api/health](http://localhost:8080/api/health)

---

## 📞 Autonomous Calling Voice Agent (Live Phone Line & Recordings)

You can interact directly with JATAYU's autonomous calling emergency voice agent over a live phone call:

- **📞 Live Helpline Number:** `08047291469`
- **🗣️ Supported Languages:** You can talk in **Hindi**, **Telugu**, or **English**.

### 🎙️ Call Recordings & Working Demonstrations
To verify the working of our calling voice agent offline or review sample interactions:
- Please check the **`jatayu_voice_agent/`** folder in this repository.
- It contains call recordings (`English Voice Agent.mpeg`, `Hindi Voice Agent.mpeg`, `Telugu Voice Agent.mpeg`) and operational documentation (`README.txt`) demonstrating the autonomous voice agent in action handling emergency distress situations and weather inquiries.

---

## 📢 Real-Time Telegram Disaster Alerts Channel

JATAYU broadcasts autonomous real-time disaster alerts, routine weather advisories, rainfall outlooks, and IMD bulletin ingestions directly to citizens and first responders on Telegram:

- **📱 Channel Link:** [https://t.me/s/JatayuDisasterAlerts](https://t.me/s/JatayuDisasterAlerts) (Handle: `@JatayuDisasterAlerts`)
- **⚡ Broadcast Intelligence:** Automated catchment hazard indices (e.g., Musi/Adyar), Open-Meteo precipitation forecasts, flood inundation status, and official IMD warnings.

<p align="center">
  <img src="docs/images/telegram_alerts_channel.jpg" alt="JATAYU Disaster Alerts Telegram Channel" width="680" />
</p>

---

## 🧭 Evaluator Walkthrough (What to Explore & Test)

Follow this 3-minute walkthrough to experience the key capabilities of JATAYU:

### 1. 🌦️ Live Sector Telemetry & Weather Overview (`/`)
- Search any Indian city (e.g. *Chennai, Hyderabad, Mumbai, Visakhapatnam, Delhi*) or use the quick chips.
- Observes real-time Open-Meteo observations (temperature, precipitation, wind, barometric pressure) and active IMD alerts.
- Check the **Provenance Badge**: Notice strict data labeling (`OBSERVED`, `OFFICIAL_FORECAST`, `INDICATIVE_MODEL`).

### 2. 🗺️ Tactical Live Map (`/map`)
- View full-screen interactive MapLibre GL geospatial layers.
- Inspect flood-vulnerable low-lying checkpoints, river corridors, and active meteorological alerts.

### 3. 🚗 India-Wide SafeRoute & Hazard-Aware Navigation (`/saferoute`)
- Select origin and destination (e.g., *Chennai Central* to *Chennai International Airport*, or pick coordinates on the map).
- Calculate multi-mode routes (Driving, Walking, Cycling).
- View route comparison (**Fastest vs. Safest**): The engine identifies flooded river underpasses and high-vulnerability bottleneck zones.
- Access verified emergency relief centers and trauma care hospitals.
- Click **Open in Google Maps** for turn-by-turn waypoint handoff.

### 4. 🤖 Grounded AI Emergency Assistant (`/ai-assistant`)
- Ask tactical questions (e.g., *"What is the weather in Hyderabad?"*, *"Is it safe to drive right now?"*, *"Where is the nearest shelter?"*).
- Supports **English, Telugu (`te`), Hindi (`hi`), and Tamil (`ta`)**.
- Enforces strict safety rules: Refuses off-topic prompts, quotes only verified helplines (112, 1070, 1077, 108, 1913), and marks shelter bed capacity as `UNKNOWN` to mandate calling municipal dispatch before moving.

### 5. ⏪ Offline Historical Disaster Replay (Test Without Internet)
- Click **"Launch Recorded Demo Replay"** in the top navigation banner (or visit `http://localhost:3000/?demo=replay`).
- Select from historical disaster scenarios with recorded feeds:
  - **Cyclone Michaung (Chennai Deluge — Dec 2023)**
  - **Historic Musi Cloudburst (Hyderabad — Oct 2020)**
  - **Konkan Monsoon Surge (Mumbai — July 2023)**
- A persistent warning banner indicates controlled simulation mode.

### 6. 🔐 Command Sign-In & Role-Based Access Control (RBAC)
- Click **COMMAND SIGN IN** in the top navigation bar.
- On `localhost`, click the **⚡ Quick Fill Demo Researcher** button to auto-fill evaluation credentials.
- Click **VERIFY IDENTITY** to issue a secure JWT and unlock the role-gated **Earth & Climate Research Observatory** (SFINCS 2D hydrodynamic inundation model and Cesium 3D globe, quarantined under `EXPERIMENTAL_UNVALIDATED`).

### 7. 📞 Autonomous Voice Calling Agent
- Test live telephone dispatch by calling **`08047291469`** directly from any phone (supports conversation in **Hindi**, **Telugu**, or **English**).
- Alternatively, check the **`jatayu_voice_agent/`** folder in this project to listen to call recordings and review the working demonstration of the voice agent.

### 8. 📢 Real-Time Telegram Broadcasts
- Open the live broadcast channel: [https://t.me/s/JatayuDisasterAlerts](https://t.me/s/JatayuDisasterAlerts)
- Inspect real-time meteorological advisories, catchment hazard indices, and IMD warning bulletins pushed automatically by JATAYU.
- You can also view documentation and channel screenshots in the **`jatayu_broadcast_channel/`** folder.

---

## 🧪 Verification & Automated Tests

JATAYU includes a comprehensive test suite across both backend services and frontend components:

```bash
# 1. Typecheck the entire monorepo (Zero TypeScript errors)
npm run typecheck

# 2. Run all backend and frontend unit and integration tests
npm test

# 3. Test production build packaging
npm run build
```

---

## ⚙️ Environment Variables (Optional)

The system works out of the box with built-in fallbacks. For advanced integrations, copy `.env.example` to `backend/.env`:

```bash
# Windows PowerShell:
Copy-Item .env.example backend/.env

# Linux / macOS:
cp .env.example backend/.env
```

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `5000` | Backend API port |
| `CORS_ORIGIN` | `localhost:3000, 3001, 5173, 8080` | Allowed browser origins |
| `GEMINI_API_KEY` | *(empty)* | Optional Google Gemini API key for advanced conversational voice/chat |
| `OPENROUTER_API_KEY`| *(empty)* | Optional OpenRouter API key for Claude/Llama inference |
| `OLLAMA_BASE_URL` | `http://127.0.0.1:11434` | Optional local Ollama endpoint (`llama3.1:8b`) |
| `JWT_SECRET` | *(auto-generated local dev secret)* | Secret for auth tokens (min 32 characters) |
| `OPEN_METEO_BASE_URL`| `https://api.open-meteo.com/v1` | Public weather service (no key required) |
| `OSRM_BACKEND_URL` | `https://router.project-osrm.org` | Routing service (no key required) |

> **Note on AI Assistant**: If no Gemini, OpenRouter, or Ollama key is configured, JATAYU automatically runs its built-in **Deterministic Grounded Weather Intelligence Engine**, answering weather, disaster, helpline, and safety questions reliably without external dependencies.

---

## 🏗️ Monorepo Architecture

```
Jatayu/
├── .gitignore                   # Ignores secrets, builds, and node_modules
├── .env.example                 # Environment configuration template
├── package.json                 # Monorepo orchestrator (npm workspaces + concurrently)
├── README.md                    # Primary documentation & runbook
├── Start-Jatayu.ps1             # Windows one-click launcher
├── docker-compose.yml           # Production/staging container orchestration
│
├── backend/                     # Node.js + Express + TypeScript Server
│   ├── package.json
│   ├── tsconfig.json
│   ├── vitest.config.ts
│   └── src/
│       ├── index.ts             # Server entry point (Default Port: 5000)
│       ├── app.ts               # Express middleware & route composition
│       ├── config.ts            # Typed environment loader & fallbacks
│       ├── auth/                # JWT authentication, Argon2id/crypto hashing, RBAC
│       ├── data/                # Geographic boundaries, scenario fixtures, facilities
│       ├── routes/              # Health, weather, alerts, routes, AI, demo, admin
│       ├── services/            # Open-Meteo, Gemini/Ollama AI, OSRM routing, SMS/Telegram
│       └── tests/               # Backend integration and security test suites
│
├── frontend/                    # React 18 + Vite + Tailwind CSS + MapLibre GL
│   ├── index.html               # Main HTML entry
│   ├── package.json
│   ├── vite.config.ts           # Bundler with backend reverse proxy (/api)
│   ├── tailwind.config.js       # JATAYU design system tokens
│   └── src/
│       ├── App.tsx              # Root operational coordinator & navigation
│       ├── components/          # Tactical HUD, MapLibre maps, SafeRoute cards, Status bars
│       ├── pages/               # Overview, Live Map, SafeRoute, Risk, Alerts, AI, Research
│       ├── services/            # Typed API clients (Weather, AI, Route, Auth)
│       └── test/                # Frontend component and workflow test suites
│
├── jatayu_voice_agent/          # Calling voice agent recordings (English, Hindi, Telugu) & info
├── jatayu_broadcast_channel/    # Telegram broadcast channel documentation & screenshots
│
└── docs/                        # Specifications, PRD, and Judge presentation runbooks
    ├── images/                  # Platform logo & channel screenshots
    ├── PRD.md                   # Product requirements document
    └── submission/              # Evaluation runbooks and verification audit reports
```

---

## 🛡️ Core Operational & Data Integrity Principles

1. **Strict Provenance Separation**: Every telemetry point is stamped with its source:
   - `OFFICIAL_FORECAST`: Official agency bulletins (IMD, NOAA).
   - `OBSERVED`: Ground telemetry & satellite/radar observations.
   - `INDICATIVE_MODEL`: Uncalibrated flood-risk heuristics.
   - `DEMO_DATA`: Offline drill / historical replay fixtures.
2. **Grounded AI Safety Contract**: The assistant adheres to a strict 5-part response structure (*What We Know, Source & Time, What is Uncertain, What to Do Next, Where to Get Help*).
3. **Shelter Integrity Invariant**: All relief centers permanently display `currentAvailability: "UNKNOWN"` to mandate calling municipal emergency control rooms (112 / 1913 / 1077) before evacuation travel.
4. **Research Quarantine**: High-resolution 2D SFINCS hydrodynamic inundation simulations require `RESEARCHER` role authorization and are strictly classified as `EXPERIMENTAL_UNVALIDATED`.
5. **Defense in Depth**: Robust application rate limiting (`Retry-After`), security headers (`nosniff`, `SAMEORIGIN`), and sanitized error handlers across all endpoints.

---

## ❓ Troubleshooting & FAQs

- **Port already in use (`EADDRINUSE: 5000` or `3000`)**:
  - Backend: Pass a custom port via `PORT=5002 npm run dev` (or edit `backend/.env`).
  - Frontend: Vite will automatically offer the next available port (e.g., `3001`), or pass `npm run dev -- --port 3002`.
- **Node version warnings**:
  - Verify your node version with `node -v`. We recommend Node.js `v20.x` or `v22.x`.
- **Dependencies or clean reinstallation**:
  - If you encounter package discrepancies after unzipping:
    ```bash
    npm install
    ```
- **Windows PowerShell Script Execution Policy**:
  - If `.\Start-Jatayu.ps1` gives an execution policy error, run:
    ```powershell
    Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
    .\Start-Jatayu.ps1
    ```
  - Or simply use `npm run dev` directly.

---

## 👥 Reference Documentation

- [Judge 3-Minute Demo Runbook](docs/submission/phase_3h_three_minute_demo_runbook.md)
- [Product Requirements Document (PRD)](docs/PRD.md)
- [Contributing Guidelines](CONTRIBUTING.md)
- [Local Ollama & AI Runbook](LOCAL-START.md)
