// Listen on (#213) in a record's view: YouTube Music for everyone, Spotify only with its connector, searched on the tap
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from '../App'
import { fakeClaude } from '../runtime/fake'
import { RuntimeProvider } from '../runtime/runtime'
import { sample } from '../runtime/sample'

type Opts = Parameters<typeof fakeClaude>[1]
const album = (id: string, name: string, artist: string) => ({
  uri: 'spotify:album:' + id,
  name,
  creators: [{ name: artist }],
  url: `https://open.spotify.com/album/${id}?utm_source=anthropic`,
  display: { type_label: 'Album' },
})
async function open(opts: Opts = {}, title = /^Open Kind of Blue/) {
  const fake = fakeClaude(sample(), opts)
  render(
    <RuntimeProvider claude={fake.claude}>
      <App />
    </RuntimeProvider>,
  )
  const user = userEvent.setup()
  await user.click(await screen.findByRole('button', { name: title }))
  const sheet = await screen.findByRole('dialog')
  return { fake, user, sheet, row: () => within(sheet).getByRole('group', { name: 'Listen on' }) }
}
afterEach(() => vi.unstubAllGlobals())

describe('Listen on', () => {
  it('YouTube Music is always there; Spotify is hidden without its connector, and nothing is asked', async () => {
    const { fake, row } = await open()
    const yt = within(row()).getByRole('link', { name: 'Listen on YouTube Music' })
    expect(yt.getAttribute('href')).toBe('https://music.youtube.com/search?q=Miles%20Davis%20Kind%20of%20Blue')
    expect(within(row()).queryByRole('button', { name: 'Listen on Spotify' })).toBeNull()
    expect(fake.calls.filter((c) => c.path.startsWith('Spotify'))).toEqual([])
  })

  it('searches Spotify only on the tap, opens the album, and keeps it as a link', async () => {
    const opened = vi.fn(() => ({}))
    vi.stubGlobal('open', opened)
    const { fake, user, row } = await open({ spotify: () => ({ entities: [album('kob', 'Kind Of Blue', 'Miles Davis')] }) })
    const btn = await within(row()).findByRole('button', { name: 'Listen on Spotify' })
    expect(fake.calls.filter((c) => c.path === 'Spotify/search')).toEqual([])
    await user.click(btn)
    await waitFor(() => expect(opened).toHaveBeenCalledWith('https://open.spotify.com/album/kob', '_blank'))
    expect(fake.calls.find((c) => c.path === 'Spotify/search')?.data).toMatchObject({ prompt: 'album Kind of Blue by Miles Davis' })
    expect(within(row()).getByRole('link', { name: 'Listen on Spotify' }).getAttribute('href')).toBe('https://open.spotify.com/album/kob')
  })

  it('tries a second wording, then offers Spotify’s own search rather than another album', async () => {
    const opened = vi.fn(() => ({}))
    vi.stubGlobal('open', opened)
    const { fake, user, row } = await open({ spotify: () => ({ entities: [album('bt', 'Blue Train', 'John Coltrane')] }) })
    await user.click(await within(row()).findByRole('button', { name: 'Listen on Spotify' }))
    const search = await within(row()).findByRole('link', { name: 'Search Spotify' })
    expect(search.getAttribute('href')).toBe('https://open.spotify.com/search/Miles%20Davis%20Kind%20of%20Blue')
    expect(fake.calls.filter((c) => c.path === 'Spotify/search').map((c) => c.data!.prompt)).toEqual(['album Kind of Blue by Miles Davis', 'Kind of Blue Miles Davis'])
    expect(opened).not.toHaveBeenCalled()
  })

  it('the second wording finds what the first held back', async () => {
    vi.stubGlobal('open', vi.fn(() => ({})))
    const { user, row } = await open({
      spotify: (i) => ({ entities: String(i.prompt).startsWith('album ') ? [] : [album('kob', 'Kind Of Blue', 'Miles Davis')] }),
    })
    await user.click(await within(row()).findByRole('button', { name: 'Listen on Spotify' }))
    expect((await within(row()).findByRole('link', { name: 'Listen on Spotify' })).getAttribute('href')).toBe('https://open.spotify.com/album/kob')
  })

  it('opens the albums the background task saved, with no search', async () => {
    const seed = sample()
    Object.assign(seed.records.r1, { listen: { ytm: 'OLAK5uy_kob1234567', spotify: '42ge6JtPfeF6FEYXCJ50Gu' } })
    const fake = fakeClaude(seed, { spotify: () => ({ entities: [] }) })
    render(
      <RuntimeProvider claude={fake.claude}>
        <App />
      </RuntimeProvider>,
    )
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: /^Open Kind of Blue/ }))
    const row = within(await screen.findByRole('group', { name: 'Listen on' }))
    expect(row.getByRole('link', { name: 'Listen on YouTube Music' }).getAttribute('href')).toBe('https://music.youtube.com/playlist?list=OLAK5uy_kob1234567')
    expect((await row.findByRole('link', { name: 'Listen on Spotify' })).getAttribute('href')).toBe('https://open.spotify.com/album/42ge6JtPfeF6FEYXCJ50Gu')
    expect(fake.calls.filter((c) => c.path === 'Spotify/search')).toEqual([])
  })

  it('goes away when the viewer declines, and offers a retry when Spotify fails', async () => {
    const { user, row } = await open({
      spotify: () => {
        throw { code: 'not_granted' }
      },
    })
    await user.click(await within(row()).findByRole('button', { name: 'Listen on Spotify' }))
    await waitFor(() => expect(within(row()).queryByRole('button', { name: 'Listen on Spotify' })).toBeNull())
  })

  it('a Spotify failure can be tried again', async () => {
    let n = 0
    const { user, row } = await open({
      spotify: () => {
        if (!n++) throw { code: 'tool_error' }
        return { entities: [] }
      },
    })
    await user.click(await within(row()).findByRole('button', { name: 'Listen on Spotify' }))
    expect(await within(row()).findByText("Spotify didn't answer. Try again.")).toBeTruthy()
    await user.click(within(row()).getByRole('button', { name: 'Listen on Spotify' }))
    expect(await within(row()).findByRole('link', { name: 'Search Spotify' })).toBeTruthy()
  })
})
