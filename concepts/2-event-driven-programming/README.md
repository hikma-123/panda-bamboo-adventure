# Concept 2 – Event-Driven Programming

## In simple words
A normal program runs from top to bottom. An **event-driven** program **waits** for something to happen and then **reacts**. An "event" can be a key press, a mouse click, a timer, or something inside the game like "the panda touched a bomb".

Think of a **school notice board**. One person pins up a notice (**emit**), and everyone who cares about that notice reads it and acts (**listen / on**). The person who pinned it doesn't need to know who reads it.

## Files in this folder
| File | What it does | Why it shows the concept |
|---|---|---|
| `eventBus.js` | The notice board. `Bus.emit("name", data)` sends an event and `Bus.on("name", handler)` listens. | It's the backbone: every module talks through events, not direct calls. |
| `input.js` | Listens for browser events (`keydown`, `keyup`, `pointerdown`) and turns them into moves, jumps and pauses. | The simplest kind of event-driven code: nothing happens until the player acts. |
| `telemetry.js` | Only listens to events and records statistics. | **Observer pattern**: you could delete it and the game would still work. |

## Example: one event, many reactions
```
engine.js      Bus.emit("game:bombHit")
                    │
                    ├──► challenge.js   opens the Banana API puzzle (the game pauses)
                    └──► audio.js       plays the bomb sound effect
```

```js
// Sending an event (js/game/engine.js)
Bus.emit("game:itemCollected", { type: "bamboo", bamboo: 5 });

// Listening for it (js/main.js)
Bus.on("game:itemCollected", () => this.award("first_bamboo"));
```

## Why it's good
- **Loose coupling:** modules don't depend on each other directly.
- **Easy to extend:** add a new feature by adding a new listener, without changing old code.
- **Easy to debug:** the System & Diagnostics screen shows the live list of events.

## Other places that use events
`js/game/engine.js` (emits `game:bombHit`, `game:gateReached`, `level:completed`), `js/ui/challenge.js` and `js/main.js` (listen and react), `js/services/audio.js` (sounds react to events), `../3-interoperability/apiLog.js` (listens to `api:*` events).
