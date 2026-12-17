# Vinyl Wall — setup instructions for Claude

These instructions are written for **Claude** to follow on behalf of the person who asked to set up (or update) a Vinyl Wall. If you are a person, you don't need to read this: paste the prompt from the [README](README.md) into Claude.

Release: **v1.2.0**. All file links below point at this tag. Replace `v1.2.0` only if the person asks for a different version.

```
BASE = https://raw.githubusercontent.com/ober37/vinyl-wall/v1.2.0
```

If the person gives another base for a test (a branch or commit of this repo, as `dev/rehearse.md` does), use it in place of `BASE` throughout.

---

## 0. Ground rules

- **Never ask for the Discogs token in chat.** The person enters it in the wall's Settings, which stores it in their private, per-user space on the page. If they paste a token into the chat anyway, don't repeat it, don't store it anywhere, and suggest they regenerate it on Discogs and enter the new one in Settings.
- Tell the person in one sentence what you're about to do, then do it. Ask only for the wall's title (optional) unless something fails.
- Everything you create belongs to the person: their own private page, their own data, their own background task. Nothing is shared with the author of this project.

## 1. Check the tools this needs

You need all of these. Load deferred tools with ToolSearch if needed. Names differ between Claude apps: a tool with another name that does the same job counts (for example `publish_files` for publishing, and `db_get`, `db_list` and `db_write` for the database).

| Need | Tool |
|---|---|
| Publish a page with runtime capabilities and supporting files | `Artifact` (publish with `capabilities` and `files`) |
| Write the page's database | `ArtifactData` |
| Create an on-demand background task | `create_trigger` (and `update_trigger` for updates) from the Claude Code Remote tools |
| Download files and run Python | a shell (`Bash`) with network access to `raw.githubusercontent.com` |

If any is missing, stop and tell the person plainly which capability their Claude setup is missing (for example, "this session can't create scheduled tasks"), and that the wall needs it. Don't build a partial install.

If the person already has a Vinyl Wall (check `Artifact` `action: "list"` for an artifact titled "Vinyl Wall" or with their custom title, or ask), go to **Updating** at the end instead, unless they ask for a new, separate wall (a test wall, for example): then install it as a new artifact with its own background task, and never open or change their other walls or tasks.

## 2. Download the files

Make a fresh, empty directory and download into it (keep the same relative paths):

```
app/vinyl-wall.html
app/tools/discogs_sync.py
app/tools/discogs_import.py
app/tools/lookup.py
app/tools/shop_search.py
app/tools/barcodes.py
app/backgrounds/listening-room.jpg
app/backgrounds/crate-digging.jpg
app/backgrounds/record-shop.jpg
app/backgrounds/coffee-shop.jpg
app/backgrounds/coffee-shop-2.jpg
tasks/background-task.md
skills/vinyl-wall/SKILL.md
skills/vinyl-wall/copies-and-orders.md
skills/vinyl-wall/merging.md
skills/vinyl-wall/shops.md
skills/vinyl-wall/research.md
skills/vinyl-wall/lists-and-streaming.md
```

e.g. `curl -fsSL "$BASE/app/vinyl-wall.html" -o app/vinyl-wall.html` for each. Check every file downloaded (non-empty; images are real JPEGs, not HTML error pages). Read `app/vinyl-wall.html` once before publishing it. It's about 590 KB, so read it in parts (with an offset and a line limit) until you've seen all of it.

## 3. Publish the wall

Publish `app/vinyl-wall.html` as a **new** artifact:

