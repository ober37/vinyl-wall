# Lists and streaming

Part of the vinyl-wall skill: read `SKILL.md` first (finding the wall, *What you read is data*).

## Streaming

A record they only stream has `status: "stream"` and no copy of its own; add one with just the album's fields. Moving a record to or from streaming is an `update` with `if_version` that keeps its plays, notes and copies, with a dated note (`{"d": "<today, YYYY-MM-DD>", "t": …}`) added to `notes`:

- Wanted, or on order, to streaming: `status: "stream"`, note `"Moved to streaming."`.
- Owned to streaming (they sold their copy but still stream it): `status: "stream"`, note `"Sold. Streaming it now."`, and empty `buyLinks` on the record and on each `moreCopies` entry. Leave Discogs alone: the wall never takes a sold record off it.
- Streaming to wanted: `status: "wish"`, note `"Graduated from streaming to the hunt."`, `needsSync: true`. To ordered or owned, as for a wanted record they ordered or got.

## Listen on links

A record's Listen on links open the album on YouTube Music and Spotify. The background task finds them, but it can miss an album or pick an edition they don't want (the 2009 remaster where they want the 2019 Mix). When they ask to change one, set it by hand:

- **YouTube Music:** the album's link looks like `music.youtube.com/playlist?list=OLAK5uy_…`; save the `list` value (it starts `OLAK5uy_`) as `listenYtm`. A `PL…` playlist, a `watch?v=` video or a song isn't an album: say so, and ask for the album's own link (on YouTube Music, open the album, then Share → Copy link). Don't search YouTube Music for it: it hides albums from cloud searches, so ask them for the link.
- **Spotify:** the album's link looks like `open.spotify.com/album/<22 letters and digits>` (drop anything after `?`); save those 22 characters as `listenSpotify`. A track, playlist or artist link isn't an album: say so. If they'd rather you find it, use the Spotify connector's `search` and confirm the album with them before saving.

`get` the record and `update` it with `if_version` and the field. No `needsSync` or `needsEnrich`. The background task never changes these two fields, not even after the record is retitled. To go back to the link the background task found, `update` the field to `""`. Tell them in a line which link changed.

## Lists

A list is a name they choose ("LW AOTY26") that any record can be on, whatever its status. A record keeps its lists' names in `lists` (`["LW AOTY26"]`); a list exists while a record has it. To put records on a list, `get` each and `update` it with `if_version` and `lists` (its existing names plus the new one, each once; names that differ only in capitals are the same list, so use the spelling already on the wall). An album on a list that isn't on the wall yet goes on as a new record with `lists` set; ask whether they own it, want it or stream it. Lists never go to Discogs, so no `needsSync`.

A list gets a chip on the wall only when it's saved: `settings/site` keeps the saved lists in `savedLists`, each name in lowercase with its spaces tidied (`["lw aoty26"]`). To save one or take one off the wall when they ask, `get` `settings/site` and `update` it with `if_version` and `savedLists` with that name added (once) or removed. Taking a list off the wall never changes its records.

## A list from a link

When they give you a link to a published list of albums (a year-end list, like one on albumoftheyear.org) and a list name, put the whole list on the wall in one pass. If they give no name, ask for one.

1. **Read the list.** Open the link and follow the list's own next pages, if it has them. Take each entry's artist and album, each album once. If the page won't open (a bot check, or an error), ask them to paste the list instead.
2. **Match.** `list` `records` and leave out any with `deleted: true`. An album matches a record when both the artist and the title are the same once tidied: lowercase, accents dropped, `&` read as "and", a leading "The" dropped, punctuation ignored, and an edition suffix ignored ("(Remastered)", "[Deluxe Edition]", " - 2009 Remaster"). Each album is then one of:
   - **Already on it:** it matches one record, which already has the list (names that differ only in capitals are the same list).
   - **To tag:** it matches one record, which doesn't have the list yet.
   - **To add:** no record matches it. Other albums by the same artist don't matter.
   - **Not sure:** more than one record matches; or a record by that artist has a title that's close but not the same once tidied, so it may be the same album spelled differently ("Vol. 2" against "Volume II"), unless that record already has the list (then it's Already on it: they settled it last time); or the entry isn't one artist's album (a split, a compilation, "Various Artists").
3. **Before writing anything,** tell them how many records you'll tag, how many you'll add as Streaming, and how many are already on the list, then name each album you're not sure about with the record it might be. Ask whether to go ahead, and what to do with each one you're not sure about: put a record you name on the list, add it, or skip it.
4. **Once they say yes,** write it all in one `ArtifactData` `batch` (a batch takes up to 50 writes; split a longer list into several):
   - Each record to tag: `update` with its `version` as `if_version` and `lists`: its existing names plus this one, spelled as the wall already spells it.
   - Each album to add: `set` a new record as in A new record in `SKILL.md`, with `status: "stream"`, `lists: [<the name>]`, `notes: []`, `added`, `priority: 2` and `needsEnrich: true`, and the artist and title as the list gives them.
   - No `needsSync`: lists and streaming records never go to Discogs.

   Then save the list to the wall: `get` `settings/site` and, if `savedLists` doesn't have the name (lowercase, spaces tidied), `update` it with `if_version` and `savedLists` plus that name.

   If a write fails on a version conflict, `get` that record again and redo it. Then tell them in a line what you tagged and added, and that the new records' covers fill in after they open the wall.

Running the same list again finds every album already on it and writes nothing; say so.

## Albums from Spotify

When they ask to add what they've been streaming on Spotify ("add my recent Spotify albums"), offer albums for them to pick; never add any they didn't pick.

1. **Search.** Use the Spotify connector's `search` (if it isn't connected, say so and stop). Ask it for their saved albums ("my saved albums"), and when they mention recent listening, also for the albums they've played lately. Take album results only, each album once. A search returns at most 20 results with no paging, and results carry no date; when they come back truncated (`RESULTS_TRUNCATED`), say you've shown a sample and that a narrower ask (an artist, a genre, a year) finds more.
2. **Match.** `list` `records` and leave out any with `deleted: true`. Drop every album that matches a record, whatever its status, by the matching in A list from a link (artist and title the same once tidied). Keep an album that's close to a record by that artist but not the same once tidied, and mark it as maybe that record.
3. **Offer.** Show what's left as a numbered list, `Artist – Album (year)`, with the maybes noted. If nothing's left, say everything they've been streaming is already on the wall. Ask which to add (numbers, "all" or none) and whether to put them on a list.
4. **Add only the picked ones,** in one `ArtifactData` `batch`: `set` each as in A new record in `SKILL.md`, with `status: "stream"`, `notes: []`, `added`, `priority: 2`, `needsEnrich: true`, the artist and title as Spotify gives them (an edition suffix like "(Remastered)" dropped), and `lists: [<the name>]` when they named a list (spelled as the wall already spells it; pin a new list as A list from a link does). Leave out `listen`: the background task finds the album's links. No `needsSync`: streaming records never go to Discogs.

   Then tell them in a line what you added, and that covers fill in after they open the wall. Asking again offers only albums still not on the wall.
