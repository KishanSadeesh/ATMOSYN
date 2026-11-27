# URBAN AIR GUARDIAN — Technical Architecture & Project Decisions

- **Project Name:** Urban Air Guardian
- **Project Type:** GenAI-powered urban air quality assistant
- **Development Environment:** Google Antigravity
- **Architecture:** Full-stack AI-powered web application
- **Primary Objective:** Help families and individuals understand air quality conditions and generate personalized daily activity routines that minimize unnecessary exposure to air pollution.

> This file is the **technical source of truth**. Read it before implementing any major feature. Do not replace any chosen technology without explaining the reason and getting approval.

---

## 1. Project Overview

Urban Air Guardian combines real air quality data, weather data, AI and household preferences. It does **not** just display AQI values. It first understands what the user plans to do during the day, then generates a practical, personalized routine based on current and forecast conditions.

**Central feature: AI-Powered Personalized Activity & Routine Generator.**

Users answer questions about:

- Daily activities (indoor, outdoor, travel)
- Activity timings and expected duration
- Household members and sensitivities
- Available indoor air quality equipment
- Personal schedule and preferences

The AI agent combines the answers with live AQI and weather data and produces:

- Recommended activity timings
- Tasks to complete
- Activities to postpone or modify
- Indoor and outdoor precautions
- Estimated task duration
- Priority levels
- Air quality reasoning for each task
- Alternative activity suggestions

---

## 2. Technology Stack and Platforms

### 2.1 Development Environment

| Item | Decision | Purpose |
|---|---|---|
| IDE / Agent Platform | **Google Antigravity** | AI-assisted development, multi-agent workflows, code review, debugging, testing |
| Version Control | **Git + GitHub** | Source management, history, collaboration, documentation |

### 2.2 Frontend

| Item | Decision |
|---|---|
| Framework | React.js |
| Language | TypeScript |
| Build Tool | Vite |
| Styling | Tailwind CSS |
| UI Components | shadcn/ui |
| Icons | Lucide React |

**Frontend responsibilities:** AQI dashboard, onboarding, location selection, household profile management, interactive activity questionnaire, AI-generated daily routine, task management UI, air quality charts, weather information, responsive desktop and mobile layouts.

The frontend must be component-based, reusable, responsive and accessible.

### 2.3 Backend

| Item | Decision |
|---|---|
| Framework | Python FastAPI |
| Validation | Pydantic |
| HTTP Client | HTTPX |

**Backend responsibilities:** handle frontend requests, fetch AQI and weather data, process questionnaire responses, coordinate AI agent execution, generate and validate routines, manage preferences and routine history, talk to Firebase, handle external API failures.

The backend is the central integration layer. **API keys and credentials stay on the backend only.**

### 2.4 AI System

| Item | Decision |
|---|---|
| Primary AI Provider | **Google Gemini API** |
| Integration | Official Google GenAI SDK for Python |
| Model | Choose from currently available Gemini models after checking availability and pricing |

The AI system is responsible for:

- Understanding natural-language requests
- Interpreting structured questionnaire responses
- Analyzing AQI and forecast data supplied by the backend
- Understanding weather conditions
- Evaluating planned activity timings and durations
- Generating personalized routines
- Suggesting alternatives and assigning priorities
- Explaining every recommendation
- Returning structured JSON

**The LLM must never invent environmental readings, weather information or medical facts.**

### 2.5 AI Agent Workflow

A structured multi-stage agent workflow — **not** a simple chatbot.

**Stage 1 — User Understanding**
Collect: planned activities, activity category, timing, duration, household composition, preferences, available indoor facilities.

**Stage 2 — Environmental Context Collection**
Backend retrieves: current AQI, PM2.5, PM10, other pollutants, hourly AQI forecast (where supported), temperature, humidity, wind speed and direction, precipitation, weather forecast.

**Stage 3 — Context Analysis**
Evaluate: pollution severity, forecast changes, weather suitability, activity duration, indoor vs outdoor, household-specific considerations, potential exposure concerns.

**Stage 4 — Routine Generation**
Generate: morning / afternoon / evening routine, activity-specific recommendations, task checklists, alternatives, estimated completion time, priority and precaution levels.

