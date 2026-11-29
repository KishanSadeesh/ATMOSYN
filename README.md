# ATMOSYN — Urban Air Guardian

> Full-stack, single-page web application for real-time urban air quality, winter smog awareness, and personalized indoor-first daily planning.

**Live Deployment:** https://atmosyn-woad.vercel.app

---

## 1. Chosen Vertical

**Urban Environmental Health & Personal Daily Routine Intelligence (Winter Smog & Air Quality).**

Designed for urban residents, commuters, families with children or older adults, and people with respiratory sensitivities who need practical, hour-by-hour guidance on *when* and *how* to safely carry out daily activities.

---

## 2. Approach and Logic

1. **Real-Time + Forecast Fusion:**
   - Fetches measured current AQI from CPCB / `data.gov.in` (with OpenAQ v3 fallback) and hourly 24-hour AQI + weather forecasts from Open-Meteo.
   - Automatically activates **Winter Smog Mode** during cold conditions or elevated AQI levels.
2. **Context-Aware Personal Air Advisor:**
   - Collects household vulnerability (kids, older adults, breathing issues, pregnancy), available indoor equipment (air purifier, AC, exhaust fan, openable windows), and planned activities.
   - Uses **NVIDIA NIM (`nvidia/nemotron-3.5-bolt-e4b`)** to generate adaptive follow-up questions, parse free-text custom goals, and schedule personalized daily goals.
3. **Indoor-First & Clean-Window Scheduling:**
   - High/Moderate AQI hours trigger indoor alternatives or precautions for essential trips (never blanket cancellations).
   - Outdoor activities are matched to the cleanest daytime window on the 24-hour AQI meter.
4. **AI Air Assistant Pre-Save & Summary Checks:**
   - When adding, editing, or reviewing goals, the AI compares the chosen time against the 24-hour AQI forecast and pops up a plain-language **Air Quality Warning** (in red) if pollution is higher at that hour, offering a one-tap switch to a cleaner time or the option to keep the user's chosen time.

---

## 3. How the Solution Works

1. **Dashboard:** Displays live AQI, a 24-hour color-coded AQI meter (synced to the user's current local hour), weather conditions, and **Today's Goals**.
2. **Location Detection:** Supports browser GPS geolocation (with automatic banner dismissal on completion) and city search.
3. **Personal Air Advisor:** Guides the user step-by-step through intake questions, lets them add custom goals via natural language, and reviews each goal with an interactive **AI Air Assistant** timing check before saving.
4. **Persistence:** User sessions, profiles, and daily goals persist via **Firebase Anonymous Auth + Cloud Firestore** (with a local `/tmp` JSON fallback for offline/serverless environments).
5. **Unified Deployment:** Deployed on **Vercel Services** (`vercel.json`), serving the React + Vite frontend and Python FastAPI backend together on a single origin.

---

## 4. Assumptions Made

- **Forecast Alignment:** Hourly AQI forecasts from Open-Meteo are assumed to represent hourly trends for the user's local timezone when comparing scheduled goal times.
- **Daytime Suggestion Window:** Cleaner-air time suggestions prioritize waking hours (`6:00 AM – 9:00 PM`) so recommendations remain practical for daily routines.
- **Anonymous Auth Default:** Users start with Firebase Anonymous Authentication so they can plan immediately without mandatory sign-up, while still persisting their goals across reloads.
- **Graceful Degradation:** If an external AQI provider or LLM call is unavailable or times out, the backend falls back to cached/Open-Meteo data and deterministic rule-based scheduling.

---

## 5. Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, Lucide Icons
- **Backend:** Python 3.10+, FastAPI, Pydantic, HTTPX (async)
- **Gen AI:** NVIDIA NIM (`nvidia/nemotron-3.5-bolt-e4b` via OpenAI-compatible Chat Completions API)
- **Database & Auth:** Firebase Cloud Firestore & Firebase Anonymous Auth
- **Data Providers:** CPCB (`data.gov.in`), OpenAQ v3, Open-Meteo Air Quality & Weather APIs
- **Deployment:** Vercel Services (Vite frontend + FastAPI backend)

---

## 6. Setup & Running Locally

### Backend Setup

```bash
cd backend
python -m venv venv
# Windows:
venv\Scripts\activate
# Unix/macOS:
source venv/bin/activate

pip install -r requirements.txt
cp ../.env.example ../.env   # populate environment variables
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

- Health check: `http://127.0.0.1:8000/health`
- Swagger UI: `http://127.0.0.1:8000/api/docs`

### Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

- Frontend dev server: `http://localhost:5173`
