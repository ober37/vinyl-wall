// #202: an update replaces the page but keeps each wall's data, so every release's data has to load in this page. Each
// file in walls/ is a sample wall in the shape that release stored, as its background task leaves it after a run (no
// personal data: built from that release's dev/mock.js). A release whose data changes adds a file; nothing here changes.
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { App } from './App'
import { wantCopies } from './model/copies'
import { isPlay, type Note, type Rec } from './model/record'
import { shopsOf } from './model/shops'
import { sightingsOf } from './model/sightings'
import { siteOf } from './model/site'
import { listenPending, pendingParts } from './model/task'
import { fakeClaude } from './runtime/fake'
import { RuntimeProvider } from './runtime/runtime'

type Docs = Record<string, Record<string, unknown>>
type Wall = {
  release: string
  savedMs: number
  expect: { title: string; shops: string[]; wantCopies?: Record<string, number>; plays?: Record<string, number>; sightings?: Record<string, number> }
  settings: { site: Record<string, unknown> }
  records: Docs
  setups?: Docs
  gear?: Docs
  artists?: Docs
}
const walls = Object.values(import.meta.glob<Wall>('./walls/*.json', { eager: true, import: 'default' }))

it('has the sample walls', () => expect(walls.map((w) => w.release)).toEqual(expect.arrayContaining(['0.9.5', '1.0.1'])))

describe.each(walls.map((w) => [w.release, w] as const))('a wall saved by %s', (_, wall) => {
  const site = wall.settings.site
  const recs = Object.entries(wall.records).map(([id, r]) => ({ ...r, id }) as Rec)
  const live = recs.filter((r) => !r.deleted)
  // a wall from before Listen on (#213) has no links yet, so it starts the task once for them (#226); this is the wall as
  // that run leaves it, every record with its links looked up
  const linked: Docs = Object.fromEntries(Object.entries(wall.records).map(([id, r]) => [id, { listenAt: '2026-12-01', ...r }]))
  const linkedRecs = Object.entries(linked).map(([id, r]) => ({ ...r, id }) as Rec)

  it('reads its settings and records as that release meant them', () => {
    expect(siteOf(site).title).toBe(wall.expect.title)
    expect(shopsOf(site).map((s) => s.id)).toEqual(wall.expect.shops)
    const byId = (id: string) => recs.find((r) => r.id === id)!
    for (const [id, n] of Object.entries(wall.expect.wantCopies || {})) expect(wantCopies(byId(id)), id).toHaveLength(n)
    for (const [id, n] of Object.entries(wall.expect.plays || {}))
      expect((byId(id).notes as Note[]).filter(isPlay), id).toHaveLength(n)
    for (const [id, n] of Object.entries(wall.expect.sightings || {})) expect(sightingsOf(byId(id)), id).toHaveLength(n)
  })

  it("doesn't keep asking for the background task", () => {
    // only the Listen on links can be waiting, and only before the run that finds them
    expect(pendingParts(recs, site, true, wall.savedMs).filter((p) => !p.startsWith('find Listen on links'))).toEqual([])
    expect(pendingParts(recs, site, true, wall.savedMs).length).toBe(recs.some((r) => listenPending(r, wall.savedMs)) ? 1 : 0)
    expect(pendingParts(linkedRecs, site, true, wall.savedMs)).toEqual([])
  })

  it('opens, and every record shows each tab, writing nothing and starting nothing', async () => {
    const collections: Record<string, Docs> = {}
    for (const k of ['setups', 'gear', 'artists'] as const) if (wall[k]) collections[k] = wall[k]
    // the page's own start clocks (localStorage) from another wall would hide a start
    localStorage.clear()
    const fake = fakeClaude({ records: linked, docs: { 'settings/site': site }, collections })
    const user = userEvent.setup()
    render(
      <RuntimeProvider claude={fake.claude}>
        <App />
      </RuntimeProvider>,
    )
    await screen.findAllByTestId('sleeve')
    expect(screen.getAllByTestId('sleeve')).toHaveLength(live.length)
    for (const r of live) {
      await user.click(document.querySelector(`[data-id="${r.id}"]`)!)
      const sheet = await screen.findByRole('dialog')
      for (const tab of within(sheet).queryAllByRole('tab')) await user.click(tab)
      expect(within(sheet).queryByText("Couldn't show this record"), r.id).toBeNull()
      await user.keyboard('{Escape}')
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    }
    expect(screen.queryByRole('alert')).toBeNull()
    expect(fake.calls).toEqual([])
  }, 60000)
})
