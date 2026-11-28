================================================================================
                                 JATAYU
        AI-Powered Disaster Intelligence & Tactical Response Platform
                         Predict. Prepare. Respond.
================================================================================

Tactical early warning, meteorological telemetry, indicative flood risk
assessment, hazard-aware evacuation routing, multilingual situational
intelligence, and civil defense response orchestration.

--------------------------------------------------------------------------------
1. QUICK START — HOW TO RUN THE WEBSITE IN UNDER 2 MINUTES
--------------------------------------------------------------------------------
JATAYU is designed with ZERO-CONFIGURATION out of the box. No paid API keys or
complex setup are required to evaluate the core platform. Live meteorological
telemetry (Open-Meteo), hazard routing (OSRM), interactive maps, disaster replay
scenarios, and grounded emergency assistance work immediately.

PREREQUISITES:
  * Node.js : v20.x or v22.x (verified on v22.13.0+)
  * npm     : v10.x or higher

METHOD 1: STANDARD RUN (Recommended for Windows, macOS, Linux)
  Open a terminal (PowerShell, Command Prompt, or Bash) in this project folder:

    1. Install all dependencies:
       npm install

    2. Start both the Backend API and Frontend Console concurrently:
       npm run dev

  Once started, open your web browser:
    * Website Console : http://localhost:3000
    * Backend API     : http://localhost:5000
    * Health Check    : http://localhost:5000/api/health

METHOD 2: ONE-CLICK WINDOWS POWERSHELL RUNNER
  On Windows, you can also start both services with the provided script:
       .\Start-Jatayu.ps1
  * Opens the web console at http://localhost:3001 (Backend API on port 5001).
  * Service logs are saved under the ".runtime/" directory.

