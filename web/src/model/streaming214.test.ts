// Streaming (#214): a fourth status, off the wall unless its filter is picked, never synced, with its moves' notes
import { describe, expect, it } from 'vitest'
import { shownList } from './filter'
import { kindOf, today, type Rec } from './record'
import { movePatch } from './status'
import { pendingParts, syncing } from './task'
import { stillCopies } from './copies'

const R = (id: string, x: Partial<Rec>): Rec => ({ id, title: id, artist: 'A', ...x })
const t = today()
const lastNote = (p: Record<string, unknown>) => (p.notes as { d: string; t: string }[]).at(-1)

describe('streaming on the wall', () => {
  const recs = [R('own', { added: 1 }), R('p2', { status: 'wish' }), R('st', { status: 'stream', added: 2 })]
  it('is its own kind and badge', () => {
    expect(kindOf(recs[2])).toBe('stream')
    expect(shownList(recs, [], '').n).toEqual({ own: 1, p2: 1, str: 1 })
  })
  it('stays off the wall until its badge is picked', () => {
    expect(shownList(recs, [], '').list.map((r) => r.id)).toEqual(['own', 'p2'])
    expect(shownList(recs, ['str'], '').list.map((r) => r.id)).toEqual(['st'])
    expect(shownList(recs, ['own', 'str'], '').list.map((r) => r.id)).toEqual(['own', 'st'])
  })
  it('is found by a search, like any record no badge hides', () => {
    expect(shownList(recs, [], 'st').list.map((r) => r.id)).toEqual(['st'])
    expect(shownList(recs, ['own'], 'st').list).toEqual([])
  })
  it('leaves a wall of 500 streaming records showing just what it showed before', () => {
    const many = [...recs.slice(0, 2), ...Array.from({ length: 500 }, (_, i) => R('s' + i, { status: 'stream', added: i }))]
    expect(shownList(many, [], '').list.map((r) => r.id)).toEqual(['own', 'p2'])
  })
  it('hunts no copies while streaming', () => {
    expect(stillCopies(R('st', { status: 'stream', pressing: 'UK first', moreCopies: [{ pressing: 'US' }] }))).toEqual([])
  })
})

describe('streaming never syncs', () => {
  it("isn't waiting to sync, and an edit to one doesn't show as syncing", () => {
    const st = R('st', { status: 'stream', needsSync: true })
    expect(syncing(st, true)).toBe(false)
    expect(pendingParts([st, R('st2', { status: 'stream' })], { discogs: { status: 'ok' } }, false).some((w) => w.includes('Part C'))).toBe(false)
  })
  it('still takes a removed one off Discogs', () => {
    const gone = R('st', { status: 'stream', deleted: true, discogsSync: { rid: 1 } })
    expect(pendingParts([gone], { discogs: { status: 'ok' } }, false).some((w) => w.includes('sync 1 record'))).toBe(true)
  })
})

describe('the moves', () => {
  it('Graduate: streaming to the hunt writes a dated note', () => {
    const m = movePatch(R('st', { status: 'stream', notes: [{ d: '2026-01-01', t: 'Old' }] }), 'wish')!
    expect(m.patch.status).toBe('wish')
    expect(lastNote(m.patch)).toEqual({ d: t, t: 'Graduated from streaming to the hunt.' })
    expect((m.patch.notes as unknown[]).length).toBe(2)
  })
  it('streaming straight to an order or the wall, as from the hunt', () => {
    const o = movePatch(R('st', { status: 'stream' }), 'ordered', { paid: '30', shop: 'Rough Trade' })!
    expect(o.patch).toMatchObject({ status: 'ordered', orderStatus: 'ordered', orderDate: t, paid: '30', shop: 'Rough Trade' })
    expect(lastNote(o.patch)).toEqual({ d: t, t: 'Ordered · $30 from Rough Trade' })
    const g = movePatch(R('st', { status: 'stream' }), 'own')!
    expect(g.patch).toMatchObject({ status: 'own', acquired: t })
    expect(lastNote(g.patch)).toEqual({ d: t, t: 'Found it. Moved to the wall.' })
  })
  it('got or ordered straight from streaming has its copies as a hunt does: picked, pre-ordered, the rest still wanted', () => {
    const later = '2099-03-01'
    const st = R('st', {
      status: 'stream',
      pressing: 'A',
      budget: '30',
      releaseDate: later,
      moreCopies: [{ name: 'B', pressing: 'B', label: '', catalog: '', budget: '45', discogsId: '', buyLinks: ['https://shop.example/b'], releaseDate: later }],
    })
    const ord = movePatch(st, 'ordered', { paid: '45', shop: 'Shop' }, 1)!.patch
    expect(ord).toMatchObject({ status: 'ordered', pressing: 'B', budget: '45', orderStatus: 'preorder', eta: later, releaseDate: '' })
    expect((ord.moreCopies as { pressing: string }[]).map((c) => c.pressing)).toEqual(['A'])
    const got = movePatch(st, 'own', { paid: '30', shop: 'Shop' }, 0)!.patch
    expect(got).toMatchObject({ status: 'own', pressing: 'A', releaseDate: '' })
    expect((got.moreCopies as { pressing: string }[]).map((c) => c.pressing)).toEqual(['B'])
  })
  it('the hunt to streaming writes a dated note and keeps its copies', () => {
    const m = movePatch(R('p', { status: 'wish', buyLinks: ['https://x.test/a'], moreCopies: [{ pressing: 'US' }] }), 'stream')!
    expect(m.patch.status).toBe('stream')
    expect(lastNote(m.patch)).toEqual({ d: t, t: 'Moved to streaming.' })
    expect(m.patch).not.toHaveProperty('moreCopies')
    expect(m.patch).not.toHaveProperty('buyLinks')
  })
  it('Sold it: owned to streaming keeps plays, notes and copies, and clears where to buy', () => {
    const plays = [{ d: '2026-05-01', t: 'Played', play: true }, { d: '2026-05-02', t: 'A note' }]
    const r = R('o', {
      status: 'own', acquired: '2025-01-01', paid: '40', notes: plays, buyLinks: ['https://x.test/a'],
      ownedCopies: [{ name: 'Sealed' }], moreCopies: [{ pressing: 'US', buyLinks: ['https://y.test/b'], extra: 1 }],
    })
    const m = movePatch(r, 'stream')!
    expect(m.patch.status).toBe('stream')
    expect(m.patch.notes).toEqual([...plays, { d: t, t: 'Sold. Streaming it now.' }])
    expect(m.patch.buyLinks).toEqual([])
    expect(m.patch.moreCopies).toEqual([{ pressing: 'US', buyLinks: [], extra: 1 }])
    for (const k of ['acquired', 'paid', 'ownedCopies', 'discogsSync']) expect(m.patch).not.toHaveProperty(k)
  })
})
