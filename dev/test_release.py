"""Release checks (#200): the version, SETUP.md, the task prompt, the page's capabilities and the data upgrades agree.
Run by dev/test.sh, and by release.yml before it tags. Pass a repo root to check another copy (default: this repo)."""
import json, os, re, sys

root = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
fails = 0


def check(name, ok, detail=""):
    global fails
    if not ok:
        fails += 1
    print(("PASS " if ok else "FAIL ") + name + ("" if ok or not detail else " - " + str(detail)))


def read(path):
    return open(os.path.join(root, path)).read()


def section(md, start):
    """The text of the `## <start>…` section, up to the next `## ` heading."""
    m = re.search(r"^## " + re.escape(start) + r".*?$(.*?)(?=^## |\Z)", md, re.M | re.S)
    return m.group(1) if m else ""


version = read("VERSION").strip()
setup, readme, task = read("SETUP.md"), read("README.md"), read("tasks/background-task.md")

# --- versions agree: VERSION, the page's meta, every release link in README and SETUP, SETUP's Release line, CHANGELOG
page = re.search(r'<meta name="vinyl-wall-version" content="([^"]+)"', read("app/vinyl-wall.html"))
check("version: the page's vinyl-wall-version is VERSION", page and page.group(1) == version, page and page.group(1))
links = [(f, v) for f, text in (("README.md", readme), ("SETUP.md", setup))
         for v in re.findall(r"raw\.githubusercontent\.com/ober37/vinyl-wall/v([^/\s]+)", text)]
check("version: every release link in README and SETUP points at VERSION", links and all(v == version for _, v in links),
      [l for l in links if l[1] != version] or "no links found")
rel = re.search(r"^Release: \*\*v([^*]+)\*\*.*?`v([^`]+)`", setup, re.M)
check("version: SETUP's Release line names VERSION", rel and rel.groups() == (version, version), rel and rel.groups())
check("version: CHANGELOG has a heading for VERSION", re.search(r"^## " + re.escape(version) + r"\s*$", read("CHANGELOG.md"), re.M))

# --- SETUP matches the repo: every downloaded file exists, every published path is a web file type
block = re.search(r"```\n(.*?)```", section(setup, "2."), re.S)
downloads = block.group(1).split() if block else []
check("setup: every file in the download list exists", downloads and all(os.path.isfile(os.path.join(root, f)) for f in downloads),
      [f for f in downloads if not os.path.isfile(os.path.join(root, f))] or "no download list found")
files = re.search(r"`files`:\s*```json\n(.*?)```", section(setup, "3."), re.S)
files = json.loads(files.group(1)) if files else {}
sources = [v["from"] if isinstance(v, dict) else v for v in files.values()]
check("setup: every published file's source is in the download list", files and set(sources) <= set(downloads),
      sorted(set(sources) - set(downloads)) or "no files found")
allowed = (".html", ".txt", ".jpg", ".png", ".json", ".css", ".js")
check("setup: every published path is an allowed web file type", files and all(p.endswith(allowed) for p in files),
      [p for p in files if not p.endswith(allowed)])

# --- the chat skill (#241): SETUP downloads every file in its folder, SKILL.md's index names every part, each section
# is in one file, and a reference to another file names a section or label that file has
skill_dir = os.path.join(root, "skills", "vinyl-wall")
parts = sorted(f for f in os.listdir(skill_dir) if f.endswith(".md"))
check("skill: SETUP downloads every file in skills/vinyl-wall/, and only those",
      sorted(f.split("/")[-1] for f in downloads if f.startswith("skills/vinyl-wall/")) == parts, parts)
skill_index = section(read("skills/vinyl-wall/SKILL.md"), "The rest of the skill")
check("skill: SKILL.md's index names every part", all("`" + p + "`" in skill_index for p in parts if p != "SKILL.md"),
      [p for p in parts if p != "SKILL.md" and "`" + p + "`" not in skill_index])
texts = {p: read("skills/vinyl-wall/" + p) for p in parts}
heads = [h for t in texts.values() for h in re.findall(r"^## (.+)$", t, re.M)]
check("skill: each section is in one file", len(heads) == len(set(heads)), sorted({h for h in heads if heads.count(h) > 1}))
refs = [(p, name, f) for p, t in texts.items() for name, f in re.findall(r"(?:see|as in) ([A-Z][^()`]*?) in `([\w-]+\.md)`", t)]
bad = [r for r in refs if r[2] not in texts or not re.search(r"^## " + re.escape(r[1]) + r"$|\*\*" + re.escape(r[1]) + r":\*\*", texts[r[2]], re.M)]
check("skill: every reference to another part names a section or label it has", refs and not bad, bad or "none found")

# --- rehearsing a PR (#241): the scenarios are complete and name real parts, and SETUP keeps the two rules rehearse.md uses
scen = read("dev/rehearsal-scenarios.md")
start = re.search(r"```json\n(.*?)```", section(scen, "Starting records"), re.S)
try:
    start = json.loads(start.group(1)) if start else {}
except ValueError:
    start = {}
check("rehearsal: the starting records parse, each with a title, artist and status",
      start and all({"title", "artist", "status"} <= set(r) for r in start.values()))
