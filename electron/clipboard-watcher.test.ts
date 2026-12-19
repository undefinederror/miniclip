import { describe, expect, it } from 'vitest'
import { createClipboardWatcher, type ClipboardReadResult } from './clipboard-watcher'

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

interface FakeClipboard {
  text: string
  image: number[] | null
}

const reader = (state: FakeClipboard) => async (): Promise<ClipboardReadResult> => ({
  text: state.text,
  image: state.image ? Buffer.from(state.image) : null,
})

describe('createClipboardWatcher', () => {
  it('emits new text once and stays silent while it is unchanged', async () => {
    const state: FakeClipboard = { text: '', image: null }
    const events: string[] = []
    const watcher = createClipboardWatcher({
      read: reader(state),
      intervalMs: 10_000,
      onText: (text) => { events.push(`text:${text}`) },
      onImage: () => { events.push('image') },
    })

    watcher.start()
    await sleep(10)
    expect(events).toEqual([])

    state.text = 'alpha'
    watcher.pollNow()
    await sleep(20)
    expect(events).toEqual(['text:alpha'])

    watcher.pollNow()
    await sleep(20)
    expect(events).toEqual(['text:alpha'])

    watcher.stop()
  })

  it('emits the raw image buffer and dedupes identical bytes', async () => {
    const state: FakeClipboard = { text: '', image: null }
    const events: string[] = []
    const watcher = createClipboardWatcher({
      read: reader(state),
      intervalMs: 10_000,
      onText: () => { events.push('text') },
      onImage: ({ buffer }) => { events.push(`image:${[...buffer].join(',')}`) },
    })

    state.image = [1, 2, 3]
    watcher.pollNow()
    await sleep(20)
    expect(events).toEqual(['image:1,2,3'])

    watcher.pollNow()
    await sleep(20)
    expect(events).toEqual(['image:1,2,3'])

    watcher.stop()
  })

  it('treats observed text as stale after an image', async () => {
    const state: FakeClipboard = { text: 'beta', image: null }
    const events: string[] = []
    const watcher = createClipboardWatcher({
      read: reader(state),
      intervalMs: 10_000,
      onText: (text) => { events.push(`text:${text}`) },
      onImage: () => { events.push('image') },
    })

    watcher.pollNow()
    await sleep(20)
    expect(events).toEqual(['text:beta'])

    state.image = [9]
    watcher.pollNow()
    await sleep(20)
    expect(events).toEqual(['text:beta', 'image'])

    state.image = null
    watcher.pollNow()
    await sleep(20)
    expect(events).toEqual(['text:beta', 'image', 'text:beta'])

    watcher.stop()
  })

  it('resetText and resetImage force re-emission', async () => {
    const state: FakeClipboard = { text: 'alpha', image: null }
    const events: string[] = []
    const watcher = createClipboardWatcher({
      read: reader(state),
      intervalMs: 10_000,
      onText: (text) => { events.push(`text:${text}`) },
      onImage: ({ buffer }) => { events.push(`image:${[...buffer].join(',')}`) },
    })

    watcher.pollNow()
    await sleep(20)
    expect(events).toEqual(['text:alpha'])

    watcher.resetText()
    watcher.pollNow()
    await sleep(20)
    expect(events).toEqual(['text:alpha', 'text:alpha'])

    state.image = [7]
    watcher.pollNow()
    await sleep(20)
    expect(events).toEqual(['text:alpha', 'text:alpha', 'image:7'])

    watcher.resetImage()
    watcher.pollNow()
    await sleep(20)
    expect(events).toHaveLength(4)
    expect(events[3]).toBe('image:7')

    watcher.stop()
  })

  it('seedText suppresses the first observation', async () => {
    const state: FakeClipboard = { text: 'seeded', image: null }
    const events: string[] = []
    const watcher = createClipboardWatcher({
      read: reader(state),
      intervalMs: 10_000,
      onText: (text) => { events.push(text) },
      onImage: () => { events.push('image') },
    })

    watcher.seedText('seeded')
    watcher.pollNow()
    await sleep(20)
    expect(events).toEqual([])

    state.text = 'other'
    watcher.pollNow()
    await sleep(20)
    expect(events).toEqual(['other'])

    watcher.stop()
  })

  it('never overlaps handlers and reruns after a slower poll', async () => {
    const state: FakeClipboard = { text: 's1', image: null }
    const events: string[] = []
    let active = 0
    let maxActive = 0
    const watcher = createClipboardWatcher({
      read: reader(state),
      intervalMs: 10_000,
      onText: async (text) => {
        active++
        maxActive = Math.max(maxActive, active)
        events.push(text)
        await sleep(50)
        active--
      },
      onImage: () => { /* unused */ },
    })

    watcher.start()
    await sleep(10)
    expect(events).toEqual(['s1'])

    state.text = 's2'
    watcher.pollNow()
    watcher.pollNow()
    await sleep(200)

    expect(maxActive).toBe(1)
    expect(events).toEqual(['s1', 's2'])

    watcher.stop()
  })

  it('stop() halts the interval', async () => {
    const state: FakeClipboard = { text: 'one', image: null }
    let count = 0
    const watcher = createClipboardWatcher({
      read: reader(state),
      intervalMs: 5,
      onText: () => { count++ },
      onImage: () => { /* unused */ },
    })

    watcher.start()
    await sleep(30)
    watcher.stop()
    expect(count).toBe(1)

    state.text = 'two'
    await sleep(30)
    expect(count).toBe(1)
  })
})
