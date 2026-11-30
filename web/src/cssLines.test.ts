import { describe, expect, it } from 'vitest'
import { cssLines } from '../vite.config'

// the minified CSS goes one rule and declaration a line, so SETUP's read of the page isn't cut (#177)
describe('cssLines', () => {
  it('breaks after each rule and declaration', () => {
    expect(cssLines('a{color:red;margin:0}b{x:1}')).toBe('a{color:red;\nmargin:0}\nb{x:1}\n')
  })
  it('never breaks inside a string or brackets', () => {
    const css = `a{background:url("data:image/svg+xml;utf8,<svg>}</svg>");content:'x;}';width:calc(1px + var(--a,2px))}`
    const out = cssLines(css)
    expect(out.replace(/\n/g, '')).toBe(css)
    expect(out.split('\n')).toEqual([
      `a{background:url("data:image/svg+xml;utf8,<svg>}</svg>");`,
      `content:'x;}';`,
      'width:calc(1px + var(--a,2px))}',
      '',
    ])
  })
})
