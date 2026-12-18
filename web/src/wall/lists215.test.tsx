// Lists on the wall (#215): a chip per saved list showing every status, joining one in edit mode, and in Settings pin or unpin, and rename or delete behind Edit.
// Saved lists (#230): a list gets a chip only once saved from search, and its × takes it off again
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { App } from '../App'
import { fakeClaude } from '../runtime/fake'
import { RuntimeProvider } from '../runtime/runtime'
import { sample } from '../runtime/sample'

const L = 'LW AOTY26'
function setup({ saved = [L.toLowerCase()], canWrite = true }: { saved?: string[]; canWrite?: boolean } = {}) {
  const seed = sample()
  seed.docs['settings/site'].savedLists = saved
  // owned, ordered, wanted and streaming on one list
  Object.assign(seed.records.r1, { lists: [L] })
  Object.assign(seed.records.r5, { lists: [L] })
  Object.assign(seed.records.r6, { lists: [L] })
  seed.records.st = { title: 'Blonde', artist: 'Frank Ocean', status: 'stream', notes: [], added: 9, lists: [L] }
  const fake = fakeClaude(seed, { canWrite })
  render(
    <RuntimeProvider claude={fake.claude}>
      <App />
    </RuntimeProvider>,
  )
  return { fake, user: userEvent.setup() }
}
const sleeves = () => screen.queryAllByTestId('sleeve').map((b) => b.getAttribute('data-id'))
afterEach(() => localStorage.clear())

