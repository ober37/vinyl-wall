// Listen on (#213): matching Spotify's search to the record, and YouTube Music's search link
import { describe, expect, it } from 'vitest'
import { spotifyAlbum, spotifySaved, spotifySearchUrl, tidy, ytMusicUrl } from './listen'
import type { Rec } from './record'

const R = (title: string, artist: string): Rec => ({ id: 'x', title, artist })
const E = (id: string, name: string, artist: string, label = 'Album') => ({
  uri: 'spotify:album:' + id,
  entity_type: 'COLLECTION',
  name,
  creators: [{ name: artist }],
  url: `https://open.spotify.com/album/${id}?utm_source=anthropic&request_id=abc`,
  display: { type_label: label },
})

describe('tidy', () => {
  it('folds capitals, accents, punctuation and edition suffixes', () => {
    expect(tidy('Kind of Blue (Legacy Edition)')).toBe('kind of blue')
    expect(tidy('Abbey Road - 2019 Remaster')).toBe('abbey road')
    expect(tidy('Björk')).toBe('bjork')
    expect(tidy('The Beatles')).toBe('beatles')
    expect(tidy('Simon & Garfunkel')).toBe('simon and garfunkel')
    // a bracket that isn't an edition stays part of the title
    expect(tidy('(What’s the Story) Morning Glory?')).toBe('what s the story morning glory')
  })
})

describe('the Spotify album', () => {
  it('takes the album over a single or edition of the same name, with the tracking cut off', () => {
    const payload = {
      entities: [
        { uri: 'spotify:track:1', name: 'So What', creators: [{ name: 'Miles Davis' }], url: 'https://open.spotify.com/track/1' },
        E('single', 'Kind of Blue', 'Miles Davis', 'Single'),
        E('legacy', 'Kind Of Blue (Legacy Edition)', 'Miles Davis'),
        E('kob', 'Kind Of Blue', 'Miles Davis'),
      ],
    }
    expect(spotifyAlbum(payload, R('Kind of Blue', 'Miles Davis'))).toBe('https://open.spotify.com/album/legacy')
    expect(spotifyAlbum({ entities: payload.entities.slice(0, 2) }, R('Kind of Blue', 'Miles Davis'))).toBe('https://open.spotify.com/album/single')
  })
  it('says no match when only other albums come back', () => {
    // a made-up album still returns ten plausible albums by other artists
    const payload = { entities: [E('a', 'Blue Train', 'John Coltrane'), E('b', 'Kind of Blue', 'Someone Else'), E('c', 'Blue', 'Joni Mitchell')] }
    expect(spotifyAlbum(payload, R('Kind of Blue', 'Miles Davis'))).toBe('')
    expect(spotifyAlbum({}, R('Kind of Blue', 'Miles Davis'))).toBe('')
    expect(spotifyAlbum(null, R('Kind of Blue', 'Miles Davis'))).toBe('')
  })
  it('never opens a link that isn’t a Spotify album page', () => {
    const bad = { ...E('x', 'Kind of Blue', 'Miles Davis'), url: 'https://evil.example/album/x' }
    expect(spotifyAlbum({ entities: [bad] }, R('Kind of Blue', 'Miles Davis'))).toBe('')
  })
})

describe('saved links', () => {
  const abbey = { ...R('Abbey Road', 'The Beatles'), listen: { ytm: 'OLAK5uy_l4Z8njnOK_Q-MOVqKoq9tU98JqO20Mvnw', spotify: '0ETFjACtuP2ADo6LFhL6HN' } }
  it('YouTube Music opens the album the background task found, else searches artist and album', () => {
    expect(ytMusicUrl(abbey)).toBe('https://music.youtube.com/playlist?list=OLAK5uy_l4Z8njnOK_Q-MOVqKoq9tU98JqO20Mvnw')
    expect(ytMusicUrl(R('Kind of Blue', 'Miles Davis'))).toBe('https://music.youtube.com/search?q=Miles%20Davis%20Kind%20of%20Blue')
  })
  it('Spotify opens the album found, else nothing saved', () => {
    expect(spotifySaved(abbey)).toBe('https://open.spotify.com/album/0ETFjACtuP2ADo6LFhL6HN')
    expect(spotifySaved(R('Kind of Blue', 'Miles Davis'))).toBe('')
    expect(spotifySearchUrl(abbey)).toBe('https://open.spotify.com/search/The%20Beatles%20Abbey%20Road')
  })
  it("a retitled record waits for its new album's links; a bad id is never used", () => {
    expect(ytMusicUrl({ ...abbey, relook: true })).toBe('https://music.youtube.com/search?q=The%20Beatles%20Abbey%20Road')
    expect(spotifySaved({ ...abbey, relook: true })).toBe('')
    expect(ytMusicUrl({ ...abbey, listen: { ytm: 'x"><script>' } })).toMatch(/\/search\?q=/)
    expect(spotifySaved({ ...abbey, listen: { spotify: '../../evil' } })).toBe('')
  })
  it('an album set by hand from chat wins over the one found, even while a retitled record waits (#220)', () => {
    const mine = { ...abbey, listenYtm: 'OLAK5uy_mVg2AuWkSsd9fJ8p3P1i2u9Ty4ZJpZ7DQ', listenSpotify: '4iQsCYGQlm9ZWIiPJJn5Fc' }
    expect(ytMusicUrl(mine)).toBe('https://music.youtube.com/playlist?list=OLAK5uy_mVg2AuWkSsd9fJ8p3P1i2u9Ty4ZJpZ7DQ')
    expect(spotifySaved(mine)).toBe('https://open.spotify.com/album/4iQsCYGQlm9ZWIiPJJn5Fc')
    expect(spotifySaved({ ...mine, relook: true })).toBe('https://open.spotify.com/album/4iQsCYGQlm9ZWIiPJJn5Fc')
    // cleared, the found one is back; a bad id is never used
    expect(spotifySaved({ ...mine, listenSpotify: '' })).toBe('https://open.spotify.com/album/0ETFjACtuP2ADo6LFhL6HN')
    expect(ytMusicUrl({ ...mine, listenYtm: 'x"><script>' })).toBe('https://music.youtube.com/playlist?list=OLAK5uy_l4Z8njnOK_Q-MOVqKoq9tU98JqO20Mvnw')
  })
})
