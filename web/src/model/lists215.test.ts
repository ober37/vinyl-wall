// Lists (#215): names on records, a filter that shows every status, rename and delete, and the library file
import { describe, expect, it } from 'vitest'
import { listsToSave, shownList } from './filter'
import { addListPatch, allLists, listsOf, removeListPatch, renameListPatch, renameSaved, saveList, savedLists, unsaveList } from './lists'
import { exportFile, fillPatch, importable } from './library'
import type { Rec } from './record'

const R = (id: string, x: Partial<Rec>): Rec => ({ id, title: id, artist: 'A', ...x })
const L = 'LW AOTY26'
const recs = [
  R('own', { lists: [L], added: 1 }),
  R('own2', { added: 2 }),
  R('wish', { status: 'wish', lists: ['lw aoty26 '] }),
  R('ord', { status: 'ordered', lists: [L, 'Jazz'] }),
  R('st', { status: 'stream', lists: [L] }),
  R('st2', { status: 'stream' }),
]
const ids = (l: Rec[]) => l.map((r) => r.id)

describe('lists', () => {
  it('tidies names, one each, capitals aside', () => {
    expect(listsOf(R('x', { lists: ['  LW   AOTY26', 'lw aoty26', 3, '', 'Jazz'] }))).toEqual([L, 'Jazz'])
    expect(allLists(recs)).toEqual([{ name: 'Jazz', n: 1 }, { name: L, n: 4 }])
  })
  it('a list shows its owned, ordered, wanted and streaming records together', () => {
    expect(ids(shownList(recs, [], '', undefined, [L]).list)).toEqual(['own', 'ord', 'wish', 'st'])
  })
  it('with counts picked too, shows what is on both', () => {
    expect(ids(shownList(recs, ['own'], '', undefined, [L]).list)).toEqual(['own'])
    expect(ids(shownList(recs, [], '', undefined, [L, 'Jazz']).list)).toEqual(['own', 'ord', 'wish', 'st'])
  })
  it('search finds records by a list name or part of one, every status, streaming too (#222)', () => {
    expect(ids(shownList(recs, [], 'aoty26').list)).toEqual(['own', 'ord', 'wish', 'st'])
    expect(ids(shownList(recs, [], 'LW AOTŸ').list)).toEqual(['own', 'ord', 'wish', 'st'])
    expect(ids(shownList(recs, [], 'jazz').list)).toEqual(['ord'])
    // every word still has to be on the record somewhere: a list word and a title
    expect(ids(shownList(recs, [], 'aoty26 wish').list)).toEqual(['wish'])
    expect(ids(shownList(recs, [], 'aoty26 own2').list)).toEqual([])
  })
  it('saved lists (#230): tidied keys, save, unsave, and a rename keeps one saved', () => {
    expect(savedLists({ savedLists: [' LW  AOTY26', 'lw aoty26', 3, '', 'Jazz'] })).toEqual(['lw aoty26', 'jazz'])
    expect(savedLists({})).toEqual([])
    expect(saveList(['jazz'], ' LW AOTY26 ')).toEqual(['jazz', 'lw aoty26'])
    expect(saveList(['jazz'], 'JAZZ')).toEqual(['jazz'])
    expect(unsaveList(['jazz', 'lw aoty26'], 'LW AOTY26')).toEqual(['jazz'])
    expect(renameSaved(['jazz', 'lw aoty26'], L, 'Loudwire 2026')).toEqual(['jazz', 'loudwire 2026'])
    expect(renameSaved(['jazz'], L, 'Loudwire 2026')).toEqual(['jazz'])
    expect(renameSaved(['jazz', 'lw aoty26'], L, 'Jazz')).toEqual(['jazz'])
  })
  it('search offers unsaved lists whose name holds the whole search, at most three (#230)', () => {
    expect(listsToSave(recs, 'aoty', []).map((l) => l.name)).toEqual([L])
    expect(listsToSave(recs, ' AOTŸ26 ', []).map((l) => l.name)).toEqual([L])
    expect(listsToSave(recs, 'aoty', ['lw aoty26'])).toEqual([])
    expect(listsToSave(recs, 'aoty jazz', [])).toEqual([])
    expect(listsToSave(recs, '', [])).toEqual([])
    const many = ['Jazz 1', 'Jazz 2', 'Jazz 3', 'Jazz 4'].map((x, i) => R('j' + i, { lists: [x] }))
    expect(listsToSave(many, 'jazz', [])).toHaveLength(3)
  })
  it('ignores a picked list no record has', () => {
    expect(ids(shownList(recs, [], '', undefined, ['Gone']).list)).toEqual(['own', 'own2', 'ord', 'wish'])
  })
  it('adds, removes and renames, writing nothing when nothing changes', () => {
    expect(addListPatch(recs[1], ' New  one ')).toEqual({ lists: ['New one'] })
    expect(addListPatch(recs[0], 'lw aoty26')).toBeNull()
    expect(removeListPatch(recs[3], 'lw AOTY26')).toEqual({ lists: ['Jazz'] })
    expect(removeListPatch(recs[1], L)).toBeNull()
    expect(renameListPatch(recs[3], L, 'Loudwire 2026')).toEqual({ lists: ['Loudwire 2026', 'Jazz'] })
    // renamed onto a list it's already on: the two become one
    expect(renameListPatch(recs[3], L, 'jazz')).toEqual({ lists: ['jazz'] })
  })
  it('survives a rename: every record on it moves to the new name', () => {
    const after = recs.map((r) => ({ ...r, ...(renameListPatch(r, L, 'Loudwire 2026') ?? {}) }))
    expect(allLists(after)).toEqual([{ name: 'Jazz', n: 1 }, { name: 'Loudwire 2026', n: 4 }])
    expect(ids(shownList(after, [], '', undefined, ['Loudwire 2026']).list)).toEqual(['own', 'ord', 'wish', 'st'])
  })
})

describe('lists in the library file', () => {
  const file = exportFile({ records: recs, gear: [], setups: [], artists: [], settings: {}, app: 'test' })
  it('go out with the records', () => {
    expect(file.records!.ord.lists).toEqual([L, 'Jazz'])
  })
  it('come back on a new record', () => {
    expect(importable(file.records!.ord as Record<string, unknown>).lists).toEqual([L, 'Jazz'])
  })
  it("join a record's own lists on the wall, never dropping one", () => {
    expect(fillPatch({ title: 'ord', lists: ['Mine'], status: 'ordered' }, file.records!.ord as Record<string, unknown>).lists).toEqual(['Mine', L, 'Jazz'])
    expect(fillPatch({ title: 'ord', lists: ['jazz', L], status: 'ordered' }, file.records!.ord as Record<string, unknown>)).not.toHaveProperty('lists')
  })
  it('a streaming record onto a streaming record imports (#214)', () => {
    expect(fillPatch({ title: 'st', status: 'stream' }, file.records!.st as Record<string, unknown>).lists).toEqual([L])
  })
})
