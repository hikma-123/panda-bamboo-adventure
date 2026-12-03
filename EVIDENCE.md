# Evidence Guide – Panda Bamboo Adventure

CIS046-3 Software for Enterprise – Assignment 1. This page shows the marker where each of the four
concepts can be found in the code, and what to look at when the game is running.

> **Note on the history.** The game was built locally and uploaded to GitHub in one commit on
> 21 November 2026 ("Add files via upload"). The structured version was added on 3 December 2026 in
> separate, focused commits, and this guide was added through a branch and pull request.
> The earlier development stages are listed in `concepts/1-version-control/CHANGELOG.md`.

---

## 1. Version control

| What to look at | Where |
|---|---|
| Commit history with clear "type: what changed" messages | GitHub → **Commits** on `main` |
| Commits split by concept (`feat(concept-2)`, `feat(concept-3)`, `feat(concept-4)`) | Commit list |
| Feature branch → pull request → merge | Branch `docs/evidence-guide` and its **Pull request** |
| Files Git does not track | `.gitignore` |
| Version history v1.0 → v2.2 | `concepts/1-version-control/CHANGELOG.md` |
| Explanation in simple words | `concepts/1-version-control/README.md` |

**Screenshots to add:** the commit list, the pull request page, the merged pull request, `git log --oneline` in a terminal.

---

## 2. Event-driven programming

| What to look at | Where |
|---|---|
| Publish/subscribe event bus: `on`, `once`, `off`, `emit` | `concepts/2-event-driven-programming/eventBus.js` |
| Keyboard and touch events turned into game input | `concepts/2-event-driven-programming/input.js` |
| Observer that listens to events and records stats | `concepts/2-event-driven-programming/telemetry.js` |
| Events sent by the game (`game:bombHit`, `game:gateReached`, `level:completed`, `game:itemCollected`…) | `js/game/engine.js` |
| Handlers that react (puzzle window opens on a bomb hit) | `js/ui/challenge.js`, `js/main.js` (`bindGameFlow`) |
| Event listener in the engine (`challenge:resolved`) | `js/game/engine.js` |

**In the running game:** open **System & Diagnostics** and watch the *Live EventBus stream* while you play.
Hit a bomb and the puzzle window opens because of the `game:bombHit` event.

---

## 3. Interoperability

| What to look at | Where |
|---|---|
| Client for the University Banana API (HTTPS + JSON) | `concepts/3-interoperability/bananaApi.js` – `BananaApiClient` |
| Request URL built from parameters | `buildUrl()` |
| Timeout, cancellation and typed errors | `fetchPuzzle()`, `cancel()`, `BananaApiError` |
| Checks that the JSON reply has the expected shape | `parsePuzzle()` |
| Answer checked against the API's `solution` | `checkAnswer()` |
| Log of every request and reply | `concepts/3-interoperability/apiLog.js` – `ApiLog` |

**In the running game:** open the **Banana API Lab**. Send a live request, view the raw JSON, and try the
*simulate* options (network failure, timeout, HTTP 500) to show the error handling.

---

## 4. Virtual identity

| What to look at | Where |
|---|---|
| Register and login, passwords stored as salted SHA-256 hashes | `concepts/4-virtual-identity/authService.js` – `register()`, `login()`, `generateSalt()`, `sha256()` |
| Session created, restored (token checked) and ended | `createSession()`, `restoreSession()`, `logout()` |
| Cookie storage and local storage | `concepts/4-virtual-identity/storage.js` – `CookieStorageRepository`, `LocalStore` |
| Progress saved separately for each player | `ProgressStore` (`pba_progress_<username>`) |

**In the running game:** create an account, log out and log back in, then open **System & Diagnostics**
and look at *Virtual identity & storage*. Demo account: `panda` / `1234`.

**Known limitation:** identity is handled in the browser only. A production system would check
logins on a server and use HttpOnly, Secure cookies.

---

## How to run the game

Open `index.html` in the repository root (it opens `html/index.html`), or use VS Code Live Server.
`panda-bamboo-adventure-file.html` is the single-file version. An internet connection is needed for the Banana API.
