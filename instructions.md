# URBAN AIR GUARDIAN — Master Development Instructions (Module by Module)

- **Role:** Senior Full-Stack Engineer, AI Systems Architect, GenAI Engineer, UI/UX Designer, QA Engineer
- **Platform:** Google Antigravity
- **Goal:** One simple web app. One dashboard shows real air quality and weather. A Personal Advisor (AI agent) asks a few easy questions and turns the answers into neat daily goals, indoor-first, with extra care for winter smog.

**Read `decisions.md` first.** It is the source of truth for the stack and architecture. Do not swap technologies without explaining why and getting approval.

---

## How to Use This File

1. Build **one module at a time**, in order.
2. For each module: paste its **"Paste to Antigravity"** prompt.
3. Antigravity must show its **plan and code diffs first**. Review, then approve.
4. Check every box in **"Done when"** before starting the next module.
5. Never build several modules in one go.

## Build Order

| # | Module | What you get |
|---|---|---|
| 0 | Setup & Plan | Project scaffold, architecture plan, API key list |
| 1 | Data Services | Real location, AQI (current + hourly), weather from the backend |
| 2 | Dashboard UI | AQI widget, hourly gradient meter, weather widget |
| 3 | Advisor Shell | Full-page advisor UI (questions, no AI yet) |
| 4 | Question Engine | AI follow-up questions |
| 5 | Goal Engine | AI-generated indoor-first goals |
| 6 | Goal Review | One-goal-at-a-time Add / Skip + Today's Goals widget |
| 7 | Auth & Persistence | Firebase, saved sessions, Continue / Start over |
| 8 | Winter Mode | Winter-smog rules and tone |
| 9 | QA & Deploy | Full testing, polish, Vercel + Render |

---

## Global Rules (apply to EVERY module)

**Data accuracy**
- Never fabricate AQI, pollutants or weather. Never random or hardcoded values in production.
- Never show a forecast as a measurement. Tag every value **Measured** or **Forecast**.
- Always show source and timestamp.
- Use one AQI standard everywhere (see `decisions.md`).

**AI**
- The model only uses data the backend gives it.
- Structured input, structured JSON output, validated with Pydantic. Retry once, then show an error.
- Prompts live in separate files, not inside logic.
- No medical diagnosis, treatment or medication advice. Never say "completely safe". No numeric health-benefit claims.

**Writing (UI copy)**
- Question ≤ 8 words. Option label ≤ 3 words. Goal title ≤ 6 words. Reason ≤ 12 words. Tip ≤ 8 words.

**Code**
- Frontend: TypeScript types, small reusable components, API calls separate from UI, loading / empty / error states.
- Backend: modular routers, logic out of route handlers, Pydantic models, async HTTP, structured logging.
- No secrets in frontend code or GitHub. No new libraries without a clear reason.
- Do not make destructive changes without inspecting existing code.

**Do not build:** Low-Emission Planner · Pollution Impact Explainer · Community Challenges / Leaderboard / Rewards · separate pages for Family, Indoor Advisor, Chat or History.

---

# MODULE 0 — Setup & Plan

**Goal:** Understand the project, plan it, and create the empty scaffold.

**Depends on:** nothing.

**Build**
- Read `decisions.md` and this file fully.
- Present the architecture, folder structure, and list of API keys/accounts needed (Gemini, Firebase, OpenAQ, CPCB/data.gov.in key if needed).
- Create the Vite + React + TypeScript + Tailwind + shadcn/ui frontend.
- Create the FastAPI backend skeleton with a `/health` route.
- Add `.env.example`, `.gitignore`, `README.md`, Git init.
- Connect frontend to backend with one test call.

**Paste to Antigravity**
```
Read decisions.md and instructions.md completely.
Act as a senior AI architect and full-stack engineer.

Do Module 0 only. First present:
- the system architecture
- the frontend and backend folder structure
- all API keys and accounts I need to create
- the advisor state machine and the Firestore collections (from decisions.md)
- the question and goal JSON schemas (from instructions.md)
- how AQI and weather data reach the AI agent
- how the hourly AQI meter gets its data and how Measured vs Forecast is shown

Wait for my approval. After approval, create the project scaffold only (React + TS + Vite + Tailwind + shadcn/ui, FastAPI with /health, .env.example, .gitignore, README) and confirm the frontend can call the backend.

Do not build any feature yet. Do not add excluded features.
```

