// Lists (#215): a name you choose, like "LW AOTY26", put on any record whatever its status. A record keeps the names of its
// lists in `lists`; a list is there while some record has it. Two names that differ only in capitals or spaces are one list.
import type { Rec } from './record'

export const LIST_MAX = 40
// a name as stored: spaces tidied, at most LIST_MAX characters
export const listName = (v: unknown) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, LIST_MAX) : '')
export const listKey = (v: unknown) => listName(v).toLowerCase()

// a record's lists, as names, each once
export function listsOf(r: Rec): string[] {
  const seen = new Set<string>()
  return (Array.isArray(r.lists) ? r.lists : []).map(listName).filter((x) => x && !seen.has(x.toLowerCase()) && !!seen.add(x.toLowerCase()))
}
export const onList = (r: Rec, name: string) => listsOf(r).some((x) => x.toLowerCase() === listKey(name))

// every list on the wall with how many records are on it, by name (the spelling the first record has)
export function allLists(records: Rec[]): { name: string; n: number }[] {
  const m = new Map<string, { name: string; n: number }>()
  for (const r of records) if (!r.deleted) for (const x of listsOf(r)) {
    const e = m.get(x.toLowerCase())
    if (e) e.n++
    else m.set(x.toLowerCase(), { name: x, n: 1 })
  }
  return [...m.values()].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base', numeric: true }))
}

// what to write to put a record on a list, take it off one, or rename one on it; null when nothing changes. Renaming to a
// list the record is already on merges the two
export function addListPatch(r: Rec, name: string) {
  const n = listName(name)
  return n && !onList(r, n) ? { lists: [...listsOf(r), n] } : null
}
export function removeListPatch(r: Rec, name: string) {
  return onList(r, name) ? { lists: listsOf(r).filter((x) => x.toLowerCase() !== listKey(name)) } : null
}
export function renameListPatch(r: Rec, from: string, to: string) {
  const n = listName(to)
  if (!n || !onList(r, from)) return null
  const L = listsOf(r).map((x) => (x.toLowerCase() === listKey(from) ? n : x))
  const out = L.filter((x, i) => L.findIndex((y) => y.toLowerCase() === x.toLowerCase()) === i)
  return JSON.stringify(out) === JSON.stringify(listsOf(r)) ? null : { lists: out }
}
// an import's lists join the record's own (#215)
export function mergeLists(wall: Rec, file: unknown): string[] | null {
  const add = listsOf({ id: '', lists: file }).filter((x) => !onList(wall, x))
  return add.length ? [...listsOf(wall), ...add] : null
}

// Saved lists (#230): only a list saved from search gets a chip on the wall. `settings/site.savedLists` keeps their keys
// (lowercase, spaces tidied); a saved list no record is on any more shows nothing
export function savedLists(settings: Record<string, unknown>): string[] {
  const v = settings.savedLists
  return [...new Set((Array.isArray(v) ? v : []).map(listKey).filter(Boolean))]
}
export const saveList = (saved: string[], name: string) => (saved.includes(listKey(name)) ? saved : [...saved, listKey(name)])
export const unsaveList = (saved: string[], name: string) => saved.filter((x) => x !== listKey(name))
// a rename keeps a saved list saved, under its new name; renaming onto another saved list leaves one
export const renameSaved = (saved: string[], from: string, to: string) =>
  saved.includes(listKey(from)) ? saveList(unsaveList(saved, from), to) : saved
