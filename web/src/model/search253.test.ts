// Search by what a word means (#253): suggestions, chips, and lists that update themselves
import { describe, expect, it } from 'vitest'
import { inSearchList, matchTerms, searchListsFor, searchListsOf, shownList, suggest, termText, type Term } from './filter'
import type { Rec } from './record'

const R = (id: string, x: Partial<Rec>): Rec => ({ id, title: id, artist: 'A', ...x })
const recs = [
  R('raising', { title: 'Raising Hell', artist: 'Run-DMC', year: '1986', about: { producers: ['Rick Rubin', 'Russell Simmons'], genres: ['Hip hop'], recorded: 'Chung King Studios, New York · 1985–86', tracks: [{ title: 'Walk This Way' }] } }),
  R('reign', { title: 'Reign in Blood', artist: 'Slayer', year: '1986', about: { producers: ['Rick Rubin'], genres: ['Thrash metal'] } }),
  R('bsm', { title: 'Blood Sugar Sex Magik', artist: 'Red Hot Chili Peppers', year: '1991', about: { producers: ['Rick Rubin'], genres: ['Funk rock'] } }),
  R('abbey', { title: 'Abbey Road', artist: 'The Beatles', year: '1969', status: 'wish', about: { producers: ['George Martin'], recorded: 'EMI Studios, London · 1969', tracks: [{ title: 'Come Together' }] } }),
  R('rubin', { title: 'Rubin Plays', artist: 'Rick Rubin', year: '2001', shop: 'Reckless Records', about: { genres: ['Rock'] } }),
  R('hidden', { title: 'Hidden', artist: 'X', aboutBlocked: true, about: { producers: ['Rick Rubin'] } }),
]
const ids = (l: Rec[]) => l.map((r) => r.id)

describe('suggest', () => {
  it('offers what a name could mean, with how many records each, best fit first', () => {
    const s = suggest(recs, 'rick rubin')
    expect(s.slice(0, 2)).toEqual([
      { k: 'producer', v: 'Rick Rubin', n: 3 },
      { k: 'artist', v: 'Rick Rubin', n: 1 },
    ])
    expect(termText(s[0])).toBe('Produced by Rick Rubin')
  })
  it('matches anywhere in a word, as the wall does, the start of one first, and ignores capitals and accents', () => {
    expect(suggest(recs, 'rubin').map((x) => x.k)).toEqual(['title', 'producer', 'artist'])
    expect(suggest(recs, 'ubin').map((x) => x.k)).toEqual(['producer', 'title', 'artist'])
    expect(suggest(recs, 'eign')).toEqual([{ k: 'title', v: 'Reign in Blood', n: 1 }])
    // the start of a word ranks above the middle of one
    expect(suggest([...recs, R('x', { title: 'Rubinstein', artist: 'B' }), R('y', { title: 'Sorubin', artist: 'C' })], 'rubin').map((x) => x.v).indexOf('Sorubin')).toBe(4)
    expect(suggest(recs, 'COME tog')).toEqual([{ k: 'song', v: 'Come Together', n: 1 }])
  })
  it('knows decades and years, and where a record was recorded as typed', () => {
    expect(suggest(recs, '80s')).toEqual([{ k: 'decade', v: '1980s', n: 2 }])
    expect(suggest(recs, '1986').map((x) => x.k)).toEqual(['year', 'decade'])
    expect(suggest(recs, 'chung king')).toEqual([{ k: 'recorded', v: 'chung king', n: 1 }])
    expect(termText({ k: 'recorded', v: 'chung king' })).toBe('Recorded at “chung king”')
  })
  it('counts within the chips already picked, never offers one again, and needs two letters', () => {
    const t: Term[] = [{ k: 'producer', v: 'Rick Rubin' }]
    expect(suggest(recs, '19', t).map((x) => [x.v, x.n])).toEqual([['1980s', 2], ['1990s', 1]])
    expect(suggest(recs, 'rick', t).some((x) => x.k === 'producer')).toBe(false)
    expect(suggest(recs, 'r')).toEqual([])
  })
  it('leaves out an About the owner blocked', () => {
    expect(suggest(recs, 'rick rubin')[0].n).toBe(3)
  })
})

