// Logging plays and their journal, as logPlay and the journal handlers in app/vinyl-wall.html write them.
// The minutes a play puts on gear are in model/gear.ts.
import { findNote, notesOf, type NoteRef } from './notes'
import { recordTracks, today, type Note, type Rec } from './record'
export { VIBES, vibeOf } from './record'

export type PlayKind = 'full' | 'side' | 'tracks'

export const sideOf = (pos: unknown) => (/^([A-Z])/.exec(String(pos || '')) || [])[1] || ''
export const trackSecs = (dur: unknown) => {
  const m = /^(\d+):(\d\d)$/.exec(String(dur || ''))
  return m ? +m[1] * 60 + +m[2] : 0
}

// the sides to offer: from the tracklist, else A and B
export function recordSides(r: Rec): string[] {
  const S = [...new Set(recordTracks(r).map((t) => sideOf(t.pos)).filter(Boolean))]
  return S.length ? S : ['A', 'B']
}

// minutes for picked tracks: their durations, a track without one counting as the record's average track
function tracksMin(r: Rec, pos: string[]) {
  const T = recordTracks(r)
  const known = T.map((t) => trackSecs(t.dur)).filter(Boolean)
  const avg = known.length ? known.reduce((a, b) => a + b, 0) / known.length : ((+r.runtime! || 40) * 60) / Math.max(T.length, 1)
  return Math.max(1, Math.ceil(pos.reduce((n, p) => n + (trackSecs(T.find((t) => t.pos === p)?.dur) || avg), 0) / 60))
}

const sideTracks = (r: Rec, sides: string[]) => recordTracks(r).filter((t) => sides.includes(sideOf(t.pos)))

// picks that cover whole sides log as those sides, and every side or every track as the whole album, so the counts
// stay honest (#204)
export function collapsePick(r: Rec, kind: PlayKind, sides: string[], picks: string[]) {
  const all = recordSides(r)
  if (kind === 'side') {
    const S = all.filter((s) => sides.includes(s))
    return S.length === all.length ? { kind: 'full' as const, sides: [] as string[], tracks: [] as string[] } : { kind, sides: S, tracks: [] as string[] }
  }
  if (kind !== 'tracks') return { kind, sides: [] as string[], tracks: [] as string[] }
  const T = recordTracks(r)
  if (picks.length === T.length) return { kind: 'full' as const, sides: [] as string[], tracks: [] as string[] }
  const S = all.filter((s) => picks.some((p) => sideOf(p) === s))
  if (picks.every((p) => sideOf(p)) && sideTracks(r, S).every((t) => picks.includes(t.pos!)))
    return { kind: 'side' as const, sides: S, tracks: [] as string[] }
  return { kind, sides: [] as string[], tracks: picks }
}

// a side's minutes: its tracks' durations, else the runtime shared out among the record's sides (#204)
export function playMin(r: Rec, kind: PlayKind, tracks: string[], sides: string[] = []) {
  const rt = +r.runtime! || 40
  if (kind === 'tracks') return tracksMin(r, tracks)
  if (kind !== 'side') return rt
  const T = sideTracks(r, sides)
  return T.length ? tracksMin(r, T.map((t) => t.pos!)) : Math.max(1, Math.round((rt * Math.max(sides.length, 1)) / recordSides(r).length))
}

// on: the setup's name, once the wall has any setup; copy: which of several copies you own was played, by its name then
// (#138), with r that copy (ownedRecs), so its tracks and runtime count
// one side is kept as side: "B", several as sides: ["C", "D"] (#204)
export function playNote(r: Rec, kind: PlayKind, sides: string[], tracks: string[], on = '', copy = ''): Note {
  const t =
    (kind === 'tracks'
      ? `Played ${tracks.length} track${tracks.length > 1 ? 's' : ''}`
      : kind === 'side'
        ? sides.length > 1
          ? `Played ${sides.length} sides`
          : 'Played one side'
        : 'Played the whole album') + (on ? ` on ${on}` : '') + ` (~${playMin(r, kind, tracks, sides)} min)`
  const where = kind !== 'side' || !sides.length ? {} : sides.length > 1 ? { sides } : { side: sides[0] }
  return { d: today(), t, ...where, ...(tracks.length ? { tracks } : {}), ...(copy ? { copy } : {}) }
}

// the journal's save: thoughts in j, the vibe set or cleared (an old mood goes), a new date moves the play
export function saveJournal(r: Rec, ref: NoteRef, j: { text: string; vibe: number; date?: string }): Note[] | null {
  const notes = notesOf(r)
  const i = findNote(notes, ref)
  if (i < 0) return null
  const n: Note = { ...notes[i], j: j.text.trim() }
  delete n.mood
  if (j.vibe) n.vibe = j.vibe
  else delete n.vibe
  if (j.date && /^\d{4}-\d\d-\d\d$/.test(j.date)) n.d = j.date
  notes[i] = n
  return notes
}

// the copy a play was last logged on, among copies by their names; else the first
export function lastCopy(r: Rec, names: string[]): number {
  const n = [...notesOf(r)].reverse().find((x) => typeof x?.copy === 'string' && names.includes(x.copy))
  return n ? names.indexOf(n.copy as string) : 0
}
