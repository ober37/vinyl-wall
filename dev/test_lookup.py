"""Offline checks for app/tools/lookup.py's pure helpers. Run by dev/test.sh."""
import json, os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "app", "tools"))
import lookup as L

ARTICLE = """Novelists are a French metalcore band. They published their fifth studio album, CODA, in 2025, through their own label.

== History ==

=== 2013–2020: Early years ===
The debut album Souvenirs (2015) on Arising Empire was followed by Noir in 2017, on SharpTone Records, to good reviews.

=== 2023–present: Okapi, and CODA ===
The band selected a new vocalist and recorded the album over the winter, mixing it themselves in Paris.

== Live performances ==
In 2020 the band toured Europe twice, playing the new album live in full on most nights of both legs.

== Musical style ==
Their songs often end in a long coda that builds slowly over a minute or more before the final chorus returns once more."""

fails = 0


def check(name, ok, got=""):
    global fails
    print(("PASS " if ok else "FAIL ") + name + ("" if ok else f" — {got!r}"))
    fails += not ok


text, head = L.album_section(ARTICLE, "CODA")
check("artist article: the section whose heading names the album, then the lead", head == "2023–present: Okapi, and CODA"
      and text.startswith("The band selected") and text.endswith("own label.") and "Souvenirs" not in text, (head, text))
check("artist article: case doesn't matter in the title typed", L.album_section(ARTICLE, "Coda")[1] == head)
text, head = L.album_section(ARTICLE, "Noir")
check("artist article: else the paragraphs that name it", head == "2013–2020: Early years" and text.startswith("The debut"), (head, text))
check("artist article: lowercase prose isn't a mention", L.album_section(ARTICLE.replace("CODA", "Other"), "Coda") is None)
check("artist article: nothing when the album isn't there", L.album_section(ARTICLE, "Okapi Live") is None)
check("artist article: a heading word isn't the album", L.album_section(ARTICLE, "Live") is None, L.album_section(ARTICLE, "Live"))
check("artist article: a year title is never matched", L.album_section(ARTICLE, "2020") is None)
SUB = "Lead.\n\n== Coda ==\n\n=== Recording ===\nRecorded in Paris over two winters with the band producing.\n\n== Tours ==\nToured a lot."
text, head = L.album_section(SUB, "Coda") or (None, None)
check("artist article: a section's subsections come with it", head == "Coda" and "Recorded in Paris" in (text or "")
      and "Toured" not in (text or ""), (head, text))
check("artist article: a sentence-initial word isn't a mention",
      L.album_section("Lead.\n\n== History ==\nNoise is what the album was built on, said the drummer about the whole record.", "Noise") is None)
check("title: a soundtrack's or cast album's descriptor is matched without it (#247)",
      [L.strip_title(t) for t in ["Memoirs of a Geisha (Original Motion Picture Soundtrack)", "Hamilton (Original Broadway Cast Recording)",
                                  "Interstellar [Original Score]", "Music from Big Pink"]] == ["Memoirs of a Geisha", "Hamilton", "Interstellar", "Music from Big Pink"])
check("title: a soundtrack isn't ranked down as an edition", not L.EDITION.search("Up (Original Motion Picture Soundtrack)"))

# stores and MusicBrainz: the album itself, not a longer edition or a compilation of the same name (#252 rehearsal)
_fetch = L.fetch
DZ = {"Kind of Blue": [(262078, "Kind Of Blue (Legacy Edition)", "album", 21, 7260), (1441464, "Kind Of Blue", "album", 5, 2760),
                       (80129412, "Kind of Blue", "album", 5, 2640)],
      "Blue Train": [(100448982, "Blue Train", "album", 5, 2520), (7361859, "Blue Train (Expanded Edition)", "album", 7, 3540),
                     (354997557, "Blue Train: The Complete Masters", "album", 17, 7860)],
      "Starlight": [(1, "Starlight", "single", 2, 400), (2, "Starlight", "album", 11, 2700)]}
IT = {"Kind of Blue": [(268443092, "Kind of Blue", 5, [545, 566, 337, 691, 581]), (300865074, "Kind of Blue (Legacy Edition)", 22, [360] * 22)],
      "Blue Train": [(1468202477, "Blue Train", 6, [643, 410, 427, 445, 420, 275]),
                     (1636572781, "Blue Train: The Complete Masters", 17, [460] * 17)],
      "Starlight": [(3, "Starlight - Single", 2, [200, 200]), (4, "Starlight", 11, [245] * 11)],
      "Okapi": [(5, "Okapi - EP", 7, [240] * 7)], "Moth": [(6, "Moth - EP", 4, [240] * 4)]}


def fake_fetch(url, params=None, **k):
    p = params or {}
    if url.endswith("/search/album"):
        t = next(t for t in DZ if t in p["q"])
        return {"data": [{"id": i, "title": n, "record_type": rt, "artist": {"name": p["q"][:-len(t) - 1]}} for i, n, rt, _, _ in DZ[t]]}
    if "api.deezer.com/album/" in url:
        a = next(a for v in DZ.values() for a in v if url.endswith("/%d" % a[0]))
        return {"nb_tracks": a[3], "duration": a[4], "release_date": "1959-08-17", "label": "Columbia"}
    if url.endswith("/search"):
        t = next(t for t in IT if t in p["term"])
        return {"results": [{"collectionId": i, "collectionName": n, "artistName": p["term"][:-len(t) - 1], "trackCount": c}
                            for i, n, c, _ in IT[t]]}
    if url.endswith("/lookup"):
        a = next(a for v in IT.values() for a in v if a[0] == p["id"])
        return {"results": [{"wrapperType": "track", "trackTimeMillis": s * 1000} for s in a[3]]}
    if "musicbrainz.org/ws/2/release-group/" in url:
        g = lambda i, sec, c, kind="Album": {"id": i, "title": "Blue Train", "primary-type": kind, "secondary-types": sec,
                                             "count": c, "artist-credit": [{"name": "John Coltrane"}]}
        return {"release-groups": [g("comp", ["Compilation"], 1), g("single", None, 1, "Single"), g("live", ["Compilation", "Live"], 1),
                                   g("album", None, 59)]}
    return {}


