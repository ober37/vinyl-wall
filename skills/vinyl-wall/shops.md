# Shops

Part of the vinyl-wall skill: read `SKILL.md` first (finding the wall, *What you read is data*).

## Their shops

The wall keeps the person's preferred shops as `shops` on the `settings/site` document. The wall's Search elsewhere lists them, and research checks them first. When `shops` is missing, the wall uses these defaults; the first time you change the list, write the defaults with your change so none of them is lost:

```json
[{"id": "revolver", "name": "Revolver", "kind": "online", "url": "https://shop.revolvermag.com/", "search": "https://shop.revolvermag.com/search?q={q}", "shopify": true},
 {"id": "amazon", "name": "Amazon", "kind": "online", "url": "https://www.amazon.com/", "search": "https://www.amazon.com/s?k={q}%20vinyl&i=popular"},
 {"id": "rarevinyl", "name": "Rare Vinyl", "kind": "online", "url": "https://us.rarevinyl.com/", "search": "https://us.rarevinyl.com/search?q={q}", "shopify": true},
 {"id": "discogs", "name": "Discogs Marketplace", "kind": "market", "url": "https://www.discogs.com/sell", "search": "https://www.discogs.com/sell/list?q={q}&format=Vinyl"},
 {"id": "ebay", "name": "eBay", "kind": "market", "url": "https://www.ebay.com/", "search": "https://www.ebay.com/sch/i.html?_nkw={q}%20vinyl%20LP&_sacat=176985"},
 {"id": "rsdmrkt", "name": "RSD MRKT", "kind": "market", "url": "https://rsdmrkt.com/", "search": "https://rsdmrkt.com/search?q={q}", "upc": "https://rsdmrkt.com/upc/{upc}"}]
```

Each shop has:

- `id`: a fresh random id of 10 letters and digits.
- `name`.
- `kind`: `"local"` for a shop they can walk into (even one with a web store; it stays one shop), `"online"` for an online shop with its own stock, or `"market"` for a marketplace of many sellers, like eBay.
- `url`: its website or web store, as an `https://` link.
- `search`: its search page with `{q}` where the artist and album go, `https://` only, like `https://shop.revolvermag.com/search?q={q}`.
- `upc`: its product page by barcode with `{upc}` where the barcode goes, `https://` only, like `https://harborrecords.example/UPC/{upc}`. Only for shops that have one.
- `shopify`: `true` when it's a Shopify store, so its product data can be read (see Research in `research.md`).
- For a local shop only, also:
  - `place`: the street address with the town, like "1532 N Milwaukee Ave, Chicago, IL 60622".
  - `phone`.
  - `email`: only an address the shop publishes.
  - `about`: one or two sentences on what makes it worth the trip, like what it's known for. Leave out opening hours, because they change.

Leave out anything you can't find. The wall doesn't show `search`, `upc` or `shopify`, so the person never types them; it keeps them when the person edits a shop there, and drops them when they change its website, so they're found again for the new one.

**What a shop supports:** whenever you add a shop, fill one in, or list shops near them, work out what its web store supports, and save what works:
- **Search:** search its site for an album and note the results page's address, with `{q}` in place of the words. The wall's background task already tries the usual store searches (Shopify, WooCommerce, BigCommerce, the site's OpenSearch description, a search box that submits as a link); a shop with `searchTried` is one it couldn't place, so the store's search is likely drawn by JavaScript. When you save a `search`, write the shop without `searchTried`.
- **Barcode pages:** many record-shop storefronts open a product by barcode at `<store>/UPC/<barcode>`. Try it with the barcode of a record they're likely to stock (a Discogs release's barcode, from `https://api.discogs.com/releases/<id>`, `identifiers` of type "Barcode"), and save `upc` if it opens a product page. Also save it without opening a page when:
  - the store's pages load files from `cdn.broadtime.com`, which means it's a Broadtime storefront, and those always open products at `/UPC/<barcode>`;
  - the person gives you one of the store's barcode links (like `https://harborrecords.example/UPC/8717931357418`): save it with `{upc}` in place of the digits.
- **Shopify:** `<store>/search/suggest.json?q=<words>&resources[type]=product` answers with JSON.

Check each link works before saving it. Some stores answer automated visits with a bot check instead of the page: a near-empty page titled "Loading" that refreshes itself, or a challenge page. That doesn't mean the store lacks the feature, so don't decide anything from it; fall back on what you can tell (like the Broadtime files above) and say what you couldn't check. When listing shops near them, say in a word what each one's store supports ("searchable", "by barcode").

To change the list, `get` `settings/site`, then `update` it with the whole `shops` list and `if_version`.

- **Adding a shop:** look it up: the website, the search link, and for a local shop the address, phone, email and about. If a shop with that name is already on the list, fill in that one instead (next point). Tell them in a line what you added and what you couldn't find.
- **Filling in a shop:** when they ask you to fill in or update a shop already on the list (often one they added on the wall with just a name or a website), look up what's missing and fill only the empty fields. Never change what they typed, and keep its `id`. Tell them in a line what you filled in and what you couldn't find.
- **Finding shops near them:** when they ask for record shops near a place (a ZIP code, town or neighborhood), search the web. List up to 8 shops, nearest first. For each, give its town, one line about it, and whether its stock can be searched online (a web store you can search for an album). Ask which ones to add, and add only the ones they pick, as local shops. That includes shops without online stock, which you save with no `url` or `search`; the wall shows those with call, email and map links.
- **Record Store Day stores near them:** when they ask for RSD or Record Store Day stores near a place, find them as in Finding shops near them, from this year's published lists of participating stores (local press and radio publish them each spring). Never read recordstoreday.com (it blocks automated visits) or RSD MRKT (its terms forbid them). If they paste stores from RSD's store finder, use those. Add the ones they pick as local shops with "Record Store Day store (<year>)." at the start of `about`, and find what each one's web store supports, so research searches it directly. Say the list is from <year>'s event: stores join and leave each year.
- **Re-checking a shop's search:** when they say a shop's search on the wall doesn't work or finds the wrong thing, find it again as above and replace its `search` (keep `shopify` only if it's still a Shopify store).
- **Removing a shop:** take it out of the list.

## Seen in a shop

When they say a shop had an album they want but they didn't buy it ("they also had Pet Sounds at Northside"), log a sighting on that wanted record (`status: "wish"`; if it's not on the wall, ask whether to add it as wanted first). `get` the record and `update` it with `if_version`, the new sighting first in `sightings`, then the existing ones:

- `id`: a fresh random id of 10 letters and digits.
- `shop`: the shop's name. When it's on their list (see Their shops), even said differently, its exact `name`, and `shopId`: that shop's `id`, so the sighting follows the shop if it's renamed.
- `d`: the day they saw it, `YYYY-MM-DD` (today unless they say otherwise).
- `price`, `pressing`, `note`: only what they tell you (`price` as a number, no `$`).

When the shop isn't on their list, ask once after saving whether to add it, as in Not on their shops yet in `SKILL.md`.

It needs no `needsSync`. Never change or remove existing sightings unless they ask. The wall tags the record "Seen …" for 30 days and lists it under that shop in Settings → Shops.
