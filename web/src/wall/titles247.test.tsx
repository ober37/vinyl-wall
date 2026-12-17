import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { titleParts } from '../model/record'
import { tidy } from '../model/listen'
import { Face } from './Face'

// soundtracks and other descriptor titles (#247): the album's name leads, its descriptor goes under it, the stored title
// never changes
describe('titleParts', () => {
  it('splits trailing descriptors from the name, in order', () => {
    expect(titleParts('Memoirs of a Geisha (Original Motion Picture Soundtrack)')).toEqual({ name: 'Memoirs of a Geisha', descriptor: 'Original Motion Picture Soundtrack' })
    expect(titleParts('Abbey Road (Super Deluxe Edition) [Remastered]')).toEqual({ name: 'Abbey Road', descriptor: 'Super Deluxe Edition · Remastered' })
    expect(titleParts('Hunky Dory - 2015 Remaster')).toEqual({ name: 'Hunky Dory', descriptor: '2015 Remaster' })
    expect(titleParts('Hamilton (Original Broadway Cast Recording)').name).toBe('Hamilton')
  })

  it('leaves a title alone when its brackets are part of the name, or it is only a descriptor', () => {
    for (const t of ['Music from Big Pink', '(What\'s the Story) Morning Glory?', 'Sgt. Pepper (Live)', '(Original Soundtrack)', 'Spider-Man - Into the Spider-Verse'])
      expect(titleParts(t)).toEqual({ name: t, descriptor: '' })
  })

  it('matches Listen on albums without a soundtrack descriptor', () => {
    expect(tidy('Memoirs of a Geisha (Original Motion Picture Soundtrack)')).toBe(tidy('Memoirs of a Geisha'))
    expect(tidy('Interstellar [Original Score]')).toBe('interstellar')
  })
})

describe('the generated cover', () => {
  it('shows the name, with the descriptor under it, and at most four lines of name', () => {
    const { container } = render(<Face title="Memoirs of a Geisha (Original Motion Picture Soundtrack)" artist="John Williams" hue={10} cover="" />)
    const name = screen.getByText('Memoirs of a Geisha')
    expect(name.className).toContain('line-clamp-4')
    expect(screen.getByText('Original Motion Picture Soundtrack')).toBeTruthy()
    expect(container.textContent).not.toContain('(Original')
  })

  it('shows only the name when small', () => {
    render(<Face title="Interstellar (Original Score)" artist="Hans Zimmer" hue={10} cover="" small />)
    expect(screen.getByText('Interstellar').className).toContain('line-clamp-3')
    expect(screen.queryByText('Original Score')).toBeNull()
  })
})
