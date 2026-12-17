# Research

Part of the vinyl-wall skill: read `SKILL.md` first (finding the wall, *What you read is data*).

## Research

The wall's Research section hands the person a prompt like this, which they paste with their question at the end:

```
Research a record on my Vinyl Wall
Record: "<title>" by <artist> (record <id>)
Wall: <wall URL>
Use the vinyl-wall skill, and save a summary to the record when we're done.

My question: …
```

The `Wall:` line can be missing; then find the wall as for a new record. When the prompt gives a record id, `get` that record directly, with no `list` or duplicate check. Otherwise find the record by artist and title, and ask if there's more than one.

- **Answer the question asked.** `get` the record first for context (its pressing, notes and `about`). Search the web for anything recent or factual, such as awards, charts, prices or pressing details, rather than answering from memory. Keep it short and give your sources.
- **Finding or buying a copy:** when the question is about finding or buying a copy (which pressing to hunt, where it's available, what it costs), check their shops first.
  - **Order:** `get` `settings/site` for `shops` (if it's missing, use the defaults in `shops.md`). Check local shops first, then online shops, then marketplaces.
  - **Matching:** look up the album at each shop that has a `search`, and match only this album by this artist on vinyl. Skip CDs, tapes, merch and other albums. A shop with a website but no `search`: find its search as in What a shop supports in `shops.md`, use it, and save it to the shop (see Missing shop details).
  - **By barcode:** at a shop with a `upc`, also open the product page for each copy they want that has a Discogs release (`discogsId`). The copy keeps its release's barcodes beside it as `barcodes: {"rid": <release id>, "codes": [...]}` (the record's own fields for its first copy, its `moreCopies` entry for the others); use those when `rid` is the copy's `discogsId`, else read them from `https://api.discogs.com/releases/<id>` (`identifiers` of type "Barcode", digits only). Put each in `upc`, a 12- or 13-digit one first. Skip the record's own copy when its `discogsMatch` is `"master main release"` or starts with `"vinyl: "`: that's the sync's guess at the album (often the original pressing), not the pressing they want; offer to set the right release instead. A page found that way is that exact pressing. If a shop's bot check stops you opening its pages, don't report it as having nothing: its line reads `"<shop>: couldn't check from here"`, and the pressing's barcode page goes in `sources` so they can open it themselves.
  - **RSD MRKT:** don't open its pages, search or barcode: its terms forbid automated reads. Put its search link in `sources`, and for each copy with a barcode its barcode page too (the 12-digit UPC: drop a leading `0` from a 13-digit one, as RSD MRKT opens only that). Write its shop line as `"RSD MRKT: check by hand"`, and keep researching the other shops, including local shops' own sites: RSD MRKT's sellers are Record Store Day stores.
  - **Shopify stores (`shopify: true`, like Revolver):** they have structured data. `<shop>/search/suggest.json?q=<artist title>&resources[type]=product` lists matching products with `available`, `price` and `url`. `<shop>/products/<handle>.json` gives each variant's `price` and `available`.
  - **What to report:**
    - A shop: what's in stock (format, colour variant, price, link), and anything sold out or on pre-order.
    - A marketplace: how many listings and the price range.
    - RSD MRKT: `"RSD MRKT: check by hand"`, with its links in `sources` (see above).
    - A local shop whose stock isn't online: say they can call or email to ask.
  - **Exclusive variants:** an exclusive variant ("Limited to 200", a colour) is a pressing in its own right. Name it that way so it can be added as a copy.
  - **Sources:** cite product pages.
  - **Missing shop details:** when a shop you check is missing its search link (or, for a local shop, its address, phone, email or about), and you find them along the way, fill in the empty ones as in Filling in a shop. Mention it in a line ("I also saved Harbor Records' search and filled in its address").
  - **Writing it up:** lead with the shops that have it, and sum up the rest in one line ("Nothing at Amazon or eBay"). Then cover other places on the web as usual.
- **Nothing found:** say so in one line. Don't pad the answer with things they didn't ask about, like what their copy is worth, unless they ask.
- **Saving:** when they seem done, ask once whether to save it to the record, and save only if they say yes. A follow-up prompt (starting `Follow up on my research from <date>: "<headline>"`, ending `My follow-up: …`) names an earlier entry: read it from `researchLog` first, and save the follow-up as a new entry.

- **A pressing worth hunting** (wanted records, `status: "wish"`): when you recommend one, ask once whether to add it to the copies they want ("Add the 2019 half-speed to the copies you want?"), and add it if they say yes, as below.

To add a copy they want, `get` the record and skip it if one of its copies already has that pressing or Discogs release. The record's own fields are its first copy: if `copyName`, `pressing`, `catalog`, `budget` and `discogsId` are all empty, fill those (`copyName` for the name). Two things don't count as a copy they chose: a `label` listed in `autoFilled` (looked up for the album), and a `discogsId` the wall's sync matched by itself, which it marks with a `discogsMatch` of exactly `"master main release"`, `"vinyl: master main release"`, `"vinyl: earliest original pressing"`, `"vinyl: first matching release"`, `"catalog"` or `"catalog+pressing"`. Any other `discogsMatch` (an import, or a release someone confirmed) is a copy they chose. When you fill the first copy over a matched release, replace `discogsId` with the release you found (or `""`) and set `discogsMatch` to `""`. Otherwise append `{"name", "pressing", "label", "catalog", "budget", "discogsId"}` to `moreCopies` (empty strings for what you don't know, `discogsId` as a number). Fill in what you found: a short name, the pressing (word for word the `<pressing>` part you used, or will use, in the research entry's `pressings`, so the wall shows it as added; put extra detail in the name, label or catalog number instead), label, catalog number, the Discogs release, and a `budget` (a number as text) from the price you discussed. When you found the copy on a shop's product page, put that page in the copy's `buyLinks`, and its release day in `releaseDate` when it's a pre-order (see Release dates in `copies-and-orders.md`). `update` with `if_version` and `needsSync: true`.

To save, `get` the record and `update` it (pass its `version` as `if_version`; on a conflict, `get` it again and redo) with:

- `researchLog`: the new entry first, then the record's existing entries (an older record may have a single `research` object instead; treat it as one entry). Keep at most 10: drop the oldest entries that aren't `pinned`, and never drop a pinned one.
- `research: null`.

The new entry: `id` (a fresh random id of 10 letters and digits), `at` (today, `YYYY-MM-DD`), `question` (their question, as they asked it), `headline` (the single most useful takeaway, one sentence of at most 14 words), `summary` (two to four sentences) and `sources` (up to 6 `{"title": …, "url": …}`, `https://` links only: the product pages of copies in stock first; RSD MRKT's links don't count toward the 6). Only when the conversation covered them: `pressings` (up to 4, each `"<pressing>: <why>"`, with no colon inside the pressing part, so the wall's + Want can add it as a copy) with `pressingDetails` (one object per pressing you found details for: `{"pressing": <its pressing part, word for word>, "name": <a short name>, "label", "catalog", "budget": <a number as text, from the price you discussed>, "link": <the shop's product page, https://>, "releaseDate": <YYYY-MM-DD, a pre-order's day>}`, leaving out what you don't know; the wall's + Want fills the copy from it), `check` (up to 3 things to verify in a listing), `where` (up to 3 places to look), `price` (one sentence of rough US prices) and `shops`.
  - `shops` is one line per shop you checked, in the order you checked them: `"<shop>: <result>"`, with the shop's name exactly as it is in the list. For example:
    - `"Revolver: in stock, $34.99, red vinyl"`
    - `"eBay: 12 listings, $28–60"`
    - `"Reckless Records: stock isn't online, call or email to ask"`
    - `"Amazon: nothing for this album"` (a shop that had nothing) Plain text, no markdown. Saving research needs no `needsSync`.

Then tell them in one line that it's saved; it shows up in the record's Research section.
