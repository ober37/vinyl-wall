// Lists on the wall (#215): a chip per list showing every status, joining one in edit mode, and rename and delete in Settings
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { App } from '../App'
import { fakeClaude } from '../runtime/fake'
import { RuntimeProvider } from '../runtime/runtime'
import { sample } from '../runtime/sample'

const L = 'LW AOTY26'
function setup() {
  const seed = sample()
  // owned, ordered, wanted and streaming on one list
  Object.assign(seed.records.r1, { lists: [L] })
  Object.assign(seed.records.r5, { lists: [L] })
  Object.assign(seed.records.r6, { lists: [L] })
  seed.records.st = { title: 'Blonde', artist: 'Frank Ocean', status: 'stream', notes: [], added: 9, lists: [L] }
  const fake = fakeClaude(seed)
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
    await user.click(within(screen.getByRole('group', { name: 'Lists' })).getByRole('button', { name: /4 on LW AOTY26/ }))
    expect(sleeves()).toEqual(['r1', 'r5', 'r6', 'st'])
    expect(localStorage.getItem('rw.lists')).toBe(JSON.stringify([L]))
  })

  it('the lists start a row of their own after the other chips, and wrap rather than scroll (#216)', async () => {
    setup()
    await screen.findAllByTestId('sleeve')
    const lists = screen.getByRole('group', { name: 'Lists' })
    expect(lists.parentElement!.lastElementChild).toBe(lists)
    expect(lists.className).toMatch(/(^| )w-full( |$)/)
    expect(lists.className).toMatch(/(^| )flex-wrap( |$)/)
    expect(lists.className).not.toMatch(/overflow-x|nowrap/)
  })

  it('on phones the list chips are compact, with one icon for the row instead of one per chip (#224)', async () => {
    setup()
    await screen.findAllByTestId('sleeve')
    const lists = screen.getByRole('group', { name: 'Lists' })
    const icon = lists.querySelector('[data-slot="lists-icon"]')!
    expect(icon.className).toMatch(/(^| )sm:hidden( |$)/)
    expect(icon.getAttribute('aria-hidden') ?? icon.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
    const chip = within(lists).getByRole('button', { name: /4 on LW AOTY26/ })
    expect(chip.className).toMatch(/max-sm:h-7/)
    expect(chip.className).toMatch(/max-sm:text-xs!/)
    expect(chip.className).toMatch(/max-sm:after:-inset-y-1/)
    expect(chip.querySelector('svg')!.parentElement!.className).toMatch(/(^| )max-sm:hidden( |$)/)
    expect(chip.querySelector('.truncate')!.className).toMatch(/max-sm:max-w-28/)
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
    await user.click(within(sheet).getByRole('button', { name: 'Rename ' + L }))
    const box = within(sheet).getByRole('textbox', { name: 'New name for ' + L })
    await user.clear(box)
    await user.type(box, 'Loudwire 2026{Enter}')
    await waitFor(() => expect(['r1', 'r5', 'r6', 'st'].map((id) => fake.records[id].lists)).toEqual(Array(4).fill(['Loudwire 2026'])))
  })

  it('deletes a list in Settings, keeping its records', async () => {
    const { fake, user } = setup()
    await user.click(await screen.findByRole('button', { name: 'Settings' }))
    const sheet = await screen.findByRole('dialog', { name: 'Settings' })
    await user.click(within(sheet).getByRole('tab', { name: /^Library/ }))
    await user.click(within(sheet).getByRole('button', { name: 'Delete ' + L }))
    await user.click(await screen.findByRole('button', { name: 'Delete list' }))
    await waitFor(() => expect(['r1', 'r5', 'r6', 'st'].map((id) => fake.records[id].lists)).toEqual(Array(4).fill([])))
    expect(Object.keys(fake.records)).toEqual(expect.arrayContaining(['r1', 'r5', 'r6', 'st']))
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
