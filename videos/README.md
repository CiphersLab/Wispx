# Wispx videos

Two real screen-recorded tutorials: 1080p30 MP4, neural voiceover (`en-US-AndrewNeural` via
`edge-tts`) and burned-in captions.

| Video | Length | File |
| --- | --- | --- |
| Setup with free OpenCode models | 2:03 | `wispx-setup-free-opencode.mp4` |
| Full tutorial: paid OpenCode plan | 6:13 | `wispx-tutorial-opencode-paid.mp4` |

## Setup with free OpenCode models (2:03)

1. **Install Wispx** — GitHub Releases in Chrome: the Assets list, the `Wispx.Setup` Windows installer (real download click), the SmartScreen note for unsigned builds.
2. **Install & sign in to OpenCode** — Windows Terminal: `opencode --version`, `opencode auth list`, `opencode models | findstr free`.
3. **Connect in Wispx** — welcome screen → **Use my OpenCode login** → pick `opencode/deepseek-v4.1-flash-free` → **Connect OpenCode** → skip voice for now.
4. **Try it with the free offline demo** — Settings → **Demo** → **Dry run** → type a task → send: Wispx plans the steps and says plainly that nothing was clicked or typed. Shown because OpenCode's free models have daily usage limits; the narration says so.

## Full tutorial: paid OpenCode plan (6:13)

1. **Connect your OpenCode plan** — welcome screen → **Use my OpenCode login** → `opencode-go/deepseek-v4.1-flash` (under "On your OpenCode plan") → **Connect OpenCode**.
2. **Real Drive run — the Word document** — in the tray popover, ask Wispx to write a short project update and save it to the Desktop as `Wispx-demo-draft.docx`. Confirm **Run live**, **Approve once** for the typed text, watch it type and save the file, and report Done. Long model waits are time-lapsed.
3. **Real Drive run — the Gmail email** — ask Wispx to fill the open Gmail compose window, attach the Desktop file and send it to info@cipherslab.com. Approvals appear on the card for every click and typed field, for the attachment and for **Send**; Gmail shows *Sending → Message sent*. The model's slow, fiddly moments (retyping fields, hunting for the paperclip) are kept and time-lapsed, and the narration points them out.
4. **Routines & templates** — **Save as routine** in chat, the Routines list, and a built-in template (*Draft an email*) with its placeholder fields.
5. **Create with AI & schedule** — the task designer asks its questions and returns an editable draft with fields; fill them, **Save & schedule**, choose **Every week**, keep *Run without confirmation prompts* off, and see it under **Scheduled**.
6. **Share & community** — Share sheet (**Copy share text**) and the GitHub-hosted **Community** catalog.
7. **Settings & themes** — provider/model at a glance, appearance (Dark), start at sign-in, diagnostics; chat and routines in the dark theme.