L.fetch = fake_fetch
kob, bt = {"artist": "Miles Davis", "title": "Kind of Blue"}, {"artist": "John Coltrane", "title": "Blue Train"}
check("store runtime: a five-track LP is the album, not its 21-track Legacy Edition (Deezer)", (L.deezer(kob) or {}).get("runtime") == 46,
      L.deezer(kob))
check("store runtime: not a longer set that starts with the title (Deezer)", (L.deezer(bt) or {}).get("runtime") == 42, L.deezer(bt))
check("store runtime: a five-track LP is the album, not its Legacy Edition (iTunes)", (L.itunes(kob) or {}).get("runtime") == 45,
      L.itunes(kob))
check("store runtime: not a longer set that starts with the title (iTunes)", (L.itunes(bt) or {}).get("runtime") == 44, L.itunes(bt))
star = {"artist": "Jane Doe", "title": "Starlight"}
check("store runtime: a single is still passed over for the album", (L.deezer(star) or {}).get("runtime") == 45
      and (L.itunes(star) or {}).get("runtime") == 45, (L.deezer(star), L.itunes(star)))
check("store runtime: an EP of six tracks or more keeps its runtime, a shorter one doesn't (iTunes)",
      (L.itunes({"artist": "Novelists", "title": "Okapi"}) or {}).get("runtime") == 28
      and (L.itunes({"artist": "Jane Doe", "title": "Moth"}) or {}).get("runtime") is None)
check("musicbrainz: the album, not a compilation or live album of the same name", (L.mb_group(bt) or {}).get("id") == "album",
      L.mb_group(bt))
L.fetch = _fetch

done = {"title": "x", "aboutAt": "2026-10-01", "aboutV": 2, "about": {"summary": "s", "source": "claude"}}
check("redo: a summary from an older run stays", not L.needs_f(done))
check("redo: an older run with no summary goes once more", L.needs_f({**done, "about": {}}))
check("redo: a redo that found nothing is done", not L.needs_f({**done, "about": {}, "aboutV": 3}))
check("redo: the page's reset (Find cover & details, a new title) looks it up again",
      L.needs_f({**done, "about": {}, "aboutV": 0, "aboutAt": ""}))
snak = lambda v: {"rank": "normal", "mainsnak": {"datavalue": {"value": {"id": v}}}}
singer = {"claims": {"P31": [snak("Q5")], "P106": [snak("Q488205")]}}
check("artist: a singer-songwriter with no music ids counts", L.is_artist(singer))
check("artist: a band counts", L.is_artist({"claims": {"P31": [snak("Q5741069")]}}))
check("artist: a person with another job doesn't", not L.is_artist({"claims": {"P31": [snak("Q5")], "P106": [snak("Q82955")]}}))
L.ENT.update({"Q900": {**singer, "labels": {"en": {"value": "Jane Doe"}}, "sitelinks": {"enwiki": {"title": "Jane Doe"}}}})
L.resolve = lambda ts: {t: "Q900" for t in ts if t == "Jane Doe"}
L.entities = lambda ids, props=None: {}
L.fetch = lambda *a, **k: {}
L.PAGES["Jane Doe"] = "Jane Doe is a singer.\n\n== Discography ==\n\"Quiet Rooms\" (2019 Small Label)"
check("artist: no ids, no MusicBrainz match, the article names the album: linked",
      L.pick_artists({"r": ("Jane Doe", "Quiet Rooms", None, None)}, set()) == {"r": "Q900"})
L.ENT["Q901"] = {**singer, "labels": {"mul": {"value": "Jane Roe"}, "fr": {"value": "Jane Roe"}}, "sitelinks": {"enwiki": {"title": "Jane Roe (singer)"}}}
L.ENT["Q902"] = {"sitelinks": {"enwiki": {"title": "Jane Poe (singer)"}}}
check("label: the shared mul name when there's no English one", L.label("Q901") == "Jane Roe")
check("label: else the article title without its parenthetical", L.label("Q902") == "Jane Poe")
L.resolve = lambda ts: {t: "Q901" for t in ts if t == "Jane Roe (singer)"}
L.PAGES["Jane Roe (singer)"] = "Jane Roe is a singer.\n\n== Discography ==\n\"Quiet Rooms\" (2019 Small Label)"
check("artist: a page with only a mul label is picked", L.pick_artists({"r": ("Jane Roe", "Quiet Rooms", None, None)}, set()) == {"r": "Q901"})
L.resolve = lambda ts: {t: "Q900" for t in ts if t == "Jane Doe"}
check("artist: the same page without the album named: not linked",
      L.pick_artists({"r": ("Jane Doe", "Loud Rooms", None, None)}, set()) == {})
