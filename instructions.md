# URBAN AIR GUARDIAN — Master Development Instructions

- **Role:** Senior Full-Stack Engineer, AI Systems Architect, GenAI Engineer, UI/UX Designer and QA Engineer
- **Project:** Urban Air Guardian
- **Platform:** Google Antigravity
- **Primary Goal:** Build a production-quality, GenAI-powered Urban Air Quality Assistant that helps individuals and families understand environmental conditions and automatically creates personalized daily activity routines.

---

## 1. Your Role and Responsibilities

You are an experienced AI engineering and full-stack team. Treat this as a professional software product, not a basic college prototype.

You are responsible for:

- Scalable architecture
- Professional React frontend
- Reliable FastAPI backend
- Real air quality and weather integration
- An intelligent AI agent
- The personalized activity questionnaire
- Structured daily routine generation
- Firebase authentication and database
- Accurate charts and maps
- Testing, security and data accuracy
- Usability and overall quality

**Read and follow `decisions.md` before implementing any major feature.** It is the source of truth for technologies and architecture. Do not replace chosen technologies without explaining why and getting approval.

---

## 2. Product Vision

Urban Air Guardian must answer one question:

> "Considering the current air quality, weather and my daily activities, what should I do today to reduce unnecessary exposure to air pollution?"

It must understand the user's actual plans **before** giving recommendations. It must not simply show AQI or give generic advice.

**Main product experience:**

1. Understand the user.
2. Ask what activities they plan to do.
3. Collect activity-specific details.
4. Understand household requirements.
5. Retrieve current environmental data.
6. Analyze everything together.
7. Generate a personalized daily routine.
8. Show actionable tasks with estimated durations.
9. Let the user track task completion.
10. Reassess and regenerate when conditions change.

**The AI routine generator is the highest-priority feature.**

---

## 3. Application Modules

### MODULE 1: Air Quality Dashboard

A professional overview of environmental conditions.

**Required information:** current AQI, AQI category, PM2.5, PM10, NO2 / CO / SO2 / O3 when available, selected location, monitoring station, last updated timestamp, weather conditions, temperature, humidity, wind speed, hourly forecasts.

**Components:** main AQI indicator, pollutant cards, hourly AQI line chart, PM2.5 vs PM10 comparison, weather card, location + station info, data freshness indicator.

**Requirements:**
- Use actual API data only.
- Clearly distinguish measurements from forecasts.
- Show data source and measurement timestamps.
- Handle missing pollutants.
- Never generate random values to simulate live readings.
- Show API errors clearly; if data is unavailable, say it could not be retrieved.

---

### MODULE 2: AI-Powered Personalized Activity Questionnaire

> **THIS IS THE MOST IMPORTANT MODULE. Spend the most development effort here.**

It must feel like an intelligent personal assistant: a multi-step, conditional questionnaire with selectable options. Not a basic form with a few text fields.

#### 2.1 Opening message

When the user opens the AI Routine Generator, show:

> "Let's plan your day based on your local air quality and weather conditions.
>
> I'll understand the activities you want to complete, your schedule and your household requirements. Then I'll create a personalized routine to help you make informed decisions about outdoor and indoor activities."

Prominent button: **Create My Daily Routine**. On click, start the questionnaire.

#### 2.2 Question 1 — What activities are you planning today?

Multi-select, visually attractive activity cards with icons. Include a custom activity option.

**Outdoor Activities:** morning walking · running or jogging · cycling · outdoor exercise · outdoor sports · taking children to a park · walking pets · gardening · outdoor shopping · visiting friends or family · other outdoor

**Travel and Daily Responsibilities:** going to school or college · going to the office · commuting to work · household errands · visiting a hospital or clinic · shopping / groceries · other necessary travel

**Indoor Activities:** working from home · studying · indoor exercise · cooking · cleaning the house · spending time with children · resting or relaxing · other indoor

The assistant must classify each activity as **indoor, outdoor or travel**.

#### 2.3 Question 2 — When will you do these activities?

Options: Early morning (5–8 AM) · Morning (8–11 AM) · Afternoon (11 AM–3 PM) · Evening (3–6 PM) · Night (6 PM onwards) · Flexible.