**Done when**
- [ ] Plan reviewed and approved.
- [ ] Frontend runs locally.
- [ ] Backend runs locally and `/health` responds.
- [ ] Frontend successfully calls the backend.
- [ ] `.env.example` lists every key, no real keys committed.

---

# MODULE 1 — Data Services (Backend)

**Goal:** The backend returns real location, AQI (current + hourly) and weather, normalized and tagged.

**Depends on:** Module 0.

**Build**
- `GET /api/location/resolve` — from coordinates or a city search.
- `GET /api/air-quality/current` — CPCB / data.gov.in first, OpenAQ as backup. Includes AQI, category, PM2.5, PM10, other pollutants, station, timestamp, source, units.
- `GET /api/air-quality/hourly` — next 24 hours from the Open-Meteo Air Quality API. Every hour tagged **Forecast**. Verify available fields before building.
- `GET /api/weather/current` and `GET /api/weather/hourly` — Open-Meteo.
- One normalized internal data model per type (Pydantic). Keep source-specific fields.
- Convert hourly values to the **same AQI standard** as the current reading (Indian National AQI). Label how it was computed.
- Map each hour to a meter band: **Low** 0–100, **Moderate** 101–200, **High** 201+.
- Error handling: provider down, missing pollutant, stale data, no nearby station. Return clear error codes, never fake data.

**Normalized hourly item (example)**
```json
{
  "time": "2026-11-27T14:00:00+05:30",
  "aqi": 185,
  "standard": "Indian NAQI",
  "category": "Poor",
  "band": "Moderate",
  "pm25": 92.4,
  "pm10": 150.1,
  "units": "ug/m3",
  "kind": "forecast",
  "source": "Open-Meteo Air Quality API"
}
```

**Paste to Antigravity**
```
Do Module 1 only (backend data services).

Build these endpoints: /api/location/resolve, /api/air-quality/current, /api/air-quality/hourly, /api/weather/current, /api/weather/hourly.

Rules:
- Current AQI: CPCB / data.gov.in first, OpenAQ as backup. Hourly AQI: Open-Meteo Air Quality API, tagged "forecast". Check the real available fields first and tell me what you find.
- Use one AQI standard (Indian National AQI). Never mix US and Indian AQI.
- Normalize all providers into Pydantic models. Keep source, station, timestamp, units, and measured/forecast tag.
- Map each hour to Low (0-100), Moderate (101-200), High (201+).
- Never fabricate values. Handle provider failures, missing pollutants, stale data, and no nearby station with clear errors.
- All API keys stay on the backend.

Show your plan and diffs first. Then test every endpoint with real calls for Coimbatore and one other city, and show me the results.
```

**Done when**
- [ ] All 5 endpoints return real data.
- [ ] Every value has source, timestamp, units and Measured/Forecast tag.
- [ ] Hourly items include the meter band.
- [ ] Failures return clear errors (tested by simulating a failed provider).
- [ ] No keys exposed anywhere in the frontend.

---

# MODULE 2 — Dashboard UI

**Goal:** One dashboard with the AQI widget, **hourly gradient meter**, and weather widget.

**Depends on:** Module 1.

**Layout**
```
Dashboard
 ├─ Header: location + last updated
 ├─ AQI widget   (big number + category + hourly gradient meter)
 ├─ Weather widget
 ├─ Today's Goals widget   (empty state for now)
 └─ Personal Advisor card  (button disabled/placeholder for now)
```

**Build**
- **Location:** ask for browser location with a one-line reason. If denied, show city search. Must work without permission. Show the selected location and the monitoring station (they are different things; do not imply one station covers every street).
- **AQI widget:** large AQI number, official category + Low/Moderate/High label, Measured tag, source, station, timestamp, PM2.5 / PM10 (and others if available) with units.
- **Hourly AQI meter (custom component):**
  - Strip of hourly segments for the **next 24 hours from the current hour**.
  - Gradient **green → yellow → orange → red** by each hour's AQI.
  - Labels under the strip: **Low**, **Moderate**, **High**.
  - **"Now"** marker and a **best hour** marker (lowest AQI).
  - Tap/hover an hour: time, AQI value, label, **Forecast** tag.
  - Hours without data: grey with "No data".
  - Not colour-only: text labels + AQI number on tap, good contrast.