lab = lambda n: L._dlabel({"labels": [{"name": n}]})
check("discogs label: Not On Label reads Self-released", lab("Not On Label (Novelists Self-released)") == "Self-released")
check("discogs label: a real label keeps its name, without the (2)", lab("ACKOR Music (2)") == "ACKOR Music")
med = lambda f, *ns: {"format": f, "tracks": [{"number": n, "title": n} for n in ns]}
box = {"id": "box", "media": [med("12\" Vinyl", "A1", "B1"), med("12\" Vinyl", "C1", "D1"), med("CD", "1", "2"), med("DVD", "1", "2")]}
L.fetch = lambda *a, **k: {"releases": [box]}
got = [t["pos"] for t in L.mb_tracks("g")["tracks"]]
check("tracks: a box set lists only its vinyl", got == ["A1", "B1", "C1", "D1"], got)
L.fetch = lambda *a, **k: {"releases": [box, {"id": "lp", "media": [med("12\" Vinyl", "A1", "B1")]}]}
check("tracks: an all-vinyl release wins over a box set", L.mb_tracks("g")["tracksUrl"].endswith("/lp"))
L.fetch = lambda *a, **k: {"releases": [{"id": "cd", "media": [med("CD", "1", "2")]}]}
check("tracks: no vinyl, the earliest release's tracks", [t["pos"] for t in L.mb_tracks("g")["tracks"]] == ["1", "2"])
import tempfile
writes, add = L._writer(tempfile.mkdtemp(), 5)
add("update", "records", "r1", {"x": 1}, 3)
beat = json.load(open(writes[0]["file_path"]))
check("batches: every write to an existing doc is pinned", all(w["op"] == "set" or w.get("if_version") for w in writes), writes)
check("batches: each tells the page the run is still going and what it leaves for the next", writes[0]["collection"] == "settings" and writes[0]["doc_id"] == "site"
      and writes[0]["if_version"] == "SETTINGS_VERSION" and beat["run"]["beatMs"] > 0 and beat["lookupLeft"] == 5 and writes[1]["doc_id"] == "r1",
      (writes, beat))

DAY, now = 86400000, 1_800_000_000_000
miss = lambda n, ago, v=L.LOOKUP_V: {"lookTries": n, "lookedAt": now - ago, "lookV": v}
check("retries: never tried is due", L.due({}, now))
check("retries: a miss waits a day", not L.due(miss(1, DAY - 1), now) and L.due(miss(1, DAY), now))
check("retries: a second miss waits a week", not L.due(miss(2, 6 * DAY), now) and L.due(miss(2, 7 * DAY), now))
check("retries: the third miss stops it", not L.due(miss(3, 999 * DAY), now))
check("retries: asking again (needsEnrich) always runs, and counts from zero",
      L.due({**miss(3, 0), "needsEnrich": True}, now) and L.tries({**miss(3, 0), "needsEnrich": True}) == 0)
check("retries: a newer lookup gives a stopped record one more try",
      L.due(miss(3, 7 * DAY, v=0), now) and L.tries(miss(3, 0, v=0)) == 2)
ts = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "web", "src", "model", "task.ts")).read()
check("retries: the page's LOOKUP_V matches", f"export const LOOKUP_V = {L.LOOKUP_V}\n" in ts)

import contextlib, io
work = tempfile.mkdtemp()
recs = {"none": {"title": "a", "artist": "x"}, "again": {"title": "b", "artist": "x", "lookTries": 1, "lookV": L.LOOKUP_V},
        "found": {"title": "c", "artist": "x", "lookTries": 2, "lookV": L.LOOKUP_V, "lookedAt": 1},
        "rate": {"title": "d", "artist": "x", "coverAsset": "a", "runtime": 40},
        "asked": {"title": "e", "artist": "x", "needsEnrich": True, "lookTries": 1, "lookV": L.LOOKUP_V, "lookedAt": 1}}
fill = lambda rid, **kw: {"needA": rid != "rate", "needF": True, "fill": kw, "coverUrl": None, "summarise": False, "retry": rid == "rate"}
json.dump({"groups": [list(recs)], "later": [], "left": 0, "artists": {},
           "records": {rid: {"data": r, "version": 1} for rid, r in recs.items()}}, open(os.path.join(work, "plan.json"), "w"))
os.makedirs(os.path.join(work, "g0"))
json.dump({"found": {"none": fill("none"), "again": fill("again", runtime=40), "found": fill("found", runtime=40), "rate": fill("rate"),
                     "asked": fill("asked")},
           "artists": {}}, open(os.path.join(work, "g0", "found.json"), "w"))
with contextlib.redirect_stdout(io.StringIO()):
    L.save(work, 0, "found=asset1")
out = {f.split("records_")[1][:-5]: json.load(open(os.path.join(work, "g0", "facts", f)))
       for f in os.listdir(os.path.join(work, "g0", "facts")) if f.startswith("records_")}
check("retries: a miss is counted", out["none"]["lookTries"] == 1 and out["none"]["lookV"] == L.LOOKUP_V and out["none"]["lookedAt"] > 0, out["none"])
check("retries: a runtime but still no cover is another miss", out["again"]["lookTries"] == 2, out["again"])
check("retries: a cover and runtime found clears the count", out["found"]["lookTries"] == L.DEL and out["found"]["lookedAt"] == L.DEL, out["found"])
check("retries: a rate-limited album info lookup is a miss", out["rate"]["lookTries"] == 1, out["rate"])
# asked again (needsEnrich) and missed: counted from zero, so 1 again, and the ask goes, so the day's wait holds from here
asked = {k: v for k, v in {**recs["asked"], **out["asked"]}.items() if v != L.DEL}
check("retries: a miss after asking again counts 1 and clears the ask", out["asked"]["lookTries"] == 1 and out["asked"]["needsEnrich"] == L.DEL, out["asked"])
check("retries: ...then waits a day, and a second miss waits a week",
      not L.due(asked, asked["lookedAt"] + DAY - 1) and L.due(asked, asked["lookedAt"] + DAY)
      and not L.due({**asked, "lookTries": 2}, asked["lookedAt"] + 6 * DAY) and L.due({**asked, "lookTries": 2}, asked["lookedAt"] + 7 * DAY))