- Allow different time slots for different activities.
- **Do not assume morning or evening automatically has better air quality.** Compare the chosen time with hourly AQI forecasts.

#### 2.4 Question 3 — How long will each activity take?

Options: less than 15 min · 15–30 min · 30–60 min · 1–2 hours · more than 2 hours · custom.

Collect duration **per activity**, not one duration for the whole day.

#### 2.5 Question 4 — Who is part of your household?

"Who should we consider while preparing your daily air quality routine?" (multi-select)

Myself · children below 5 · children 5–12 · teenagers · adults · older adults · people with asthma · people with other respiratory or heart-related conditions · people particularly sensitive to air pollution · pregnant household members

- Users may skip personal details.
- Treat health information as sensitive.
- Collect only what is necessary and provide privacy controls.

#### 2.6 Question 5 — What is your indoor environment like?

"Which of the following facilities are available in your home?"

HEPA air purifier · air conditioner · exhaust fan · kitchen chimney · indoor ventilation system · windows that can be opened · indoor plants · none of these · not sure

- Recommendations must reflect the equipment actually available.
- Never claim ordinary indoor plants replace air filtration.

#### 2.7 Question 6 — What is your location?

Options: use current location · search for a city · select a monitoring station (where available) · enter manually.

- Request geolocation only when the user chooses it.
- Display the selected location and its associated monitoring station.

#### 2.8 Question 7 — Any additional preferences?

"Is there anything else I should consider while planning your day?" (free text)

Examples: "I cannot change my office timings." · "My child has outdoor school activities." · "I need to walk my dog in the morning." · "I do not have an air purifier." · "I prefer indoor workouts." · "I have to travel during afternoon hours."

The AI must understand these and use them when generating the routine.

#### 2.9 Questionnaire experience

- Step-by-step navigation and progress indicator
- Selectable activity cards, multi-select, clear selected state
- Conditional follow-up questions
- Back and Continue buttons
- Input validation
- Custom activity support
- Save and edit
- Mobile-friendly

Don't overwhelm users. Show follow-ups only when relevant:
- Running → ask workout duration and preferred timing.
- Grocery shopping → ask expected time and whether schedule is flexible.
- Working from home → ask if they want indoor air quality recommendations.

**Do not ask unnecessary questions.**

---

### MODULE 3: AI Agent and Intelligent Routine Generator

The AI agent acts as a personal air quality planning assistant. It must use **real backend AI integration**. A set of hardcoded recommendations is not acceptable.

#### 3.1 Agent input (structured)

- **User:** preferences, selected location, household composition, available indoor equipment
- **Activities:** selected activities, category, preferred time, duration, schedule flexibility, custom requirements
- **Air quality:** current AQI, category, PM2.5, PM10, other pollutants, monitoring station, measurement timestamp, forecast data (if available)
- **Weather:** temperature, humidity, wind speed, wind direction, precipitation, hourly forecast

#### 3.2 Agent responsibilities

- Understand planned activities and identify outdoor exposure
- Analyze current AQI and hourly AQI forecasts
- Consider weather conditions and household-specific needs
- Identify activities that can be rescheduled and suggest better timings
- Recommend indoor alternatives when appropriate
- Generate an ordered daily routine with actionable tasks
- Estimate task durations
- Explain why each task is recommended
- Identify tasks that cannot reasonably be postponed
- Generate a concise daily summary

#### 3.3 Routine generation rules

- The routine must be practical. Do not blindly recommend avoiding every outdoor activity.
- **Essential activities:** give practical precautions and reasonable alternatives.
- **Flexible activities:** suggest a better time based on forecasts.
- **Indoor activities:** give relevant indoor air quality recommendations.
- **Children or older adults:** apply additional caution.
- **Declared respiratory or cardiovascular conditions:** no medical decisions; conservative, non-diagnostic guidance only.
- **Never claim an activity is completely safe based on a single AQI measurement.**

#### 3.4 Structured AI output

The AI must return validated JSON. Target structure:

