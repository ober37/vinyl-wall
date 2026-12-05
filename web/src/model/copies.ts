// The copies a wanted record hunts, ported from app/vinyl-wall.html. The first lives in the record's own fields (copyName,
// pressing, label, catalog, budget, discogsId, buyLinks, releaseDate), so Discogs sync and older walls read it as before; any others are
// in moreCopies, in the order they were added. Owned and ordered records keep only moreCopies: the copies still wanted,
// and the ones on order (#139), each with its own order by the record's names for it (orderStatus, eta, shop, tracking…).
import { kindOf, playDate, pressingText, recordTracks, shopHref, type Rec, type Track } from './record'

// buyLinks: where the copy is sold, one address each; releaseDate: when a pre-order comes out, YYYY-MM-DD (#75);
// barcodes: its Discogs release's, with that release's id, filled in by the background task (tools/barcodes.py, #88).
// They stay with the copy wherever it goes; ones beside a release they didn't come from are read again, never used, and
// so are ones beside a release the sync guessed for the record (not the pressing wanted)
export type Barcodes = { rid: number; codes: string[] }
// releaseTracks: a copy's own tracklist, and its runtime when every track has a length, from its Discogs release, filled
// in by the background task for every copy after the first (#138); the first copy's are the album's
export type ReleaseTracks = { rid: number; tracks: Track[]; runtime?: number }
export type Copy = {
  name: string
  pressing: string
  label: string
  catalog: string
  budget: string
  discogsId: number | ''
  buyLinks: string[]
  releaseDate: string
  barcodes?: Barcodes
  releaseTracks?: ReleaseTracks
} & Partial<CopyOrder>
// a copy's own order (#139), by the names the record's own has; a copy with an orderStatus is on order
export const ORDER_KEYS = ['orderStatus', 'orderDate', 'eta', 'paid', 'shop', 'shopUrl', 'orderNum', 'carrier', 'tracking', 'orderNotes'] as const
export type CopyOrder = Record<(typeof ORDER_KEYS)[number], string>
export const COPY_KEYS = ['name', 'pressing', 'label', 'catalog', 'budget'] as const

const s = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '')
const did = (v: unknown): number | '' => {
  const n = parseInt(String(v), 10)
  return n > 0 ? n : ''
}
const links = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
const day = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) ? v : '')
const bars = (v: unknown): { barcodes?: Barcodes } => {
  const b = v as Barcodes | undefined
  return b && typeof b === 'object' && typeof b.rid === 'number' && Array.isArray(b.codes)
    ? { barcodes: { rid: b.rid, codes: b.codes.filter((x) => typeof x === 'string' && /^\d+$/.test(x)) } }
    : {}
}
export const relTracks = (v: unknown): { releaseTracks?: ReleaseTracks } => {
  const t = v as ReleaseTracks | undefined
  return t && typeof t === 'object' && typeof t.rid === 'number' && Array.isArray(t.tracks) ? { releaseTracks: t } : {}
}
// the sync's guess at the record's release (tools/discogs_sync.py), often the original pressing: not a pressing anyone chose
// or matched by catalog number
export const guessedRelease = (r: Rec) => /^(master main release|vinyl: )/.test(String(r.discogsMatch || ''))

// the barcode a shop's barcode page opens this copy by: the first UPC or EAN (12 or 13 digits) of its own release, else
// its first; '' when it has none from this release
// a copy's order as stored: every field when it's on order, nothing when it isn't
const orderOf = (c: Record<string, unknown>): Partial<CopyOrder> =>
  typeof c.orderStatus === 'string' && c.orderStatus ? Object.fromEntries(ORDER_KEYS.map((k) => [k, s(c[k])])) : {}
export const copyOrdered = (c: Copy) => !!c.orderStatus

export function copyBarcode(c: Copy): string {
  const L = c.barcodes && c.discogsId && c.barcodes.rid === c.discogsId ? c.barcodes.codes : []
  return L.find((x) => x.length === 12 || x.length === 13) || L[0] || ''
}
export const emptyCopy = (): Copy => ({ name: '', pressing: '', label: '', catalog: '', budget: '', discogsId: '', buyLinks: [], releaseDate: '' })

