# Concept 4 – Virtual Identity

## In simple words
Your **virtual identity** is who you are inside a digital system: your username, your password, the fact that you are logged in, and the data that belongs only to you (your scores and unlocked worlds).

## The 3 steps
| Step | What happens | Where |
|---|---|---|
| **Register** | You choose a username and password. The password is **never saved as plain text**: a random **salt** is added and it's scrambled with **SHA-256**, a one-way hash. Only the salt and hash are saved. | `authService.js` |
| **Log in** | The password you type is scrambled the same way. If the result matches the saved hash, you're in. | `authService.js` |
| **Stay logged in (session)** | A **session token** is saved in a cookie. After a refresh it's checked against your account. If someone edits the cookie to pretend to be another player, the token won't match and they're refused. | `authService.js`, `storage.js` |

```
password "1234" + salt "a9f3..."  ──SHA-256──►  "5e88489..."  (this is what gets saved)
```

## Where identity data is stored
| Storage | What goes there | Why |
|---|---|---|
| **Cookie** | Logged-in username and session token | Small values that identify the current visit |
| **localStorage** | Accounts (salt + hash) and save games | Bigger data, stays after closing the browser |
| **ProgressStore** | `pba_progress_<username>` | Every player has their **own** save game |

## Files in this folder
- `authService.js` – register, log in, log out, restore session.
- `storage.js` – cookies, localStorage and each player's save game.

## Try it
Demo login: **panda / 1234**, or create your own account. Unlock a world, refresh the page, and your progress is still there. Log in as a different user and you get a fresh save.

## Honest limitation
Everything here runs in the browser (client-side). A real production system would check passwords on a **server** and use **HttpOnly, Secure** cookies that JavaScript can't read.
