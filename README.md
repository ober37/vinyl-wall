# Vinyl Wall

A record wall for your vinyl collection, built to run in [Claude](https://claude.ai).

Your records hang on a rack with their real album covers. Keep a wishlist of the ones you're hunting, track orders on the way, write notes and a listening log for each album, and log wear on your turntable, cartridge and stylus. Optionally, keep it all in sync with your Discogs collection and wantlist.

**Vinyl Wall 1.0 is here.** Something not working, or an idea? [Tell us](https://github.com/ober37/vinyl-wall/issues/new/choose).

![Vinyl Wall in dark mode](docs/screenshots/wall-dark.png)

## Set it up

Paste this into a new Claude conversation:

> Set up a Vinyl Wall for me by following the instructions at https://raw.githubusercontent.com/ober37/vinyl-wall/v1.2.0/SETUP.md

Claude publishes the wall as your own private page, creates the background task that finds covers and syncs Discogs, and walks you through the rest. It takes a few minutes. Your records, notes and settings belong to your account only; nothing is shared with this project. To find covers, details and shop listings, album titles and artists are sent to the lookup services below and to your shops' websites. If you share your wall, people can see everything on it, prices, orders and notes included, but only you and people you make Editors can change it.

**Editors are fully trusted.** An Editor can change the page and the tools its background task runs, which also use your Discogs connection. Only make someone an Editor if you'd trust them with your Discogs account.

**Updating.** When a new version is out, a dot appears on the wall's Settings button and Settings says an update is available. Settings shows a sentence to send Claude, with a Copy button; paste it into a chat and Claude updates the wall. Your records and settings stay as they are. (Walls set up before in-app updates existed need one manual update: ask Claude *"Update my Vinyl Wall using https://raw.githubusercontent.com/ober37/vinyl-wall/v1.2.0/SETUP.md"*, with the newest version number.)

### What you need

Your Claude needs to be able to do four things. Setup checks what it can first and, if something's missing, tells you before building anything.

- **Publish pages** (artifacts) that keep their own data.
- **Create a background task.** The wall starts it only when there's something to do (covers to find, a Discogs sync); it doesn't run on a timer. Its runs use your own Claude usage.
- **Run code with web access** to `raw.githubusercontent.com` and `api.github.com` (setup and updates), MusicBrainz, Cover Art Archive, Wikipedia, Wikidata, Deezer and iTunes (covers and album info), Discogs (if you connect it) and your shops' own websites.
- **Open the page in a browser that can reach `cdn.jsdelivr.net`**, where the wall's interface loads from.

## Features

- **The wall.** Every record hangs on the wall, from iron rings on a weathered barnwood plank, wooden pegs, push pins on cork, or floating (Settings → Wall → Hanging): what you own, then orders on the way by expected arrival, then the hunt by priority. Tags show each record's status, and tapping the chips under the title filters the wall to one or more of them; the wall says how many records it's showing. Search by title, artist, label, year or list to find a record fast. Open a sleeve for its record sheet: the album and artist from Wikipedia with the artist's official links, every pressing you have or want, and its listening, notes and research in tabs.
- **Just ask Claude.** Save the Vinyl Wall skill to your Claude account (setup offers it), and your wall is part of your Claude chats. Add a record from a photo of the sleeve, say an order arrived, note a record you saw in a shop, research a pressing and save what you found to the record, find record shops near you, merge two records of one album, put a published list of albums (a year-end list, say) on the wall, add albums you've been streaming on Spotify, or set the album a record opens on YouTube Music or Spotify. A record's Research tab gives you a ready-made prompt to start from.
- **The hunt.** A wishlist (tagged Wanted on the wall) with priorities (Top want, Want, Someday) and the copies you want, each a pressing with its own budget, the shop pages that sell it, and its release date if it's a pre-order. Your shops, local and online (Settings → Shops; Revolver, Amazon, Rare Vinyl, Discogs Marketplace and eBay to start), each one click from a record, searching for the album or, by barcode, the exact pressing. Research in your Claude chat checks your shops first, searches the web and saves what it finds to the record; pin what's worth keeping.
- **Lists.** Name a list and put any record on it, whatever its status. Pin a list to the wall and its chip shows every record on it; the rest stay a search away.
- **Streaming.** Albums you only stream hang as a cover with no record, off the wall until you pick them.
- **Listen on.** Open a record's album on YouTube Music, or on Spotify when your Claude has the Spotify connector.
- **Automatic details.** Add just an artist and album: the cover, year, label and runtime are looked up for you.
- **Your copies.** Every pressing of an album you own lives on one record, each with its grades, catalog number, matrix/runout, where you bought it, what you paid, and its own tracklist and runtime. Own one pressing while you hunt for or order another, and see what you paid beside your budget for each.
- **Sightings.** Saw a record you're hunting in a shop? Seen it notes the shop, the day, the price and the pressing, and the record's tag says when. Each shop in Settings lists what's been seen there, and at a local shop, I saw… logs a whole visit.
- **Orders.** Store, order number, status, expected date, carrier and tracking link, for a new record or another pressing of one you own. "It arrived" moves it to the wall.
- **Listening log.** Log a whole album, one side or a few tracks, on the copy you played, with a note and a vibe. Plays, hours and badges for your most played records, plus dated notes per record.
- **Equipment.** Turntables, cartridges, styluses, speakers and more, grouped into setups (e.g. Office, Living room) with shared gear. Plays add hours to the right gear; styluses warn you as they approach their rated life.
- **Discogs sync (optional).** Owned records go to your Discogs collection with grades and notes; the hunt and orders go to your wantlist. Already on Discogs? Import your collection and wantlist in one tap.
- **Your library in a file.** Export everything to a file, and import it into a wall.
- **Make it yours.** Rename the wall and pick a background: photos of a listening room, record shops, a coffee shop or a tavern, softened as much as you like, or patterns like speaker grille and walnut paneling. Or upload your own.
- **Easy updates.** Settings tells you when a new version is out and what to send Claude.
- Works on phones, and in light and dark mode.

| | |
|---|---|
| ![A record's sheet](docs/screenshots/record.png) | ![Equipment](docs/screenshots/equipment.png) |
| ![Settings and backgrounds](docs/screenshots/settings.png) | ![Light mode](docs/screenshots/wall-light.png) |

## Problems and ideas

[Open an issue](https://github.com/ober37/vinyl-wall/issues/new/choose) to report something that isn't working or suggest an idea. There's also a link in the wall's Settings → About. Issues are public, so never include your Discogs token.

**Removing a wall.** Ask Claude *"Remove my Vinyl Wall using https://raw.githubusercontent.com/ober37/vinyl-wall/v1.2.0/SETUP.md"*. It deletes the background task and, if you want, the page. If you connected Discogs, revoke your token there too.

## Your Discogs token

Discogs sync uses a personal access token (Discogs → Settings → Developers → Generate new token). Enter it in the wall's **Settings**, never in the chat.

- It's saved in your **private per-user space** on the page. People you share the wall with can't read it, and it isn't stored in the page, with your records, or in the background task's instructions.
- The page can save or delete it but never shows it again; only the last four characters appear.
- Only the background task reads it, passes it to the sync script through an environment variable, and deletes its temporary copy when done.
- Revoke it on Discogs at any time.

The sync only writes to *your* collection and wantlist, and the import only adds records to your wall; it never changes ones already there. It never deletes collection items it didn't add, and it can't edit Discogs' shared release database (the Discogs API doesn't allow that); the record sheet has a button to copy your runout notes for a manual Discogs submission.

## What's in this repo

| Path | What it is |
|---|---|
| `app/vinyl-wall.html` | The wall itself: one page, built from `web/` |
| `web/` | The page's source (React and appica-ui) |
| `app/tools/discogs_sync.py` | One-way sync from the wall to your Discogs collection and wantlist |
| `app/tools/discogs_import.py` | One-time import of an existing Discogs collection and wantlist onto the wall |
| `app/tools/barcodes.py` | Keeps each copy's barcodes from its Discogs release, so a shop's barcode page opens that pressing |
| `app/tools/shop_search.py` | Finds the search link of each of your shops, so Search elsewhere searches the shop for the album |
| `app/tools/lookup.py` | Looks up covers, details and album and artist info for new records, a few at a time |
| `app/backgrounds/` | The photo backgrounds |
| `tasks/background-task.md` | Instructions for the background task (covers, runtimes, Discogs) |
| `skills/vinyl-wall/` | A Claude skill for adding records, research, shops and merging records from a chat (`SKILL.md` and the parts it reads when needed); setup offers to save it to your account |
| `SETUP.md` | Step-by-step instructions Claude follows to install or update a wall |

## Credits and licenses

- **Code** (everything except the photos): [MIT](LICENSE).
- **Background photos** in `app/backgrounds/`: **non-commercial use only**. See [NOTICE.md](NOTICE.md). If you use this project commercially, replace them.
- Album information and cover art come from Deezer, iTunes and MusicBrainz / Cover Art Archive, and remain their owners' property. Album and artist summaries are based on [Wikipedia](https://www.wikipedia.org) (CC BY-SA), with artist links from [Wikidata](https://www.wikidata.org).
- Vinyl Wall isn't affiliated with Anthropic or Discogs.
