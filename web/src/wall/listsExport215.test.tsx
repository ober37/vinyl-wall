// Lists through the library file (#215): Export, delete the list, Import the saved file, and the list comes back
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from '../App'
import { fakeClaude } from '../runtime/fake'
import { RuntimeProvider } from '../runtime/runtime'
import { sample } from '../runtime/sample'

const L = 'LW AOTY26'
const ON = ['r1', 'r5', 'r6', 'st']
afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('lists in Export and Import', () => {
  it('a deleted list comes back from an exported file', async () => {
    vi.stubGlobal('fetch', async () => new Response(new Blob(['img'], { type: 'image/jpeg' })))
    const seed = sample()
    for (const id of ['r1', 'r5', 'r6']) Object.assign(seed.records[id], { lists: [L] })
    seed.records.st = { title: 'Blonde', artist: 'Frank Ocean', status: 'stream', notes: [], added: 9, lists: [L] }
    const fake = fakeClaude(seed)
    render(
      <RuntimeProvider claude={fake.claude}>
        <App />
      </RuntimeProvider>,
    )
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Settings' }))
    const sheet = await screen.findByRole('dialog', { name: 'Settings' })
    await user.click(within(sheet).getByRole('tab', { name: /^Library/ }))

    // Export
    await user.click(within(sheet).getByRole('button', { name: 'Export your library' }))
    await waitFor(() => expect(fake.saved).toHaveLength(1))
    const file = JSON.parse(fake.saved[0].data as string)
    expect(ON.map((id) => file.records[id].lists)).toEqual(Array(4).fill([L]))

    // delete the list
    await user.click(within(sheet).getByRole('button', { name: 'Edit ' + L }))
    await user.click(within(sheet).getByRole('button', { name: 'Delete ' + L }))
    await user.click(await screen.findByRole('button', { name: 'Delete list' }))
    await waitFor(() => expect(ON.map((id) => fake.records[id].lists)).toEqual(Array(4).fill([])))

    // Import the saved file
    await user.click(within(sheet).getByRole('button', { name: 'Import from a file' }))
    const view = await screen.findByRole('dialog', { name: 'Import your library' })
    const input = document.querySelector<HTMLInputElement>('input[type=file][accept=".json,application/json"]')!
    await user.upload(input, new File([fake.saved[0].data as string], fake.saved[0].filename, { type: 'application/json' }))
    // the four records come back onto the list; the two never on it have nothing new
    expect(await within(view).findByText('Fills in missing details on 4 records you already have. Skips 2 records that have nothing new.')).toBeTruthy()
    await user.click(within(view).getByRole('button', { name: 'Bring them in' }))
    await waitFor(() => expect(ON.map((id) => fake.records[id].lists)).toEqual(Array(4).fill([L])))
    // nothing doubled
    expect(Object.values(fake.records).filter((r) => !r.deleted)).toHaveLength(Object.keys(seed.records).length)
  })
})