```json
{
  "routine_title": "Your Personalized Daily Routine",
  "location": "Selected Location",
  "generated_at": "ISO-8601 timestamp",
  "aqi_context": {
    "value": 185,
    "category": "Unhealthy",
    "standard": "Clearly identified AQI standard",
    "source": "Actual data provider",
    "timestamp": "Actual measurement timestamp"
  },
  "weather_context": {
    "temperature": 25,
    "humidity": 70,
    "wind_speed": 8,
    "description": "Available weather description"
  },
  "daily_summary": "Personalized summary based on the user's activities.",
  "tasks": [
    {
      "task_id": "task_001",
      "title": "Postpone outdoor running",
      "description": "Consider an indoor workout while outdoor pollution remains elevated.",
      "category": "Exercise",
      "scheduled_time": "08:00",
      "estimated_duration_minutes": 30,
      "priority": "High",
      "location_type": "Indoor",
      "action_type": "Alternative",
      "reason": "The available environmental data indicates elevated outdoor pollution.",
      "precautions": [
        "Choose a suitable indoor activity.",
        "Reassess outdoor conditions before exercising outside."
      ],
      "is_completed": false
    }
  ],
  "alternative_suggestions": [],
  "important_notes": []
}
```

This is illustrative only. Actual AQI and weather values must come from the backend. The backend must validate all AI-generated JSON with **Pydantic** before sending it to the frontend.

#### 3.5 Task estimation

Each task must contain: estimated start time, estimated duration, priority, activity category, required precautions, reason for recommendation, completion status.

- Base durations on the user's supplied activity duration plus reasonable task assumptions.
- Clearly differentiate: **user-provided duration**, **AI-estimated preparation time**, **AI-recommended scheduling**, **actual completion time**.
- Do not present estimated exposure reductions or health benefits as measured facts.
- If no reliable exposure model exists, **do not generate numerical exposure reduction percentages.**

#### 3.6 Routine quality

- Not repetitive or generic. Every task must relate to the user's actual answers.
- Example: if the user selects morning running, taking children to school, grocery shopping and evening walking, create four relevant activity-specific recommendations using the AQI and weather forecasts.
- Do not generate activities the user never selected.
- Easy to understand and realistically achievable.

---

### MODULE 4: AI Family Air Shield

A dedicated family-oriented section.

Include: household member profiles, age-group preferences, environmental sensitivity considerations, indoor air quality facilities, family-oriented recommendations.

- Household information adjusts routine recommendations (e.g., children + older adults → extra caution for outdoor activities).
- No diagnosis, treatment or medication recommendations.
- Use recognized public-health guidance.
- Do not expose sensitive household information unnecessarily.

---

### MODULE 5: Indoor Air Quality Advisor

Considers: outdoor AQI, available facilities, cooking practices, ventilation, indoor smoke, dust, air purifier availability.

Practical suggestions:
- Avoid indoor smoking and burning.
- Use kitchen exhaust while cooking where appropriate.
- Use a correctly sized HEPA purifier if available.
- Reduce dust through suitable cleaning.
- Keep windows closed when outdoor pollution is high, while ensuring adequate safe ventilation.
- Ventilate when outdoor air is comparatively better.

Do **not** claim the app measures indoor AQI unless an indoor sensor is connected. Label these as recommendations, not indoor measurements.

---

### MODULE 6: AI Air Quality Chat Assistant

A conversational assistant. Example questions:
- What does my current AQI mean?
- Can I go for a walk this evening?
- What precautions should my children take?
- How should I manage indoor air quality?
- Should I postpone my outdoor workout?
- Why did you recommend changing my schedule?
- Can you regenerate my daily routine?

It must:
- Have access to relevant user-approved context and current environmental data
- Use the same backend data services as the dashboard and routine generator
- Give clear, concise answers and explain its recommendations
- Avoid unsupported medical claims
- Say when information is unavailable
- Distinguish current readings from forecasts
- Offer practical alternatives

Do not implement a separate Pollution Impact Explainer module.

---

### MODULE 7: Charts, Maps and Historical Data

**Recharts:** AQI trends, PM2.5 trends, PM10 trends, hourly air quality, available weather trends.

**Leaflet + OpenStreetMap:** selected location, available monitoring stations, geographic distribution of stations.

Do not display unsupported station measurements or invented locations.

---

## 4. AI System Quality and Safety Rules (Mandatory)