describe('lists', () => {
  it('a list chip shows its owned, ordered, wanted and streaming records together', async () => {
    const { user } = setup()
    await screen.findAllByTestId('sleeve')
    await user.click(within(screen.getByRole('group', { name: 'Lists' })).getByRole('button', { name: L }))
    expect(sleeves()).toEqual(['r1', 'r5', 'r6', 'st'])
    expect(localStorage.getItem('rw.lists')).toBe(JSON.stringify([L]))
  })

  // #253: on phones they follow the other chips in one row that scrolls sideways, so the wall starts higher; from sm up they
  // still start a row of their own (#216) and wrap
  it('the lists start a row of their own from sm up and wrap; on phones they share the one scrolling row (#216, #253)', async () => {
    setup()
    await screen.findAllByTestId('sleeve')
    const lists = screen.getByRole('group', { name: 'Lists' })
    const row = lists.closest('[data-slot="filter-row"]')!
    expect(row.contains(screen.getByRole('group', { name: 'Show on the wall' }))).toBe(true)
    expect(row.className).toMatch(/(^| )sm:flex-wrap( |$)/)
    expect(row.className).toMatch(/(^| )max-sm:overflow-x-auto( |$)/)
    expect(lists.className).toMatch(/(^| )sm:flex-wrap( |$)/)
    // what starts their own row from sm up
    expect(lists.previousElementSibling!.className).toMatch(/basis-full max-sm:hidden/)
  })

  it('on phones the list chips are compact, with one icon for the row instead of one per chip (#224)', async () => {
    setup()
    await screen.findAllByTestId('sleeve')
    const lists = screen.getByRole('group', { name: 'Lists' })
    const icon = lists.querySelector('[data-slot="lists-icon"]')!
    expect(icon.className).toMatch(/(^| )sm:hidden( |$)/)
    expect(icon.getAttribute('aria-hidden') ?? icon.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
    const chip = within(lists).getByRole('button', { name: L })
    expect(chip.className).toMatch(/max-sm:h-7/)
    expect(chip.className).toMatch(/max-sm:text-xs!/)
    expect(chip.className).toMatch(/max-sm:after:-inset-y-1/)
    expect(chip.querySelector('svg')!.parentElement!.className).toMatch(/(^| )max-sm:hidden( |$)/)
    expect(chip.querySelector('.truncate')!.className).toMatch(/max-sm:max-w-28/)
  })

  it('an unsaved list has no chip; search offers to pin it, and pinning adds its chip (#230)', async () => {
    const { fake, user } = setup({ saved: [] })
    await screen.findAllByTestId('sleeve')
    expect(screen.queryByRole('group', { name: 'Lists' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Search the wall' }))
    await user.type(screen.getByRole('combobox', { name: 'Search the wall' }), 'aoty')
    await user.keyboard('{Escape}') // closes the suggestions (#253)
    await user.click(await screen.findByRole('button', { name: 'Pin ' + L }))
    await waitFor(() => expect(fake.store.settings.site.savedLists).toEqual([L.toLowerCase()]))
    expect(within(screen.getByRole('group', { name: 'Lists' })).getByRole('button', { name: L })).toBeTruthy()
    // saved, so search doesn't offer it again
    expect(screen.queryByRole('button', { name: 'Pin ' + L })).toBeNull()
  })

  it("the chip's × takes a saved list off the wall, and search still finds its records (#230)", async () => {
    const { fake, user } = setup()
    await screen.findAllByTestId('sleeve')
    await user.click(screen.getByRole('button', { name: 'Take ' + L + ' off the wall' }))
    await waitFor(() => expect(fake.store.settings.site.savedLists).toEqual([]))
    expect(screen.queryByRole('group', { name: 'Lists' })).toBeNull()
    expect(fake.records.r1.lists).toEqual([L])
    await user.click(screen.getByRole('button', { name: 'Search the wall' }))
    await user.type(screen.getByRole('combobox', { name: 'Search the wall' }), 'aoty26')
    await waitFor(() => expect(sleeves()).toEqual(['r1', 'r5', 'r6', 'st']))
  })

  it('viewers see pinned chips, but no × and no Pin (#230)', async () => {
    const { user } = setup({ canWrite: false, saved: [L.toLowerCase()] })
    await screen.findAllByTestId('sleeve')
    expect(screen.getByRole('group', { name: 'Lists' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /off the wall/ })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Search the wall' }))
    await user.type(screen.getByRole('combobox', { name: 'Search the wall' }), 'aoty')
    expect(screen.queryByRole('button', { name: /^Pin / })).toBeNull()
  })

  it('puts a record on a list in edit mode, and takes it off', async () => {
    const { fake, user } = setup()
    await user.click(await screen.findByRole('button', { name: /^Open Blue Train/ }))
    const sheet = await screen.findByRole('dialog')
    await user.click(within(sheet).getByRole('button', { name: 'Edit' }))
    await user.click(within(sheet).getByRole('button', { name: '+ ' + L }))
    await waitFor(() => expect(fake.records.r3.lists).toEqual([L]))
    await user.type(within(sheet).getByRole('textbox', { name: 'New list' }), 'Road trip{Enter}')
    await waitFor(() => expect(fake.records.r3.lists).toEqual([L, 'Road trip']))
    await user.click(within(sheet).getByRole('button', { name: 'Take it off ' + L }))
    await waitFor(() => expect(fake.records.r3.lists).toEqual(['Road trip']))
  })

  it('renames a list in Settings, keeping every record on it', async () => {
    const { fake, user } = setup()
    await user.click(await screen.findByRole('button', { name: 'Settings' }))
    const sheet = await screen.findByRole('dialog', { name: 'Settings' })
    await user.click(within(sheet).getByRole('tab', { name: /^Library/ }))
    await user.click(within(sheet).getByRole('button', { name: 'Edit ' + L }))
    const box = within(sheet).getByRole('textbox', { name: 'Name of ' + L })
    await user.clear(box)
    await user.type(box, 'Loudwire 2026{Enter}')
    await waitFor(() => expect(['r1', 'r5', 'r6', 'st'].map((id) => fake.records[id].lists)).toEqual(Array(4).fill(['Loudwire 2026'])))
    // still saved, under its new name (#230)
    expect(fake.store.settings.site.savedLists).toEqual(['loudwire 2026'])
  })

  it('deletes a list in Settings, keeping its records', async () => {
    const { fake, user } = setup()
    await user.click(await screen.findByRole('button', { name: 'Settings' }))
    const sheet = await screen.findByRole('dialog', { name: 'Settings' })
    await user.click(within(sheet).getByRole('tab', { name: /^Library/ }))
    await user.click(within(sheet).getByRole('button', { name: 'Edit ' + L }))
    await user.click(within(sheet).getByRole('button', { name: 'Delete ' + L }))
    await user.click(await screen.findByRole('button', { name: 'Delete list' }))
    await waitFor(() => expect(['r1', 'r5', 'r6', 'st'].map((id) => fake.records[id].lists)).toEqual(Array(4).fill([])))
    expect(Object.keys(fake.records)).toEqual(expect.arrayContaining(['r1', 'r5', 'r6', 'st']))
    // and no longer saved, so a new list of that name starts unsaved (#230)
    expect(fake.store.settings.site.savedLists).toEqual([])
  })

  it('pins a list to the wall from Settings, and unpins it (#230)', async () => {
    const { fake, user } = setup({ saved: [] })
    await user.click(await screen.findByRole('button', { name: 'Settings' }))
    const sheet = await screen.findByRole('dialog', { name: 'Settings' })
    await user.click(within(sheet).getByRole('tab', { name: /^Library/ }))
    await user.click(within(sheet).getByRole('button', { name: 'Pin ' + L }))
    await waitFor(() => expect(fake.store.settings.site.savedLists).toEqual([L.toLowerCase()]))
    await user.click(within(sheet).getByRole('button', { name: 'Unpin ' + L }))
    await waitFor(() => expect(fake.store.settings.site.savedLists).toEqual([]))
  })

})

describe('lists on the record', () => {
  it('shows the lists a record is on, outside edit mode', async () => {
    const { user } = setup()
    await user.click(await screen.findByRole('button', { name: /^Open Kind of Blue/ }))
    const sheet = await screen.findByRole('dialog')
    expect(within(within(sheet).getByRole('list', { name: 'On these lists' })).getByText(L)).toBeTruthy()
  })
})
