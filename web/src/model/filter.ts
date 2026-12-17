// The wall's filter (the counts under the title) and search, as in app/vinyl-wall.html
import { kindOf, wallOrder, type Rec } from './record'
import { moreOwned } from './owned'
import { allLists, listKey, listsOf, onList } from './lists'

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
// or the name of a list the record is on (#222)
const matches = (r: Rec, w: string[]) => {
  const own = kindOf(r) === 'own' ? [r.catalog, ...moreOwned(r).flatMap((c) => [c.label, c.catalog])] : []
  const hay = fold([r.title, r.artist, r.label, r.year, ...own, ...listsOf(r)].join(' '))
  return w.every((x) => hay.includes(x))
}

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
export function shownList(records: Rec[], filter: FKey[], query: string, only?: (r: Rec) => boolean, lists: string[] = []) {
  const all = wallOrder(records)
  const n = countByKey(all)
  const on = FKEYS.filter((k) => filter.includes(k) && n[k])
  const w = words(query)
  const L = lists.filter((x) => all.some((r) => onList(r, x)))
  const listed = (r: Rec) => !L.length || L.some((x) => onList(r, x))
  return {
    n,
    on,
    lists: L,
    list: all.filter(
      (r) => (on.length ? on.includes(fkey(r)) : L.length > 0 || w.length > 0 || !!only || fkey(r) !== 'str') && listed(r) && (!only || only(r)) && (!w.length || matches(r, w)),
    ),
  }
}

// the lists a search could save to the wall (#230): unsaved ones whose name holds the whole search, at most three
export function listsToSave(records: Rec[], query: string, saved: string[]) {
  const t = fold(query.trim())
  return t ? allLists(records).filter((l) => !saved.includes(listKey(l.name)) && fold(l.name).includes(t)).slice(0, 3) : []
}
