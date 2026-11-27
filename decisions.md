# URBAN AIR GUARDIAN — Technical Architecture & Project Decisions

> Working name. Change it in one place later (see "Naming" at the end).

- **Type:** GenAI-powered air quality web app, built for winter smog
- **Development environment:** Google Antigravity
- **Architecture:** Full-stack, single-page web app (one website, one dashboard)

This file is the **technical source of truth**. Read it before building any feature. Do not replace a chosen technology without explaining why and getting approval.

---

## 1. Core Flow (the product in 8 steps)

1. **Measure AQI** for the user's current location.
2. **Collect the user's activities** (what they plan to do today), reported by the user. No background tracking.
3. **Move activities indoors** whenever the air is not good, using indoor alternatives.
4. **Measure weather** for the same location.
5. **Give neat daily goals** the user can complete indoors.
6. **Show the AQI value and an hourly AQI meter** (gradient green → red, labelled Low / Moderate / High).
7. **One dashboard** with an AQI widget, weather widget, and a **Personal Advisor** (AI agent that asks questions with selectable options and builds goals from the answers). Extra care for **winter smog**.
8. **Advisor is extremely simple**: minimal UI, very few words, one question at a time, then one goal at a time with an **Add** button. If the user leaves and returns, it asks **Continue** or **Start over**.

---

## 2. Key Product Decisions

| # | Decision |
|---|---|
| 1 | **One website, one dashboard.** No separate pages for family, indoor advice, history or chat. |
| 2 | The dashboard has widgets: **AQI + hourly meter**, **Weather**, **Today's Goals**, and a **Personal Advisor** card. |
| 3 | The **Personal Advisor opens as a full-page focused view** (nothing else on screen). |
| 4 | Advisor asks **one question per screen** with **tappable options** (chat-bot style). |
| 5 | After the questions, the advisor proposes **one goal per screen** with **Add / Skip**. |
| 6 | **Indoor-first:** when AQI is Moderate or High, goals are indoor or indoor alternatives. When AQI is Low, outdoor is allowed at the best hour. Essential trips (office, school, hospital) are never blocked; they get short precautions instead. |
| 7 | "Personalized" means the AI uses the user's answers, household, equipment, and past Add/Skip/Done history as context. **No model fine-tuning.** |
| 8 | Advisor progress is **saved**. Returning shows **Continue** or **Start over**. |
| 9 | **Winter mode** is automatic (cold season, low temperature, or High AQI) and changes the advice (see instructions.md). |
| 10 | Activity is **self-reported** through the advisor. No sensors, no background tracking. |

---

## 3. Technology Stack

### 3.1 Development
| Item | Decision |
|---|---|
| IDE / agents | **Google Antigravity** |
| Version control | **Git + GitHub** |

### 3.2 Frontend
| Item | Decision |
|---|---|
| Framework | **React.js** |
| Language | **TypeScript** |
| Build tool | **Vite** |
| Styling | **Tailwind CSS** |
| UI components | **shadcn/ui** |
| Icons | **Lucide React** |
| Charts | **Recharts** (optional detail views only) |
| Hourly AQI meter | **Custom React component** (gradient bar, not a chart library) |
| Maps | **Leaflet + OpenStreetMap** (optional small "station location" widget, lowest priority) |

### 3.3 Backend
| Item | Decision |
|---|---|
| Framework | **Python FastAPI** |
| Validation | **Pydantic** |
| HTTP client | **HTTPX** (async) |

The backend is the single integration layer. **API keys never go to the browser.**

### 3.4 AI
| Item | Decision |
|---|---|
| Provider | **Google Gemini API** |
| SDK | Official **Google GenAI SDK for Python** |
| Model | Pick a current Gemini model after checking availability and pricing |
| Output | **Structured JSON** only, validated with Pydantic |

The LLM must never invent AQI values, weather values or medical facts. It only reasons over data the backend gives it.

