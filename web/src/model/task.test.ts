import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Rec } from './record'
import { aboutPending, listenPending, lookDue, LOOKUP_V, newer, pendingParts, pendingWork, runActive, updateAsk } from './task'

const done: Rec = { id: 'a', coverAsset: 'x', runtime: 40, aboutAt: 1, aboutV: 3, about: { summary: 's' }, discogsSync: {} }
const now = 1_800_000_000_000

describe('what the background task is started with', () => {
  it('lists each kind of waiting work in production wording', () => {
    const recs: Rec[] = [{ id: 'n', needsEnrich: true }, { ...done, id: 'm', needsSync: true }]
    const s = { discogs: { hasToken: true, status: 'ok' }, update: { checkedMs: now } }
    expect(pendingParts(recs, s, false, now)).toEqual([
      'look up covers, details and album info (Part L) for 1 record',
      'sync 2 records to Discogs (Part C)',
    ])
    expect(pendingParts([done], { discogs: { hasToken: true }, update: { checkedMs: now } }, false, now)).toEqual([
      'verify the Discogs connection (Part B)',
    ])
    expect(pendingParts([done], {}, false, now)).toEqual(['check for a newer release (Part E)'])
  })

  // #173: shop search links (S) are asked for when a shop is due; barcodes (K) follow parts L and C in the prompt
  it('asks for shop search links when a shop with a website has none and was not tried lately', () => {
    const DAY = 86400000
    const s = { update: { checkedMs: now } }
    const shop = { id: 'x', name: 'X', kind: 'local', url: 'https://x.example/' }
    expect(pendingParts([done], { ...s, shops: [shop] }, false, now)).toEqual(['find search links for 1 shop (Part S)'])
    expect(pendingParts([done], { ...s, shops: [{ ...shop, searchTried: now - DAY }] }, false, now)).toEqual([])
    expect(pendingParts([done], { ...s, shops: [{ ...shop, searchTried: now - 31 * DAY }] }, false, now)).toHaveLength(1)
    expect(pendingParts([done], { ...s, shops: [{ ...shop, search: 'https://x.example/s?q={q}' }] }, false, now)).toEqual([])
    expect(pendingParts([done], s, false, now)).toEqual([])
  })

  it("puts barcodes (K) and shop search links (S) in the task's order, K after parts that set a release", () => {
    const task = readFileSync(`${import.meta.dirname}/../../../tasks/background-task.md`, 'utf8')
    const order = task.match(/Do these jobs in this order: ([^\n]*?)\. The page/)?.[1] ?? ''
    expect(order.match(/\(([A-Z])\)/g)).toEqual(['(B)', '(D)', '(L)', '(C)', '(K)', '(S)', '(E)'])
    expect(task).toMatch(/after L or C, run K/)
  })
  it('a removed cover is not waited for (#62)', () => {
    expect(pendingParts([{ ...done, coverAsset: '', coverBlocked: true }], { update: { checkedMs: now } }, false, now)).toEqual([])
  })
  it('leaves out records a run already tried, when fresh', () => {
    const tried: Rec = { ...done, coverAsset: undefined }
    expect(pendingParts([tried], { update: { checkedMs: now } }, false, now)).toHaveLength(1)
    expect(pendingParts([tried], { update: { checkedMs: now } }, true, now)).toEqual([])
  })
  it('waits a day, then a week, after a lookup that missed, and stops after the third (#69)', () => {
    const DAY = 86400000
    const miss = (n: number, ago: number, lookV = LOOKUP_V): Rec => ({ ...done, coverAsset: undefined, lookTries: n, lookedAt: now - ago, lookV })
    expect(lookDue(miss(1, DAY - 1), now)).toBe(false)
    expect(lookDue(miss(1, DAY), now)).toBe(true)
    expect(lookDue(miss(2, 7 * DAY - 1), now)).toBe(false)
    expect(lookDue(miss(2, 7 * DAY), now)).toBe(true)
    expect(lookDue(miss(3, 999 * DAY), now)).toBe(false)
    // asked for again (Look up… in edit mode, a chat) always runs; a newer lookup gives it one more try
    expect(lookDue({ ...miss(3, 0), needsEnrich: true }, now)).toBe(true)
    expect(lookDue(miss(3, 7 * DAY, 0), now)).toBe(true)
    // a stopped record isn't waiting for the task, for a lookup run or as a busy album
    const s = { update: { checkedMs: now } }
    expect(pendingParts([miss(3, 0)], s, false, now)).toEqual([])
    expect(pendingParts([miss(1, 2 * DAY)], s, false, now)).toHaveLength(1)
    expect(aboutPending({ ...miss(3, 0), aboutAt: '' }, now)).toBe(false)
    expect(aboutPending({ ...miss(1, 2 * DAY), aboutAt: '' }, now)).toBe(true)
  })
  it('counts records still to get their Listen on links, and waits after a lookup that failed (#226)', () => {
    const DAY = 86400000
    const s = { update: { checkedMs: now } }
    const old: Rec = { ...done, title: 'Ten', artist: 'Pearl Jam' }
    expect(pendingParts([old, { ...old, id: 'b' }], s, true, now)).toEqual(['find Listen on links (Part L) for 2 records'])
    expect(pendingWork([old], s)).toContain('find Listen on links (Part L) for 1 record.')
    // a record already counted for its lookup gets its links in that run: not counted twice
    expect(pendingParts([{ ...old, needsEnrich: true }, { ...old, id: 'b' }], s, true, now)).toEqual([
      'look up covers, details and album info (Part L) for 1 record',
      'find Listen on links (Part L) for 1 record',
    ])
    expect(listenPending({ ...old, listenAt: '2026-12-01' }, now)).toBe(false)
    expect(listenPending({ ...old, listenAt: '2026-12-01', relook: true }, now)).toBe(true)
    // lookup.py skips records with no title or artist, and deleted or example ones
    expect(listenPending({ ...old, title: '' }, now)).toBe(false)
    expect(listenPending({ ...old, deleted: true }, now)).toBe(false)
    expect(listenPending({ ...old, example: true }, now)).toBe(false)
    // a lookup Wikimedia failed on waits a day, then a week, so a wall that can't reach it doesn't start run after run
    const miss = (n: number, ago: number): Rec => ({ ...old, listenTries: n, listenTriedAt: now - ago })
    expect(listenPending(miss(1, DAY - 1), now)).toBe(false)
    expect(listenPending(miss(1, DAY), now)).toBe(true)
    expect(listenPending(miss(2, 7 * DAY - 1), now)).toBe(false)
    expect(listenPending(miss(2, 7 * DAY), now)).toBe(true)
    expect(pendingParts([miss(1, 0)], s, true, now)).toEqual([])
  })
  it('says to run everything when nothing specific waits', () => {
    expect(pendingWork([done], { update: { checkedMs: Date.now() } })).toBe(
      'Started from the wall. Waiting now: nothing specific; run every part and do whatever is pending.',
    )
  })
  it('treats a run with no word for 20 minutes as a dead run', () => {
    expect(runActive({ run: { startedMs: now - 19 * 60000 } }, now)).toBe(true)
    expect(runActive({ run: { startedMs: now - 21 * 60000 } }, now)).toBe(false)
    expect(runActive({ run: { startedMs: now - 50 * 60000, beatMs: now - 5 * 60000 } }, now)).toBe(true)
    expect(runActive({ run: { startedMs: now - 50 * 60000, beatMs: now - 21 * 60000 } }, now)).toBe(false)
    expect(runActive({}, now)).toBe(false)
  })
})

describe('updates', () => {
  it('compares plain versions only', () => {
    expect(newer('1.0.1', '1.0.0')).toBe(true)
    expect(newer('v1.1.0', '1.0.9')).toBe(true)
    expect(newer('1.0.0', '1.0.0')).toBe(false)
    expect(newer('1.0.0-beta', '0.9.4')).toBe(false)
    expect(newer(undefined, '1.0.0')).toBe(false)
  })
  it('asks Claude for the tagged SETUP', () => {
    expect(updateAsk({ update: { latest: '1.0.1' } })).toBe(
      'Update my Vinyl Wall using https://raw.githubusercontent.com/ober37/vinyl-wall/v1.0.1/SETUP.md',
    )
  })
})
