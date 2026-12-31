# Community routines

This folder is the Wispx community catalog. The desktop app's **Routines → Community**
tab fetches [`index.json`](index.json) from this folder (read-only) and shows every
routine in it with **Use / edit** and **Run now**. Installed copies are ordinary local
routines and are never updated automatically.

## Submitting a routine

1. In the desktop app open **Routines → Mine**, find your routine, choose **Share…** and
   copy its share text (or use `wispx routines share "<name>"`).
2. Add it to `routines` in [`index.json`](index.json), or ask the app's **Publish to
   community…** action to copy the JSON and open a new-file page for this folder.
3. Open a pull request. Every entry is reviewed before it reaches the catalog.

Each entry in `index.json` is plain JSON:

```json
{
  "name": "Post a short update on LinkedIn",
  "category": "Social media",
  "description": "Write a brief LinkedIn feed post and pause at Post for approval.",
  "author": "optional name or handle",
  "mode": "drive",
  "task": "Open linkedin.com, start a new feed post, write a short update, then stop at the Post button and wait for confirmation before posting."
}
```

- `name` (max 60 chars) and `task` (max 500 chars, one line) are required; `category`,
  `description`, `author` and `mode` (`drive` or `dry-run`) are optional.
- `task` is an instruction for Wispx's screen agent, not code or a recorded macro. It is
  planned on the current screen at run time, so avoid pixel coordinates and fixed window
  layouts.
- Any step that posts, sends, deletes or pays must say to stop and wait for confirmation.
  Never design around the safety gate. Never ask for passwords, payment details, API keys
  or other secrets, and do not include someone's private data or email addresses.
- Schedules, triggers, scripts and unknown fields are **not** part of a community entry
  and are ignored by the app on import. A shared routine can never arrive pre-scheduled
  or run itself.

The catalog file has the shape:

```json
{ "format": "wispx-community", "version": 1, "routines": [ ...entries... ] }
```

## Safety

Community routines are someone else's instructions. The app shows the full task in a
preview with a warning before saving or running anything, and every run still goes
through the planner, the safety gate, and **Approve once / Skip** confirmations. Report
unsafe or misleading entries with a GitHub issue.