### 3.5 Air Quality Data
| Need | Source |
|---|---|
| Current AQI (measured) | **CPCB / India Open Government Data** (https://data.gov.in/), primary |
| Current AQI (backup, global) | **OpenAQ** (https://docs.openaq.org/) |
| Hourly AQI (forecast / modeled) | **Open-Meteo Air Quality API** (https://open-meteo.com/en/docs/air-quality-api). Verify availability and fields before use. |
| Optional later | Google Maps Platform Air Quality API |

Rules:
- Use **one AQI standard** across the whole app. Default: **Indian National AQI** for India.
- Never mix US AQI and Indian AQI.
- If hourly values come from pollutant concentrations, the backend converts them to the same standard and labels them **"Forecast"**.
- Always keep: source, monitoring station, timestamp, original units.
- Label every value as **Measured** or **Forecast**.
- **Never fabricate a missing value.** Show "Unavailable" instead.

### 3.6 Meter Bands (display only)

The hourly meter uses three friendly labels over a green → red gradient. The real AQI number and official category are always shown too.

| Meter label | Indian AQI range | Colour |
|---|---|---|
| **Low** | 0–100 (Good, Satisfactory) | Green |
| **Moderate** | 101–200 | Yellow → Orange |
| **High** | 201–500 (Poor, Very Poor, Severe) | Red |

### 3.7 Weather
| Item | Decision |
|---|---|
| Provider | **Open-Meteo** (https://open-meteo.com/en/docs) |
| Data | Temperature, humidity, wind speed and direction, precipitation chance, conditions, hourly forecast |

Weather is context only. Wind or rain is **never** treated as proof of clean air.

### 3.8 Database and Authentication
| Item | Decision |
|---|---|
| Database | **Firebase Firestore** |
| Auth | **Firebase Authentication**, starting with **anonymous sign-in** (no sign-up needed). Optional Google sign-in later. |

Anonymous auth lets Continue / Start over work immediately without a login wall.

### 3.9 Deployment
| Layer | Platform |
|---|---|
| Frontend | **Vercel** |
| Backend | **Render** |
| DB + Auth | **Firebase** |

Environment variables, CORS, and separate dev/prod configs are required.

---

## 4. AI Agent Design

### 4.1 Pipeline
1. **Context:** backend fetches location, AQI (current + hourly), weather (current + hourly), season.
2. **Question engine:** fixed core questions + up to **2 AI-generated follow-up questions** based on earlier answers.
3. **Goal engine:** AI builds 3–7 indoor-first goals tied to the user's answers and the hourly AQI.
4. **Validation:** Pydantic checks structure, times, durations, text length and safety rules. Invalid output is rejected and retried once, then an error is shown.
5. **Presentation:** frontend shows questions one at a time, then goals one at a time.

### 4.2 Advisor State Machine

| State | Meaning | On return to Advisor |
|---|---|---|
| `not_started` | No session today | Show **Start** |
| `asking` | Mid-questions (stores step + answers) | Show **Continue / Start over** |
| `reviewing_goals` | Mid goal review (stores goal index + decisions) | Show **Continue / Start over** |
| `completed` | All goals decided | Show **View goals / Start over** |
| `expired` | Session is from a previous day | Treat as `not_started`; old goals stay in history |

State is saved to Firestore after **every answer** and **every Add/Skip**.

---

## 5. Firestore Collections

**users** — userId, createdAt, preferredLocation

**profiles** — userId, household (e.g. kids, older adults, sensitive members), equipment (purifier, AC, exhaust fan, openable windows, none)

**advisor_sessions** — sessionId, userId, date, state, currentStep, answers, generatedQuestions, goalIndex, goalDecisions, aqiSnapshot, weatherSnapshot, updatedAt

**daily_goals** — goalId, sessionId, userId, date, title, startTime, durationMinutes, placeType, reason, tips, priority, status (`added` / `skipped` / `done`), completedAt

Security: Firestore rules so each user reads/writes only their own documents. No secrets in Firestore. All writes validated by the backend.

---

## 6. REST API

**Environment**
- `GET /api/location/resolve` — from coordinates or city search
- `GET /api/air-quality/current`
- `GET /api/air-quality/hourly`
- `GET /api/weather/current`
- `GET /api/weather/hourly`

**Advisor**
- `GET /api/advisor/session` — today's session state (for Continue / Start over)
- `POST /api/advisor/start` — start or restart (Start over)
- `POST /api/advisor/answer` — save answer, return next question or move to goals
- `POST /api/advisor/goals/generate`
- `POST /api/advisor/goals/{goal_id}/decision` — Add or Skip

**Goals**
- `GET /api/goals/today`
- `PUT /api/goals/{goal_id}` — mark done / undo

**Profile**
- `GET /api/profile`, `PUT /api/profile`

All endpoints need validation, error handling and auth.

---

## 7. Architecture Summary

```
React + TypeScript (single dashboard + full-page Advisor)
        |
        v
FastAPI (Pydantic, HTTPX)
   |-- AQI services (CPCB, OpenAQ, Open-Meteo Air Quality)
   |-- Open-Meteo weather
   |-- Gemini agent (question engine + goal engine)
   |-- Firebase Auth + Firestore (sessions, goals)
        |
        v
Dashboard widgets + Advisor (one question / one goal at a time)
```

---

## 8. Features In Scope

1. Dashboard: AQI widget with hourly gradient meter
2. Dashboard: Weather widget
3. Dashboard: Today's Goals widget
4. Personal Advisor (questions → goals, Continue / Start over)
5. Winter mode
6. Optional: station location map widget

## 9. Explicitly Out of Scope

- Low-Emission Daily Planner
- Pollution Impact Explainer
- Community Challenges, Leaderboards, Rewards
- Separate pages for Family Air Shield, Indoor Advisor, AI Chat, History
- Model fine-tuning
- Background activity tracking

---

## 10. Non-Functional Requirements

- Mobile-first, responsive, accessible (never colour-only meaning)
- Fast load, loading and error states everywhere
- Secure API communication, keys only on backend
- Modular providers (swap any data source without a rewrite)
- Structured, validated AI outputs
- Sensitive info (household, health) is optional, minimal and private

---

## 11. Naming

The project is currently called **Urban Air Guardian**. When the final name is chosen, rename it in: this file, `instructions.md`, `README.md`, the folder name, and the UI title.