db = tempfile.mkdtemp()
json.dump({"title": "a", "artist": "x", **miss(3, 0)}, open(os.path.join(db, "stopped.json"), "w"))
json.dump({"records": {}, "artists": {}}, open(os.path.join(db, "v.json"), "w"))
with contextlib.redirect_stdout(io.StringIO()):
    L.plan(db, os.path.join(db, "none"), os.path.join(db, "v.json"), os.path.join(db, "work"))
pj = json.load(open(os.path.join(db, "work", "plan.json")))
check("retries: the plan leaves out a record the lookup stopped on, but for its Listen on links (#213)",
      list(pj["records"]) == ["stopped"] and pj["listenOnly"] == ["stopped"], pj)
json.dump({"title": "a", "artist": "x", **miss(3, 0), "listenAt": "2026-12-01"}, open(os.path.join(db, "stopped.json"), "w"))
with contextlib.redirect_stdout(io.StringIO()):
    L.plan(db, os.path.join(db, "none"), os.path.join(db, "v.json"), os.path.join(db, "work"))
check("retries: once it has its links, it's left out", json.load(open(os.path.join(db, "work", "plan.json")))["records"] == {})

aja = {"title": "Aja", "artist": "Steely Dan"}
wd = lambda y: {"claims": {"P577": [{"rank": "normal", "mainsnak": {"datavalue": {"value": {"time": f"+{y}-09-23T00:00:00Z", "precision": 11}}}}]}}
reissue, original = {"year": "2023", "label": "UMe", "runtime": 40}, {"year": "1977"}
check("year: the earliest a source gives, not the store's reissue", L.facts(aja, {}, reissue, original, None, None) == {"year": "1977", "runtime": 40},
      L.facts(aja, {}, reissue, original, None, None))
check("year: a reissue's label isn't the album's", "label" not in L.facts(aja, {}, reissue, {}, None, "1977"))
check("year: a store's label when its edition is the original", L.facts(aja, {}, {"year": "1977", "label": "ABC"}, {}, None, None)["label"] == "ABC")
looked = {**aja, "year": "1977", "label": "ABC", "runtime": 40, "autoFilled": ["year", "label"]}
check("year: a looked-up original stays when a refresh finds only a reissue", L.facts(looked, {}, reissue, {}, None, None) == {})
check("year: a looked-up year gives way to an earlier one", L.facts({**looked, "year": "2023"}, {}, {}, original, None, None) == {"year": "1977"})
check("year: a looked-up year gives way to Wikidata's", L.facts({**looked, "year": "1974"}, wd(1999), {}, {}, None, None) == {"year": "1999"})
check("year: a typed year is never touched", L.facts({**aja, "year": "1980"}, wd(1977), {}, original, None, None) == {})
check("year: a pressing's year 0 doesn't count", L.facts(aja, {}, {}, {}, {"year": 0}, None) == {})

# #95: Wikidata's label only when no other source says otherwise
L.ENT.update({"Q1": {"labels": {"en": {"value": "Big Brother Recordings"}}}, "Q2": {"labels": {"en": {"value": "Epic Records"}}},
              "Q3": {"labels": {"en": {"value": "Warner Bros. Records"}}}})
labels = lambda *qs: {"claims": {"P264": [{"rank": "normal", "mainsnak": {"datavalue": {"value": {"id": q}}}} for q in qs]}}
rumours = {"title": "Rumours", "artist": "Fleetwood Mac"}
remaster, first = {"year": "2004", "label": "Rhino/Warner Records"}, {"year": "1977", "label": "Rhino/Warner Records"}
check("label: loose agreement", L.labels_agree("Warner Bros. Records", "Rhino/Warner Records")
      and not L.labels_agree("Big Brother Recordings", "Rhino/Warner Records") and not L.labels_agree("Records", "Recordings"))
check("label: Rumours doesn't get Big Brother Recordings", "label" not in L.facts(rumours, labels("Q1", "Q2"), remaster, {}, None, "1977"),
      L.facts(rumours, labels("Q1", "Q2"), remaster, {}, None, "1977"))
check("label: nor in its Key info", L.wd_album_label(labels("Q1", "Q2"), remaster, None) is None)
check("label: an original's label from another source when Wikidata's disagree",
      L.facts(rumours, labels("Q1", "Q2"), first, {}, None, None).get("label") == "Rhino/Warner Records")
check("label: Wikidata's wording when another source agrees",
      L.facts(rumours, labels("Q3"), remaster, {}, None, "1977").get("label") == "Warner Bros. Records")
check("label: the Wikidata label that agrees, not just the first", L.wd_album_label(labels("Q1", "Q3"), remaster, None) == "Warner Bros. Records")
check("label: the linked pressing counts as another source",
      L.wd_album_label(labels("Q1"), {}, {"labels": [{"name": "Warner Bros. Records"}]}) is None)
check("label: Wikidata's alone when no other source has one", L.facts(rumours, labels("Q1"), {"year": "2004"}, {}, None, "1977").get("label")
      == "Big Brother Recordings" and L.wd_album_label(labels("Q2", "Q1"), {}, None) == "Epic Records")
check("label: a typed label is never touched", "label" not in L.facts({**rumours, "label": "WB"}, labels("Q3"), first, {}, None, None))

check("thin: one word each", L.thin({"title": "Test", "artist": "Test"}) and L.thin({"title": "Okapi", "artist": "Novelists"}))
check("thin: a two-word artist isn't", not L.thin(aja) and not L.thin({"title": "Tusk", "artist": "Fleetwood Mac"}))
check("thin: sources agree within a year", L.agree("2026", None, "2026") and L.agree("2025", "2024", None))
check("thin: one source, or years apart, isn't agreement", not L.agree("1974", None, "1999-01-01") and not L.agree(None, "2026", None))
SRC = {"Test": ({"year": "1974", "cover": "https://dz/test.jpg", "label": "WM Poland"}, None, {"id": "g1", "title": "TEST", "first-release-date": "1999"}),
       "Untitled": (None, {"year": "2026", "cover": "https://it/u.jpg"}, None),
       "Mahjong": ({"year": "2026", "cover": "https://dz/m.jpg"}, None, {"id": "g2", "first-release-date": "2026-08-28"}),
       "Aja": (reissue | {"cover": "https://dz/aja.jpg"}, None, None)}
