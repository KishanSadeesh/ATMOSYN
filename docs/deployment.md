# Deployment Guide — Urban Air Guardian

Architecture:
- **Frontend:** Vercel (Vite + React + TypeScript)
- **Backend:** Render (Python FastAPI)
- **Auth & Database:** Firebase (Anonymous Auth + Cloud Firestore)

---

## 1. Firebase Setup

1. Create a project in [Firebase Console](https://console.firebase.google.com/).
2. **Authentication:** Go to **Build -> Authentication -> Sign-in method** and enable **Anonymous**.
3. **Firestore:** Go to **Build -> Firestore Database -> Create database** (production mode).
4. **Security Rules:** Deploy `firestore.rules` from the repo root:
   ```bash
   firebase deploy --only firestore:rules
   ```
   (Or paste the contents of `firestore.rules` into the Firebase Console Rules tab and click **Publish**.)
5. **Web App Config (for Vercel):** Project Settings -> Your apps -> Add Web App -> copy `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`.
6. **Service Account (for Render):** Project Settings -> Service accounts -> Generate new private key. From the downloaded JSON, note:
   - `project_id` -> `FIREBASE_PROJECT_ID`
   - `client_email` -> `FIREBASE_CLIENT_EMAIL`
   - `private_key` -> `FIREBASE_PRIVATE_KEY`

---

## 2. Backend Deployment (Render)

1. Push your repository to GitHub (ensure `.env` and `serviceAccountKey.json` are **not** committed).
2. In [Render Dashboard](https://dashboard.render.com/), click **New -> Blueprint** (or **New -> Web Service**) and connect your repo.
   - If using **Blueprint**, Render will automatically read `render.yaml` (`rootDir: backend`, `startCommand: uvicorn app.main:app --host 0.0.0.0 --port $PORT`, `healthCheckPath: /health`).
3. Set these Environment Variables in Render:
   - `ENVIRONMENT`: `production`
   - `NVIDIA_API_KEY`: your NVIDIA NIM API key (`nvapi-...`)
   - `NVIDIA_MODEL`: (optional) defaults to `nvidia/nemotron-3.5-bolt-e4b`
   - `DATA_GOV_IN_API_KEY`: (optional) your data.gov.in CPCB key
   - `OPENAQ_API_KEY`: (optional) your OpenAQ v3 key
   - `FIREBASE_PROJECT_ID`: from Firebase service account JSON
   - `FIREBASE_CLIENT_EMAIL`: from Firebase service account JSON
   - `FIREBASE_PRIVATE_KEY`: full private key string from JSON (keep `\n` or paste multiline)
   - `CORS_ORIGINS`: your Vercel frontend URL (e.g. `https://urban-air-guardian.vercel.app`)
4. Deploy and verify `https://<your-render-service>.onrender.com/health` returns `{"status": "healthy", ...}`.

---

## 3. Frontend Deployment (Vercel)

1. In [Vercel Dashboard](https://vercel.com/), click **Add New -> Project** and import your GitHub repository.
2. Set **Root Directory** to `frontend`.
3. Framework Preset: **Vite** (`npm run build`, output directory `dist`).
4. Add Environment Variables:
   - `VITE_API_BASE_URL`: `https://<your-render-service>.onrender.com` (no trailing slash)
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
5. Deploy! `frontend/vercel.json` handles SPA rewrites and security headers.

---

## 4. Post-Deploy Verification

1. Copy your live Vercel URL (e.g. `https://urban-air-guardian.vercel.app`) into Render's `CORS_ORIGINS` env var (comma-separated if you have multiple domains) and redeploy/restart Render if needed.
2. Open the Vercel URL in a browser (and on mobile):
   - Confirm AQI, hourly meter, and weather load for your location or searched city.
   - Open **Plan my day**, answer questions, add goals, refresh the page, and confirm **Continue** / **Today's Goals** persist via Firebase.
   - Open DevTools -> Network / Sources and confirm no backend API keys (`GEMINI_API_KEY`, `OPENAQ_API_KEY`, `DATA_GOV_IN_API_KEY`, `FIREBASE_PRIVATE_KEY`) appear in the browser.
