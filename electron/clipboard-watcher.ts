import crypto from 'node:crypto'

export interface ClipboardReadResult {
  text: string
  image: Buffer | null
}

export interface ClipboardImagePayload {
  buffer: Buffer
}

export interface ClipboardWatcherOptions {
  /** Reads the current clipboard state. Injected so this module stays free of Electron. */
  read: () => ClipboardReadResult | Promise<ClipboardReadResult>
  /** Polling interval in ms. */
  intervalMs?: number
  onText: (text: string) => void | Promise<void>
  onImage: (payload: ClipboardImagePayload) => void | Promise<void>
  onError?: (error: unknown) => void
}

export interface ClipboardWatcher {
  start(): void
  stop(): void
  /** Evaluate the clipboard immediately (e.g. right after writing to it). */
  pollNow(): void
  /** Forget the observed text so the next poll treats it as new. */
  resetText(): void
  /** Forget the observed image so the next poll treats it as new. */
  resetImage(): void
  /** Seed the observed text so app startup does not re-process the clipboard. */
  seedText(text: string): void
}

/**
 * Electron exposes no clipboard-change event, so the only portable way to
 * notice changes is to poll and compare against the last observed state.
 * This module owns exactly that: polling, change detection and notification.
 * It knows nothing about history, settings, the database or IPC.
 */
export function createClipboardWatcher(options: ClipboardWatcherOptions): ClipboardWatcher {
  const intervalMs = options.intervalMs ?? 500
  const onError = options.onError ?? (() => { /* errors are optional */ })

  let lastText = ''
  let lastImageHash = ''
  let timer: ReturnType<typeof setInterval> | null = null
  let running = false
  let rerun = false

  async function poll(): Promise<void> {
    if (running) {
      // A poll is in flight; make sure another one runs right after it so a
      // change spotted in between is not delayed by a full interval.
      rerun = true
      return
    }
    running = true
    try {
      let result: ClipboardReadResult
      try {
        result = await options.read()
      } catch (e) {
        onError(e)
        return
      }

      if (result.image && result.image.length > 0) {
        // md5 of the raw bytes is cheap and spots when nothing was re-copied
        // (image reads include screenshot-tool metadata, so pixel-level
        // dedupe stays in the consumer).
        const hash = crypto.createHash('md5').update(result.image).digest('hex')
        if (hash === lastImageHash) return
        lastImageHash = hash
        // The clipboard now holds an image; any previously observed text is
        // stale, otherwise re-copying that same text later would be missed.
        lastText = ''
        await options.onImage({ buffer: result.image })
        return
      }

      const { text } = result
      if (text && text !== lastText) {
        lastText = text
        await options.onText(text)
      }
    } catch (e) {
      onError(e)
    } finally {
      running = false
      if (rerun) {
        rerun = false
        void poll()
      }
    }
  }

  return {
    start() {
      if (timer) return
      timer = setInterval(() => { void poll() }, intervalMs)
      void poll()
    },
    stop() {
      if (timer) {
        clearInterval(timer)
        timer = null
      }
    },
    pollNow() {
      void poll()
    },
    resetText() {
      lastText = ''
    },
    resetImage() {
      lastImageHash = ''
    },
    seedText(text: string) {
      lastText = text
    },
  }
}