L.deezer, L.itunes, L.mb_group = (lambda r: SRC[r["title"]][0]), (lambda r: SRC[r["title"]][1]), (lambda r: SRC[r["title"]][2])
L.mb_tracks = lambda gid: {"tracks": [{"pos": "A1", "title": "x"}], "tracksSource": "musicbrainz", "tracksUrl": ""}
L.mb_wikidata, L.pick_albums, L.extracts, L.full_texts = (lambda gid: None), (lambda recs: {}), (lambda *a, **k: {}), (lambda *a, **k: {})
L.pick_artists = lambda want, failed: {rid: "Q900" for rid in want}
L.get_cover = lambda url, dst: dst
MBL, mb_listen_real = {}, L.mb_listen
L.mb_listen = lambda gid: MBL.get(gid)
thins = {"t": {"title": "Test", "artist": "Test"}, "u": {"title": "Untitled", "artist": "Unknown"},
         "m": {"title": "Mahjong", "artist": "ASAVA"}, "a": aja}
work = tempfile.mkdtemp()
with contextlib.redirect_stdout(io.StringIO()):
    L.fetch_group(work, 0, {"groups": [list(thins)], "records": {k: {"data": r} for k, r in thins.items()}, "artists": {}}, set())
got = json.load(open(os.path.join(work, "g0", "found.json")))["found"]
check("thin: Test / Test gets no cover, label or album info", got["t"]["fill"] == {} and not got["t"]["coverUrl"]
      and got["t"]["about"] == {} and "artistKey" not in got["t"], got["t"])
check("thin: a single store's match isn't enough", got["u"]["fill"] == {} and not got["u"]["coverUrl"], got["u"])
check("thin: two sources that agree still match", got["m"]["fill"].get("year") == "2026" and got["m"]["coverUrl"], got["m"])
check("thin: a two-word artist matches on one source, as before", got["a"]["coverUrl"] and got["a"]["fill"].get("year") == "2023", got["a"])

check("removed cover: not waited for", not L.needs_a({"coverAsset": "", "coverBlocked": True, "runtime": 40}))
work = tempfile.mkdtemp()
off = {"title": "Aja", "artist": "Steely Dan", "coverAsset": "", "coverBlocked": True}
p = {"groups": [["b"]], "records": {"b": {"data": off, "version": 1}}, "artists": {}, "left": 0}
json.dump(p, open(os.path.join(work, "plan.json"), "w"))
with contextlib.redirect_stdout(io.StringIO()):
    L.fetch_group(work, 0, p, set())
    L.save(work, 0)
got = json.load(open(os.path.join(work, "g0", "found.json")))["found"]["b"]
d = json.load(open(os.path.join(work, "g0", "facts", "records_b.json")))
check("removed cover: the lookup doesn't put one back, but still fills the details", not got["coverUrl"] and got["fill"].get("runtime") == 40, got)
check("removed cover: no \"couldn't find\" note, and not counted as a miss", "notes" not in d and "lookTries" not in d, d)

# #94: a retitled record (relook) looks up again what was filled in for the old album; typed values and uploaded or
# removed covers stay, and a lookup that finds nothing keeps what was there
done = {"aboutAt": "2026-10-01", "aboutV": 3, "about": {"summary": "s"}}  # album info already looked up: pass 1 only
was = {"artist": "Fleetwood Mac", "year": "1977", "label": "Warner Bros. Records", "runtime": 40, "coverAsset": "old",
       "autoFilled": ["coverAsset", "label", "runtime", "year"], "discogsId": 1, "needsEnrich": True, "relook": True, **done}
rumours_dg = {"title": "Rumours", "artists": [{"name": "Fleetwood Mac"}], "year": 1977, "labels": [{"name": "Warner Bros. Records"}],
              "images": [{"type": "primary", "uri": "https://dg/rumours.jpg"}]}
SRC.update({"Tango in the Night": ({"year": "1987", "runtime": 45, "cover": "https://dz/tango.jpg", "label": "Warner Bros."}, None, None),
            "Rumors": (None, None, None)})
L.discogs_release = lambda rid: rumours_dg
check("relook: the linked pressing still counts when it's the album's", L.pressing_ok(rumours_dg, {"title": "Rumours (Deluxe)", "artist": "Fleetwood Mac"})
      and not L.pressing_ok(rumours_dg, {"title": "Tango in the Night", "artist": "Fleetwood Mac"})
      and not L.pressing_ok(rumours_dg, {"title": "Rumours", "artist": "The Corrs"}))
relooks = {"new": {**was, "title": "Tango in the Night"},
           "typed": {**was, "title": "Tango in the Night", "autoFilled": ["label", "runtime"]},  # typed year, uploaded cover
           "removed": {**was, "title": "Tango in the Night", "coverAsset": "", "coverBlocked": True},
           "typo": {**was, "title": "Rumors"},
           "plain": {**{k: v for k, v in was.items() if k != "relook"}, "title": "Tango in the Night"}}  # asked again, not retitled
work = tempfile.mkdtemp()
p = {"groups": [list(relooks)], "records": {k: {"data": r, "version": 1} for k, r in relooks.items()}, "artists": {}, "left": 0}
json.dump(p, open(os.path.join(work, "plan.json"), "w"))
with contextlib.redirect_stdout(io.StringIO()):
    L.fetch_group(work, 0, p, set())
    L.save(work, 0, "new=asset2", "plain=asset3")