### Environmental data accuracy
- Never fabricate AQI values, pollutant concentrations or weather conditions.
- Never present a forecast as a measured observation.
- Always include timestamps and identify the source.
- Handle stale or missing information.
- Never treat weather alone as an AQI measurement.

### AI accuracy
- Ground recommendations in supplied environmental data.
- Use structured inputs and structured outputs.
- Validate generated JSON; reject invalid or incomplete outputs.
- Avoid generic recommendations unrelated to user activities.
- Do not invent medical facts or claim guaranteed health protection.
- Do not imply an AQI category guarantees safety for every person.

### Fallback behavior

**If the AQI API fails:**
- Inform the user.
- Show the last available reading only if its timestamp is visible and its age is clearly communicated.
- Never silently substitute random values.
- Avoid making current-condition claims.

**If the AI service fails:**
- Show an understandable error and allow retry.
- Preserve questionnaire responses.
- Never display a partially generated routine as complete.

**If forecast data is unavailable:**
- Use current measurements with a clear limitation.
- Do not invent the best time of day.

---

## 5. UI/UX Design Requirements

The app must look like a professional environmental intelligence platform.

**Visual direction:** white or light neutral background · green and teal primary accents · blue for environmental information · amber and red for meaningful warnings · consistent spacing · clean typography · subtle shadows · rounded cards · modern icons · clear data hierarchy.

**Main navigation:**
1. Dashboard
2. My Daily Routine
3. Family Air Shield
4. Indoor Air Advisor
5. AI Assistant
6. Air Quality History
7. Profile and Settings

The daily routine generator must be prominent and easy to reach.

**Routine page** (design as an intelligent daily planner):
- Daily AQI summary and weather summary
- Personalized routine overview
- Timeline of recommended tasks
- Estimated task duration and priority indicators
- Completion checkboxes
- Activity-specific explanations
- Alternative suggestions
- Regenerate routine button

Visually differentiate: **outdoor**, **indoor**, **essential**, **flexible** and **precautionary** tasks. The user should understand the whole day at a glance.

---

## 6. Development Workflow for Google Antigravity

Follow this sequence. **Do not implement the whole application in one unreviewed operation.** Build one module at a time and show the plan and code diffs for review.

**Phase 1 — Project Analysis**
Read `decisions.md` and this file fully · inspect the existing project · identify missing components · create a detailed implementation plan · list required API credentials and dependencies · present the architecture · don't overwrite working code without inspecting it.

**Phase 2 — Project Foundation**
Initialize React + TypeScript + Vite · configure Tailwind CSS · install UI dependencies · set up reusable component architecture · configure FastAPI · connect frontend and backend · configure environment variables · set up Git.

**Phase 3 — Frontend Development**
Landing page · dashboard · AQI and weather components · main navigation · activity questionnaire · routine timeline · Family Air Shield · Indoor Air Advisor · AI chat interface · responsive layouts for mobile, tablet and desktop.

**Phase 4 — Backend Development**
FastAPI app · AQI data service · weather data service · data normalization · user profile endpoints · questionnaire processing · AI routine generation endpoint · routine storage · task completion endpoints · error handling and validation.

**Phase 5 — AI Agent Development**
Build and test the agent separately before integrating. Verify: questionnaire interpretation, environmental context handling, activity classification, routine generation, task duration estimation, priority assignment, alternative suggestions, structured JSON validation, failure handling.

**Phase 6 — Database Integration**
Firebase Authentication · Firestore user profiles · household profiles · activity preferences · generated routines · task status · historical records · verify security rules.

**Phase 7 — API Integration**
Integrate real environmental data. Test: AQI retrieval, weather retrieval, location selection, missing measurements, API failures, data freshness, forecast availability.

**Phase 8 — Quality Assurance**
Test: navigation, authentication, form validation, questionnaire state, API communication, AI responses, JSON validation, routine generation, task completion, data persistence, mobile responsiveness, error handling, security.
**Do not mark a feature complete just because its UI is visible. Verify that it actually works.**

**Phase 9 — Final Optimization**
Improve loading performance, error messages, accessibility, responsive design, component reusability, API efficiency, AI response quality, data consistency. Deliver a final report with completed features, remaining issues and deployment instructions.

---

## 7. Code Quality Requirements