export function wantCopies(r: Rec): Copy[] {
  const more = (Array.isArray(r.moreCopies) ? r.moreCopies : []).filter((c): c is Record<string, unknown> => !!c && typeof c === 'object')
  return [
    { name: s(r.copyName), pressing: pressingText(r), label: s(r.label), catalog: s(r.catalog), budget: s(r.budget), discogsId: did(r.discogsId), buyLinks: links(r.buyLinks), releaseDate: day(r.releaseDate), ...(guessedRelease(r) ? {} : bars(r.barcodes)) },
    ...more.map((c) => ({ name: s(c.name), pressing: s(c.pressing), label: s(c.label), catalog: s(c.catalog), budget: s(c.budget), discogsId: did(c.discogsId), buyLinks: links(c.buyLinks), releaseDate: day(c.releaseDate), ...bars(c.barcodes), ...relTracks(c.releaseTracks), ...orderOf(c) })),
  ]
}

// A copy's album as the sheet reads it (#138): its own release's tracklist when it has one, and its runtime (typed, else
// its release's, else the album's), so its tracks, sides and a play's minutes are that pressing's
type HasTracks = { discogsId: number | ''; releaseTracks?: ReleaseTracks; runtime?: string }
export function copyAlbum(r: Rec, c: HasTracks): Pick<Rec, 'about' | 'runtime'> {
  const t = c.releaseTracks && c.discogsId && c.releaseTracks.rid === c.discogsId ? c.releaseTracks : undefined
  const T = recordTracks({ id: '', about: { tracks: t?.tracks } })
  const runtime = parseInt(c.runtime || '', 10) || (T.length && t?.runtime) || r.runtime || ''
  return { runtime, about: T.length ? { ...r.about, tracks: T, tracksSource: 'copy', tracksUrl: 'https://www.discogs.com/release/' + c.discogsId } : r.about }
}
// a copy's tracklist to show in its fold: its own, when its tracks or their titles differ from the album's
export function ownTracks(album: Rec, copy: Rec): boolean {
  if (copy.about?.tracksSource !== 'copy') return false
  const key = (x: Rec) => JSON.stringify(recordTracks(x).map((t) => [t.pos, t.title]))
  return key(copy) !== key(album)
}

// a copy's name for headings and the copy picker: its name, else its pressing, else its Discogs release, else "Copy N"
export const copyTitle = (c: Copy, i: number) =>
  c.name || c.pressing.split('\n')[0].trim() || (c.discogsId ? 'Discogs release ' + c.discogsId : 'Copy ' + (i + 1))
export const copyHas = (c: Copy) => COPY_KEYS.some((k) => c[k]) || c.buyLinks.length > 0 || !!c.releaseDate

// a release date on the copy card: "Out Nov 20" before it, "Out today" on it, "Out now" for 30 days after, then nothing
export function releaseText(d: string, today: string): string {
  if (!day(d)) return ''
  if (d > today) return 'Out ' + playDate(d)
  if (d === today) return 'Out today'
  return (Date.parse(today) - Date.parse(d)) / 864e5 <= 30 ? 'Out now' : ''
}

// a copy's links that open, each named by its site: "roughtrade.com", then "roughtrade.com (2)" for another on the same site
export function buyHosts(L: string[]): [string, string][] {
  const seen: Record<string, number> = {}
  return L.map(shopHref)
    .filter(Boolean)
    .map((u) => {
      const h = new URL(u).hostname.replace(/^www\./, '')
      seen[h] = (seen[h] || 0) + 1
      return [seen[h] > 1 ? `${h} (${seen[h]})` : h, u]
    })
}