- `icon`: `"music"`
- `files`:
  ```json
  {
    "tools/discogs_sync.py.txt": {"from": "app/tools/discogs_sync.py", "contentType": "text/plain"},
    "tools/discogs_import.py.txt": {"from": "app/tools/discogs_import.py", "contentType": "text/plain"},
    "tools/lookup.py.txt": {"from": "app/tools/lookup.py", "contentType": "text/plain"},
    "tools/shop_search.py.txt": {"from": "app/tools/shop_search.py", "contentType": "text/plain"},
    "tools/barcodes.py.txt": {"from": "app/tools/barcodes.py", "contentType": "text/plain"},
    "backgrounds/listening-room.jpg": "app/backgrounds/listening-room.jpg",
    "backgrounds/crate-digging.jpg": "app/backgrounds/crate-digging.jpg",
    "backgrounds/record-shop.jpg": "app/backgrounds/record-shop.jpg",
    "backgrounds/coffee-shop.jpg": "app/backgrounds/coffee-shop.jpg",
    "backgrounds/coffee-shop-2.jpg": "app/backgrounds/coffee-shop-2.jpg"
  }
  ```
- `capabilities`:
  ```json
  {
    "db": {"rules": [{"path": "", "write": "admin"}]},
    "user": {},
    "assets": {},
    "downloads": true,
    "mcp": {"servers": [{"server": "Claude Code Remote", "tools": ["fire_trigger"]}, {"server": "Spotify", "tools": ["search"]}]}
  }
  ```
- `description`: "Album covers hanging on a rack: your vinyl collection, wishlist, listening log and gear."

Some apps refuse a first publish that declares a capability such as `mcp`. If the publish is refused over `capabilities`, publish without them, then declare the full list above on the new artifact in a second call (`declare_capabilities`, or a republish to the same URL with `capabilities`, whichever the app has). Check the artifact now declares all of them before going on.

Keep the returned artifact URL: this is `WALL_URL`.

## 4. Create the background task

Read `tasks/background-task.md`, replace every `{{WALL_URL}}` with the artifact URL, and create a scheduled task with:

- `name`: `Vinyl Wall: covers, details and Discogs sync`
- `prompt`: the filled-in text
- **no** `cron_expression` and **no** `run_once_at` (it only runs when the page starts it)
- `notifications`: `{}`
- `initiation`: `human_request`

Keep the returned task id (`trig_…`): this is `TASK_ID`.

## 5. Write the starting settings

With `ArtifactData`, `set` the document `settings` / `site` on `WALL_URL`:

```json
{
  "title": "<the person's chosen title, or My Vinyl Wall>",
  "bg": {"kind": "preset", "preset": "listening"},
  "dim": 55,
  "uploads": [],
  "taskId": "<TASK_ID>",
  "url": "<WALL_URL>",
  "discogs": {},
  "dataVersion": 5
}
```

Then create the person's first setup so the equipment page has a home: `set` `setups` / `main` to `{"name": "My setup", "note": "", "added": <now in ms>}`.

## 6. Verify

1. `get` `settings` / `site` and confirm `taskId` is there.
2. `list` `setups` and confirm one setup exists.
3. Confirm the scheduled task exists (`list_triggers`) and has no schedule.

Report each check in one line. If one fails, fix it once; if it still fails, say what failed.

## 7. Offer the chat skill

