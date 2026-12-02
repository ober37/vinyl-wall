import { describe, expect, it } from 'vitest'
import { collapsePick, playMin, playNote } from './plays'
import { isPlay, playMonths, type Rec } from './record'

// a 2LP set: sides A and B the original album, C and D a remaster (#204)
const T = ['A', 'B', 'C', 'D'].flatMap((s) => [
  { pos: s + '1', title: s + ' one', dur: '10:00' },
  { pos: s + '2', title: s + ' two', dur: '12:00' },
])
const set: Rec = { id: 's', title: 'Set', artist: 'Band', status: 'own', runtime: 88, about: { tracks: T } }
const bare: Rec = { id: 'b', title: 'Bare', artist: 'Band', status: 'own', runtime: 40 }

describe('several sides in one play (#204)', () => {
  it('logs 2 of 4 sides as those sides, with their minutes', () => {
    const c = collapsePick(set, 'side', ['C', 'A'], [])
    expect(c).toEqual({ kind: 'side', sides: ['A', 'C'], tracks: [] })
    const n = playNote(set, c.kind, c.sides, c.tracks)
    expect(n).toMatchObject({ t: 'Played 2 sides (~44 min)', sides: ['A', 'C'] })
    expect(n).not.toHaveProperty('side')
    expect(isPlay(n)).toBe(true)
  })

  it('logs every side as the whole album', () => {
    expect(collapsePick(set, 'side', ['A', 'B', 'C', 'D'], [])).toMatchObject({ kind: 'full' })
    expect(collapsePick(bare, 'side', ['A', 'B'], [])).toMatchObject({ kind: 'full' })
  })

  it('logs one side as before, counting its own tracks', () => {
    const c = collapsePick(set, 'side', ['B'], [])
    const n = playNote(set, c.kind, c.sides, c.tracks)
    expect(n).toMatchObject({ t: 'Played one side (~22 min)', side: 'B' })
    expect(n).not.toHaveProperty('sides')
  })

  it('shares the runtime among the sides when there is no tracklist', () => {
    expect(playMin(bare, 'side', [], ['A'])).toBe(20)
  })

  it('logs ticked tracks that cover whole sides as those sides', () => {
    expect(collapsePick(set, 'tracks', [], ['C1', 'C2', 'D1', 'D2'])).toEqual({ kind: 'side', sides: ['C', 'D'], tracks: [] })
    expect(collapsePick(set, 'tracks', [], ['C1', 'C2', 'D1'])).toMatchObject({ kind: 'tracks', tracks: ['C1', 'C2', 'D1'] })
  })

  it('shows plays in the history: several sides, one side, and a play logged before', () => {
    const r: Rec = {
      ...set,
      notes: [
        { d: '2026-11-01', t: 'Played one side (~21 min)', side: 'A' },
        { d: '2026-11-02', t: 'Played 2 sides (~44 min)', sides: ['A', 'B'] },
        { d: '2026-11-03', t: 'Played 3 sides (~66 min)', sides: ['A', 'C', 'D'] },
        { d: '2026-11-04', t: 'Played 2 sides (~44 min)' },
      ],
    }
    const plays = playMonths(r)[0].plays
    expect(plays.map((p) => p.what)).toEqual(['2 sides', 'Sides A, C and D', 'Sides A and B', 'Side A'])
    expect(plays.map((p) => p.min)).toEqual([44, 66, 44, 21])
    expect(new Set(plays.map((p) => p.icon))).toEqual(new Set(['◐']))
  })
})
