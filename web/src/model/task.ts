// The background task's side of the page, as in app/vinyl-wall.html: what's waiting for it (sent as the start message),
// whether a run is under way, and the update check.
import { kindOf, type Rec } from './record'
import { shopsOf } from './shops'

export type Settings = Record<string, unknown> & {
  taskId?: string
  run?: { startedMs?: number; beatMs?: number }
  discogs?: Record<string, unknown>
  update?: { latest?: string; checkedMs?: number }
  // records a run left for the next (lookups take 60 at a time, the sync stops after 10 minutes); the page starts it
  lookupLeft?: number
  syncLeft?: number
}

// a lookup that leaves a record unresolved (no cover or runtime, album info rate-limited) waits a day, then a week, and
// stops after the third try; one that's asked for (needsEnrich) always runs, and a newer lookup (LOOKUP_V, bumped
// with lookup.py's) gives a record it stopped on one more try (#69)
export const LOOKUP_V = 1
const WAITS = [0, 86400000, 7 * 86400000]
export function lookDue(r: Rec, now = Date.now()): boolean {
  if (r.needsEnrich) return true
  const tries = Math.min(Number(r.lookTries || 0), r.lookV === LOOKUP_V ? WAITS.length : WAITS.length - 1)
  return tries < WAITS.length && now - Number(r.lookedAt || 0) >= WAITS[tries]
}

// not looked up yet, or looked up by an older version (below aboutV 3, an album with no summary gets one more try)
export const aboutPending = (r: Rec, now = Date.now()) =>
  !r.aboutBlocked &&
  (!r.aboutAt ||
    (!r.aboutV && !!r.about && r.about.source !== 'claude') ||
    (Number(r.aboutV || 0) < 3 && !r.about?.summary)) &&
  lookDue(r, now)
// look the album info up again: an empty aboutAt and aboutV read as never looked up, here and in lookup.py (#60)
export const RELOOK_ABOUT = { aboutAt: '', aboutV: 0 }
// waiting for the task: a cover or details (needsEnrich) or album info
export const lookingUp = (r: Rec) => !r.example && !r.deleted && (!!r.needsEnrich || aboutPending(r))

// a record still to get its Listen on links (#213): never looked up, or retitled since; a lookup Wikimedia failed on waits
// a day, then a week (lookup.py's needs_l, which also skips records with no title or artist) (#226)
export const listenPending = (r: Rec, now = Date.now()) =>
  !r.deleted &&
  !r.example &&
  !!r.title &&
  !!r.artist &&
  (!r.listenAt || !!r.relook) &&
  now - Number(r.listenTriedAt || 0) >= WAITS[Math.min(Number(r.listenTries || 0), WAITS.length - 1)]

// shop_search.py's SEARCH_RETRY_DAYS
export const SEARCH_RETRY_MS = 30 * 86400000
// what's waiting; `fresh` leaves out records a run already tried (still no cover or runtime)
export function pendingParts(records: Rec[], s: Settings, fresh: boolean, now = Date.now()): string[] {
  const dz = s.discogs || {}
  const live = records.filter((r) => !r.deleted && !r.example)
  const w: string[] = []
  if (dz.hasToken && (!dz.status || dz.status === 'pending')) w.push('verify the Discogs connection (Part B)')
  if (dz.importRequested) w.push('import from Discogs (Part D): settings/site discogs.importRequested is true')
  const looking = live.filter(
    (r) => r.needsEnrich || (!fresh && (!(r.coverAsset || r.coverBlocked) || !r.runtime) && lookDue(r, now)) || aboutPending(r, now),
  )
  const look = looking.length
  if (look) w.push(`look up covers, details and album info (Part L) for ${look} record${look > 1 ? 's' : ''}`)
  // records that only want their links: the same Part L run gives them theirs (#226); one counted above gets them in that run
  const listen = live.filter((r) => listenPending(r, now) && !looking.includes(r)).length
  if (listen) w.push(`find Listen on links (Part L) for ${listen} record${listen > 1 ? 's' : ''}`)
  // a streaming record never syncs (#214), unless it's removed: then what the wall put on Discogs comes off as for any record
  const sync = records.filter((r) => !r.example && (r.deleted || (kindOf(r) !== 'stream' && (r.needsSync || !r.discogsSync)))).length
  if (now - (s.update?.checkedMs || 0) > 24 * 3600000) w.push('check for a newer release (Part E)')
  if (sync && dz.status === 'ok') w.push(`sync ${sync} record${sync > 1 ? 's' : ''} to Discogs (Part C)`)
  // a shop with a website and no search link, not tried in the last 30 days (shop_search.py's due) (#173)
  const shops = shopsOf(s).filter((x) => x.url && !x.search && !(typeof x.searchTried === 'number' && now - x.searchTried <= SEARCH_RETRY_MS)).length
  if (shops) w.push(`find search links for ${shops} shop${shops > 1 ? 's' : ''} (Part S)`)
  return w
}
export function pendingWork(records: Rec[], s: Settings): string {
  const w = pendingParts(records, s, false)
  return (
    'Started from the wall. Waiting now: ' +
    (w.length ? w.join('; ') + '. Run only these parts, in the usual order.' : 'nothing specific; run every part and do whatever is pending.')
  )
}
// waiting for the task to push an edit to Discogs, while Discogs is connected. A library load's records are only checked
// (needsSync "check"): most have nothing to change, so they don't show as busy
export const syncing = (r: Rec, discogsOn: boolean) => discogsOn && r.needsSync === true && !r.example && !r.deleted && kindOf(r) !== 'stream'
// what the wall shows as busy: the same dot and count for a lookup or a sync
export const busy = (r: Rec, discogsOn: boolean) => lookingUp(r) || syncing(r, discogsOn)
// what a manual lookup says while it runs (a title ending in "." doesn't get four dots)
// the one line a record's sheet shows while the task looks it up: the cover and details, details again, or the album info
export function lookupStatus(r: Rec): string {
  if (r.needsEnrich) return r.coverAsset || r.coverBlocked ? 'Looking up details…' : 'Looking up the cover and details…'
  return aboutPending(r) ? 'Looking up the album…' : ''
}

// one run at a time: starting marks settings.run, the task checks in as it saves (beatMs) and clears it at the end;
// 20 minutes without a word is a run that died, so it lets the next one start
export const runEnds = (s: Settings) => Math.max(s.run?.startedMs || 0, s.run?.beatMs || 0) + 20 * 60000
export const runActive = (s: Settings, now = Date.now()) => now < runEnds(s)

const PLAIN = /^\d+\.\d+\.\d+$/
export function newer(a: unknown, b: unknown): boolean {
  const x = String(a || '').replace(/^v/, '')
  const y = String(b || '').replace(/^v/, '')
  if (!PLAIN.test(x)) return false
  const X = x.split('.').map(Number)
  const Y = y.split('.').map(Number)
  for (let i = 0; i < 3; i++) if ((X[i] || 0) !== (Y[i] || 0)) return (X[i] || 0) > (Y[i] || 0)
  return false
}
// installing an update replaces the page, which only Claude in chat can do: Settings shows the sentence to send
export const updateAsk = (s: Settings) =>
  `Update my Vinyl Wall using https://raw.githubusercontent.com/ober37/vinyl-wall/v${s.update?.latest}/SETUP.md`