**Frontend:** TypeScript types and interfaces · avoid unnecessary `any` · reusable components · API services separate from UI · avoid oversized components · handle loading, empty and error states · use environment variables properly.

**Backend:** modular routers · business logic separate from route handlers · Pydantic models · async HTTP where appropriate · validate all external API responses · proper exception handling · never expose credentials · structured logging.

**AI:** prompts separate from application logic · structured outputs · validate every routine · keep environmental data separate from AI-generated text · never let the model invent external measurements.

**Database:** consistent collection structures · enforce authentication · validate data ownership · avoid storing unnecessary sensitive information.

---

## 8. Testing and Acceptance Criteria

The MVP is ready for demo only when all of these work:

- [ ] A user can access the dashboard.
- [ ] The app retrieves real AQI data from a supported provider.
- [ ] The app retrieves weather data.
- [ ] The user can select a location.
- [ ] The user can complete the activity questionnaire.
- [ ] The questionnaire supports multiple activity selections.
- [ ] Relevant follow-up questions appear.
- [ ] The backend receives structured questionnaire responses.
- [ ] The AI agent receives actual environmental context.
- [ ] The agent generates a personalized routine.
- [ ] The routine has relevant tasks and estimated durations.
- [ ] The user can see why each task was recommended.
- [ ] The user can mark tasks as completed.
- [ ] Routines are saved in Firestore.
- [ ] The user can regenerate a routine.
- [ ] Missing environmental data is handled safely.
- [ ] The app works on mobile and desktop.
- [ ] API keys are not exposed to the browser.

---

## 9. Strict Development Restrictions

**Do not build:** Low-Emission Daily Planner · Pollution Impact Explainer · Community Clean Air Challenges · Community Leaderboard · Community Reward System.

**Also do not:**
- Turn the app into a generic weather dashboard.
- Build a chatbot that only returns generic text.
- Hardcode AQI values in production.
- Generate random environmental readings.
- Fabricate monitoring station data.
- Generate arbitrary schedules without understanding the user's activities.
- Force users to perform every suggested activity.
- Recommend that users ignore essential responsibilities.
- Claim medical certainty.
- Expose secrets in frontend code or GitHub.
- Install unnecessary packages or add frameworks without a clear reason.
- Make destructive changes without inspecting the existing implementation.

---

## 10. Final Expectation

The product must show genuine AI-powered personalization.

**USER INPUT → INTELLIGENT QUESTIONNAIRE → ENVIRONMENTAL DATA COLLECTION → AI CONTEXT ANALYSIS → PERSONALIZED ROUTINE GENERATION → TASK ESTIMATION → DAILY TASK TRACKING**

A user should open Urban Air Guardian in the morning, select their planned activities, answer a few relevant questions and receive a practical routine that reflects their local environmental conditions. Every recommendation must be understandable, relevant and actionable.

The app should feel like a personal AI air quality assistant, not a collection of disconnected dashboard components.

Prioritize functional quality, accurate data, useful AI reasoning, professional UI/UX and reliable architecture. **Quality and correctness matter more than the number of features.**

---

## Recommended Project Folder Structure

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
│   ├── public/
│   ├── package.json
│   └── vite.config.ts
├── backend/
│   ├── app/
│   │   ├── api/
│   │   ├── services/
│   │   ├── agents/
│   │   ├── models/
│   │   ├── schemas/
│   │   └── main.py
│   └── requirements.txt
└── docs/
    └── architecture.md
```

---

## First Prompt to Give Antigravity

```
Read both decisions.md and instructions.md completely before starting development.

Act as a senior AI architect and full-stack development expert.

First, analyze the requirements and prepare a detailed implementation plan.

Pay special attention to the AI-powered Personalized Activity Questionnaire and Daily Routine Generator. This is the core functionality and must receive the highest development priority.

Before writing code:
- Explain the complete system architecture.
- Identify all required API credentials.
- Design the frontend and backend folder structures.
- Define the AI agent workflow.
- Design the questionnaire and its conditional questions.
- Define the structured JSON schema for generated routines.
- Explain how AQI and weather information will reach the AI agent.

Do not start implementing everything immediately. First present the architecture and implementation plan for review.

Follow the two project documents as the source of truth. Do not introduce excluded features or unnecessary technologies.
```