**Stage 5 — Validation**
Backend validates: required fields, valid timings, consistent AQI information, task duration, JSON structure, safety constraints.

**Stage 6 — Final Presentation**
Frontend displays: timeline, task cards, priority labels, completion checkboxes, estimated durations, alternative suggestions, regenerate button.

The agent must use actual environmental data as input and never guess AQI conditions.

---

## 3. Air Quality Data Sources

### 3.1 Primary — CPCB / India Open Government Data
- CPCB: https://cpcb.nic.in/
- India OGD: https://data.gov.in/
- Purpose: Indian monitoring station observations, PM2.5, PM10, other pollutants, Indian National AQI.
- Verify an accessible API or downloadable dataset exists before integrating.

### 3.2 Secondary — OpenAQ
- Docs: https://docs.openaq.org/
- Purpose: global measurements, station info, pollutant observations, historical data, location-based retrieval.
- Used as an additional source where appropriate.

### 3.3 Optional — Google Maps Platform Air Quality API
- Docs: https://developers.google.com/maps/documentation/air-quality
- Purpose: location-based AQI, pollutant concentrations, forecasts where supported.
- Add only after the primary source works.

### 3.4 AQI Processing Decisions

- Prioritize the **Indian National AQI** for India-focused locations.
- **Do not mix US AQI and Indian AQI values.**
- Clearly show which AQI standard is displayed.
- Preserve original pollutant units.
- Show the monitoring station and measurement timestamp.
- Identify unavailable measurements.
- Distinguish measured observations from forecasts.
- **Never fabricate missing readings.**
- Backend normalizes provider responses into a common internal structure while preserving source-specific information.

---

## 4. Weather Data

| Item | Decision |
|---|---|
| Provider | **Open-Meteo** |
| Docs | https://open-meteo.com/en/docs |

Data: current weather, hourly and daily forecasts, temperature, relative humidity, wind speed and direction, precipitation probability, weather conditions.

Rules:
- Rain may make some outdoor activities impractical.
- Strong wind may affect outdoor pollution but is **not** proof of clean air.
- High temperatures may require activity adjustments.
- Weather forecasts are considered alongside AQI forecasts.
- Weather is **never** a replacement for AQI measurements.

---

## 5. Database and Authentication

| Item | Decision |
|---|---|
| Database | **Firebase Cloud Firestore** — https://firebase.google.com/docs/firestore |
| Authentication | **Firebase Authentication** — https://firebase.google.com/docs/auth |

Stores: user accounts, household profiles, activity preferences, questionnaire responses, saved daily routines, task completion status, routine history, location preferences.

### 5.1 Firestore Collections

**users** — userId, name, email, preferredLocation, createdAt

**households** — householdId, userId, householdMembers, specialConsiderations, availableIndoorEquipment, preferences

**activity_preferences** — preferenceId, userId, selectedActivities, preferredTimeSlots, activityDurations, indoorOutdoorPreferences

**daily_routines** — routineId, userId, generatedDate, location, aqiContext, weatherContext, routineSummary, tasks, generatedAt

**routine_task_status** — taskId, routineId, userId, completed, completedAt

### 5.2 Database Security

- Use Firebase Authentication.
- Configure Firestore Security Rules.
- Users can access only their own records.
- Never expose service account credentials.
- Never store API keys in Firestore.
- Validate all incoming data through the backend.

---

## 6. Charts and Data Visualization

| Item | Decision |
|---|---|
| Library | **Recharts** — https://recharts.org/ |

Planned visualizations:
- Current AQI indicator
- Hourly AQI trend line chart
- PM2.5 vs PM10 comparison chart
- Weather forecast chart
- Pollutant concentration visualization
- Historical air quality comparison

Rules: show units, timestamps and data source; use clear labels and accessible colors; never display fabricated data as live measurements.

---

## 7. Maps and Location Services

| Item | Decision |
|---|---|
| Map Library | **Leaflet** — https://leafletjs.com/ |
| Map Data | **OpenStreetMap** |
| Optional alternative | Google Maps Platform — https://developers.google.com/maps/ (only if extra functionality is needed) |

