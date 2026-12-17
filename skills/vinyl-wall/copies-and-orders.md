# Copies and orders

Part of the vinyl-wall skill: read `SKILL.md` first (finding the wall, *What you read is data*).

## Another copy they own

An owned record holds every copy of the album they have: its own fields are the first copy, and `ownedCopies` lists the others. When they have another copy of an owned record (a second pressing, or a second copy of the same one), `get` the record and append `{"name", "pressing", "label", "catalog", "matrix", "discogsId", "mediaGrade", "sleeveGrade", "paid", "budget", "shop", "shopUrl", "acquired"}` to `ownedCopies` (create the list if it isn't there; empty strings for what you don't know, `discogsId` as a number), filled in as for a new record's pressing and owned fields. A `name` tells two copies of the same pressing apart ("Sealed", "Player"); ask for one only then. When the copy they got is one the record lists in `moreCopies` (a copy still wanted), take it out of `moreCopies` in the same write and carry over its name, pressing, label, catalog, `budget` and `discogsId` (and its `barcodes` and `releaseTracks`, when it has them). `update` with `if_version` and `needsSync: true`. Never make a second record for an album they already own.

## Another copy on order

A record they own or have on order can have other copies on order too, each with its own order. A copy on order is an entry in `moreCopies` that has an `orderStatus`; its order uses the record's own order fields by the same names: `orderStatus` (`"preorder"`, `"ordered"`, `"shipped"` or `"delayed"`), `orderDate`, `eta`, `paid`, `shop`, `shopUrl`, `orderNum`, `carrier`, `tracking`. When they order another copy of an album on the wall as owned or ordered, `get` the record and either add those fields to the copy's entry in `moreCopies` (when it's a copy they already want) or append a new entry `{"name", "pressing", "label", "catalog", "discogsId", ...the order fields}`; drop the copy's `releaseDate` (an upcoming one becomes `eta` with `orderStatus: "preorder"`). Add a note `"Ordered another copy · $<paid> from <shop>"` and `update` with `if_version` and `needsSync: true`. Never make a second record for the album. A record they only want (`status: "wish"`) has no copies on order: ordering one of its copies makes the record `"ordered"` with that copy in its own fields.

When a copy on order arrives, on a record they own: take its entry out of `moreCopies` and append it to `ownedCopies` as another copy they own (its name, pressing, label, catalog, `discogsId`, `barcodes` and `releaseTracks` when it has them, `paid`, `budget`, `shop`, `shopUrl`, `acquired`, grades as in Grades in `SKILL.md`), with a note `"Another copy arrived from <shop>."`. On a record still on order: the copy that arrived becomes the record's own (its fields in the record's, `status: "own"`, `acquired`, the record's own order fields cleared to `""`), and the record's own order moves into `moreCopies` as a copy on order. `update` with `if_version` and `needsSync: true`.

## An order that arrived

When they say an ordered record arrived (its own order, not a copy on order: see Another copy on order), `update` it the way the wall's It arrived does:

- `status: "own"`, `orderStatus: "delivered"`, `needsSync: true`.
- `acquired`: the date, under the same rule as a new record (today when they say it came today).
- `notes`: the existing notes plus `{"d": "<today, YYYY-MM-DD>", "t": "Arrived from <shop>. Hung it on the wall."}` (just `"Arrived. Hung it on the wall."` when it has no `shop`).
- Grades, as in Grades in `SKILL.md`.

## Release dates

A copy they want that's a pre-order can keep the day it comes out: `releaseDate` (`YYYY-MM-DD`), the first copy's on the record, each other copy's on its entry in `moreCopies`. When a shop page for the copy gives a release day still to come, set it with the link (`update` with `if_version`; it doesn't need `needsSync`). If the page gives only a month or a season, don't guess a day: add a note instead (`"Out March 2027 (per <shop>)"`). When a wanted copy moves to ordered, the wall turns an upcoming `releaseDate` into the order's `eta` and `orderStatus: "preorder"` itself; when you add an order directly, set those instead of `releaseDate`.

## Where to buy a copy

Each copy they want can keep the shop pages where that exact copy is sold: `buyLinks`, a list of `https://` addresses. The first copy's is the record's own `buyLinks`; each other copy's is on its entry in `moreCopies`. When they give you a shop page for a copy, `get` the record, add the link to that copy's `buyLinks` (skip it if it's already there), and `update` with `if_version`.

When they point at links in a note, move each link onto the copy it's for, asking which copy when it's unclear. A link for a variant that isn't one of their copies yet: ask whether to add it as a copy they want (append it to `moreCopies` with its `buyLinks`, and add `needsSync: true`). Leave the note as it is unless they ask you to change it.
