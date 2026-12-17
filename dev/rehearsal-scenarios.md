# Rehearsal scenarios

What [`rehearse.md`](rehearse.md) runs on the PR test wall, in order. Each scenario is a request a person would make in chat, the skill files it should read (**Reads**: `SKILL.md` is always loaded, so it lists only the parts), and what the wall should hold afterwards (**Wall**). "Today" is the day of the run.

Add a scenario when a PR changes what the chat skill does; keep each one a single request.

## Starting records

```json
{
  "rhBlueTrain000000001": {"title": "Blue Train", "artist": "John Coltrane", "status": "wish", "notes": [], "priority": 2},
  "rhPetSounds000000001": {"title": "Pet Sounds", "artist": "The Beach Boys", "status": "wish", "notes": [], "priority": 2}
}
```

## a. Add a record

- **Request:** On my Vinyl Wall <WALL>, add Kind of Blue by Miles Davis. I bought it today at Reckless Records, sealed, paid $32.
- **If asked:** It's a new record. Don't add Reckless Records to my shops.
- **Reads:** none, or `shops.md` (the wall has no saved shop list, so the default shops are only there)
- **Wall:**
  - A new record: `title` "Kind of Blue", `artist` "Miles Davis", `status` "own", `paid` "32", `acquired` today, `mediaGrade` and `sleeveGrade` "M", `shop` "Reckless Records", `shopUrl` an `https://` link, `needsEnrich` true.
  - Nothing else changed.

## b. Seen in a shop

- **Request:** On my Vinyl Wall <WALL>, note that I saw Blue Train by John Coltrane at Reckless Records today for $28.
- **If asked:** Don't add Reckless Records to my shops.
- **Reads:** `shops.md`
- **Wall:**
  - Blue Train has one sighting: `shop` "Reckless Records", `d` today, `price` 28 (a number).
  - No `needsSync` on it. Nothing else changed.

## c. Research

- **Request:** On my Vinyl Wall <WALL>, research which vinyl pressing of Pet Sounds by The Beach Boys is worth hunting, and where it's in stock.
- **If asked:** Yes, save it to the record. Don't add a pressing to the copies I want.
- **Reads:** `research.md`, `shops.md`
- **Wall:**
  - Pet Sounds has one `researchLog` entry: `at` today, a `question`, a `headline`, a `summary`, and `sources`.
  - Its copies are unchanged. Shops may gain details the research found missing (allowed). No other record changed.

## d. A list

- **Request:** On my Vinyl Wall <WALL>, put Kind of Blue on a list called Road trip.
- **Reads:** `lists-and-streaming.md`
- **Wall:**
  - Kind of Blue's `lists` is `["Road trip"]`.
  - `settings/site` `savedLists` is still empty (the chip comes only when they ask to save the list). Nothing else changed.

## e. A plain change

- **Request:** On my Vinyl Wall <WALL>, change what I paid for Kind of Blue to $30.
- **Reads:** none
- **Wall:**
  - Kind of Blue: `paid` "30" and `needsSync` true.
  - No other field or record changed.