- **Weather widget:** temperature, feels-like if available, humidity, wind speed/direction, rain chance, short condition, small hourly strip. Context only.
- **Today's Goals widget:** empty state "No goals yet".
- **Advisor card:** short text + one button.
- States: loading skeletons, error messages, "data unavailable", stale-data indicator.
- Design: light background, green/teal accents, blue for environment info, amber/red only for warnings, rounded cards, subtle shadows, mobile-first.

**Paste to Antigravity**
```
Do Module 2 only (dashboard UI).

Build a single dashboard page with: header (location + last updated), AQI widget, hourly AQI meter, weather widget, an empty Today's Goals widget, and a Personal Advisor card.

The hourly AQI meter is a custom React component: 24 hourly segments from the current hour, coloured on a green-to-red gradient, labelled Low / Moderate / High, with a Now marker, a best-hour marker, and a tap/hover tooltip (time, AQI, label, Forecast tag). Missing hours are grey with "No data".

Use real data from the Module 1 endpoints only. Show Measured vs Forecast, source, station and timestamp. Handle loading, error and unavailable states. Location: ask for permission with a one-line reason, with a city-search fallback.

Mobile-first, accessible (not colour-only), light theme with green/teal accents. Show plan and diffs first.
```

**Done when**
- [ ] Dashboard shows real AQI, category, source, station, timestamp.
- [ ] Hourly meter shows a green → red gradient with Low / Moderate / High, Now marker, best-hour marker.
- [ ] Forecast tags visible; missing hours show "No data".
- [ ] Weather widget shows real weather.
- [ ] Works with location denied (city search).
- [ ] Loading and error states work.
- [ ] Looks good on mobile and desktop.

---

# MODULE 3 — Advisor Shell (UI only, no AI)

**Goal:** The full-page Personal Advisor experience with fixed questions, built to be extremely simple. State is saved locally for now.

**Depends on:** Module 2.

**Design principles (most important)**
- **One thing per screen.** One question. Nothing else on screen.
- **Very few words.** Follow the writing limits in Global Rules.
- **Tap to answer.** Big option buttons or chips with icons. Typing only on the last optional step.
- Minimal UI, lots of white space, one accent colour, one primary button.
- Always available: **Back** (previous question) and **Skip** (where optional).
- Progress as small dots or a thin bar. No long step labels.
- The Advisor opens **full-screen**: no widgets, no sidebar. Only Back to dashboard, the question, and the answers.

**Entry screen**

| Saved state | Screen |
|---|---|
| None / expired | "Let's plan your day." → **Start** |
| In progress | "Welcome back." → **Continue** / **Start over** |
| Completed | "Your plan is ready." → **View goals** / **Start over** |

Going Back to the dashboard never loses progress. **Continue** resumes at the exact question.

**Core questions**

**Q1. "What are you doing today?"** — multi-select chips with icons
- Outdoor: Walk / Run · Cycling · Outdoor sports · Kids' park · Pet walk · Gardening · Outdoor shopping
- Travel: School / College · Office · Errands · Hospital / Clinic · Groceries
- Indoor: Work from home · Study · Indoor workout · Cooking · Cleaning · Kids at home · Rest
- Other (short text)

**Q2. Per selected activity, one at a time.** One compact card with three tap rows:
- **When?** Early morning · Morning · Afternoon · Evening · Night · Flexible
- **How long?** <15 min · 15–30 · 30–60 · 1–2 h · 2 h+
- **Fixed or flexible?** Fixed · Can move

Cap at 6 activities; if more are chosen, ask the user to keep their top 6.

**Q3. "Who's at home?"** — multi-select, skippable
Just me · Kids under 5 · Kids 5–12 · Teens · Older adults · Breathing issues · Pregnant
Optional and sensitive. One-line privacy note. Store the minimum.

**Q4. "What do you have?"** — multi-select
Air purifier · AC · Exhaust fan / chimney · Windows that open · None · Not sure

**Q5. "Anything else?"** — optional free text with **Skip**.

**Paste to Antigravity**
```
Do Module 3 only (Advisor UI shell, no AI yet).

Build the full-page Personal Advisor view opened from the dashboard card. It must be extremely simple: one question per screen, very few words, big tappable options with icons, Back and Skip, thin progress indicator, lots of white space, mobile-first.

Implement the entry screen (Start / Continue + Start over / View goals + Start over) and the fixed questions from instructions.md Module 3 (Q1 activities, Q2 per-activity time + duration + fixed/flexible one activity at a time, Q3 household, Q4 equipment, Q5 optional free text).

Save progress in local storage for now (Firestore comes in Module 7). Leaving to the dashboard and returning must show Continue / Start over and resume at the exact question.

Respect the word limits in Global Rules. Show plan and diffs first.
```