describe('chips', () => {
  it('different kinds all apply; two of one kind match either', () => {
    const rubin80s: Term[] = [{ k: 'producer', v: 'rick rubin' }, { k: 'decade', v: '1980s' }]
    expect(ids(recs.filter((r) => matchTerms(r, rubin80s)))).toEqual(['raising', 'reign'])
    const genres: Term[] = [{ k: 'genre', v: 'Hip hop' }, { k: 'genre', v: 'Funk rock' }]
    expect(ids(recs.filter((r) => matchTerms(r, genres)))).toEqual(['raising', 'bsm'])
  })
  it('narrow the wall with typed text, and show a want and a streaming record they match', () => {
    const all = [...recs, R('st', { status: 'stream', about: { producers: ['Rick Rubin'] } })]
    const t: Term[] = [{ k: 'producer', v: 'Rick Rubin' }]
    expect(ids(shownList(all, [], '', undefined, [], t).list).sort()).toEqual(['bsm', 'raising', 'reign', 'st'])
    expect(ids(shownList(all, [], 'blood', undefined, [], t).list).sort()).toEqual(['bsm', 'reign'])
  })
  it('typed text also finds producers, genres, songs and where it was recorded', () => {
    expect(ids(shownList(recs, [], 'walk this way').list)).toEqual(['raising'])
    expect(ids(shownList(recs, [], 'thrash').list)).toEqual(['reign'])
    expect(ids(shownList(recs, [], 'emi studios').list)).toEqual(['abbey'])
  })
})

describe('lists that update themselves', () => {
  const settings = {
    searchLists: [
      { name: 'Rubin 80s', terms: [{ k: 'producer', v: 'Rick Rubin' }, { k: 'decade', v: '1980s' }], text: '' },
      { name: 'rubin 80S', terms: [{ k: 'artist', v: 'dup' }] }, // same name: the first wins
      { name: 'Bad', terms: [{ k: 'nope', v: 'x' }] }, // nothing it could search for
      'junk',
    ],
  }
  it('read only well-formed searches, one per name', () => {
    expect(searchListsOf(settings)).toEqual([{ name: 'Rubin 80s', terms: [{ k: 'producer', v: 'Rick Rubin' }, { k: 'decade', v: '1980s' }], text: '' }])
    expect(searchListsOf({})).toEqual([])
  })
  it('take in a record that matches later, and work as a list chip on the wall', () => {
    const S = searchListsOf(settings)
    const later = R('later', { year: '1987', about: { producers: ['Rick Rubin'] } })
    expect(inSearchList(later, S[0])).toBe(true)
    expect(searchListsFor(later, S)).toEqual(['Rubin 80s'])
    expect(ids(shownList([...recs, later], [], '', undefined, ['rubin 80s'], [], S).list).sort()).toEqual(['later', 'raising', 'reign'])
  })
})

describe('titles (#253 test wall)', () => {
  it('suggests a title, first among as good a fit, as a quoted chip', () => {
    expect(suggest(recs, 'abbey')).toEqual([{ k: 'title', v: 'Abbey Road', n: 1 }])
    const s = suggest([...recs, R('rr', { title: 'Rick Rubin', artist: 'Someone' })], 'rick rubin')
    expect(s.slice(0, 3).map((x) => x.k)).toEqual(['producer', 'title', 'artist'])
    expect(termText({ k: 'title', v: 'Abbey Road' })).toBe('Title “Abbey Road”')
    expect(recs.filter((r) => matchTerms(r, [{ k: 'title', v: 'abbey road' }])).map((r) => r.id)).toEqual(['abbey'])
  })
})
