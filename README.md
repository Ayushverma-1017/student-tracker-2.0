# StudyTracker

A polished, local first study dashboard for recording study sessions and seeing progress over time. There are no accounts or login screens. Your sessions, daily goal, and theme are saved in this browser on this device.

## Features

- Log sessions by date and subject, with hours, optional grades, and notes.
- See study time for today, current streak, total hours, milestones, and a 14 day activity chart.
- Set a daily study target and use the built in focus timer.
- Review recent sessions and remove entries when needed.
- Switch between light and dark themes.
- Export a JSON backup of your logs and preferences.

## Run locally

Requires Node.js 18 or newer.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. To create a production build or preview it locally:

```bash
npm run build
npm run preview
```

## Data storage

Study data is kept in this browser's local storage. It does not sync between browsers or devices. Clearing this site's browser data removes the saved sessions, so use **Export backup** to keep a copy. Older guest sessions saved under the previous `studyLogs` key are migrated the first time the dashboard opens.

## Publish with GitHub Pages

The workflow in `.github/workflows/deploy.yml` builds and publishes the site whenever a commit is pushed to `main`. In the repository's **Settings → Pages**, choose **GitHub Actions** as the source if Pages has not been enabled yet. The site uses the repository path when building for Pages.