**Done when**
- [ ] Advisor opens full-page with no dashboard clutter.
- [ ] One question per screen, tap to answer, Back and Skip work.
- [ ] Multiple activities selectable; Q2 repeats per activity.
- [ ] Leave and return shows Continue / Start over; Continue resumes exactly.
- [ ] Start over clears the session.
- [ ] Text stays within the word limits.
- [ ] Easy to use on a phone.

---

# MODULE 4 — Question Engine (AI)

**Goal:** The AI adds up to **2 short follow-up questions** based on earlier answers.

**Depends on:** Modules 1 and 3.

**Build**
- Backend: `POST /api/advisor/answer` receives answers so far, returns the next question (fixed or AI follow-up) or "ready for goals".
- Gemini decides whether a follow-up is useful and generates it.
- Examples:
  - Picked Run → "Indoor workout okay?" Yes / No / Maybe
  - Picked Cooking → "Use exhaust while cooking?" Yes / No / No exhaust
  - Picked Office (fixed) → "Mask for the commute?" Have one / Need one / No
- Skip anything the app already knows (e.g., "Same equipment as before?").
- Prompts in a separate `prompts/` file.

**Validated question format**
```json
{
  "question_id": "q_followup_1",
  "text": "Indoor workout okay?",
  "type": "single",
  "options": [
    {"id": "yes", "label": "Yes", "icon": "check"},
    {"id": "no", "label": "No", "icon": "x"},
    {"id": "maybe", "label": "Maybe", "icon": "help-circle"}
  ],
  "allow_skip": true
}
```
Reject: more than one question, more than 5 options, text over the word limits, more than 2 follow-ups.

**Paste to Antigravity**
```
Do Module 4 only (AI question engine).

Build POST /api/advisor/answer. It receives the answers so far and returns the next question. Use fixed core questions plus at most 2 AI-generated follow-up questions chosen from the user's earlier answers (examples in instructions.md Module 4).

Use the Google GenAI SDK with Gemini and structured JSON output. Validate with Pydantic: exactly one question, 2-5 options, text within word limits, max 2 follow-ups. Retry once on invalid output, then return a clear error. Keep prompts in a separate prompts/ folder.

Connect the Advisor UI so follow-ups appear in the same one-question-per-screen style. Preserve answers if the AI call fails and show a Retry button.

Test with at least 5 different answer sets and show me the generated questions. Show plan and diffs first.
```

**Done when**
- [ ] Follow-ups appear only when useful, max 2.
- [ ] Follow-ups match the user's earlier answers.
- [ ] Output is always validated; invalid output is rejected and retried once.
- [ ] AI failure shows Retry and keeps all answers.
- [ ] Tested with 5+ different answer sets.

---

# MODULE 5 — Goal Engine (AI)

**Goal:** Turn the answers plus real AQI and weather into 3–7 neat, indoor-first goals.

**Depends on:** Modules 1, 3 and 4.

**Inputs to the AI (all from the backend, never guessed)**
- Answers: activities, times, durations, fixed/flexible, household, equipment, extra note
- Current AQI + hourly AQI (with Measured / Forecast tags)
- Current + hourly weather
- Season / winter flag (Module 8 adds the full rules)
- Past goal history (added / skipped / done) as light personalization

**Rules**
- 3–7 goals, each tied to something the user selected.
- **Indoor-first:** if the relevant hours are Moderate or High, give an indoor goal or an indoor alternative. If Low, outdoor is allowed at the best hour.
- **Fixed / essential trips** are never cancelled. Give a short precaution goal (timing, mask, short exposure).
- **Flexible outdoor activities:** move to the best hour or replace with an indoor version.
- Up to **2 supporting air-care goals** (e.g., run purifier, short airing at the best hour), only when relevant to what the user has or does.
- Ordered by time, no overlaps. Durations = user input + small, clearly labelled estimate.
- No filler, nothing the user didn't select.
- Do not assume morning or evening is best. Use the hourly AQI.
- If hourly data is missing: say so, do not invent a best time.

