// The wall's filter (the counts under the title) and search, as in app/vinyl-wall.html
import { kindOf, recordTracks, wallOrder, type Rec } from './record'
import { moreOwned } from './owned'
import { allLists, listKey, listName, listsOf, onList } from './lists'

export const FKEYS = ['own', 'ord', 'p1', 'p2', 'p3', 'str'] as const
export type FKey = (typeof FKEYS)[number]
export const FLABEL: Record<FKey, string> = { own: 'owned', ord: 'on the way', p1: 'top want', p2: 'want', p3: 'someday', str: 'streaming' }

export function fkey(r: Rec): FKey {
  const k = kindOf(r)
  return k === 'ordered' ? 'ord' : k === 'wish' ? (r.priority == 1 ? 'p1' : r.priority == 3 ? 'p3' : 'p2') : k === 'stream' ? 'str' : 'own'
}

// capitals and accents don't matter
export const fold = (t: unknown) =>
  String(t ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
const words = (q: string) => fold(q).split(/\s+/).filter(Boolean)
// every typed word must appear in the title, artist, label or year, a label or catalog number of a copy you own (#121),
// the name of a list the record is on (#222), or the album's producers, genres, songs or where it was recorded (#253)
const matches = (r: Rec, w: string[]) => {
  const own = kindOf(r) === 'own' ? [r.catalog, ...moreOwned(r).flatMap((c) => [c.label, c.catalog])] : []
  const ab = about(r)
  const hay = fold([r.title, r.artist, r.label, r.year, ...own, ...listsOf(r), ...arr(ab.producers), ...arr(ab.genres), ab.recorded, ...recordTracks(r).map((t) => t.title)].join(' '))
  return w.every((x) => hay.includes(x))
}

// Search by what a word means (#253): as you type, search suggests what it could be (Produced by Rick Rubin, the song
// Come Together, the 1970s), and a pick becomes a chip that narrows the wall to exactly that. Chips of different kinds
// all apply; two of one kind match either
export const KINDS = ['title', 'artist', 'producer', 'song', 'genre', 'label', 'decade', 'year', 'recorded', 'shop', 'list'] as const
export type Kind = (typeof KINDS)[number]
export type Term = { k: Kind; v: string }
export const KLABEL: Record<Kind, string> = { title: 'Title', artist: 'Artist', producer: 'Produced by', song: 'Song', genre: 'Genre', label: 'Label', decade: 'Decade', year: 'Year', recorded: 'Recorded at', shop: 'Bought at', list: 'List' }
export const termText = (t: Term) => (t.k === 'decade' || t.k === 'year' ? t.v : `${KLABEL[t.k]} ${t.k === 'title' || t.k === 'song' || t.k === 'recorded' ? `“${t.v}”` : t.v}`)

const about = (r: Rec) => (!r.aboutBlocked && r.about) || {}
const arr = (a: unknown) => (Array.isArray(a) ? a.filter((x) => typeof x === 'string' && x.trim()) : []) as string[]
const yearOf = (r: Rec) => String(r.year || about(r).released || '').match(/^\d{4}/)?.[0] || ''
// what a record holds of each kind
function values(r: Rec, k: Kind): string[] {
  const ab = about(r)
  const own = kindOf(r) === 'own' ? [r, ...moreOwned(r)] : []
  const y = yearOf(r)
  const v: Record<Kind, () => unknown[]> = {
    title: () => [r.title],
    artist: () => [r.artist],
    producer: () => arr(ab.producers),
    song: () => recordTracks(r).map((t) => t.title),
    genre: () => arr(ab.genres),
    label: () => [ab.label, r.label, ...moreOwned(r).map((c) => c.label)],
    decade: () => [y && y.slice(0, 3) + '0s'],
    year: () => [y],
    recorded: () => [ab.recorded],
    shop: () => own.map((c) => c.shop),
    list: () => listsOf(r),
  }
  return v[k]().map((x) => String(x ?? '').trim()).filter(Boolean)
}

const termOk = (r: Rec, t: Term) => values(r, t.k).some((x) => (t.k === 'recorded' ? fold(x).includes(fold(t.v)) : fold(x) === fold(t.v)))
export const matchTerms = (r: Rec, terms: Term[]) => KINDS.every((k) => !terms.some((t) => t.k === k) || terms.some((t) => t.k === k && termOk(r, t)))

// how well a value fits what's typed: the whole of it, its start, the start of one of its words, anywhere in it (as the
// wall's own search matches, so a suggestion is there for whatever the wall shows); -1 if none
function fit(value: string, q: string) {
  const v = fold(value)
  return v === q ? 0 : v.startsWith(q) ? 1 : (' ' + v.replace(/[^a-z0-9]+/g, ' ')).includes(' ' + q.replace(/[^a-z0-9]+/g, ' ').trim()) ? 2 : v.includes(q) ? 3 : -1
}

// what the typed text could mean among the records the chips leave, best fit first, then the most records: at most `max`.
// `n` orders them; the list doesn't show it
export function suggest(records: Rec[], query: string, terms: Term[] = [], max = 6): (Term & { n: number })[] {
  const q = fold(query.trim())
  if (q.length < 2) return []
  const m = new Map<string, Term & { n: number; s: number }>()
  for (const r of records) {
    if (r.deleted || !matchTerms(r, terms)) continue
    const seen = new Set<string>()
    for (const k of KINDS) {
      for (const v of values(r, k)) {
        // where it was recorded is a sentence ("EMI Studios, London · 1969"), so it matches as typed rather than as a name
        const t: Term | null = k === 'recorded' ? (q.length > 2 && fold(v).includes(q) ? { k, v: query.trim() } : null) : { k, v }
        const s = !t ? -1 : k === 'recorded' ? 2 : k === 'year' && !/^\d{4}$/.test(q) ? -1 : k === 'decade' ? Math.max(fit(v, q), fit(v.slice(2), q) > -1 || (/^\d{4}$/.test(q) && v.startsWith(q.slice(0, 3))) ? 1 : -1) : fit(v, q)
        const key = t && k + '|' + fold(t.v)
        if (s < 0 || !t || seen.has(key!) || terms.some((x) => x.k === k && fold(x.v) === fold(t.v))) continue
        seen.add(key!)
        const e = m.get(key!)
        if (e) e.n++
        else m.set(key!, { ...t, n: 1, s })
      }
    }
  }
  return [...m.values()]
    .sort((a, b) => a.s - b.s || b.n - a.n || KINDS.indexOf(a.k) - KINDS.indexOf(b.k))
    .slice(0, max)
    .map(({ k, v, n }) => ({ k, v, n }))
}

// Lists that update themselves (#253): a search with chips saved under a list's name. They keep the search, not the
// records, in `settings/site.searchLists`, so a record that matches later is on the list too. They share their names
// with the other lists, and get a chip on the wall the same way (savedLists)
export type SearchList = { name: string; terms: Term[]; text: string }
export function searchListsOf(settings: Record<string, unknown>): SearchList[] {
  const v = settings.searchLists
  const out: SearchList[] = []
  for (const x of Array.isArray(v) ? v : []) {
    const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>
    const terms = (Array.isArray(o.terms) ? o.terms : []).filter(
      (t): t is Term => !!t && KINDS.includes((t as Term).k) && typeof (t as Term).v === 'string' && !!(t as Term).v.trim(),
    )
    const name = listName(o.name)
    if (name && (terms.length || typeof o.text === 'string') && !out.some((s) => listKey(s.name) === listKey(name)))
      out.push({ name, terms, text: typeof o.text === 'string' ? o.text : '' })
  }
  return out
}
export const inSearchList = (r: Rec, s: SearchList) => !r.deleted && matchTerms(r, s.terms) && (!words(s.text).length || matches(r, words(s.text)))
// a record's self-updating lists
export const searchListsFor = (r: Rec, all: SearchList[]) => all.filter((s) => inSearchList(r, s)).map((s) => s.name)

// how many of each badge in a list
export function countByKey(list: Rec[]) {
  const n: Partial<Record<FKey, number>> = {}
  for (const r of list) n[fkey(r)] = (n[fkey(r)] || 0) + 1
  return n
}

// the counts, the badges actually filtering (chosen ones some record has), and the records shown in wall order.
// Nothing chosen, or only badges no record has, shows them all but streaming, which shows only when its badge is chosen
// or a search looks for it, as search finds any record no badge hides (#214). `only` (the syncing or seen chip) narrows within
// the badges, and like a list shows streaming records too (#246: the syncing chip counts them)
// `lists` (#215): picked lists narrow to records on any of them, every status in its own look, streaming too
// `terms` (#253): the search's chips; `searches`: the self-updating lists, which a name in `lists` can be
export function shownList(records: Rec[], filter: FKey[], query: string, only?: (r: Rec) => boolean, lists: string[] = [], terms: Term[] = [], searches: SearchList[] = []) {
  const all = wallOrder(records)
  const n = countByKey(all)
  const on = FKEYS.filter((k) => filter.includes(k) && n[k])
  const w = words(query)
  const sl = (x: string) => searches.find((s) => listKey(s.name) === listKey(x))
  const inL = (r: Rec, x: string) => onList(r, x) || (!!sl(x) && inSearchList(r, sl(x)!))
  const L = lists.filter((x) => all.some((r) => inL(r, x)))
  const listed = (r: Rec) => !L.length || L.some((x) => inL(r, x))
  const searched = w.length > 0 || terms.length > 0
  return {
    n,
    on,
    lists: L,
    list: all.filter(
      (r) => (on.length ? on.includes(fkey(r)) : L.length > 0 || searched || !!only || fkey(r) !== 'str') && listed(r) && (!only || only(r)) && (!w.length || matches(r, w)) && matchTerms(r, terms),
    ),
  }
}

// the lists a search could save to the wall (#230): unsaved ones whose name holds the whole search, at most three
export function listsToSave(records: Rec[], query: string, saved: string[]) {
  const t = fold(query.trim())
  return t ? allLists(records).filter((l) => !saved.includes(listKey(l.name)) && fold(l.name).includes(t)).slice(0, 3) : []
}