got = json.load(open(os.path.join(work, "g0", "found.json")))["found"]
d = {rid: json.load(open(os.path.join(work, "g0", "facts", f"records_{rid}.json"))) for rid in relooks}
check("relook: a new album's year, label and runtime replace the old one's, even a later year",
      got["new"]["fill"] == {"year": "1987", "label": "Warner Bros.", "runtime": 45}, got["new"]["fill"])
check("relook: a looked-up cover is replaced, not from the old album's linked pressing",
      got["new"]["coverUrl"] == "https://dz/tango.jpg" and d["new"].get("coverAsset") == "asset2", (got["new"]["coverUrl"], d["new"]))
check("relook: the flag comes off with needsEnrich", d["new"]["relook"] == L.DEL and d["new"]["needsEnrich"] == L.DEL, d["new"])
check("relook: a typed year and an uploaded cover stay", "year" not in got["typed"]["fill"] and not got["typed"]["coverUrl"]
      and "coverAsset" not in d["typed"] and got["typed"]["fill"].get("runtime") == 45, (got["typed"], d["typed"]))
check("relook: a removed cover stays removed", not got["removed"]["coverUrl"] and "coverAsset" not in d["removed"], got["removed"])
check("relook: a typo fix that finds nothing keeps what was there", got["typo"]["fill"] == {} and not got["typo"]["coverUrl"]
      and not {"year", "label", "runtime", "coverAsset", "notes"} & set(d["typo"]) and d["typo"]["relook"] == L.DEL, (got["typo"], d["typo"]))
check("relook: without it, a looked-up year and cover stay as before (#64)", "year" not in got["plain"]["fill"]
      and not got["plain"]["coverUrl"] and "coverAsset" not in d["plain"] and "relook" not in d["plain"], (got["plain"], d["plain"]))
# a record whose pass-1 write was dropped on a version conflict (the owner renamed it meanwhile) gets no summary (#168)
work = tempfile.mkdtemp()
recs = {"kept": {"title": "a", "artist": "x"}, "renamed": {"title": "b", "artist": "x"}}
sumf = lambda: {"needA": False, "needF": True, "fill": {}, "coverUrl": None, "summarise": True, "retry": False, "albumIntro": "An album."}
json.dump({"groups": [list(recs)], "later": [], "left": 0, "artists": {},
           "records": {rid: {"data": r, "version": 4} for rid, r in recs.items()}}, open(os.path.join(work, "plan.json"), "w"))
os.makedirs(os.path.join(work, "g0"))
json.dump({"found": {rid: sumf() for rid in recs}, "artists": {}}, open(os.path.join(work, "g0", "found.json"), "w"))
json.dump({"albums": {rid: {"summary": "About " + rid} for rid in recs}}, open(os.path.join(work, "claude-0.json"), "w"))
with contextlib.redirect_stdout(io.StringIO()):
    L.save(work, 0)
    L.dropped(work, "records", "renamed")
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    L.summaries(work, 0, os.path.join(work, "claude-0.json"))
ws = json.loads(next(l for l in buf.getvalue().splitlines() if l.startswith("WRITES 0: ")).split(": ", 1)[1])
recw = {w["doc_id"]: w for w in ws if w["collection"] == "records"}
check("summaries: a record whose facts write was dropped gets none", "renamed" not in recw, ws)
check("summaries: the others are written, pinned past their facts write", recw.get("kept", {}).get("if_version") == 5, ws)
# #213: Listen on links, looked up once per record (again after a retitle), alone for a record that wants nothing else
check("listen: never looked up is wanted", L.needs_l({"title": "a"}) and not L.needs_l({"listenAt": "2026-12-01"}))
check("listen: a retitled record looks again", L.needs_l({"listenAt": "2026-12-01", "relook": True}))
check("listen: deleted and example records don't", not L.needs_l({"deleted": True}) and not L.needs_l({"example": True}))
wde = lambda yt=(), sp=(): {"claims": {"P4300": [{"rank": "normal", "mainsnak": {"datavalue": {"value": v}}} for v in yt],
                                       "P2205": [{"rank": "normal", "mainsnak": {"datavalue": {"value": v}}} for v in sp]}}
SP = "0ETFjACtuP2ADo6LFhL6HN"
check("listen: Wikidata's YouTube Music album first, then MusicBrainz's, never another kind of playlist",
      L.listen_links(wde(["PLx1234567890", "OLAK5uy_wd1234567890"], [SP]), {"ytm": "OLAK5uy_mb1234567890"}) == {"ytm": "OLAK5uy_wd1234567890", "spotify": SP}
      and L.listen_links(wde(["PLx1234567890"]), {"ytm": "OLAK5uy_mb1234567890"}) == {"ytm": "OLAK5uy_mb1234567890"}
      and L.listen_links(wde(["PLx1234567890"]), None) == {})
SP2 = "5B4PYA7wNN4WdEXdIJu58a"
check("listen: Wikidata's Spotify album first, then MusicBrainz's (#227)",
      L.listen_links(wde([], [SP]), {"spotify": SP2}) == {"spotify": SP}
      and L.listen_links(wde(), {"spotify": SP2}) == {"spotify": SP2})
