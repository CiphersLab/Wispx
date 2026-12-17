# Wispx videos

Two 1080p MP4 explainers with English voiceover and captions, generated from
`videos/src/build_videos.py` (Pillow + Windows SAPI TTS + ffmpeg).

| Video | Length | File | Poster |
| --- | --- | --- | --- |
| How Wispx works | 1:19 | `wispx-how-it-works.mp4` | `posters/wispx-how-it-works-poster.png` |
| Setup guide: Wispx + OpenCode free models | 1:47 | `wispx-setup-opencode.mp4` | `posters/wispx-setup-opencode-poster.png` |

Both videos show the Wispx logo on the left and the Ciphers Lab logo on the
right, with `github.com/CiphersLab/Wispx` in the footer.

## Rebuild

Requires Windows (for the built-in `System.Speech` voice), Python with Pillow
and numpy, and ffmpeg on `PATH`.

```bash
python videos/src/build_videos.py
# or one video:
python videos/src/build_videos.py how
python videos/src/build_videos.py setup
```

The app screenshots in `videos/src/` were captured from the real Electron app
(`npm run dev` in `desktop/`) via Chrome DevTools Protocol. The dry-run clip
uses the offline Demo provider with `demo_ecommerce.plan` as its scripted plan
(`WISPX_FAKE_SCRIPT_FILE`), so no account, network or live input was used.

## Chapters

**How Wispx works** — title · problem (no screenshot-by-screenshot) ·
architecture (planner, decision model, safety gate, OS executor, feedback
loop) · four modes · safety · any model (API keys, OpenCode free, Codex,
local) · outro.

**Setup guide** — title · download from GitHub Releases · install on
Windows/macOS/Linux · install OpenCode and sign in (`opencode auth login`) ·
pick a free model (`opencode models`, names ending in `-free`) · connect in
the app · Dry run with the Word / ecommerce side-hustle prompt · Drive
confirmation and Esc-twice stop · outro.