// the website a copy's only link gives where it came from: only when no shop was named, or the shop named is the link's
// site ("Rough Trade", roughtrade.com), not one bought somewhere else (#151)
export function linkFor(L: [string, string][], shop: string): string {
  if (L.length !== 1) return ''
  const name = shop.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
  const site = L[0][0].replace(/\.[a-z]+$/i, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
  return !name || name.includes(site) || site.includes(name) ? L[0][1] : ''
}

// the sync's matcher's own discogsMatch values (tools/discogs_sync.py); any other value was chosen by someone
export const AUTO_MATCH = [
  'master main release', 'vinyl: master main release', 'vinyl: earliest original pressing', 'vinyl: first matching release',
  'catalog', 'catalog+pressing',
]
const origLabel = (r: Rec) => (!r.aboutBlocked && r.about?.label) || ''

// the record's own fields are a copy the person chose only when they filled them in: an album label the lookup found, or a
// Discogs release the matcher picked, isn't one
export function firstCopyChosen(r: Rec): boolean {
  const c = wantCopies(r)[0]
  const auto = AUTO_MATCH.includes(String(r.discogsMatch))
  const typed = !(Array.isArray(r.autoFilled) && r.autoFilled.includes('label'))
  return !!(c.name || c.pressing || c.catalog || c.budget || c.buyLinks.length || c.releaseDate || (c.discogsId && !auto) || (typed && c.label && c.label !== origLabel(r)))
}

// the copies still wanted, with their index in wantCopies: a hunt's own, or an owned or ordered record's moreCopies not on
// order
export function stillCopies(r: Rec): [Copy, number][] {
  const C = wantCopies(r)
  const k = kindOf(r)
  // a streaming record hunts nothing: its copies wait for it to graduate (#214)
  if (k === 'stream') return []
  const L: [Copy, number][] = k === 'wish' ? C.map((c, i) => [c, i]) : C.slice(1).map((c, i) => [c, i + 1])
  return L.filter(([c, i]) => (i ? copyHas(c) && !copyOrdered(c) : firstCopyChosen(r)))
}
export const copiesLegend = (r: Rec) =>
  (stillCopies(r).length > 1 ? 'The copies you ' : 'The copy you ') + (kindOf(r) === 'wish' ? 'want' : 'still want')

// a lone hunted copy's label shows only when it names the copy: beside the rest of it, or typed and not the album's own
export function copyLabelShown(r: Rec, c: Copy, i: number): boolean {
  const typed = !(Array.isArray(r.autoFilled) && r.autoFilled.includes('label'))
  return (
    i > 0 || !!(c.name || c.pressing || c.catalog || c.budget || c.buyLinks.length || c.releaseDate) || (!!c.discogsId && !AUTO_MATCH.includes(String(r.discogsMatch))) ||
    (typed && !!c.label && c.label !== origLabel(r))
  )
}

// a copy's barcodes for the record's own fields, so they move with it (none: the old ones stay, unused beside another release)
const barsOf = (c: Copy) => (c.barcodes ? { barcodes: c.barcodes } : {})

// the copies as a list (from edit mode) back into the record: a hunt's first goes into its own fields, the rest into
// moreCopies; an owned or ordered record writes only moreCopies (its own fields are its copy)
export function copiesPatch(r: Rec, L: Copy[]): Record<string, unknown> {
  const [a, ...rest] = L
  return kindOf(r) === 'wish'
    ? { copyName: a.name, pressing: a.pressing, label: a.label, catalog: a.catalog, budget: a.budget, discogsId: a.discogsId, buyLinks: a.buyLinks, releaseDate: a.releaseDate, ...barsOf(a), moreCopies: rest }
    : { moreCopies: rest }
}

// the copies a move from the hunt asks to choose between (an empty copy, or one with only a release, isn't offered)
// a hunt's copies, and a streaming record's (a hunt set aside keeps them, #214), to pick the one got or ordered
export const pickable = (r: Rec) => (kindOf(r) === 'wish' || kindOf(r) === 'stream' ? wantCopies(r).filter(copyHas) : [])

// the picked copy becomes the edition or your copy; the hunt's other offered copies stay on as copies still wanted
export function pickPatch(r: Rec, ci: number): Record<string, unknown> {
  const C = pickable(r)
  if (C.length < 2) return {}
  const k = Math.max(0, Math.min(C.length - 1, ci | 0))
  const c = C[k]
  // the record's own copy, when it's offered, is the first; moved aside, a release the sync guessed for it goes with its
  // barcodes, and with nothing else it's no copy at all (#151)
  const auto = AUTO_MATCH.includes(String(r.discogsMatch))
  const guessed = auto && copyHas(wantCopies(r)[0])
  const aside = C.map((x, j) => {
    if (j || !guessed) return x
    const { barcodes: _, ...rest } = x
    return { ...rest, discogsId: '' as const }
  })
  return {
    copyName: c.name, pressing: c.pressing, label: c.label, catalog: c.catalog, budget: c.budget, discogsId: c.discogsId || '', buyLinks: c.buyLinks,
    releaseDate: c.releaseDate,
    ...barsOf(c),
    // another copy's release is one you chose, not the sync's guess
    ...(k && auto ? { discogsMatch: '' } : {}),
    moreCopies: aside.filter((x, j) => j !== k && copyHas(x)),
  }
}