check("listen: an id that isn't one is dropped", L.listen_links(wde(["../x"], ["short"]), {"ytm": "PLnope", "spotify": "short"}) == {})
rel = lambda *urls: {"relations": [{"url": {"resource": u}} for u in urls]}
real_fetch, sent = L.fetch, []
L.fetch = lambda url, params=None, **k: (sent.append((url, params)), {"releases": [
    rel("https://music.youtube.com/playlist?list=OLAK5uy_lnweRNCgBTHU2Wm-w6zlJX0hELCYSlZ2Y"),
    rel("https://www.youtube.com/playlist?list=OLAK5uy_lnweRNCgBTHU2Wm-w6zlJX0hELCYSlZ2Y", "https://open.spotify.com/album/x"),
    rel("https://music.youtube.com/playlist?list=OLAK5uy_ngCC67DwMYcbMLUBR_QBBvURsEwLllpFY"),
    rel("https://www.youtube.com/playlist?list=PLsomeoneelse12345")]})[1]
check("listen: MusicBrainz's YouTube Music album most of its releases link to", mb_listen_real("g1") == {"ytm": "OLAK5uy_lnweRNCgBTHU2Wm-w6zlJX0hELCYSlZ2Y"}
      and sent[0][0] == "https://musicbrainz.org/ws/2/release" and sent[0][1]["release-group"] == "g1", sent)
L.fetch = lambda *a, **k: {"releases": [rel("https://www.youtube.com/playlist?list=PLsomeoneelse12345")]}
check("listen: none from MusicBrainz, no link", mb_listen_real("g1") == {})
L.fetch = lambda *a, **k: {"releases": [
    rel("https://open.spotify.com/album/5B4PYA7wNN4WdEXdIJu58a"), rel("https://open.spotify.com/album/5B4PYA7wNN4WdEXdIJu58a?si=x"),
    rel("https://open.spotify.com/album/6a5n1Frj3nxGcyTqT1xfrg"), rel("https://open.spotify.com/prerelease/3KkeoH05xH2ThaO1obI3ox"),
    rel("https://open.spotify.com/track/3KkeoH05xH2ThaO1obI3ox"), rel("https://open.spotify.com/playlist/3KkeoH05xH2ThaO1obI3ox")]}
check("listen: MusicBrainz's Spotify album most of its releases link to (#227)", mb_listen_real("g1") == {"spotify": "5B4PYA7wNN4WdEXdIJu58a"})
L.fetch = lambda *a, **k: {"releases": [rel("https://open.spotify.com/prerelease/3KkeoH05xH2ThaO1obI3ox", "https://open.spotify.com/track/3KkeoH05xH2ThaO1obI3ox")]}
check("listen: a prerelease or track link is never an album (#227)", mb_listen_real("g1") == {})
L.fetch = real_fetch
called = []
L.deezer = lambda r: called.append(r["title"])
MBL["g-aja"] = {"ytm": "OLAK5uy_aja1234567890"}
def mbg(r):
    if r["title"] == "Down":  # MusicBrainz failing for this one, as fetch counts a failure
        L.FAILS.n = getattr(L.FAILS, "n", 0) + 1
        return None
    return {"id": "g-aja"} if r["title"] == "Aja" else None
L.mb_group = mbg
work = tempfile.mkdtemp()
full = {**aja, "coverAsset": "c", "runtime": 40, "aboutAt": "2026-10-01", "aboutV": 3, "lookTries": 3, "lookV": L.LOOKUP_V}
old = {**aja, "title": "Rumors", "needsEnrich": True, "relook": True, "listen": {"ytm": "OLAK5uy_old"}, "listenAt": "2026-11-01"}
down = {**full, "title": "Down"}
waiting = {**full, "title": "Later", "listenTries": 1, "listenTriedAt": __import__("time").time() * 1000}
p = {"groups": [["only", "old", "down", "waiting"]], "listenOnly": ["only", "down", "waiting"],
     "records": {"only": {"data": full, "version": 2}, "old": {"data": old, "version": 2}, "down": {"data": down, "version": 2},
                 "waiting": {"data": waiting, "version": 2}},
     "artists": {}, "left": 0}
json.dump(p, open(os.path.join(work, "plan.json"), "w"))
with contextlib.redirect_stdout(io.StringIO()):
    L.fetch_group(work, 0, p, set())
    L.save(work, 0)
d = {rid: json.load(open(os.path.join(work, "g0", "facts", f"records_{rid}.json"))) for rid in ("only", "old")}
check("listen: a record that only wants its links gets them and nothing else", d["only"]["listen"] == {"ytm": "OLAK5uy_aja1234567890"}
      and d["only"]["listenAt"] and set(d["only"]) == {"listen", "listenAt"} and "Aja" not in called, (d["only"], called))
check("listen: a retitled record that finds none loses the old album's", d["old"]["listen"] == L.DEL and d["old"]["listenAt"], d["old"])
fg = json.load(open(os.path.join(work, "g0", "found.json")))["found"]
dd = json.load(open(os.path.join(work, "g0", "facts", "records_down.json")))
check("listen: a MusicBrainz failure is a miss to try again, not an album with no links",
      fg["down"]["listenRetry"] and dd.get("listenTries") == 1 and "listenAt" not in dd, (fg.get("down"), dd))
check("listen: a record still waiting after a failed lookup isn't looked up again in the same group", not (fg.get("waiting") or {}).get("needL"),
      fg.get("waiting"))

# a links lookup Wikimedia failed on waits a day, then a week; the third miss stops with no links (#226)
lmiss = lambda n, ago: {"title": "a", "artist": "x", "listenTries": n, "listenTriedAt": now - ago}
check("listen retries: never tried is due", L.needs_l({"title": "a"}, now))
check("listen retries: a miss waits a day", not L.needs_l(lmiss(1, DAY - 1), now) and L.needs_l(lmiss(1, DAY), now))
check("listen retries: a second miss waits a week", not L.needs_l(lmiss(2, 6 * DAY), now) and L.needs_l(lmiss(2, 7 * DAY), now))
work = tempfile.mkdtemp()
recs = {"first": {"title": "a", "artist": "x"}, "third": {"title": "b", "artist": "x", "listenTries": 2, "listenTriedAt": 1},
        "back": {"title": "c", "artist": "x", "listenTries": 1, "listenTriedAt": 1},
        "moved": {"title": "d", "artist": "x", "relook": True, "listen": {"ytm": "OLAK5uy_old"}, "listenAt": "2026-11-01"}}
