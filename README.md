# Urban Air Guardian

> Full-stack, single-page web app built for winter smog. One dashboard shows real air quality and weather. A Personal Advisor asks a few easy questions and turns the answers into neat daily goals, indoor-first.

---

## 1. Tech Stack

- **Frontend:** React 19 + TypeScript + Vite + Tailwind CSS + Lucide Icons
- **Backend:** Python 3.10+ FastAPI + Pydantic + HTTPX (async)
- **AI Engine:** Google Gemini API (official `google-genai` Python SDK)
- **Database & Auth:** Firebase Firestore & Firebase Anonymous Auth
- **Data Providers:**
  - Current AQI: CPCB / India Open Government Data (`data.gov.in`), OpenAQ as backup
  - Hourly AQI: Open-Meteo Air Quality API (tagged "Forecast")
  - Weather: Open-Meteo Weather API

---

## 2. Architecture & Core Flow

1. **One Dashboard:** AQI Widget with hourly gradient meter, Weather Widget, Today's Goals, and Personal Advisor card.
2. **Personal Advisor:** Full-page focused view, 1 question per screen with tap options, followed by 1 goal per screen with Add/Skip.
3. **Indoor-First:** High/Moderate AQI hours trigger indoor alternatives. Low AQI hours allow outdoor activities at the best hour. Essential trips receive precautions, never cancellations.
4. **Winter Smog Mode:** Activates automatically during cold season / low temp / high AQI.

---

## 3. Project Structure

```text
urban-air-guardian/
├── decisions.md         # Technical source of truth
├── instructions.md      # Master development instructions
├── README.md            # Project overview & running instructions
├── .env.example         # Template for environment secrets
├── .gitignore           # Git ignore configuration
├── backend/
│   ├── app/
│   │   ├── api/         # FastAPI route endpoints
│   │   ├── core/        # App configuration & settings
│   │   ├── services/    # AQI, Weather, Location services
│   │   ├── agents/      # Question engine & Goal engine
│   │   ├── prompts/     # Gemini system prompts
│   │   ├── schemas/     # Pydantic data schemas
│   │   └── main.py      # FastAPI entrypoint
│   └── requirements.txt # Python dependencies
└── frontend/
    ├── src/
    │   ├── api/         # Backend API client
    │   ├── components/  # Dashboard & Advisor components
    │   ├── types/       # TypeScript interfaces
    │   ├── App.tsx      # App shell
    │   └── main.tsx     # React entrypoint
    ├── package.json
    └── vite.config.ts
```

---

## 4. Setup & Running Locally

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
python -m app.main
# Or run with uvicorn:
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

The backend health check is available at:
- `http://127.0.0.1:8000/health`
- `http://127.0.0.1:8000/api/docs` (Swagger UI)

### Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

The frontend will run at:
- `http://localhost:5173`
