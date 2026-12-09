# StudyTracker Pro

A React and Express study tracker with account-based study logs, progress charts, daily goals, streaks, achievement badges, and a focus timer.

## Features

- Register and sign in with bcrypt password hashing and signed JWT sessions in HttpOnly cookies.
- Save study logs to the signed-in account, or use a separate local guest log.
- Track study time by subject and date, grades, and notes.
- View the last 14 calendar days, subject totals, and per-study-day averages.
- Set an account-specific daily goal and color theme.
- Earn badges from your entries, accumulated hours, and longest historical streak.
- Use the focus timer without an account.

## Requirements

- Node.js 18 or newer
- npm

## Run in development

Install dependencies:

```bash
npm install
```

Start the API in one terminal:

```bash
npm run server
```

Start Vite in a second terminal:

```bash
npm run dev
```

Open <http://localhost:5173>. Vite proxies `/api` requests to the API at port 3000.

## Build and run

```bash
npm start
```

This builds the React app and starts Express on port 3000. Express serves the built app and its API from the same origin. To build without starting the server, use `npm run build`.

For production, set `NODE_ENV=production` and provide a unique `JWT_SECRET` with at least 32 random bytes before starting the server. The server refuses to start in production without it. For example, generate a value with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"
```

Set `PORT` to change the server port. The default is 3000.

## Deploy to Render

The repository includes a Render Blueprint in `render.yaml`. Connect this GitHub repository as a Blueprint in Render and apply it to create the web service. It builds from `main`, provisions a generated JWT secret, and mounts persistent storage for the JSON database.

The Blueprint uses a paid web service and a persistent disk because Render's free web services lose local file changes on restarts and deploys. Render currently lists persistent disk storage at $0.25 per GB per month; compute is billed separately. Review the current [Render pricing](https://render.com/pricing) before applying the Blueprint.

## Data and privacy

The API stores accounts, password hashes, study logs, themes, and daily goals in `data/database.json`. That file is created on first start and is ignored by Git so local account data is not committed. Back it up before moving or deleting the project. The JSON file works for a single-server student project; use a managed database before running multiple server instances.

Guest study logs are stored separately in the browser. Existing local-only logs are preserved as guest logs on the first run of this version.

## API

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Create an account |
| `POST` | `/api/auth/login` | Sign in |
| `GET` | `/api/logs` | List the signed-in user's logs |
| `POST` | `/api/logs` | Add a study log |
| `DELETE` | `/api/logs/:id` | Delete one of the signed-in user's logs |
| `GET` | `/api/user/profile` | Read profile, theme, and goal |
| `PUT` | `/api/user/profile` | Update display name, theme, or goal |

Login and registration set a seven-day, HttpOnly, SameSite=Lax session cookie. The browser never exposes new session tokens to JavaScript. Existing bearer-token sessions from earlier versions are accepted once and upgraded to a cookie. User passwords are never returned by the API. Serve production traffic over HTTPS.
