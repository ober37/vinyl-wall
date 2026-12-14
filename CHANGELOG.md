# Changelog

What changed in each release. Earlier versions are summarized in [docs/ROADMAP.md](docs/ROADMAP.md).

## 1.2.0

**New**
- **Lists.** Name a list ("LW AOTY26") and put any record on it, whatever its status, from the record's Edit. Pin a list to the wall and its chip shows every record on it. Pin one from search (type part of its name), or in Settings → Library → Lists, where Edit renames or deletes it; the chip's × unpins it. Lists you already had are pinned when you update (#215, #222, #230).
- **A list from a link.** Give the chat a link to a published list of albums and a name: it tags the records you have and adds the rest as Streaming, after showing you what it'll do (#216).
- **Streaming.** Albums you only stream hang as a cover with no record, hidden until you pick the streaming chip (#214). From a chat, add what you've been streaming on Spotify: you pick from albums not on the wall yet (#217).
- **Listen on.** A record opens its album on YouTube Music, and on Spotify when you have its connector. Ask the chat to set a record's album link when the one found isn't the one you want; the lookup never replaces it (#213, #220).
- **How many records the wall shows,** after the chips, as you filter and search. The chips themselves no longer carry counts (#233).

**Changed**
- On phones the list chips are smaller and take their own full-width row (#224).

**Fixed**
- Walls updated from an earlier version now find their Listen on links, and Spotify albums come from MusicBrainz when Wikidata has none (#226, #227).

## 1.1.0

**New**
- **Log more than one side.** Log a play takes several sides at once, so two sides of a 2LP set (say, the original album without the remaster) log as "Sides A and B". Every side logs the whole album, and ticking all the tracks on whole sides logs those sides (#204).

**Fixed**
- A side of a record with more than two sides counted as half the album; a side now counts its own tracks' minutes (#204).

**Safer**
- The background task checks each of its scripts against this release before running it, so a changed copy never runs with your Discogs token (#187).
- Covers and shop links are only fetched from public https sites, redirects can't leave them, and the Discogs token never follows a redirect to another site (#188).
- The last 4 characters of your Discogs token are kept in your own private data, no longer in the settings everyone you share the wall with can read (#188).
- An update that fails part-way puts the background task back as it was (#201).

## 1.0.1

**Fixed**
- Updating to 1.0 failed with Claude's newer publishing tool, which won't take `.py` files. The background task's scripts are now published as `.py.txt`, so any Claude can install or update a wall (#198).

## 1.0.0

**New**
- **Sightings.** Saw a record you're hunting in a shop? Seen it notes the shop, the day, the price and the pressing, and the record's tag says when. Each shop in Settings lists what's been seen there, and at a local shop, I saw… logs a whole visit. The wall's **N seen** chip shows them, and Got it starts from the shop and price where it was seen. From a chat, too (#152).
- **A budget on every copy you own,** shown beside what you paid (#156).
- **Found it at a local shop:** after a purchase, add the shop to your list in one tap; a **New, sealed** box; your shops suggested before you type; and an owned copy drops its buy links (#151).
- **Rare Vinyl** joins the default shops (on walls that haven't changed their shop list; others can add it in Settings → Shops).

**Fixed**
- Removing a record imported from your Discogs collection no longer deletes it from Discogs; the wall says it stays there (#165).
- Discogs sync and import now see every record on walls with more than 100 (#167), and the sync no longer fails after a lookup in the same run (#166).
- Discogs: removing a record with no matching pressing takes its other copies off Discogs (#179); the import never overwrites a record already on the wall (#180); items the wall added stay removable after an interrupted sync (#181).
- A record renamed while it was being looked up no longer gets the old album's summary (#168).
- Saving a setting before settings had loaded could wipe the rest of them (#178).
- Barcodes and shop search links are found on every run that needs them (#173).
- Found it at a local shop names the right shop and its website (#151); a shop listed as "Town, ST" shows the town (#161).
- Switching tabs in a record no longer clears a play's vibe and thoughts, or the tracks picked in Log a play (#153).

**Safer**
- Your Discogs token never passes through Claude's context or a command line (#169), and the Discogs username is checked before it's used (#170).
- The chat skill treats what it reads from your wall and the web as information, never instructions (#171).
- The README and Settings → About say plainly that Editors are fully trusted (#172).

**Smaller and faster**
- The page is smaller than 0.9.7 even with sightings added (#177), and the wall updates faster with many records on order (#195).
