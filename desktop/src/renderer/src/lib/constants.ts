export type Mode = ChatMode

export const MODES: { id: Mode; label: string; blurb: string; needsNative?: boolean }[] = [
  { id: 'dry-run', label: 'Dry run', blurb: 'Plans every step and shows where it would act. Clicks nothing.' },
  {
    id: 'background',
    label: 'Background',
    blurb: 'Acts inside the target app without moving your pointer. Esc twice stops.',
    needsNative: true
  },
  { id: 'drive', label: 'Drive', blurb: 'Uses your real mouse and keyboard. Esc twice stops.' },
  {
    id: 'guide',
    label: 'Guide',
    blurb: 'Explains and points without acting. Esc twice stops.',
    needsNative: true
  }
]

export const NATIVE_MISSING_TIP =
  'Requires the native Rust client (wispx-windows.exe), which is not included in this build.'

export const API_PROVIDERS: { id: ApiProvider; label: string; model: string; placeholder: string }[] = [
  { id: 'openrouter', label: 'OpenRouter', model: 'anthropic/claude-haiku-5.5', placeholder: 'anthropic/claude-haiku-5.5' },
  { id: 'openai', label: 'OpenAI', model: 'gpt-6-luna', placeholder: 'gpt-6-luna' },
  { id: 'anthropic', label: 'Anthropic', model: 'claude-haiku-5-5', placeholder: 'claude-haiku-5-5' },
  { id: 'gemini', label: 'Gemini', model: 'gemini-3.1-flash-lite', placeholder: 'gemini-3.1-flash-lite' }
]

export const VOICE_MODELS: { id: string; title: string; size: string; note: string }[] = [
  {
    id: 'parakeet:v3',
    title: 'Parakeet v3',
    size: '~670 MB',
    note: 'English plus 24 European languages. Recommended, no key needed.'
  },
  {
    id: 'whisper:small',
    title: 'Whisper small',
    size: '~250 MB',
    note: '99 languages, smaller download. No key needed.'
  }
]

export const PROVIDER_OPTIONS: { id: ProviderType; title: string; note: string }[] = [
  { id: 'demo', title: 'Demo', note: 'Scripted offline model. No account, no key, no network.' },
  { id: 'opencode', title: 'OpenCode', note: 'Uses the OpenCode login already on this computer.' },
  { id: 'codex', title: 'Codex', note: 'Uses your signed-in Codex CLI (ChatGPT plan). Works on Windows, macOS and Linux.' },
  { id: 'api', title: 'API key', note: 'OpenRouter, OpenAI, Anthropic or Gemini. Stored encrypted in the OS.' },
  { id: 'local', title: 'Local', note: 'Ollama, LM Studio or vLLM. Everything stays on your machine.' }
]

export const SUGGESTIONS = ['Open the Downloads folder', 'Check my unread email', 'Take a screenshot of this window']