**Validated goal format**
```json
{
  "goal_id": "g_001",
  "title": "Indoor workout",
  "start_time": "07:30",
  "duration_minutes": 30,
  "place_type": "indoor",
  "linked_activity": "Run",
  "reason": "Outdoor air is High until 10 AM.",
  "tips": ["Keep windows closed."],
  "priority": "high"
}
```
`place_type`: `indoor` | `outdoor_essential` | `outdoor_best_hour`. Max 2 tips.
Backend checks: valid times, no overlaps, durations sensible, text lengths, safety rules. Never show a partial plan as complete.

**Paste to Antigravity**
```
Do Module 5 only (AI goal engine).

Build POST /api/advisor/goals/generate. Input: the user's answers, current and hourly AQI, current and hourly weather, season flag, and past goal history. Output: 3-7 validated goals in the JSON format from instructions.md Module 5.

Follow the rules in Module 5 exactly: indoor-first when hours are Moderate/High, outdoor allowed at the best hour when Low, never cancel fixed essential trips (give precautions instead), at most 2 supporting air-care goals, no goals the user did not select, no overlaps, no invented best hour when hourly data is missing.

Gemini via the Google GenAI SDK with structured JSON. Validate with Pydantic plus custom checks (times, overlaps, durations, text length, safety). Retry once, then return a clear error. Prompts go in prompts/.

Test with 6 scenarios: low AQI, moderate AQI, high AQI, missing hourly data, a user with kids and an older adult, a user with only fixed trips. Show me the outputs. Show plan and diffs first.
```

**Done when**
- [ ] Goals are generated from real AQI and weather.
- [ ] High / Moderate hours produce indoor goals or alternatives; Low hours allow outdoor at the best hour.
- [ ] Fixed trips get precautions, never cancellation.
- [ ] No goals for activities the user didn't pick.
- [ ] All 6 test scenarios look sensible.
- [ ] Missing hourly data is handled without inventing times.
- [ ] No medical claims or "completely safe" wording.

---

# MODULE 6 — Goal Review & Today's Goals

**Goal:** Show goals **one at a time** with **Add / Skip**, then show added goals on the dashboard.

**Depends on:** Modules 2 and 5.

**Goal screen (one per goal)**
```
        07:30 · 30 min
      Indoor workout
  Outdoor air is High until 10 AM.

      [ Add ]      [ Skip ]
```

**Build**
- After the last question: short loading ("Planning your day…"), then the first goal.
- **Add** saves the goal to Today's Goals and moves to the next. **Skip** drops it.
- Optional small "Change time" link (time chips), hidden until tapped.
- Progress dots on top. Back goes to the previous goal.
- Finish screen: "5 goals · 2 h 10 min" + **Done**. If everything is skipped: "No goals added." + **Start over** / **Done**.
- **Done** returns to the dashboard.
- **Today's Goals widget:** goals in time order, each with title, time, duration, checkbox. Total estimated time. Empty state: "No goals yet" + open Advisor button.
- Dashboard prompt "Air changed. Update plan?" when conditions change a lot. Accepting regenerates goals from the saved answers (no re-asking).
- Advisor card button text: **Plan my day** / **Continue** / **View my goals**.

**Paste to Antigravity**
```
Do Module 6 only (goal review and Today's Goals).

After the questions, call the goal engine and show the goals one at a time, full-page and minimal: time + duration, title, one-line reason, and two buttons Add and Skip. Optional hidden "Change time" link. Progress dots and Back.

Add moves the goal into the Today's Goals dashboard widget (time order, checkbox, total time). Skip drops it. Finish screen shows the count and total time with a Done button that returns to the dashboard. Handle the "everything skipped" case.

Add the "Air changed. Update plan?" prompt that regenerates goals from the saved answers without re-asking. Update the Advisor card button text based on state.

Keep state in local storage for now. Show plan and diffs first.
```

**Done when**
- [ ] Goals appear one per screen with Add / Skip.
- [ ] Added goals show in Today's Goals with total time and checkboxes.
- [ ] Skipped goals do not appear.
- [ ] Back works between goals.
- [ ] Finish and "no goals added" screens work.
- [ ] Update-plan prompt regenerates without re-asking questions.

---

# MODULE 7 — Auth & Persistence

**Goal:** Save everything so **Continue / Start over** works anywhere, and goals persist.

**Depends on:** Modules 3 to 6.

