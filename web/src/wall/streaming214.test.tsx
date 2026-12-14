// Streaming on the wall (#214): hidden until its chip is picked, a cover with no record behind it, and Graduate in its sheet
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { App } from '../App'
import { fakeClaude } from '../runtime/fake'
import { RuntimeProvider } from '../runtime/runtime'
import { sample } from '../runtime/sample'
import { today } from '../model/record'

function setup() {
  const seed = sample()
  seed.records.st = { title: 'Blonde', artist: 'Frank Ocean', status: 'stream', notes: [], added: 9 }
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

describe('streaming', () => {
  it('stays off the wall until its chip is picked, then hangs as a cover with no record', async () => {
    const { user } = setup()
    await screen.findAllByTestId('sleeve')
    expect(sleeves()).not.toContain('st')
    await user.click(screen.getByRole('button', { name: /^streaming$/ }))
    expect(sleeves()).toEqual(['st'])
    const s = screen.getByRole('button', { name: /^Open Blonde by Frank Ocean, streaming/ })
    expect(s.querySelector('.disc')).toBeNull()
  })

  it("counts a streaming album's tracks 1 to N, with no sides or discs, whatever release they came from", async () => {
    const seed = sample()
    const tracks = ['1', '2', '3', '1', '2'].map((pos, i) => ({ pos, title: 'Song ' + (i + 1), dur: '3:00' }))
    seed.records.st = { title: 'Blonde', artist: 'Frank Ocean', status: 'stream', notes: [], added: 9, about: { tracks, tracksSource: 'musicbrainz' } }
    render(
      <RuntimeProvider claude={fakeClaude(seed).claude}>
        <App />
      </RuntimeProvider>,
    )
    const user = userEvent.setup()
    await screen.findAllByTestId('sleeve')
    await user.click(screen.getByRole('button', { name: /^streaming$/ }))
    await user.click(screen.getByRole('button', { name: /^Open Blonde/ }))
    const sheet = await screen.findByRole('dialog')
    expect([1, 2, 3, 4, 5].map((n) => within(sheet).getByText('Song ' + n).previousElementSibling?.textContent)).toEqual(['1', '2', '3', '4', '5'])
    expect(within(sheet).queryByText(/^Side /)).toBeNull()
  })

  it('is found by a search with no chip picked', async () => {
    const { user } = setup()
    await screen.findAllByTestId('sleeve')
    await user.click(screen.getByRole('button', { name: 'Search the wall' }))
    await user.type(screen.getByRole('searchbox', { name: 'Search the wall' }), 'blonde')
    await waitFor(() => expect(sleeves()).toEqual(['st']))
  })

  it('graduates to the hunt from its sheet, with a dated note', async () => {
    const { fake, user } = setup()
    await screen.findAllByTestId('sleeve')
    await user.click(screen.getByRole('button', { name: /^streaming$/ }))
    await user.click(screen.getByRole('button', { name: /Open Blonde/ }))
    const sheet = await screen.findByRole('dialog')
    expect(within(sheet).getByText('Streaming')).toBeTruthy()
    await user.click(within(sheet).getByRole('button', { name: 'Want it on vinyl' }))
    await waitFor(() => expect(fake.records.st.status).toBe('wish'))
    expect(fake.records.st.notes).toEqual([{ d: today(), t: 'Graduated from streaming to the hunt.' }])
  })
})
