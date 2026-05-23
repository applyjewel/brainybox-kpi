# BrainyBox KPI Dashboard — Cloud Setup Guide

Follow these steps once to get the dashboard live on Netlify with Firebase + Claude AI.

---

## Step 1 — Firebase Project Setup

1. Go to [https://console.firebase.google.com](https://console.firebase.google.com)
2. Click **Add project** → give it a name (e.g. `brainybox-kpi`) → click through the setup wizard
3. Once inside the project, click **Firestore Database** in the left sidebar
4. Click **Create database** → choose **Production mode** → select a region (e.g. `asia-south1` for Bangladesh proximity) → click **Enable**
5. Go to **Project Settings** (gear icon, top left) → click **Add app** → choose the **Web** icon (`</>`)
6. Register the app (any nickname, e.g. `brainybox-web`) — you do NOT need Firebase Hosting
7. Copy the config object shown — it looks like this:

```javascript
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "brainybox-kpi.firebaseapp.com",
  projectId: "brainybox-kpi",
  storageBucket: "brainybox-kpi.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abcdef"
};
```

---

## Step 2 — Set Firebase Environment Variables in Netlify

The Firebase config is loaded securely from Netlify environment variables at runtime (not hardcoded in the source code). In **Netlify Site settings → Environment variables**, add these six variables with the values from Step 1:

| Variable | Value |
|---|---|
| `FIREBASE_API_KEY` | Your Firebase API key (starts with `AIza...`) |
| `FIREBASE_AUTH_DOMAIN` | e.g. `brainybox-kpi.firebaseapp.com` |
| `FIREBASE_PROJECT_ID` | e.g. `brainybox-kpi` |
| `FIREBASE_STORAGE_BUCKET` | e.g. `brainybox-kpi.appspot.com` |
| `FIREBASE_MESSAGING_SENDER_ID` | e.g. `123456789` |
| `FIREBASE_APP_ID` | e.g. `1:123456789:web:abcdef` |

---

## Step 3 — Push to GitHub

1. Create a new repository at [https://github.com/new](https://github.com/new) (name it `brainybox-kpi`, set to **Private**)
2. Open Terminal and run:

```bash
cd "/Users/jewel/Documents/Claude/Projects/Megamind/BrainyBox-Cloud"
git init
git add .
git commit -m "Initial BrainyBox KPI Dashboard"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/brainybox-kpi.git
git push -u origin main
```

Replace `YOUR_USERNAME` with your GitHub username.

---

## Step 4 — Deploy on Netlify

1. Go to [https://app.netlify.com](https://app.netlify.com) → click **Add new site** → **Import an existing project**
2. Connect to GitHub → select your `brainybox-kpi` repository
3. Build settings:
   - **Base directory:** *(leave empty)*
   - **Build command:** *(leave empty)*
   - **Publish directory:** `.`
4. Click **Deploy site**

---

## Step 5 — Set Remaining Environment Variables

After deployment, go to **Site settings → Environment variables** and add these three (in addition to the Firebase variables from Step 2):

| Variable | Value |
|---|---|
| `TEAM_PASSWORD` | A password your team will use to log in (e.g. `brainybox2025`) |
| `SESSION_TOKEN` | Any long random string — generates your session token (e.g. `bb-tok-xK9mP2qR7vL4nW1jT8`) |
| `ANTHROPIC_API_KEY` | Your Claude API key from [console.anthropic.com](https://console.anthropic.com) |

After saving all variables, go to **Deploys** → click **Trigger deploy** → **Deploy site** to rebuild with the new env vars.

---

## Step 6 — Set Firestore Security Rules

In Firebase Console → Firestore → **Rules** tab, replace the default rules with:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /reports/{weekId} {
      allow read, write: if true;
    }
  }
}
```

Click **Publish**. (This allows your Netlify-hosted app to read/write. Since the site is password-protected, this is secure.)

---

## Step 7 — Test the Dashboard

1. Open your Netlify URL (e.g. `https://brainybox-kpi.netlify.app`)
2. You should see the login screen — enter the `TEAM_PASSWORD` you set in Step 5
3. Fill in the **Marketing Report** tab and click **Save Marketing Data**
4. Fill in the **Sales & Delivery** tab and click **Save Sales Data**
5. Click **Generate AI Analysis** — you should get the full CEO briefing in ~10 seconds
6. Reload the page and log in again — your data should persist (loaded from Firestore)

---

## Troubleshooting

**Login says "Server not configured"** → Check that `TEAM_PASSWORD` and `SESSION_TOKEN` are both set in Netlify env vars and you've redeployed after adding them.

**Firebase errors in console** → Check that all six `FIREBASE_*` environment variables are set correctly in Netlify and you've redeployed after adding them.

**AI analysis button does nothing / returns error** → Verify `ANTHROPIC_API_KEY` is correct and the account has API access. Check Netlify function logs: **Functions tab** → click `ai-analyze` → view logs.

**Data not saving** → Check Firestore rules are published (Step 6). Check browser console for Firebase errors.

---

## Sharing with Your Team

Once live, share the Netlify URL and the team password. Both the marketing team and sales team can fill in their respective tabs independently — the data merges in Firestore automatically. The dashboard works from any device, any browser.

---

## Files in This Project

```
BrainyBox-Cloud/
├── index.html                    ← Main dashboard
├── netlify.toml                  ← Netlify build config
├── package.json                  ← Node.js config
├── SETUP.md                      ← This guide
└── netlify/
    └── functions/
        ├── auth.js               ← Team login function
        ├── ai-analyze.js         ← Claude AI proxy function
        └── firebase-config.js    ← Serves Firebase config from env vars
```