lf = lambda retry, listen=None: {"needA": False, "needF": False, "fill": {}, "coverUrl": None, "summarise": False, "retry": False,
                                 "needL": True, "listen": listen, "listenRetry": retry}
json.dump({"groups": [list(recs)], "later": [], "left": 0, "artists": {},
           "records": {rid: {"data": r, "version": 1} for rid, r in recs.items()}}, open(os.path.join(work, "plan.json"), "w"))
os.makedirs(os.path.join(work, "g0"))
json.dump({"found": {"first": lf(True), "third": lf(True), "back": lf(False, {"spotify": SP}), "moved": lf(True)}, "artists": {}},
          open(os.path.join(work, "g0", "found.json"), "w"))
with contextlib.redirect_stdout(io.StringIO()):
    L.save(work, 0)
d = {rid: json.load(open(os.path.join(work, "g0", "facts", f"records_{rid}.json"))) for rid in recs}
check("listen retries: a miss is counted, not marked done", d["first"]["listenTries"] == 1 and d["first"]["listenTriedAt"] > 0
      and "listenAt" not in d["first"], d["first"])
check("listen retries: a retitled record's miss drops the old album's links and stays due for the new one's",
      d["moved"]["listen"] == L.DEL and d["moved"]["listenAt"] == L.DEL and d["moved"]["listenTries"] == 1, d["moved"])
check("listen retries: the third miss stops it", d["third"]["listenAt"] and "listen" not in d["third"], d["third"])
check("listen retries: found clears the count", d["back"]["listen"] == {"spotify": SP} and d["back"]["listenTries"] == L.DEL
      and d["back"]["listenTriedAt"] == L.DEL, d["back"])
db = tempfile.mkdtemp()
for i in range(L.MAX_RECORDS + 3):
    json.dump({"title": f"t{i}", "artist": "x", "coverAsset": "c", "runtime": 40, "aboutAt": "2026-10-01", "aboutV": 3},
              open(os.path.join(db, f"r{i}.json"), "w"))
json.dump({"records": {}, "artists": {}}, open(os.path.join(db, "v.json"), "w"))
with contextlib.redirect_stdout(io.StringIO()):
    L.plan(db, os.path.join(db, "none"), os.path.join(db, "v.json"), os.path.join(db, "work"))
pj = json.load(open(os.path.join(db, "work", "plan.json")))
check("listen: records past a run's cap that only want their links count as left, so the page starts the next run (#226)",
      len(pj["records"]) == L.MAX_RECORDS and pj["left"] == 3, (len(pj["records"]), pj["left"]))

# --- fetch targets (#188): cover links only to public https hosts, redirects stay on them and drop the Discogs token
# when they change host, responses over MAX_BODY are dropped, and coverHint only from Discogs' image hosts
import importlib, socket, urllib.error, urllib.request
L = importlib.reload(L)
real_gai = socket.getaddrinfo
DNS = {"coverartarchive.org": "93.184.216.34", "i.discogs.com": "93.184.216.35", "cdn.example": "93.184.216.36", "inside.example": "192.168.1.9"}
socket.getaddrinfo = lambda host, *a, **k: [(2, 1, 6, "", (DNS[host], 443))] if host in DNS else (_ for _ in ()).throw(OSError("no such host"))
try:
    check("public_url: a public https cover", L.public_url("https://coverartarchive.org/release-group/x/front-500"))
    for bad in ("http://coverartarchive.org/x", "https://169.254.169.254/latest", "https://localhost/x", "https://inside.example/x"):
        check(f"public_url: refuses {bad}", not L.public_url(bad))
    seen = []
    L.fetch, real_fetch = (lambda url, *a, **k: seen.append(url)), L.fetch
    check("cover: a private link isn't fetched", L._get_cover("https://inside.example/a.jpg", "/tmp/x.jpg") is None and not seen)
    L.fetch = real_fetch
    h = L._Redirects()
    req = urllib.request.Request("https://api.discogs.com/releases/1", headers={"Authorization": "Discogs token=SECRET"})
    try:
        h.redirect_request(req, None, 302, "Found", {}, "http://i.discogs.com/a.jpg")
        check("redirect: refuses http", False)
    except urllib.error.HTTPError:
        check("redirect: refuses http", True)
    new = h.redirect_request(req, None, 302, "Found", {}, "https://cdn.example/a.jpg")
    check("redirect: another host never gets the Discogs token", new is not None and "Authorization" not in new.headers
          and "SECRET" not in str(new.header_items()))

    class Big:
        def __enter__(self): return self
        def __exit__(self, *a): return False
        def read(self, n=-1): return b"x" * (n if n > 0 else L.MAX_BODY * 2)
    real_open = L.OPENER.open
    L.OPENER.open = lambda *a, **k: Big()
    check("fetch: a response over MAX_BODY is dropped", L.fetch("https://coverartarchive.org/huge", raw=True) is None)
    L.OPENER.open = real_open
finally:
    socket.getaddrinfo = real_gai
check("coverHint: taken from Discogs' image hosts", L.cover_hint({"coverHint": "https://i.discogs.com/a.jpg"}) == "https://i.discogs.com/a.jpg")
for bad in ("https://evil.example/a.jpg", "http://i.discogs.com/a.jpg", "https://i.discogs.com.evil.example/a.jpg", 5):
    check(f"coverHint: ignores {bad}", L.cover_hint({"coverHint": bad}) is None)
sys.exit(1 if fails else 0)
