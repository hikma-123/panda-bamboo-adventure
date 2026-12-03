# Concept 1 – Version Control

## In simple words
Version control is like **"Track Changes" for code**. Each time you finish a piece of work, you save a snapshot called a **commit**, with a short message saying what changed. You can always go back to an older snapshot, see who changed what, and let several people work on the same project without overwriting each other. The tool used here is **Git**, with the code stored online on **GitHub**.

## Key words
| Word | Meaning |
|---|---|
| **Repository (repo)** | The project folder that Git is tracking. |
| **Commit** | A saved snapshot of the code with a message. |
| **Branch** | A separate copy to build a feature safely without breaking the main game. |
| **Merge** | Bringing a finished branch back into `main`. |
| **Push / Pull** | Upload your commits to GitHub / download other people's commits. |
| **`.gitignore`** | A list of files Git should NOT track (see the project root). |

## How this project uses it
**Honest history note.** The game was first developed locally and uploaded to GitHub in one go on 21 November 2026
("Add files via upload"). It was not committed step by step while it was being built. The version history before that
upload is recorded in `CHANGELOG.md` (v1.0 → v2.0 → v2.1), and the original single-file game is kept in the repository
as `panda-bamboo-adventure-file.html`.

From 3 December 2026 the project uses Git properly:

1. **One job per file.** The original game was one 2,520-line `index.html`. Splitting it into `html/`, `css/`, `concepts/`
   and `js/` means each commit touches only a few small files, so changes are easy to read and easy to undo.
2. **Focused commits with clear messages**, in the "type: what changed" style. The structured version was added in
   separate commits, one per part of the project, for example:
   ```
   feat(concept-2): add event-driven programming (event bus, input, telemetry)
   feat(concept-3): add interoperability (Banana API client and API log)
   feat(concept-4): add virtual identity (auth service and storage)
   docs: add project README, concept guides and changelog
   ```
3. **Feature branches and pull requests.** New work is done on a branch and merged into `main` through a pull request,
   for example `docs/evidence-guide`, which added `EVIDENCE.md`:
   ```
   main
    └── docs/evidence-guide   →  Pull request  →  merged into main
   ```
   Planned branches for future work: `feature/new-world`, `fix/<bug-name>`.
4. **History of versions** is kept in `CHANGELOG.md` in this folder.

## Commands to try
```bash
git init                                   # start tracking this folder
git add .                                  # choose all changed files
git commit -m "feat: first playable level" # save a snapshot
git checkout -b feature/new-world          # make a branch for a new feature
git checkout main && git merge feature/new-world   # bring it back
git log --oneline                          # see the history
git push origin main                       # upload to GitHub
```