METHOD 3: SEPARATE TERMINALS (Fallback)
  Terminal 1 (Backend Server):
    cd backend
    npm install
    npm run dev
    (Runs on http://localhost:5000)

  Terminal 2 (Frontend Console):
    cd frontend
    npm install
    npm run dev
    (Runs on http://localhost:3000)

METHOD 4: DOCKER CONTAINER STACK
    docker compose up -d --build
    * Web Application: http://localhost:8080
    * Health Check   : http://localhost:8080/api/health

--------------------------------------------------------------------------------
2. AUTONOMOUS CALLING VOICE AGENT (LIVE PHONE LINE & RECORDINGS)
--------------------------------------------------------------------------------
You can interact directly with JATAYU's autonomous emergency voice calling agent
over a real phone call:

  * Live Helpline Number : 08047291469
  * Supported Languages  : Hindi, Telugu, or English

CALL RECORDINGS & WORKING DEMONSTRATIONS:
  To verify the voice agent offline or review sample interactions without calling:
  * Open the "jatayu_voice_agent/" folder in this repository.
  * It contains call recordings (English, Hindi, Telugu) and operational proof
    demonstrating the autonomous voice agent responding to emergency distress calls
    and providing multilingual weather alerts.

--------------------------------------------------------------------------------
3. REAL-TIME TELEGRAM DISASTER ALERTS CHANNEL
--------------------------------------------------------------------------------
JATAYU automatically broadcasts real-time disaster alerts, routine weather
advisories, rainfall outlooks, and IMD bulletin ingestions directly to citizens
and first responders on Telegram:

  * Channel Link : https://t.me/s/JatayuDisasterAlerts
  * Channel Name : @JatayuDisasterAlerts
  * Broadcasts   : Automated catchment hazard indices (Musi / Adyar catchments),
                   Open-Meteo precipitation forecasts, flood inundation status,
                   and official IMD weather warnings.
  * Screenshot   : See "docs/images/telegram_alerts_channel.jpg" for reference.

--------------------------------------------------------------------------------
4. EVALUATOR WALKTHROUGH — WHAT TO EXPLORE & TEST
--------------------------------------------------------------------------------
Follow this rapid walkthrough to experience the key features of JATAYU:

  1. Live Sector Telemetry & Weather Overview (Home Page "/")
     - Search any Indian city (e.g. Chennai, Hyderabad, Mumbai, Delhi, Vizag)
       or click the quick city buttons.
     - View real-time temperature, rainfall, wind, pressure, and active IMD alerts.
     - Note the Provenance Badges (OBSERVED, OFFICIAL_FORECAST, INDICATIVE_MODEL).

  2. Tactical Live Map ("/map")
     - Full-screen interactive MapLibre GL map with Doppler radar overlays,
       flood checkpoints, and river corridors.

  3. India-Wide SafeRoute & Hazard Navigation ("/saferoute")
     - Select origin and destination (or click on the map to set waypoints).
     - Compare "Fastest" vs. "Safest" routes.
     - The engine highlights hazard zones near flood bottlenecks and provides
       emergency relief center / hospital coordinates with Google Maps handoff.

  4. Grounded AI Emergency Assistant ("/ai-assistant")
     - Ask weather, disaster, helpline, or safety questions in English, Telugu,
       Hindi, or Tamil.
     - Strictly quotes verified official emergency helplines (112, 1070, 1077,
       108, 1913) and enforces safety invariants.

  5. Offline Historical Disaster Replay (Test Without Internet)
     - Click "Launch Recorded Demo Replay" in the top banner (or visit
       http://localhost:3000/?demo=replay).
     - Replay historical scenarios: Cyclone Michaung (Chennai Dec 2023),
       Historic Musi Cloudburst (Hyderabad Oct 2020), or Mumbai Monsoon (July 2023).

  6. Command Sign-In & Role-Based Access Control (RBAC)
     - Click "COMMAND SIGN IN" in the top navigation bar.
     - On localhost, click "Quick Fill Demo Researcher" to auto-populate credentials.
     - Verify identity to unlock the quarantined Earth & Climate Research
       Observatory (SFINCS 2D hydrodynamic simulation vectors and 3D globe).

  7. Autonomous Voice Calling Agent
     - Call 08047291469 from any phone (Hindi, Telugu, or English).
     - Or listen to recordings in the "jatayu_voice_agent/" folder.

  8. Telegram Disaster Alerts
     - Check https://t.me/s/JatayuDisasterAlerts for live automated broadcasts.
     - View channel documentation & screenshot in "jatayu_broadcast_channel/".

--------------------------------------------------------------------------------
5. VERIFICATION & AUTOMATED TESTS
--------------------------------------------------------------------------------
To verify system integrity and test suites:

  * Typecheck entire monorepo (Zero TypeScript errors):
    npm run typecheck

  * Run all unit and integration test suites:
    npm test

  * Verify production build:
    npm run build

--------------------------------------------------------------------------------
6. MONOREPO STRUCTURE
--------------------------------------------------------------------------------
  Jatayu/
  |-- README.txt                 (This plain text file — opens in Notepad)
  |-- README.md                  (Markdown documentation with images & badges)
  |-- Start-Jatayu.ps1           (Windows one-click launcher)
  |-- docker-compose.yml         (Docker staging stack)
  |-- package.json               (Monorepo workspace coordinator)
  |-- .env.example               (Environment configuration template)
  |
  |-- backend/                   (Node.js + Express + TypeScript API server)
  |-- frontend/                  (React 18 + Vite + Tailwind CSS web console)
  |-- jatayu_voice_agent/        (Calling voice agent recordings & instructions)
  |-- jatayu_broadcast_channel/  (Telegram channel documentation & screenshots)
  |-- docs/
      |-- images/                (Platform logo & channel screenshots)
      |-- PRD.md                 (Product requirements document)
      |-- submission/            (Evaluation runbooks and verification audit reports)

--------------------------------------------------------------------------------
7. TROUBLESHOOTING & FAQ
--------------------------------------------------------------------------------
  * Port 5000 or 3000 already in use:
    - Pass a custom port: PORT=5002 npm run dev
    - Frontend Vite automatically suggests the next available port (e.g. 3001).

  * PowerShell script execution policy error:
    - Run: Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
    - Then: .\Start-Jatayu.ps1
    - Or simply run: npm run dev

  * Node.js version check:
    - Verify with: node -v (Node.js 20.x or 22.x recommended).

================================================================================
