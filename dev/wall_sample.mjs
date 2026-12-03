// A sample wall for web/src/walls.test.tsx (#202): runs a release's dev/mock.js in a stub window and writes its wall as that
// release's background task leaves it after a run (covers, album info and shop search links looked up).
//   git show v<version>:dev/mock.js > /tmp/mock.js && node dev/wall_sample.mjs /tmp/mock.js <version> web/src/walls/<version>.json <dataVersion>
// (<dataVersion>: the one that release's SETUP step 5 writes; 2 before 1.1)
// Then add an "expect" block by hand (what that release's data should read as; see the other files) after "note".
import { readFileSync, writeFileSync } from 'node:fs'
const [, , mockFile, release, out, dataVersion = '2'] = process.argv
const savedMs = Date.UTC(2026, 11, 1, 12)
const realNow = Date.now
Date.now = () => savedMs
const g = { location: { search: '' }, URLSearchParams, sessionStorage: { getItem: () => null, setItem() {} }, fetch: async () => ({}), document: {} }
g.window = g
new Function('window', 'location', 'URLSearchParams', 'sessionStorage', 'document', readFileSync(mockFile, 'utf8'))(g, g.location, URLSearchParams, g.sessionStorage, g.document)
Date.now = realNow
const d = structuredClone(g.__data)
const site = d.settings.site
Object.assign(site, { taskId: 'trig_sample', dataVersion: Number(dataVersion), update: { latest: release, checkedMs: savedMs } })
const v1 = release.startsWith('1.')
for (const s of Array.isArray(site.shops) ? site.shops : []) if (s.url && !s.search && s.searchTried === undefined) s.searchTried = savedMs
for (const [id, r] of Object.entries(d.records)) {
  if (!r.coverAsset && !r.coverBlocked) r.coverAsset = 'cover' + id
  if (!r.aboutAt) r.aboutAt = savedMs
  if (!r.aboutV) r.aboutV = 3 // both releases' lookup.py stamp aboutV 3 on every record it looks up
  if (v1 && !r.lookedAt) Object.assign(r, { lookedAt: savedMs, lookTries: 0, lookV: 1 })
}
const wall = { release, savedMs, note: `dev/mock.js at v${release}, as its background task leaves it after a run`, settings: d.settings, setups: d.setups, gear: d.gear, artists: d.artists, records: d.records }
for (const k of Object.keys(wall)) if (wall[k] === undefined) delete wall[k]
writeFileSync(out, JSON.stringify(wall, null, 1) + '\n')
console.log(release, Object.keys(d.records).length, 'records', Object.keys(d.gear || {}).length, 'gear', Array.isArray(site.shops) ? site.shops.length + ' shops' : 'default shops')
