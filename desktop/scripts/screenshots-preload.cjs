// Mock `window.wispx` bridge for README screenshot capture (scripts/capture-readme.mjs).
// Pure fixture data: no files, no network, no real runs.
const { contextBridge } = require('electron')

const arg = (name, fallback) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`))
  return hit ? hit.split('=').slice(1).join('=') : fallback
}
const shot = arg('shot', 'chat')
const kind = arg('window-kind', 'popover')
const theme = arg('theme', 'dark') === 'light' ? 'light' : 'dark'

const noop = () => undefined

const routines = [
  { name: 'Post on LinkedIn', task: 'Open linkedin.com, write a short update about a product launch, and stop at the Post button for approval.', mode: 'drive' },
  { name: 'Summarize unread mail', task: 'Open the inbox and summarize the unread messages without changing anything.', mode: 'drive' },
  { name: 'Check Pinterest stats', task: 'Open Pinterest and read the latest stats for my pins.', mode: 'dry-run' }
]

const templates = [
  {
    id: 'x-post', title: 'Post on X (Twitter)', category: 'Social media', mode: 'drive',
    description: 'Write a text post on X and pause at the Post button for your approval.',
    vars: [{ key: 'message', label: 'Post text', placeholder: 'What do you want to say?' }],
    task: 'Open x.com in the browser and start a new post. Write exactly: {message}. Read the text back to check it is right, then stop at the Post button and wait for confirmation before posting.'
  },
  {
    id: 'linkedin-post', title: 'Post on LinkedIn', category: 'Social media', mode: 'drive',
    description: 'Create a LinkedIn feed post; stops before Post for your confirmation.',
    vars: [{ key: 'message', label: 'Post text', placeholder: 'Your update' }],
    task: 'Open linkedin.com and start a new post on the feed. Write exactly: {message}. Review the text, then stop at the Post button and wait for confirmation before posting.'
  },
  {
    id: 'instagram-photo', title: 'Post a photo on Instagram', category: 'Social media', mode: 'drive',
    description: 'Share a photo file with a caption; stops before Share for your confirmation.',
    vars: [{ key: 'image_path', label: 'Photo path', placeholder: 'C:\\Users\\me\\Pictures\\photo.jpg' }, { key: 'caption', label: 'Caption', placeholder: 'Write a caption' }],
    task: 'Open instagram.com and start a new post, choosing the photo file at {image_path}. Write the caption: {caption}. Stop at the Share button and wait for confirmation before sharing.'
  },
  {
    id: 'draft-email', title: 'Draft an email', category: 'Mail', mode: 'drive',
    description: 'Fill in a new email; does not send it without your confirmation.',
    vars: [{ key: 'to', label: 'To', placeholder: 'person@example.com' }, { key: 'subject', label: 'Subject', placeholder: 'Subject line' }],
    task: 'Start a new message, fill in To: {to} and Subject: {subject}, then stop and wait for confirmation before sending anything.'
  },
  {
    id: 'summarize-unread-mail', title: 'Summarize unread mail', category: 'Mail', mode: 'drive',
    description: 'Open the inbox and summarize the unread messages without changing them.',
    vars: [], task: 'Look at the unread messages in the inbox and list the sender and subject of each with a one-line summary.'
  },
  {
    id: 'site-search', title: 'Search a website', category: 'Browser', mode: 'drive',
    description: 'Open a site and search it for your query.',
    vars: [{ key: 'site', label: 'Website', placeholder: 'amazon.com' }, { key: 'query', label: 'Search for', placeholder: 'wireless headphones' }],
    task: 'Open {site} in the browser, search for {query}, and leave the results page open for the user.'
  }
]

const community = [
  { id: 'c1', title: 'Post a short update on LinkedIn', category: 'Social media', mode: 'drive', description: 'Write a brief LinkedIn feed post and pause at Post for approval.', vars: [], task: 'Open linkedin.com, start a new feed post, write a short three-sentence update about what the user is working on today, review it, and stop at the Post button.' },
  { id: 'c2', title: 'Summarize the current browser tab', category: 'Browser', mode: 'dry-run', description: 'Read the open web page and give a short summary without clicking anything.', vars: [], task: 'Summarize the page currently open in the browser in five bullet points.' }
]

const now = Date.now()
const schedules = [
  { id: 's1', routine: 'Post on LinkedIn', at: '2027-01-04T09:00', repeat: 'weekdays', allowUnattended: false, nextRun: now + 5 * 3600 * 1000, lastRun: null, missed: false, done: false },
  { id: 's2', routine: 'Summarize unread mail', at: '2027-01-04T08:30', repeat: 'daily', allowUnattended: true, nextRun: now + 2 * 3600 * 1000, lastRun: null, missed: false, done: false },
  { id: 's3', routine: 'Check Pinterest stats', at: '2026-12-31T18:00', repeat: 'once', allowUnattended: false, nextRun: null, lastRun: now - 3600 * 1000, missed: false, done: true }
]

const runLog = [
  'provider=opencode:opencode-go/deepseek-v4.1-flash decider=local',
  'capture: mss display 1 2560x1440 px @1x, <= 1280 px, 4 fps max, change-gated',
  'task: Open Chrome with my Work profile, create a coffee image in ChatGPT, download it and prepare a Pinterest pin',
  'cmd 1.1  click 42 68',
  'cmd 1.2  wait 800',
  'cmd 1.3  type "chatgpt.com"',
  'cmd 1.4  press return',
  'cmd 1.5  click 412 512',
  'cmd 1.6  type "Create an image of a cozy coffee shop for a Pinterest pin"',
  'cmd 1.7  press return'
]

function chatFixture() {
  const ts = now - 120000
  if (shot === 'dryrun') {
    return {
      messages: [
        { id: 'u1', role: 'user', text: 'Open the Downloads folder and check for a recent PDF', mode: 'dry-run', ts },
        {
          id: 'a1', role: 'assistant', mode: 'dry-run', status: 'dry-run', ts: ts + 1,
          text: 'dry run (nothing was clicked or typed) after 2 turn(s), 4 command(s) simulated: the model planned This is a dry run — I would open the file manager and read the Downloads folder.',
          log: ['provider=opencode:opencode-go/deepseek-v4.1-flash decider=local', 'task: Open the Downloads folder and check for a recent PDF', 'cmd 1.1  press meta+e', 'cmd 1.2  wait 900', 'cmd 1.3  click 512 420', 'cmd 1.4  done "This is a dry run — I would open the file manager and read the Downloads folder."', 'result: dry run (nothing was clicked or typed) after 2 turn(s), 4 command(s) simulated: the model planned This is a dry run — I would open the file manager and read the Downloads folder.']
        }
      ],
      running: false, stopping: false, paused: false, pendingConfirm: null
    }
  }
  const live = shot === 'chat' || shot === 'paused' || shot === 'approve' || shot === 'theme' || shot === 'settings'
  const messages = [
    { id: 'u1', role: 'user', text: 'Open Chrome and open the Ali Junaid profile', mode: 'drive', ts },
    {
      id: 'a1', role: 'assistant', mode: 'drive', status: 'done', ts: ts + 1,
      text: 'done after 2 turn(s), 4 command(s): Opened Chrome and switched to the Ali Junaid profile.',
      log: ['task: Open Chrome and open the Ali Junaid profile', 'cmd 1.1  click 738 700', 'cmd 1.2  press ctrl+t', 'cmd 1.3  type "chrome://settings/people"', 'cmd 1.4  press return', 'result: done after 2 turn(s), 4 command(s): Opened Chrome and switched to the Ali Junaid profile.']
    },
    { id: 'u2', role: 'user', text: 'Open Chrome with my Work profile, create a coffee image in ChatGPT, download it and prepare a Pinterest pin', mode: 'drive', ts: ts + 60000 },
    { id: 'a2', role: 'assistant', mode: 'drive', status: live ? 'running' : 'done', log: runLog, text: '', ts: ts + 60001 }
  ]
  if (!live) {
    messages[3].status = 'done'
    messages[3].log = [...runLog, 'result: done after 4 turn(s), 9 command(s): Created the coffee image, downloaded it and prepared the Pinterest pin.']
    messages[3].text = 'done after 4 turn(s), 9 command(s): Created the coffee image, downloaded it and prepared the Pinterest pin.'
  }
  return {
    messages: messages.slice(0, live ? 4 : 4),
    running: live,
    stopping: false,
    paused: shot === 'paused',
    pendingConfirm: shot === 'approve' ? { id: 1, command: 'press return', reason: 'sends: press return' } : null
  }
}

const designer = {
  messages: [
    { role: 'user', content: 'I want a task where Chrome opens in my Work profile, opens ChatGPT, creates a new image about cozy coffee shops, downloads it, opens Pinterest and publishes it, and asks ChatGPT for a caption and hashtags.' },
    { role: 'assistant', content: 'Got it — two quick questions:\n1. Which Chrome profile should I use? I can see “Person 1” and “Work”.\n2. Should Wispx stop at the final Publish button on Pinterest and wait for your approval, and where should the image be saved?' },
    { role: 'user', content: 'Work profile. Yes, stop before Publish. Save the image in Downloads.' },
    { role: 'assistant', content: 'Here is your draft task. You can edit it, test it as a demo, or save and schedule it.' }
  ],
  draft: {
    name: 'Pinterest pin from a ChatGPT image',
    description: 'Create a coffee-shop image with ChatGPT, download it and publish it to Pinterest with caption and hashtags (publishes only after approval).',
    task: 'Open Chrome with the Work profile and go to chatgpt.com. Ask ChatGPT for an image of {topic} and a caption with 5 hashtags. Download the image to Downloads. Open pinterest.com, create a pin with that image, the caption and hashtags, then stop at Publish and wait for confirmation before posting.',
    vars: [{ key: 'topic', label: 'Image topic', placeholder: 'a cozy coffee shop' }]
  }
}

const info = {
  version: '0.1.2',
  platform: 'win32',
  electron: '33.4.11',
  cli: { available: true, path: 'C:/Program Files/Wispx/resources/brain/wispx.exe' },
  native: { available: true, path: 'C:/Program Files/Wispx/resources/native/wispx-windows.exe' },
  prefs: {
    providerType: 'opencode',
    model: 'opencode-go/deepseek-v4.1-flash',
    apiProvider: 'openrouter',
    apiModel: 'anthropic/claude-haiku-5.5',
    decider: 'local',
    configured: shot !== 'onboarding',
    keyStored: false,
    providerSpec: 'opencode:opencode-go/deepseek-v4.1-flash',
    providerLabel: 'OpenCode CLI',
    startAtLogin: true,
    theme: theme
  }
}

const chatListeners = []
const pinListeners = []
const themeListeners = []
let pinned = kind === 'popover'

const chat = chatFixture()

const api = {
  windowKind: kind,
  info: async () => info,
  getState: async () => info,
  savePrefs: async () => info,
  runTask: async () => ({ ok: false, error: 'Screenshots use fixture data' }),
  cancelRun: async () => true,
  setPaused: async () => chat.paused,
  confirmAction: async () => true,
  setStartup: async () => info,
  setTheme: async () => info,
  onTheme: (cb) => {
    themeListeners.push(cb)
    return () => {}
  },
  designSend: async () => ({ ok: true, message: 'Screenshot fixture', ready: false, draft: null }),
  designerGet: async () => (shot === 'designer' ? JSON.parse(JSON.stringify(designer)) : { messages: [], draft: null }),
  designerSave: async () => true,
  onRunEvent: () => () => {},
  chatGet: async () => chat,
  chatClear: async () => true,
  onChat: (cb) => {
    chatListeners.push(cb)
    return () => {}
  },
  openChatWindow: async () => true,
  setConfirming: noop,
  getPin: async () => pinned,
  setPin: async (on) => {
    pinned = Boolean(on)
    pinListeners.forEach((cb) => cb(pinned))
    return pinned
  },
  onPin: (cb) => {
    pinListeners.push(cb)
    return () => {}
  },
  routinesList: async () => ({ ok: true, routines }),
  routineAdd: async () => ({ ok: true, routines }),
  routineRemove: async () => ({ ok: true, routines }),
  templates: async () => ({ ok: true, templates }),
  communityList: async () => ({ ok: true, routines: community }),
  shareSave: async () => ({ ok: true, path: 'C:\\Users\\you\\Documents\\routine.wispx.json' }),
  shareOpen: async () => ({ ok: false }),
  schedulesList: async () => ({ ok: true, schedules }),
  scheduleSave: async () => ({ ok: true, schedules }),
  scheduleRemove: async () => ({ ok: true, schedules }),
  scheduleRunNow: async () => ({ ok: true }),
  speechInstall: async () => ({ ok: true }),
  speechCancel: async () => true,
  opencodeModels: async () => ({
    ok: true,
    models: [
      { id: 'opencode-go/deepseek-v4.1-flash', free: false },
      { id: 'opencode/deepseek-v4.1-flash-free', free: true }
    ]
  }),
  onSpeechEvent: () => () => {},
  hide: noop,
  openExternal: async () => true
}

contextBridge.exposeInMainWorld('wispx', api)
