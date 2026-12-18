// Search by what a word means (#253): suggestions become chips, and a search with chips saved as a list that updates itself
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { App } from '../App'
import { fakeClaude } from '../runtime/fake'
import { RuntimeProvider } from '../runtime/runtime'
import { sample } from '../runtime/sample'

type Seed = ReturnType<typeof sample>
function setup(edit: (s: Seed) => void = () => {}, opts: Parameters<typeof fakeClaude>[1] = {}) {
  const seed = sample()
  for (const r of Object.values(seed.records))
    Object.assign(r, { coverAsset: 'c', runtime: r.runtime || 40, aboutAt: 1, aboutV: 3, about: { ...(r.about as object), summary: 's' } })
  // a second Teo Macero record, so a chip narrows to more than one
  Object.assign(seed.records.r3, { about: { ...(seed.records.r3.about as object), producers: ['Teo Macero'] } })
  edit(seed)
  const fake = fakeClaude(seed, opts)
  render(
    <RuntimeProvider claude={fake.claude}>
      <App />
    </RuntimeProvider>,
  )
  return { fake, user: userEvent.setup() }
}
const sleeves = () => screen.queryAllByTestId('sleeve').map((b) => b.getAttribute('data-id'))
const box = () => screen.getByRole('combobox', { name: 'Search the wall' })
afterEach(() => localStorage.clear())

describe('search by meaning', () => {
  it('suggests what the words could mean; a pick becomes a chip that narrows the wall, and Backspace takes it off', async () => {
    const { user } = setup()
    await user.click(await screen.findByRole('button', { name: 'Search the wall' }))
    await user.type(box(), 'teo')
    const pick = await screen.findByRole('option', { name: 'Produced by Teo Macero' })
    await user.click(pick)
    await waitFor(() => expect(sleeves().sort()).toEqual(['r1', 'r3']))
    expect((box() as HTMLInputElement).value).toBe('')
    expect(screen.getByRole('button', { name: 'Remove Produced by Teo Macero' })).toBeTruthy()
    // a second chip of another kind narrows further
    await user.type(box(), '50s')
    await user.click(await screen.findByRole('option', { name: /Decade\s*1950s/ }))
    await waitFor(() => expect(sleeves().sort()).toEqual(['r1', 'r3']))
    await user.type(box(), '{Backspace}{Backspace}')
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Remove / })).toBeNull())
    expect(sleeves().length).toBeGreaterThan(2)
  })

  it('saves a search with chips as a list that updates itself, picked on the wall once saved', async () => {
    const { fake, user } = setup()
    await user.click(await screen.findByRole('button', { name: 'Search the wall' }))
    await user.type(box(), 'teo')
    await user.click(await screen.findByRole('option', { name: /Produced by\s*Teo Macero/ }))
    await user.click(await screen.findByRole('button', { name: 'Save as a list' }))
    const name = screen.getByRole('textbox', { name: 'List name' }) as HTMLInputElement
    expect(name.value).toBe('Produced by Teo Macero')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() =>
      expect(fake.store.settings.site.searchLists).toEqual([{ name: 'Produced by Teo Macero', terms: [{ k: 'producer', v: 'Teo Macero' }], text: '' }]),
    )
    expect(fake.store.settings.site.savedLists).toContain('produced by teo macero')
    // search closes and the new list's chip is picked, showing what it holds
    expect(screen.queryByRole('combobox', { name: 'Search the wall' })).toBeNull()
    const chip = within(screen.getByRole('group', { name: 'Lists' })).getByRole('button', { name: 'Produced by Teo Macero' })
    expect(chip.getAttribute('aria-pressed')).toBe('true')
    expect(sleeves().sort()).toEqual(['r1', 'r3'])
  })

  it("won't save a list under a name another list has", async () => {
    const { user } = setup((s) => Object.assign(s.records.r3, { lists: ['Jazz'] }))
    await user.click(await screen.findByRole('button', { name: 'Search the wall' }))
    await user.type(box(), 'teo')
    await user.click(await screen.findByRole('option', { name: /Produced by\s*Teo Macero/ }))
    await user.click(await screen.findByRole('button', { name: 'Save as a list' }))
    const name = screen.getByRole('textbox', { name: 'List name' })
    await user.clear(name)
    await user.type(name, 'jazz')
    expect(screen.getByText("There's a list with that name.")).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('viewers get suggestions and chips, but no Save as a list', async () => {
    const { user } = setup(() => {}, { canWrite: false })
    await user.click(await screen.findByRole('button', { name: 'Search the wall' }))
    await user.type(box(), 'teo')
    await user.click(await screen.findByRole('option', { name: /Produced by\s*Teo Macero/ }))
    await waitFor(() => expect(sleeves().sort()).toEqual(['r1', 'r3']))
    expect(screen.queryByRole('button', { name: 'Save as a list' })).toBeNull()
  })
})

describe('a list that updates itself, elsewhere', () => {
  const S = { name: 'Macero', terms: [{ k: 'producer', v: 'Teo Macero' }], text: '' }
  const withList = (s: Seed) => Object.assign(s.docs['settings/site'], { searchLists: [S], savedLists: ['macero'] })

  it('shows on the record sheet of a record it matches', async () => {
    const { user } = setup(withList)
    await user.click(await screen.findByRole('button', { name: /Open Blue Train/ }))
    const lists = await screen.findByRole('list', { name: 'On these lists' })
    expect(lists.textContent).toContain('Macero')
  })

  it('renames and deletes in Settings, changing only its setting', async () => {
    const { fake, user } = setup(withList)
    await user.click(await screen.findByRole('button', { name: 'Settings' }))
    const sheet = await screen.findByRole('dialog', { name: 'Settings' })
    await user.click(within(sheet).getByRole('tab', { name: /^Library/ }))
    expect(within(sheet).getByTitle('Updates itself from a search')).toBeTruthy()
    await user.click(within(sheet).getByRole('button', { name: 'Edit Macero' }))
    const name = within(sheet).getByRole('textbox', { name: 'Name of Macero' })
    await user.clear(name)
    await user.type(name, 'Teo{Enter}')
    await waitFor(() => expect(fake.store.settings.site.searchLists).toEqual([{ ...S, name: 'Teo' }]))
    expect(fake.store.settings.site.savedLists).toEqual(['teo'])
    await user.click(within(sheet).getByRole('button', { name: 'Edit Teo' }))
    await user.click(within(sheet).getByRole('button', { name: 'Delete Teo' }))
    await user.click(await screen.findByRole('button', { name: 'Delete list' }))
    await waitFor(() => expect(fake.store.settings.site.searchLists).toEqual([]))
    expect(fake.store.settings.site.savedLists).toEqual([])
  })
})
