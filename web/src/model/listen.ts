// Listen on (#213): YouTube Music's search for every record, and the album on Spotify when the viewer has its connector.
// Spotify's search never says "no match" (an unknown album returns other artists' albums), so the wall decides: an album
// whose title and artist both match the record once tidied
import type { Rec } from './record'

const EDITION = /\b(remaster(ed)?|edition|deluxe|expanded|anniversary|version|reissue|mono|stereo|bonus)\b/
// lowercase, accents folded, edition suffixes ("(Remastered)", "[Legacy Edition]", " - 2009 Remaster") and punctuation dropped
export function tidy(s: unknown): string {
  return String(s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s*[([][^)\]]*[)\]]/g, (m) => (EDITION.test(m) ? '' : m))
    .replace(/\s+-\s+[^-]*$/, (m) => (EDITION.test(m) ? '' : m))
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/^the /, '')
}

// the album: one set by hand from chat (#220: listenYtm, listenSpotify), which the background task never touches, else the
// one it found (lookup.py's listen: {ytm, spotify}), none of that while a retitled record waits for a new one
const OWN = { ytm: 'listenYtm', spotify: 'listenSpotify' } as const
const saved = (r: Rec, k: 'ytm' | 'spotify', ok: RegExp) => {
  const own = r[OWN[k]]
  if (typeof own === 'string' && ok.test(own)) return own
  const v = (r.listen as Record<string, unknown> | undefined)?.[k]
  return !r.relook && typeof v === 'string' && ok.test(v) ? v : ''
}
const words = (r: Rec) => encodeURIComponent(`${r.artist || ''} ${r.title || ''}`.trim())
// YouTube Music: the album, else a search for it
export function ytMusicUrl(r: Rec) {
  const id = saved(r, 'ytm', /^[A-Za-z0-9_-]{10,64}$/)
  return id ? 'https://music.youtube.com/playlist?list=' + id : 'https://music.youtube.com/search?q=' + words(r)
}
export function spotifySaved(r: Rec) {
  const id = saved(r, 'spotify', /^[A-Za-z0-9]{22}$/)
  return id ? 'https://open.spotify.com/album/' + id : ''
}
export const spotifySearchUrl = (r: Rec) => 'https://open.spotify.com/search/' + words(r)
// the connector's search, worded two ways: its results mix tracks, singles and albums, and hold some back for licensing
export const spotifyPrompts = (r: Rec) => [`album ${r.title || ''} by ${r.artist || ''}`, `${r.title || ''} ${r.artist || ''}`]

type Entity = { uri?: unknown; name?: unknown; url?: unknown; creators?: { name?: unknown }[]; display?: { type_label?: unknown } }
// the album's own link (tracking and request id cut off), or '' when nothing in the result is this record
export function spotifyAlbum(payload: unknown, r: Rec): string {
  const list = (payload as { entities?: unknown })?.entities
  if (!Array.isArray(list)) return ''
  const title = tidy(r.title)
  const artist = tidy(r.artist)
  if (!title || !artist) return ''
  const hits = (list as Entity[]).filter(
    (e) =>
      String(e?.uri ?? '').startsWith('spotify:album:') &&
      tidy(e.name) === title &&
      Array.isArray(e.creators) &&
      e.creators.some((c) => tidy(c?.name) === artist) &&
      String(e.url ?? '').startsWith('https://open.spotify.com/album/'),
  )
  const best = hits.find((e) => e.display?.type_label === 'Album') ?? hits[0]
  return best ? String(best.url).split(/[?#]/)[0] : ''
}