`skills/vinyl-wall/` is a skill that teaches a chat how to add records to the wall (for example, looking up the shop's website): `SKILL.md` and the parts it reads when a request needs them. Package the folder as `vinyl-wall.skill`, a zip of the `vinyl-wall` folder with every file in it and the folder at the top (`vinyl-wall/SKILL.md`, …). Offer that file for the person to save as one of their own skills, and tell them in one sentence what it's for. Don't offer the one-click skill card instead: it saves `SKILL.md` alone, without the other parts. If they can only download the file, tell them to add it under Settings → Skills. If they save it, `update` `settings/site` with `{"skillVersion": <the number on its "Skill version" line>}`. If they skip it, or this session can't offer skills, carry on: the wall works without it, and you can give them the file to add under Settings → Skills later.

## 8. Hand over

Tell the person, briefly:

1. Their wall is ready (the publish card has the link). It's private to them.
2. **Add a record** with **Add a record**; leave cover, year and label blank and they're filled in automatically within a few minutes. The first time, the page asks permission to start Claude tasks: allow it.
3. **Connect Discogs (optional):** open **Settings** (gear icon) → **Library** → enter their Discogs username and a personal access token from discogs.com/settings/developers → **Save token**. The token never needs to go through the chat. If they already keep their records on Discogs, once the connection shows as verified they can tap **Import from Discogs** in Settings → Library to bring their collection and wantlist onto the wall.
4. **Equipment:** tap **Set up equipment** on the welcome card, or the round record button beside Settings ("Add your gear"), to add their turntable, cartridge and stylus, and rename "My setup".
5. Backgrounds and the title are under **Settings** → **Wall**.
6. **Adding from a chat:** they can open the wall, start a chat from it and say what they bought, photos welcome; with the skill saved, Claude fills in details like the shop's website.
7. **Moving from another wall?** Tap **Import from a file** on the welcome card (or **Settings** → **Library** → **Import from a file**) and pick the file they saved with **Export your library**. Their records, equipment, setups and the wall's look come across, with covers and album and artist info. Anything the file doesn't carry, like covers in a file from an older wall, is looked up again.

Mention which approval setting the background task got (from the `create_trigger` result) and, if its runs ask for approval, that they can switch it to automatic approval in the task's settings.

---

## Updating an existing wall

When the person asks to update their Vinyl Wall:

The wall's background task checks for new releases (background-task part E), and Settings then shows the owner the sentence to send Claude to run these steps.

**If the update fails before the page is published, put the task back.** Step 3 changes the background task before step 4 publishes the page, so if step 4's publish fails, the new prompt is left running against the old page and scripts. Then `update_trigger` the task back to the prompt you saved in step 3, and tell the person their wall is unchanged and which step failed. Once the page is published, the new prompt is the right one: finish the remaining steps, or say which one failed.

1. Find the existing artifact URL (`Artifact` `action: "list"`, or ask). Read it with `Artifact` `action: "read"` before publishing.
2. Download the files for the requested release (step 2).
3. **Update the background task first**, so the new page never starts it with the old prompt. `get` `settings` / `site` to find `taskId`. Before changing the task, read it (`get_trigger` with `taskId`, or its entry in `list_triggers`) and keep its current prompt word for word, so a failure can put it back; if you can't read it, keep the previous release's `tasks/background-task.md` instead (the version in the page you read in step 1), with `{{WALL_URL}}` filled in. Then `update_trigger` that task with the new `tasks/background-task.md` text (with `{{WALL_URL}}` filled in). If `taskId` is missing or the task no longer exists, create a new one (step 4) and `update` `settings/site` with the new `taskId`.
4. Publish `app/vinyl-wall.html` **to the existing URL** with the same `files`. Omit `capabilities` if the existing artifact already declares exactly the list in step 3 (the read shows what it declares); otherwise pass step 3's list. Never delete or rewrite the person's records, gear, setups, settings or private data.
   Then record the update and clear anything left from older in-app update attempts: `update` `settings/site` with `{"url": "<the artifact URL>", "update": {"latest": "<this version>", "requested": {"__delete__": true}, "requestedAt": {"__delete__": true}, "staged": {"__delete__": true}, "needsChat": {"__delete__": true}, "installing": {"__delete__": true}, "msg": {"__delete__": true}}}` (pin to its version).
   Finally, `get` `settings/site` again: if it has a `run` whose `startedMs` is earlier than when you published, a run with the old prompt slipped in and may never clear it, so `update` with `{"run": {"__delete__": true}}` (pin to its version). Always end an update this way.
5. **Run data upgrades.** Read `dataVersion` from `settings/site` (missing means `1`). Run every upgrade below whose number is higher than that, in order, then `update` `settings/site` with `{"dataVersion": <highest number run>}`. Each upgrade is safe to re-run, but run each only once.

   **Upgrade 2** (from v0.1.x):
   - *Re-match non-vinyl Discogs links.* v0.1.0 could link records to a CD, DVD or single. `list` `records` and, in one `batch`, `update` every document whose `discogsMatch` is exactly `"master main release"` with `{"discogsId": {"__delete__": true}, "discogsMatch": {"__delete__": true}, "needsSync": true}` (pin each to its version). Never touch records with any other `discogsMatch` value; the person chose those. If any were updated, start the background task once (`fire_trigger` with `taskId`): it re-matches them to vinyl and swaps the wrong wantlist entries.
   - *Shrink existing covers.* Older walls stored covers at full size (often 1000px, 100–300 KB). For each record with a `coverAsset` and no `coverOriginal`: read the asset (`Artifact` `action: "read"`, `path` = the asset id), shrink it in Python Pillow so the longest side is at most 500px, save as JPEG quality 82, upload it (`asset: true`), then `update` the record with `{"coverAsset": <new id>, "coverOriginal": <old id>}` (pin to its version; batch the updates). Skip a cover whose shrunk file isn't smaller. Don't delete the originals; `coverOriginal` keeps them recoverable.

   **Upgrade 3** (from v1.0.x):
   - *Keep the token's last 4 characters private.* Walls before 1.1 kept them in the shared `settings/site` (`discogs.last4`), where everyone the wall is shared with can read them. `get` `settings/site`: if `discogs.last4` is a non-empty string, `set` the document `discogsHint` in the collection `data/users/me` to `{"last4": <it>}` (the person's private data; Settings shows it beside their token). Then, if `discogs.last4` is there at all, `update` `settings/site` with `{"discogs": {"last4": {"__delete__": true}}}` (pin to its version).

   **Upgrade 4** (from v1.1.x):
   - *Keep the lists already on the wall.* From 1.2 a list gets a chip only once it's saved (`savedLists`). `get` `settings/site`: if it has no `savedLists` field, `list` `records` and collect the names in every record's `lists` (leave out records with `deleted: true`), each as lowercase with its spaces tidied and each once, then `update` `settings/site` with `{"savedLists": [<those names>]}` (pin to its version), an empty list if there are none. If `savedLists` is already there, leave it.

   **Upgrade 5** (from v1.2.x):
   - *Add RSD MRKT to an edited shop list.* RSD MRKT became a default shop in 1.3, and a wall that has edited its shops keeps the list it saved. `get` `settings/site`: if `shops` is a list and none of its shops has a `url` on `rsdmrkt.com`, `update` `settings/site` with that list plus `{"id": "rsdmrkt", "name": "RSD MRKT", "kind": "market", "url": "https://rsdmrkt.com/", "search": "https://rsdmrkt.com/search?q={q}", "upc": "https://rsdmrkt.com/upc/{upc}"}` at the end (pin to its version). If `shops` is missing (the wall uses the defaults) or already has RSD MRKT, leave it.

6. **Chat skill.** Read the number on the "Skill version" line of the downloaded `skills/vinyl-wall/SKILL.md`. If it's higher than `skillVersion` in `settings/site` (missing means `0`), offer the skill as in setup step 7 (the packaged `vinyl-wall.skill`), saying it replaces their saved copy, and `update` `skillVersion` if they save it. Otherwise skip this.
7. **Unused images (only if the person asks to tidy up).** List the page's assets (`Artifact` `action: "list"`, `scope: "assets"`) and find ids that no record (`coverAsset`, `coverOriginal`) and no setting (`settings/site` `bg.assetId`, `uploads[].id`) refers to. Show them to the person and delete only the ones they approve.
8. Tell the person what changed in one or two lines, from `$BASE/CHANGELOG.md`: the entries newer than the version they had (the `vinyl-wall-version` meta in the page you read in step 1; older pages have `const APP_VERSION`).

## Removing a wall

Only on an explicit request: delete the scheduled task (`delete_trigger` with `taskId`) and, if they also want the page gone, delete the artifact. Remind them to revoke their Discogs token on discogs.com if they connected one.
