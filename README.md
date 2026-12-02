# Daylight Task Tracker

An open, shared task tracker with a calendar, categories, priorities, daily notes, history, charts, and PDF/HTML exports. This Git copy has **no login or password**. Anyone who can reach a deployed copy can view and edit its task list.

## Run locally in VS Code

1. Install [Node.js](https://nodejs.org/) 22.13 or newer.
2. Open this folder in VS Code.
3. Choose **Terminal → Run Task → Run Daylight Task Tracker**. You can also run `./Run-Daylight-Tracker.cmd` in the VS Code terminal.
4. Open **http://localhost:5173/tracker.html** when the terminal says the server is ready.

The run file installs dependencies if needed, prepares the local D1 database, and starts the development server. Keep the terminal open while using the app; press **Ctrl+C** to stop it. Local task data persists in the ignored `.wrangler/state` folder. It is separate from the live Daylight site and is not added to Git.

To check the production build, run `npm run build`.

## Project files

- `public/tracker.html` — tracker UI and browser JavaScript.
- `app/api/` — shared-board and JSON backup endpoints.
- `db/` and `drizzle/` — D1 schema and initial migration.
- `Run-Daylight-Tracker.cmd` and `run-tracker.ps1` — local launcher.
- `.openai/hosting.json` — D1 binding for a new Sites project, with no existing Site ID.

## Share or deploy

The local URL is available only on your computer. A deployed copy needs a host that runs the server routes and provides a Cloudflare D1 database; GitHub Pages alone cannot run this app. The source is configured for a new Sites deployment. Assign a new Site ID, set that Site's access to public, and publish it through the Sites workflow, or adapt the Worker setup for another compatible host. Hosting access settings are separate from the app code.

This repository contains code only. It does not include the original hosted task list, notes, database, passwords, or device backups. A new deployment starts with an empty shared board. The Git copy deliberately has no access check, so every visitor to that deployment can add, edit, and delete tasks.

## Put it on GitHub

This folder is already a local Git repository on the `main` branch. Create an empty **public** repository on GitHub. Leave GitHub's **Add a README file**, **Add .gitignore**, and **Choose a license** options unchecked, since this folder already contains the project files. Then run these commands in this folder:

```sh
git add .
git commit -m "Add Daylight Task Tracker"
git remote add origin https://github.com/DSK150803/Daylight-Task-Tracker.git
git push -u origin main
```

The `.gitignore` excludes dependencies, builds, local database files, and backup data. Check `git status` before each push.
