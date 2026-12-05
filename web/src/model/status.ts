// Moving a record between owned, ordered, wanted and streaming (#214), as moveStatus in app/vinyl-wall.html does it: each move writes the
// status, a dated note, and the dates and order state that go with it.
import { notesOf } from './notes'
import { buyHosts, linkFor, pickable, pickPatch, wantCopies } from './copies'
import { kindOf, today, type Kind, type Rec } from './record'

// shopUrl: one of the copy's links, picked as where it came from (or the website of the shop on your list); sealed: bought
// new and sealed, so graded Mint (#151)
export type Paid = { paid: string; shop: string; shopUrl?: string; sealed?: boolean }

// what a move writes, from the latest copy of the record; null when it's already there. ci is the copy picked from a hunt
// with several (see pickable)
export function movePatch(r: Rec, to: Kind, det?: Paid, ci?: number): { patch: Record<string, unknown>; msg: string } | null {
  const from = kindOf(r)
  if (to === from) return null
  const t = today()
  const notes = notesOf(r)
  // a copy is had only on an order or the wall: a hunt set aside to streaming keeps its copies as they are (#214), and
  // has them as a hunt does when it's got or ordered straight from streaming
  const had = (from === 'wish' || from === 'stream') && (to === 'own' || to === 'ordered')
  const patch: Record<string, unknown> = { status: to, ...(had ? pickPatch(r, ci ?? 0) : {}) }
  const said = det ? [det.paid ? '$' + det.paid : '', det.shop ? 'from ' + det.shop : ''].filter(Boolean).join(' ') : ''
  let msg = 'Moved back to the hunt.'
  // streaming: a hunt or an order set aside, or a copy sold that's still streamed. It keeps the plays, notes and copies, and
  // Discogs isn't touched (#214)
  if (to === 'stream') {
    notes.push({ d: t, t: from === 'own' ? 'Sold. Streaming it now.' : 'Moved to streaming.' })
    msg = from === 'own' ? 'Marked as sold. Streaming it now.' : 'Moved to streaming.'
    // where to buy it is no use once it's sold: the record's links and its other copies' go
    if (from === 'own') {
      const has = (c: unknown) => !!c && typeof c === 'object' && Array.isArray((c as Rec).buyLinks) && ((c as Rec).buyLinks as unknown[]).length > 0
      const more = Array.isArray(r.moreCopies) ? (r.moreCopies as unknown[]) : []
      if (has(r)) patch.buyLinks = []
      if (more.some(has)) patch.moreCopies = more.map((c) => (has(c) ? { ...(c as object), buyLinks: [] } : c))
    }
  }
  // from streaming to the hunt: the album graduated (#214)
  if (to === 'wish' && from === 'stream') {
    notes.push({ d: t, t: 'Graduated from streaming to the hunt.' })
    msg = 'Graduated to the hunt.'
  }
  if (to === 'own') {
    patch.acquired = t
    if (from === 'ordered') {
      patch.orderStatus = 'delivered'
      notes.push({ d: t, t: 'Arrived' + (r.shop ? ' from ' + r.shop : '') + '. Hung it on the wall.' })
    } else notes.push({ d: t, t: said ? 'Found it · ' + said : 'Found it. Moved to the wall.' })
    msg = 'Moved to the wall. Acquired today.'
    // where to buy it is no use once it's yours (#151)
    const links = patch.buyLinks ?? r.buyLinks
    if (Array.isArray(links) && links.length) patch.buyLinks = []
    if (det?.sealed) Object.assign(patch, { mediaGrade: 'M', sleeveGrade: 'M' })
  }
  if (to === 'ordered') {
    Object.assign(patch, { orderStatus: 'ordered', orderDate: t })
    notes.push({ d: t, t: said ? 'Ordered · ' + said : 'Ordered.' })
    msg = 'Marked as ordered today.'
  }
  // what was entered goes into the record too; another shop drops the old one's website
  if (det) {
    if (det.paid !== (r.paid || '')) patch.paid = det.paid
    if (det.shop !== (r.shop || '')) {
      patch.shop = det.shop
      if (r.shopUrl) patch.shopUrl = ''
    }
  }
  // the copy's link becomes the shop's website when there isn't one: the one picked, else its only one when it's that shop's
  if (had) {
    const link = linkFor(buyHosts(movedCopy(r, ci).buyLinks), det?.shop ?? String(r.shop || ''))
    const had = 'shopUrl' in patch ? patch.shopUrl : r.shopUrl
    if (det?.shopUrl) patch.shopUrl = det.shopUrl
    else if (link && !had) patch.shopUrl = link
  }
  // a pre-order's release date becomes the order's expected date; the copy keeps no date of its own once it's had (#75)
  if (had) {
    const rd = movedCopy(r, ci).releaseDate
    if (to === 'ordered' && rd > t) Object.assign(patch, { orderStatus: 'preorder', eta: rd })
    if (rd || r.releaseDate) patch.releaseDate = ''
  }
  if (to !== 'wish' || from === 'stream') patch.notes = notes
  return { patch, msg }
}

// the copy a move from the hunt takes: the one picked when there were several (as pickPatch picks it), else the hunt's first
export function movedCopy(r: Rec, ci?: number) {
  const C = pickable(r)
  return C.length > 1 ? C[Math.max(0, Math.min(C.length - 1, (ci ?? 0) | 0))] : wantCopies(r)[0]
}
