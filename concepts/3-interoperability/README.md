# Concept 3 – Interoperability

## In simple words
**Interoperability** means different systems working together and exchanging data, even when they were built by different people, in different languages, on different computers.

| | Our game | University Banana API |
|---|---|---|
| Language | JavaScript | PHP |
| Runs on | The player's browser | A university web server (marcconrad.com) |
| Built by | Us | Dr Marc Conrad, University of Bedfordshire |

They still understand each other because both follow the same **standards**: **HTTPS** (secure connection), **GET** (the request type) and **JSON** (the data format). It's like two people with different home languages both speaking English.

## How one puzzle travels
```
 OUR GAME (browser)                                 BANANA API (server)
 ──────────────────                                 ───────────────────
 1. GET https://marcconrad.com/uob/banana/api.php?out=json   ──────►
                                                    2. creates a puzzle
 3. receives JSON  ◄──────  { "question": "<image>", "solution": 7 }
 4. shows the image, player types an answer
 5. checks answer === solution  →  correct / wrong
```

## Files in this folder
| File | What it does |
|---|---|
| `bananaApi.js` | The API client. Builds the request, sends it with `fetch()`, checks the JSON has `question` and `solution`, handles timeouts and errors, and checks the player's answer. It has **no visual code**, so it could be reused in any other app. |
| `apiLog.js` | Records every request and reply (status, time taken, size). The **Banana API Lab** screen turns this into charts, so you can watch the two systems talk. |

## Good practice shown
- **No fake data:** if the server is down, the player sees an error and a Retry button. The game never invents a puzzle.
- **Timeout and cancel:** a request that takes more than 9 seconds is stopped (`AbortController`).
- **Validation:** the reply is checked before it's used (schema check).
- **No secret keys** are needed or stored.

## See it live
Open the game → **Banana API Lab** → **Send live request** → open the **JSON** tab to see the real reply.
