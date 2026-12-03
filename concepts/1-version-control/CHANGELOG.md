# Changelog

All notable versions of Panda Bamboo Adventure.

## v2.2 – Version control on GitHub (3 December 2026)
- Added the structured project (v2.1) to the GitHub repository in separate, focused commits.
- Corrected the version-control notes so they describe the real history (single upload on 21 November 2026).
- `panda-bamboo-adventure-file.html` (root) is the single-file version of the game.
- `EVIDENCE.md` (marking guide for the 4 concepts) added through the `docs/evidence-guide` branch and pull request.

## v2.1 – Folder restructure
- Moved the page into `html/`, styles stay in `css/`.
- Grouped the code by the 4 assignment concepts in `concepts/` (version control, event-driven programming, interoperability, virtual identity).
- Added an "IN SIMPLE WORDS" explanation box to every concept file and a README in every concept folder.
- Added a root `index.html` that opens the game, and a `.gitignore`.

## v2.0 – Panda Bamboo Adventure (modular upgrade)
- Split the single 2,520-line `index.html` into separate CSS and JavaScript modules.
- Falling-items catcher replaced by a three-world side-scrolling platformer.
- Banana API client: typed errors, timeout, request cancellation, schema validation. Fake offline puzzles removed.
- Login: accounts moved to localStorage, session token checked on restore.
- Added the Banana API Lab, panda skin for puzzle images, sound, achievements and diagnostics tests.

## v1.0 – Panda Puzzle Adventure – Enterprise Edition
- Original single-file game with EventBus, cookie storage, salted SHA-256 login, Banana API puzzles and telemetry.