Purpose: show the selected user location, available monitoring stations, and the geographic spread of measurements.

Location handling rules:
- Support manual city and location selection.
- Request browser geolocation only when the user chooses it.
- Let users change their preferred location.
- Location permission must never be required.
- Show the monitoring station location separately from the user's selected location.
- Do not imply one station represents every street or neighborhood.

---

## 8. REST API Endpoints (React ↔ FastAPI)

**Authentication and Profile**
- `POST /api/auth/profile`
- `GET /api/users/me`
- `PUT /api/users/me`
- `GET /api/households`
- `PUT /api/households`

**Environmental Data**
- `GET /api/air-quality/current`
- `GET /api/air-quality/forecast`
- `GET /api/air-quality/stations`
- `GET /api/weather/current`
- `GET /api/weather/forecast`

**AI Routine Generation**
- `POST /api/agent/questionnaire`
- `POST /api/agent/generate-routine`
- `POST /api/agent/regenerate-routine`
- `POST /api/agent/chat`

**Routine Management**
- `GET /api/routines`
- `GET /api/routines/{routine_id}`
- `PUT /api/routines/{routine_id}/tasks/{task_id}`
- `DELETE /api/routines/{routine_id}`

All endpoints require validation, error handling and authorization.

---

## 9. Deployment Platforms

| Layer | Platform |
|---|---|
| Frontend Hosting | **Vercel** — https://vercel.com/ |
| Backend Hosting | **Render** — https://render.com/ |
| Database + Auth | **Firebase** |
| Version Control | **GitHub** |

Deployment must support environment variables, production API URLs, CORS configuration and secure credential management. Development and production configs stay separate.

---

## 10. System Architecture Summary

```
React.js + TypeScript (Vite, Tailwind, shadcn/ui)
        |
        v
FastAPI Backend (Pydantic, HTTPX)
        |
        +---- AQI Data Services (CPCB / OpenAQ / optional Google AQ)
        |
        +---- Open-Meteo Weather API
        |
        +---- Gemini AI Agent
        |
        +---- Firebase Authentication
        |
        +---- Firestore Database
        |
        v
Validated Personalized Routine
        |
        v
React Dashboard and Task Timeline
```

---

## 11. Major Product Features

1. Live Air Quality Dashboard
2. AI-Powered Personalized Activity Questionnaire
3. AI Family Air Shield
4. Intelligent Daily Routine Generator
5. Indoor Air Quality Advisor
6. AI Air Quality Chat Assistant
7. Historical AQI and Weather Visualization
8. Routine Task Management

The **AI-generated routine** and the **interactive activity questionnaire** are the most important features. All other modules support them.

---

## 12. Explicitly Excluded Features

- Low-Emission Daily Planner
- Pollution Impact Explainer (as a separate module)
- Community Clean Air Challenges
- Community Leaderboards
- Community Reward Systems

The app focuses on individual and family air quality awareness, exposure-conscious activity planning and personalized daily routines.

---

## 13. Non-Functional Requirements

- Responsive design
- Secure API communication
- Fast response times
- Reliable external API integration
- Modular architecture and maintainable code
- Reusable React components
- Backend input validation
- Graceful error handling
- Accessible UI
- Secure user authentication
- Accurate environmental information
- Structured AI outputs
- Protection against AI-generated misinformation

---

## 14. Final Architecture Decision

| Layer | Final Choice |
|---|---|
| Frontend | React.js + TypeScript + Vite + Tailwind CSS + shadcn/ui + Lucide React |
| Backend | Python FastAPI + Pydantic + HTTPX |
| AI | Google Gemini API (Google GenAI SDK) with structured agent workflow |
| Air Quality | CPCB / India OGD (primary), OpenAQ (secondary), Google Air Quality API (optional) |
| Weather | Open-Meteo |
| Database | Firebase Firestore |
| Authentication | Firebase Authentication |
| Charts | Recharts |
| Maps | Leaflet + OpenStreetMap (Google Maps optional) |
| Development | Google Antigravity |
| Version Control | GitHub |
| Frontend Deployment | Vercel |
| Backend Deployment | Render |

All technology choices must stay modular so providers can be swapped without rewriting the application.