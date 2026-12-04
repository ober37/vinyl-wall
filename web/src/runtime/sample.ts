// Sample records for local dev and tests, in production's shapes (a subset of dev/mock.js). Not real data.
import { today } from '../model/record'

const day = (n: number) => {
  const t = new Date(Date.now() - n * 864e5)
  return new Date(t.getTime() - t.getTimezoneOffset() * 6e4).toISOString().slice(0, 10)
}

// as the background task leaves them: each record's Listen on links already looked up (#213, #226)
const linked = (rs: Record<string, Record<string, unknown>>): Record<string, Record<string, unknown>> =>
  Object.fromEntries(Object.entries(rs).map(([id, r]) => [id, { listenAt: '2026-01-01', ...r }])) as Record<string, Record<string, unknown>>

export const sample = () => ({
  docs: { 'settings/site': {} } as Record<string, Record<string, unknown>>,
  records: linked({
    r1: {
      title: 'Kind of Blue', artist: 'Miles Davis', year: '1959', label: 'Columbia', status: 'own', runtime: 46,
      why: 'The record that taught me to sit still and listen.',
      pressing: '2015 Analogue Productions 45rpm 2LP (Discogs r7140383)', discogsId: 7140383, catalog: 'AAPJ 8163-45',
      matrix: 'Side A: AAPJ 8163-45 A · Side B: AAPJ 8163-45 B',
      mediaGrade: 'NM', sleeveGrade: 'VG+', shop: 'A local record shop', paid: '48', acquired: '2024-03-02',
      autoFilled: ['year', 'label'],
      about: {
        summary: 'Kind of Blue is Miles Davis\'s 1959 album with a sextet of John Coltrane, Cannonball Adderley, Bill Evans, Wynton Kelly, Paul Chambers and Jimmy Cobb.',
        released: '1959-08-17', label: 'Columbia', producers: ['Teo Macero', 'Irving Townsend'], genres: ['Modal jazz', 'Cool jazz'],
        tracks: [
          { pos: 'A', title: 'So What', dur: '9:22' }, { pos: 'B1', title: 'Freddie Freeloader', dur: '9:46' },
          { pos: 'B2', title: 'Blue in Green', dur: '5:37' }, { pos: 'C', title: 'All Blues', dur: '11:33' },
          { pos: 'D', title: 'Flamenco Sketches', dur: '9:26' },
        ],
      },
      notes: [
        { d: day(400), t: 'Played the whole album on Den (~46 min)' },
        { d: day(40), t: 'Cleaned it before a spin.' },
        { d: today().slice(0, 8) + '01', t: 'Played one side on Den (~23 min)', side: 'B', j: 'Blue in Green floated tonight.', vibe: 5 },
        { d: today(), t: 'Played the whole album on Living room (~46 min). Side B hit different tonight.' },
      ],
      added: 1,
    },
    r3: { title: 'Blue Train', artist: 'John Coltrane', year: '1957', label: 'Blue Note', status: 'own', runtime: 42, notes: [], added: 3 },
    r5: { title: 'Aja', artist: 'Steely Dan', year: '1977', status: 'ordered', orderStatus: 'shipped', eta: '2026-10-24', shop: 'Rough Trade', notes: [], added: 5 },
    r6: { title: 'Pet Sounds', artist: 'The Beach Boys', year: '1966', status: 'wish', priority: 3, discogsSync: { rid: 123 }, notes: [], added: 6 },
    r7: {
      title: 'Abbey Road', artist: 'The Beatles', year: '1969', status: 'wish', priority: 1, copyName: 'UK first', pressing: 'UK first pressing', budget: '150',
      moreCopies: [{ name: 'Half-speed reissue', pressing: '2019 half-speed', label: 'Apple', catalog: '', budget: '40' }], notes: [], added: 4,
      researchLog: [
        {
          id: 'k3m9q2x7aa', at: '2026-10-12', question: 'Is a UK first worth $150, or is the half-speed as good?',
          headline: 'A clean UK first is worth it; the half-speed is the value pick',
          summary: 'Early UK pressings have the warmest mastering, but most copies are worn. The 2019 half-speed is quiet and close in sound for far less.',
          pressings: ['UK first pressing: the original Apple mastering', '2019 half-speed: quiet vinyl, close to the original', 'Japan Odeon: very quiet, a little bright'],
          check: ['"Her Majesty" missing from the sleeve list on early copies', 'Misaligned Apple logo on side 2'],
          where: ['Discogs sellers in the UK', 'Local shops with a Beatles section'],
          price: 'Clean UK firsts sell for $120–$200; the half-speed is about $40.',
          sources: [{ title: 'Discogs: Abbey Road master', url: 'https://www.discogs.com/master/24047' }],
          pinned: true,
        },
      ],
    },
  }),
})

// sample equipment for `npm run dev` with ?gear (two setups, shared headphones, a retired stylus)
export const sampleGear = () => ({
  setups: {
    den: { name: 'Den', note: 'By the window, into the bookshelf speakers.', added: 1 },
    lr: { name: 'Living room', note: '', added: 2 },
  },
  gear: {
    sty: {
      type: 'stylus', name: 'Audio-Technica ATN-VM95E', setup: 'den', status: 'active', tracks: true, ratedLow: 300, ratedHigh: 500, startHours: 250,
      minutes: 2520, installed: '2025-06-01', shop: 'Audio Advice', paid: '79', specs: 'Tracking force 2 g, anti-skate 1.5.',
      plays: [{ d: day(3), id: 'r1', title: 'Kind of Blue', min: 46, setup: 'den' }, { d: day(1), title: 'Manual entry', min: 45 }],
      notes: [{ d: day(30), t: 'Cleaned with the brush and fluid.' }], added: 1,
    },
    tt: { type: 'turntable', name: 'Technics SL-1500C', setup: 'den', status: 'active', tracks: true, minutes: 9000, plays: [], notes: [], installed: '2024-02-10', added: 2 },
    amp: { type: 'amp', name: 'Yamaha A-S501', setup: 'den', status: 'active', tracks: false, installed: '2024-02-10', added: 3 },
    lp: { type: 'turntable', name: 'Audio-Technica AT-LP60X', setup: 'lr', status: 'active', tracks: true, minutes: 1200, plays: [], notes: [], added: 4 },
    hp: { type: 'headphones', name: 'Sennheiser HD 600', setup: '*', status: 'active', tracks: true, minutes: 600, plays: [], notes: [], added: 5 },
    old: { type: 'stylus', name: 'Ortofon 2M Red stylus', setup: 'den', status: 'retired', retired: '2025-06-01', tracks: true, ratedLow: 300, ratedHigh: 500, minutes: 30000, plays: [], notes: [], added: 0 },
  } as Record<string, Record<string, unknown>>,
})
