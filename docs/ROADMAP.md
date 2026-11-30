# Roadmap

## Guiding principle

Vinyl Wall runs inside Claude, so a one-off question or fix ("point this record at the anniversary pressing", "is this 180g worth it?") is something to ask Claude in chat, not a feature to build. Build into the page only what you'd do again and again, or what should happen without being asked. Each feature should serve the three core actions: add a record, open it, play it.

## Next

1. **First outside install** by a tester, from the setup link alone.

Done in v1.0.0: sightings, a wanted record seen in a shop, followed up from the shop (#152); a budget on every copy you own (#156); Found it at a local shop naming the right shop and website (#151); Rare Vinyl among the default shops; and the pre-1.0 review: Discogs sync that never deletes what was there before the wall and sees every record (#165–#168, #178–#181), the Discogs token kept out of Claude's context (#169), a safer background task and chat skill (#170, #171, #173, #174), a smaller page (#177) and faster wall updates (#195). What changed in each release is in [CHANGELOG.md](../CHANGELOG.md).
Done in v0.9.7, the sixth 1.0 beta: every pressing of an album on one record (#121), each with its own tracklist and runtime, and the copy a play was on (#138); owning one pressing while wanting or ordering another (#139); two records of one album merged from chat (#140); in edit, cover actions on the cover and lookups on one quiet line (#129, #135); "N syncing" as a filter (#130); text boxes that grow with their text (#144); no flicker behind the open record sheet (#142); and a smaller + on phones (#145).
Done in v0.9.6, the fifth 1.0 beta: your record shops in Settings, searched from each record and by research in your Claude chat (#59, #79), linked to the records bought there (#89, #99, #114) but not for a show's merch booth (#117), with their search links (#118) and barcode links to the exact pressing (#88) found for you; Settings in tabs (#78); the record sheet in one tab order (#115), with the album's facts under its summary (#120), an easier Log a play (#116), a release date for pre-orders (#75) and + Want filling in the copy from the research (#67, #74); lookups that start sooner from chat (#112), stop retrying what they can't find (#91) and look a retitled record up again (#94); and wall messages as a toast (#68).
Done in v0.9.5, the fourth 1.0 beta: the page rebuilt on React and appica-ui at full parity (#60), with a link list of where to buy each copy you want (#58), a warmer light mode with a Photo strength slider (#72), and a sync marked from chat that starts on its own.
Done in v0.9.4, the third 1.0 beta: the record sheet redesign with About (#27, #32) and stylus wear by hours left (#28), faster lookups (#30) with a dot on records being looked up (#42), covers and album info in the library file (#35, #37), the copies you want (#33), what you paid and where at Ordered it / Got it (#45), research in your Claude chat (#31) with + Want for a researched pressing (#52), and a chat skill for adding records that fills in the shop's website and grades (#46, #47).
Done in v0.9.3, the second 1.0 beta: listening insights and earned badges (#6), pinned research (#7), a listening log you can scan (#24), and four ways to hang the records (#9).
Done in v0.9.0, the 1.0 beta: search the wall (#15).
Done in v0.6.1: a simpler "Add equipment" flow: pick the type, then only its fields (#8).
Done in v0.6.0: one wall with status badges and filters (#13), and the version in Settings → Help.
Done in v0.5.2: a share image of the wall to save or post, and a Help section in Settings.
Done in v0.5.1: export your library to a file and import it, including on a brand-new wall (#10).
Done in v0.5: Settings says when an update is available and gives the sentence to send Claude (background runs can't replace the page or stage code for it, so installing goes through chat).
Done in v0.3: feedback through GitHub Issues, a contributor guide and a browser preview harness.
Done in v0.2: Discogs import, tested on a real collection and wantlist.

Each item below is a [GitHub issue labeled enhancement](https://github.com/ober37/vinyl-wall/issues?q=is%3Aissue+label%3Aenhancement) with the details needed to build it.

## 1.0

The [1.0 milestone](https://github.com/ober37/vinyl-wall/milestone/1) has shipped in betas: the first round in v0.9.0, the 1.0 beta, four small, page-only additions in v0.9.3, and the record sheet with About, the copies you want and research in your Claude chat in v0.9.4, the third beta, the rebuilt page in v0.9.5, the fourth, your shops and the reorganized record sheet in v0.9.6, the fifth, and every pressing of an album on one record in v0.9.7, the sixth. 1.0.0 completed it with sightings and the fixes from a pre-1.0 review.

### Listening insights (#6)
Most played, last spun, and stylus hours by record, from the existing play log.

### Research notes (#7)
Pin a research entry or save it as a note on the record. Research history is already stored as dated entries, so this builds on what's there.

### Hanging (#9)
Choose how the records hang in Settings: Barnwood, Pegs, Cork or Floating. The share image follows the choice.

### Record sheet with About (#27)
A tighter facts list, and an About section: album and artist summaries from Wikipedia with the artist's official links, found by the background task from MusicBrainz and Wikidata.

### Research that answers (#31)
Research moves to the Claude chat beside the wall, which can search the web: the record's Research section copies a prompt naming the record, and the chat skill saves a summary of the session (the question, the answer and its sources) back to the record. The in-page chat, which could only answer from what Claude already knew, is gone.

### Want a researched pressing (#52)
A pressing that research recommends on a wanted record becomes one of the copies you want in one step: + Want beside it in the research entry, or a yes when the chat offers it.

### Lookup progress and import speed (#30)
A status bar at the bottom of the wall showing the background work still waiting (covers and details, album and artist info, a Discogs import or sync), and a review of how long an import takes end to end, from picking the file to every record having its cover and About info.

### Listening log you can scan (#24)
Compact play rows, a short log by default with the rest a tap away, written notes that stand out, and delete moved to edit mode.

## Future, roughly in order of fit

On the roadmap, not scheduled for a release ([milestone](https://github.com/ober37/vinyl-wall/milestone/2)).

### Local record shops: "it's in stock near you" (#1)
Many independent shops publish their inventory online, and several run the same storefront software, with product pages addressed by barcode (for example `…/UPC/093624843276`). That makes one integration cover many shops.

Already done: your shops in Settings (#59, #79) and each copy's barcodes from its Discogs release, linking a shop's barcode page to the exact pressing (#88). What's left is the stock check:

- **Checking:** the background task looks up each wanted barcode at each shop, either when you ask or on a gentle weekly schedule, and records price and availability.
- **On the wall:** a tag on the sleeve ("In stock at your shop · $39.98") and a line in the record's Search elsewhere with a link to the shop's page.
- **Care points:** respect each site's terms and keep requests light; treat listings as "call to confirm"; fall back to a title search for shops without barcode pages.

### Price watch for the hunt (#2)
Alert when a wanted pressing is listed on Discogs under your budget. Same background-task pattern as shop checks.

### Wishlist as a gift list (#5)
A shareable page of the hunt (priorities, target pressings, where to buy) for birthdays and holidays.
