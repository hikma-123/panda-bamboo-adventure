# The 4 Concepts – Start Here

This folder groups the code by the **four concepts** of the assignment. Each concept has its own folder, a `README.md` that explains it in simple words, and the real code files that prove it. Every code file starts with an **"IN SIMPLE WORDS"** box.

| # | Concept | One-line meaning | Folder |
|---|---|---|---|
| 1 | **Version Control** | Saving every change to the code with history, so nothing is lost and teams can work together. | `1-version-control/` |
| 2 | **Event-Driven Programming** | The program waits for something to happen (a key press, a bomb hit) and then reacts. | `2-event-driven-programming/` |
| 3 | **Interoperability** | Two different systems (our JavaScript game and a PHP web service) working together through shared standards. | `3-interoperability/` |
| 4 | **Virtual Identity** | Who you are inside the game: register, log in, stay logged in and keep your own save. | `4-virtual-identity/` |

## How the 4 concepts work together (one example)

What happens when the panda runs into a bomb:

```
Player presses → (key)                       CONCEPT 2  input.js hears the "keydown" event
Panda touches a bomb                         CONCEPT 2  engine emits "game:bombHit" on the EventBus
Puzzle window opens and asks the API         CONCEPT 3  bananaApi.js sends GET → receives JSON
Player answers, game checks "solution"       CONCEPT 3  the answer comes from the API, never invented
Score and unlocked world saved               CONCEPT 4  storage.js saves to THIS player's ProgressStore
The developer commits the feature            CONCEPT 1  git commit -m "feat: bomb opens API challenge"
```

## Where everything else lives

```
panda-bamboo-adventure/
├── index.html      ← double-click / open this to start the game
├── html/           ← the page structure (HTML)
├── css/            ← the look and design (CSS)
├── concepts/       ← YOU ARE HERE: the 4 concepts
└── js/             ← the rest of the game: world, panda, screens, sound
```
