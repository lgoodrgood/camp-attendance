# Camp Attendance

[Open the GitHub Pages demo](https://lgoodrgood.github.io/camp-attendance/)

Use the sidebar switch to try Admin or User mode. The demo starts with fictional accounts and saves changes in this browser only. Anyone can switch roles. Use sample information only. Clearing site storage resets the demo.

Run `npm test` and `npm run build` after editing the app. Commit the generated `docs/` directory with the source and push to main. Pages serves only that directory. The build copies only the sample seed, never the local store.

# Camp Calendar — local prototype

A private, event-based attendance calendar for a shared location. The prototype uses modern JavaScript (ES modules), CSS and Node.js (18 or newer), with no npm dependencies, no build step, no database and no external services.

## Run it on your computer

1. Extract the ZIP into your Documents folder. You should have a `Documents/Camp Calendar` folder.
2. If needed, install Node.js 18 or newer from https://nodejs.org/ (use a supported LTS release).
3. On macOS, double-click **Launch Camp Calendar.command**. If macOS blocks the downloaded launcher, open Terminal in the folder and run `node server.mjs --open`. On Windows, double-click **Launch Camp Calendar.bat**. On Linux, run `node server.mjs --open` from the folder.
4. The app opens in your browser at **http://127.0.0.1:4173**. Keep the terminal window running. Press Ctrl+C to stop.

## Try the demo accounts

- Administrator: `admin@example.com`
- Member: `member@example.com`

The local demo automatically signs in as administrator on each load. To test another account, sign out, then select an account or enter its email. The demo shows the generated verification code instead of actually emailing it. Click "Use code", then "Sign in". The member can see the calendar, view attendance details and submit their own stays. The administrator can additionally edit/delete stays, create/edit/delete events, and maintain the approved email list.

## Data and behavior

- Sample data is seeded into `data/store.json` when the server first launches. Changes are persisted to that JSON file, not to a database.
- To reset the demo, **stop the server**, delete `data/store.json` and relaunch. The initial sample data is restored from `data/seed.json`.
- Events accept submissions through the end date in Toronto time, then automatically become inactive. Existing stays remain visible. Events have inclusive start/end dates; a stay must be within its event. Multiple separate or overlapping stays are allowed. Members can edit their own stays while the event is active. Additional stays for the same event require confirmation. Administrators can edit or delete any stay. All approved members can see stay notes.
- Morning arrivals begin at the left edge of a calendar day, evening arrivals at the middle. Morning departures end at the middle and evening departures at the right edge. Nights are calculated by the date difference; the daily number shows distinct members staying overnight. Same-day morning-to-evening visits are supported.
- The calendar defaults to the sample Deer Hunt 2027 so there is something to see immediately. Use the arrows to move one month at a time, or select an event to jump to its starting month.
- Authentication is intentionally **demo-only**. No emails are sent. The server enforces the whitelist and administrator privileges. The demo admin token is cached in session storage and renewed on expiry. Manual sign-ins are held in memory only. The server also expires sessions after 30 minutes idle or 8 hours total. Changes to whitelist access take effect on the next request.
- Server binds to localhost only. **Do not deploy this version publicly**: the demo verification code is returned directly to the browser. Real email delivery, production authentication controls and a production-grade datastore would be required before deployment.

## Source layout
- `server.mjs` — local HTTP API, authentication and JSON data storage
- `public/` — modern browser frontend and calendar
- `data/seed.json` — sample events, members and attendance

Run `npm test` to exercise the API using its built-in Node test runner. No packages need to be installed. To use another unused local port: `PORT=4174 node server.mjs` (macOS/Linux).

## Version control

This folder is a Git repository on the `main` branch. The source and sample seed are tracked; the generated JSON store is ignored so member attendance does not accidentally enter source history.

To review and commit future changes, run these commands from inside the folder:

```sh
git status
git diff
git add .
git commit -m "Describe your changes"
```

There is no remote repository configured. You can add a private remote later if needed.