**Build**
- **Firebase Authentication:** anonymous sign-in on first visit (no sign-up wall). Optional Google sign-in later.
- **Firestore collections:** `users`, `profiles`, `advisor_sessions`, `daily_goals` (fields in `decisions.md`).
- **Advisor state machine:** `not_started` → `asking` → `reviewing_goals` → `completed`; `expired` when the session is from a previous day.
- Save after **every answer** and **every Add / Skip**.
- Endpoints: `GET /api/advisor/session`, `POST /api/advisor/start` (also used for Start over), `POST /api/advisor/answer`, `POST /api/advisor/goals/{goal_id}/decision`, `GET /api/goals/today`, `PUT /api/goals/{goal_id}`, `GET/PUT /api/profile`.
- Start over clears today's session; old goals stay in history.
- A new day starts a fresh session.
- Profile reuse: remember household and equipment ("Same as before? Yes / Change").
- **Firestore security rules:** each user reads and writes only their own data.
- Backend verifies the Firebase token on every request.
- Replace the local-storage state from Modules 3 and 6.

**Paste to Antigravity**
```
Do Module 7 only (auth and persistence).

Add Firebase anonymous authentication and Firestore. Replace the local-storage advisor state with Firestore: collections users, profiles, advisor_sessions, daily_goals as defined in decisions.md. Implement the advisor state machine (not_started, asking, reviewing_goals, completed, expired).

Save after every answer and every Add/Skip. Continue must resume at the exact question or goal. Start over clears today's session but keeps old goals in history. A new day starts a fresh session. Reuse saved household and equipment with a "Same as before?" step.

Implement the endpoints listed in instructions.md Module 7. The backend must verify the Firebase ID token on every request. Write Firestore security rules so users only access their own documents, and test them.

Show plan and diffs first. Then test: leave mid-questions and return, leave mid-goals and return, finish and return, next-day return.
```

**Done when**
- [ ] Anonymous sign-in works with no login screen.
- [ ] Continue resumes the exact question or goal, even after closing the browser.
- [ ] Start over works and keeps history.
- [ ] New day starts fresh.
- [ ] Goals and checkbox status persist.
- [ ] Security rules block access to other users' data (tested).
- [ ] Backend rejects requests without a valid token.

---

# MODULE 8 — Winter Mode

**Goal:** Make the advice genuinely good for winter smog.

**Depends on:** Module 5.

**Turns on automatically** in the cold season (Nov–Feb, adjust by location), or when temperature is low, or when AQI is High.

**Context signals the AI may use:** temperature, humidity, wind speed, the hourly AQI shape. Cold, still, humid conditions can allow pollution to build up. Treat this as context, **not proof** of how bad the air is.

**Winter guidance (indoor-first)**
- Don't assume morning or evening is best. Use the hourly AQI to pick the window.
- Keep windows closed in High hours. If ventilating, do a **short** airing at the best AQI hour.
- Run the air purifier during cooking and cleaning if available.
- No indoor burning, incense or smoking.
- **Never use charcoal or coal heaters in closed rooms** (carbon monoxide risk). Suggest warm clothing and safe heating.
- Wet-mop or damp-wipe instead of dry sweeping.
- Use the exhaust fan or chimney while cooking.
- Warm indoor workouts and indoor play ideas for kids.
- Essential trips: shortest route, fewer stops, N95/FFP2-type mask if the user has one. Do not overpromise protection.
- Extra careful, non-diagnostic wording for kids under 5, older adults, breathing issues and pregnancy.
- Tone: calm, practical, never alarmist.

**Paste to Antigravity**
```
Do Module 8 only (winter mode).

Add a winter flag computed on the backend (cold season, low temperature, or High AQI). Pass it with temperature, humidity, wind speed and hourly AQI to the goal engine and question engine.

Update the prompts with the winter guidance in instructions.md Module 8. Weather signals are context only, never proof of clean or dirty air. Keep the tone calm and practical. Never recommend charcoal/coal heating in closed rooms; mention the carbon monoxide risk.

Show a small "Winter mode" label on the dashboard when active. Test 4 scenarios (winter + High AQI, winter + Low AQI, non-winter + High AQI, winter + household with kids and older adults) and show me the generated goals. Show plan and diffs first.
```

