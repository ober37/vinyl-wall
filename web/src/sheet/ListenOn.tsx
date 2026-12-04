import { useState } from 'react'
import { spotifyAlbum, spotifyPrompts, spotifySaved, spotifySearchUrl, ytMusicUrl } from '../model/listen'
import type { Rec } from '../model/record'
import { useRuntime } from '../runtime/runtime'

// Listen on (#213): YouTube Music for everyone, the album the background task found or else a search; Spotify for viewers
// with its connector, the album found, or else searched on the first tap (the connector asks then, never on load) and a
// plain link once found, or Spotify's own search when it isn't. Logos are the services' own marks, drawn here
const SpotifyIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6 shrink-0">
    <circle cx="12" cy="12" r="11" fill="#000" />
    <path
      fill="#1ED760"
      d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"
    />
  </svg>
)
const YouTubeMusicIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6 shrink-0">
    <circle cx="12" cy="12" r="11" fill="#fff" />
    <path
      fill="#FF0000"
      d="M12 0C5.376 0 0 5.376 0 12s5.376 12 12 12 12-5.376 12-12S18.624 0 12 0zm0 19.104c-3.924 0-7.104-3.18-7.104-7.104S8.076 4.896 12 4.896s7.104 3.18 7.104 7.104-3.18 7.104-7.104 7.104zm0-13.332c-3.432 0-6.228 2.796-6.228 6.228S8.568 18.228 12 18.228s6.228-2.796 6.228-6.228S15.432 5.772 12 5.772zM9.684 15.54V8.46L15.816 12l-6.132 3.54z"
    />
  </svg>
)
const item = 'text-foreground inline-flex min-h-8 items-center gap-2 underline-offset-2 hover:underline'

export function ListenOn({ r }: { r: Rec }) {
  const { hasSpotify, searchSpotify } = useRuntime()
  const known = spotifySaved(r)
  // looking, found (the album), none (Spotify's search instead), gone (declined or not connected), or a failure to try again
  const [tap, setSp] = useState<{ s: 'idle' | 'looking' | 'gone' | 'failed' } | { s: 'found' | 'none'; url: string }>({ s: 'idle' })
  // the saved album wins, even one the background task saves while the sheet is open
  const sp = known ? ({ s: 'found', url: known } as const) : tap
  const find = async () => {
    setSp({ s: 'looking' })
    try {
      let url = ''
      for (const prompt of spotifyPrompts(r)) if (!url) url = spotifyAlbum(await searchSpotify(prompt), r)
      if (!url) return setSp({ s: 'none', url: spotifySearchUrl(r) })
      setSp({ s: 'found', url })
      const w = window.open(url, '_blank')
      if (w) w.opener = null
    } catch (e) {
      const code = (e as { code?: string })?.code
      setSp({ s: code === 'not_granted' || code === 'server_not_connected' || code === 'selection_required' ? 'gone' : 'failed' })
    }
  }
  return (
    <div role="group" aria-label="Listen on" className="mt-1 flex flex-col gap-0.5">
      <span className="text-foreground-muted text-xs">Listen on</span>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <a href={ytMusicUrl(r)} target="_blank" rel="noopener" aria-label="Listen on YouTube Music" className={item}>
          <YouTubeMusicIcon />
          YouTube Music
        </a>
        {hasSpotify && sp.s !== 'gone' && (
          <>
            {sp.s === 'found' || sp.s === 'none' ? (
              <a href={sp.url} target="_blank" rel="noopener" aria-label={sp.s === 'found' ? 'Listen on Spotify' : 'Search Spotify'} className={item}>
                <SpotifyIcon />
                {sp.s === 'found' ? 'Spotify' : 'Search Spotify'}
              </a>
            ) : (
              <button type="button" aria-label="Listen on Spotify" disabled={sp.s === 'looking'} onClick={find} className={item + ' disabled:opacity-70'}>
                <SpotifyIcon />
                {sp.s === 'looking' ? 'Finding it…' : 'Spotify'}
              </button>
            )}
            <span role="status" className={sp.s === 'failed' ? 'text-foreground-muted w-full text-xs' : 'sr-only'}>
              {sp.s === 'failed' ? "Spotify didn't answer. Try again." : sp.s === 'none' ? "Couldn't find the album on Spotify. Search Spotify instead." : ''}
            </span>
          </>
        )}
      </div>
    </div>
  )
}