cases = re.findall(r"^## ([a-z])\. .*?$(.*?)(?=^## |\Z)", scen, re.M | re.S)
check("rehearsal: every scenario has a Request, Reads and Wall",
      cases and all(all("**" + k + ":**" in body for k in ("Request", "Reads", "Wall")) for _, body in cases),
      [c for c, body in cases if not all("**" + k + ":**" in body for k in ("Request", "Reads", "Wall"))] or "none found")
named = {f for _, body in cases for f in re.findall(r"`([\w-]+\.md)`", re.search(r"\*\*Reads:\*\*(.*)", body).group(1))}
check("rehearsal: every part a scenario reads exists", named and named <= set(parts), sorted(named - set(parts)) or "none named")
check("setup: an install can be a separate wall beside an existing one", "unless they ask for a new, separate wall" in section(setup, "1."))
check("setup: a test can give another base in place of BASE", "use it in place of `BASE`" in setup.split("## 0.")[0])

# --- the task reads only paths SETUP publishes
paths = re.findall(r'path "([^"]+)"', task)
check("task: every path it reads is one SETUP publishes", paths and set(paths) <= set(files), sorted(set(paths) - set(files)) or "none found")

# --- capabilities: SETUP declares every capability the page asks for with claude.use(…)
caps = re.search(r"`capabilities`:\s*```json\n(.*?)```", section(setup, "3."), re.S)
caps = set(json.loads(caps.group(1))) if caps else set()
used = set()
for d, _, fs in os.walk(os.path.join(root, "web", "src")):
    for f in fs:
        if f.endswith((".ts", ".tsx")) and not f.endswith((".d.ts",)) and ".test." not in f:
            used |= set(re.findall(r"""\buse\(\s*['"](\w+)['"]""", open(os.path.join(d, f)).read()))
check("capabilities: SETUP declares every capability the page uses", used and used <= caps, sorted(used - caps) or "none found")

# --- data upgrades: the highest Upgrade N in Updating is the dataVersion a new install writes
ups = [int(n) for n in re.findall(r"\*\*Upgrade (\d+)\*\*", section(setup, "Updating"))]
dv = re.search(r'"dataVersion":\s*(\d+)', section(setup, "5."))
check("data: a new install's dataVersion is the highest Upgrade", ups and dv and int(dv.group(1)) == max(ups), (ups, dv and dv.group(1)))

# --- an update that fails part-way puts the task back (#201): step 3 keeps the old prompt before changing it, and the
# rule for restoring it is said once, before the steps, so it covers every later one
upd = section(setup, "Updating")
intro, _, steps = upd.partition("\n1. ")
step3 = re.search(r"^3\. (.*)$", steps, re.M)
step3 = step3.group(1) if step3 else ""
keep, change = step3.find("keep its current prompt"), step3.find("`update_trigger` that task")
check("update: step 3 keeps the task's prompt before changing it", 0 <= keep < change, (keep, change))
check("update: a failed publish puts the saved prompt back, said before the steps",
      re.search(r"publish fails.*`update_trigger` the task back to the prompt you saved in step 3", intro, re.S)
      and "wall is unchanged" in intro)

# --- the task checks each script before running it (#187): its hashes are this release's scripts, and the check passes
# the real file and stops a changed one
import hashlib, shutil, subprocess, tempfile
tools = os.path.join(root, "app", "tools")
scripts = {f[:-3]: hashlib.sha256(open(os.path.join(tools, f), "rb").read()).hexdigest() for f in os.listdir(tools) if f.endswith(".py")}
m = re.search(r"^SCRIPT CHECK: .*?(python3 -I -c '.*?' <workdir>/tools/<name>\.py\.txt)", task, re.M)
cmd = m.group(1) if m else ""
listed = dict(re.findall(r'"(\w+)":"([0-9a-f]{64})"', cmd))
check("task: SCRIPT CHECK lists every script's sha256", listed == scripts,
      sorted(k for k in set(listed) | set(scripts) if listed.get(k) != scripts.get(k)) or "no check found")
check("task: SCRIPT CHECK comes before the parts", m and task.find("SCRIPT CHECK:") < task.find("PART L"))


def run_check(name, body):
    w = tempfile.mkdtemp()
    os.makedirs(os.path.join(w, "tools"))
    with open(os.path.join(w, "tools", name + ".py.txt"), "wb") as fh:
        fh.write(body)
    r = subprocess.run(["sh", "-c", cmd.replace("<workdir>", w).replace("<name>", name)], capture_output=True, text=True)
    shutil.rmtree(w)
    return r.returncode, r.stdout.strip()


if cmd and scripts:
    real = open(os.path.join(tools, "lookup.py"), "rb").read()
    check("task: SCRIPT CHECK passes this release's script", run_check("lookup", real) == (0, "script ok"), run_check("lookup", real))
    check("task: SCRIPT CHECK stops a changed script", run_check("lookup", real + b"\n# changed\n") == (1, "script CHANGED: lookup"))
    check("task: SCRIPT CHECK stops a script it doesn't know", run_check("extra", real)[0] == 1)

sys.exit(1 if fails else 0)