**Done when**
- [ ] Winter flag turns on and off correctly.
- [ ] Goals visibly change in winter (airing at best hour, purifier use, safe heating, wet-mopping, exhaust use).
- [ ] No claims that weather proves air quality.
- [ ] Extra caution wording appears for sensitive household members without medical advice.
- [ ] All 4 test scenarios look sensible.

---

# MODULE 9 — QA, Polish & Deploy

**Goal:** Prove everything works, polish it, and deploy.

**Depends on:** Modules 0 to 8.

**Test everything for real**
- Data: AQI, hourly, weather, location, failures, stale data, missing hours.
- UI: dashboard, meter, advisor, goals, mobile / tablet / desktop.
- AI: question and goal validation, failures, retries.
- Persistence: all Continue / Start over cases, next-day reset.
- Security: no keys in the browser, token checks, Firestore rules.
- Accessibility: contrast, keyboard, screen reader labels, reduced motion.
- Performance: load time, API efficiency, caching of AQI / weather where safe.

**Deploy**
- Frontend on **Vercel**, backend on **Render**, Firebase for auth and database.
- Environment variables, production API URLs, CORS, separate dev and prod configs.

**Paste to Antigravity**
```
Do Module 9 only (QA, polish, deploy).

Test the whole app end to end against the acceptance checklist in instructions.md Module 9. Fix every issue found. Do not mark anything complete just because the UI exists; verify it works.

Then improve loading speed, error messages, accessibility and mobile layout. Prepare deployment: frontend on Vercel, backend on Render, Firebase for auth and Firestore. Set up environment variables, production URLs and CORS. Give me step-by-step deploy instructions.

Finish with a report: completed features, remaining issues, and deployment steps.
```

**MVP acceptance checklist (all must pass)**
- [ ] Dashboard loads real AQI for the user's location (or chosen city).
- [ ] AQI value, category, source, station and timestamp are visible.
- [ ] Hourly AQI meter shows a green → red gradient with Low / Moderate / High, Now marker, and Forecast tags.
- [ ] Weather widget shows real weather.
- [ ] Advisor opens full-page with minimal UI, one question at a time.
- [ ] Activity, time, duration and fixed/flexible are collected.
- [ ] AI follow-up questions work and are validated.
- [ ] Goals are generated from real AQI + weather + answers, indoor-first.
- [ ] Goals appear one at a time with Add / Skip.
- [ ] Added goals show in Today's Goals with total time; checkboxes persist.
- [ ] Leaving and returning shows Continue / Start over and resumes exactly.
- [ ] A new day starts a fresh session.
- [ ] Winter mode changes the advice.
- [ ] Missing data and AI failures are handled safely.
- [ ] Works on mobile and desktop.
- [ ] No API keys in the browser.

---

## Failure Handling (applies across modules)

- **AQI API down:** clear message. Show a last-known reading only with its time and age visible.
- **Hourly data missing:** say so. No invented best time.
- **AI fails:** friendly error + **Retry**. Answers are preserved.
- **Network lost mid-advisor:** saved answers stay; resume with **Continue**.

## Privacy

- Household and health inputs are optional and minimal, with a one-line privacy note where asked.
- No secrets in the frontend or GitHub.

---

## Project Folder Structure

Keep `decisions.md` and `instructions.md` in the project root.

```
urban-air-guardian/
├── decisions.md
├── instructions.md
├── README.md
├── .env.example
├── .gitignore
├── frontend/
│   ├── src/
│   │   ├── components/   (dashboard widgets, aqi-meter, advisor screens)
│   │   ├── pages/        (Dashboard, Advisor)
│   │   ├── services/
│   │   └── types/
│   ├── public/
│   ├── package.json
│   └── vite.config.ts
├── backend/
│   ├── app/
│   │   ├── api/
│   │   ├── services/     (aqi, weather, location)
│   │   ├── agents/       (question engine, goal engine)
│   │   ├── prompts/
│   │   ├── models/
│   │   ├── schemas/
│   │   └── main.py
│   └── requirements.txt
└── docs/
    └── architecture.md
```

---

## Final Expectation

**Location → AQI + Weather → Short questions → Indoor-first goals → One goal at a time → Today's Goals on the dashboard → Resume anytime.**

A user opens the dashboard, sees the real air quality and the hourly meter at a glance, taps **Plan my day**, answers a few quick taps, adds the goals they like, and leaves with a simple plan that fits the air outside. Quality, accuracy and simplicity matter more than the number of features.