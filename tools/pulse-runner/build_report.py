"""Build the cross-platform deliverables from finalize-all.mjs output.
Usage: python build_report.py <out_dir>
Writes: <out_dir>/PULSE_tracker.xlsx and <out_dir>/PULSE_report.html
"""
import html, json, os, sys
from collections import Counter, defaultdict
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.table import Table, TableStyleInfo

OUT = sys.argv[1]
PLATFORMS = ["threads", "x", "tiktok", "youtube"]
LABEL = {"threads": "Threads", "x": "X", "tiktok": "TikTok", "youtube": "YouTube"}
STYLE = {"A_prefix": "A: \"Shopee Malaysia\" prefix", "B_malay": "B: Malay phrases"}
class _S(dict):
    def __missing__(self, k):
        return str(k)
STYLE = _S(STYLE)
PRIO_ORDER = {"P0": 0, "P1": 1, "P2": 2, "P3": 3}

fin = json.load(open(os.path.join(OUT, "finalize-result.json")))
posts, queries = [], []
for p in PLATFORMS:
    d = os.path.join(OUT, p)
    if not os.path.exists(os.path.join(d, "run-posts.json")):
        continue
    posts += json.load(open(os.path.join(d, "run-posts.json")))
    for q in json.load(open(os.path.join(d, "run-queries.json"))):
        queries.append({"platform": p, **q})
synthetic = any(r.get("synthetic") for r in posts)
STYLES = sorted({q["style"] for q in queries if q.get("style")}) or ["A_prefix", "B_malay"]

# ---------------- XLSX ----------------
F = "Arial"
hdr_font, hdr_fill = Font(name=F, bold=True, color="FFFFFF"), PatternFill("solid", start_color="1F3864")
body = Font(name=F, size=10)
wb = Workbook()

ws = wb.active
ws.title = "All Posts"
cols = ["Platform", "Post ID", "Link", "Search(es)", "Search style", "New this run", "Priority", "Topic", "Market",
        "Handling", "Handling reason", "Published", "Likes", "Original text", "English"]
ws.append(cols)
rows = sorted(posts, key=lambda r: (PRIO_ORDER.get(r["priority"], 9), r["platform"]))
for r in rows:
    style = "Several anchors" if len(r["styles"]) > 1 else (r["styles"][0] if r["styles"] else "")
    ws.append([LABEL[r["platform"]], r["id"], r["url"], " | ".join(r["queries"]), style, "Yes" if r["new_in_this_run"] else "No",
               r["priority"], r["topic"], r["market"], r["handling_label"], r["handling_reason"], r["published"],
               r["likes"] if r["likes"] is not None else "unknown", r["text"][:2000], r["english"][:2000]])
n = len(rows) + 1
for c in ws[1]:
    c.font, c.fill = hdr_font, hdr_fill
for row in ws.iter_rows(min_row=2, max_row=n):
    for c in row:
        c.font = body
        c.alignment = Alignment(vertical="top", wrap_text=c.column in (11, 14, 15))
for i, w in enumerate([10, 26, 40, 30, 12, 10, 9, 14, 9, 18, 40, 18, 9, 60, 60], 1):
    ws.column_dimensions[get_column_letter(i)].width = w
for r in range(2, n + 1):
    link = ws.cell(r, 3)
    if link.value:
        link.hyperlink, link.font = link.value, Font(name=F, size=10, color="0563C1", underline="single")
if n > 1:
    t = Table(displayName="AllPosts", ref=f"A1:O{n}")
    t.tableStyleInfo = TableStyleInfo(name="TableStyleMedium2", showRowStripes=True)
    ws.add_table(t)
ws.freeze_panes = "C2"
POSTS = f"'All Posts'!$A$2:$A${max(n,2)}"
col = lambda L: f"'All Posts'!${L}$2:${L}${max(n,2)}"

# Summary (formulas over All Posts)
s = wb.create_sheet("Summary", 0)
s.append(["PULSE multi-platform run — summary"])
s["A1"].font = Font(name=F, bold=True, size=14)
s.append(["Counts are formulas over the All Posts sheet. 'Needs CS handling' = handling recommendation from rule triage (unvalidated pilot rules)."])
s["A2"].font = Font(name=F, italic=True, size=9)
if synthetic:
    s.append(["WARNING: contains SYNTHETIC rehearsal rows — not real data."])
    s["A3"].font = Font(name=F, bold=True, color="FF0000")
start = s.max_row + 2
heads = ["Platform", "Searches planned", "Complete", "Partial", "Failed", "Blocked", "Not captured", "Unique posts",
         "New this run", "Needs CS handling", "P0–P2", "MY market", "Needs handling %"]
s.append([]) if s.max_row < start - 1 else None
s.cell(start, 1)
for i, h in enumerate(heads, 1):
    c = s.cell(start, i, h)
    c.font, c.fill = hdr_font, hdr_fill
for j, p in enumerate(PLATFORMS):
    r = start + 1 + j
    cov = fin.get(p, {}).get("coverage", {})
    s.cell(r, 1, LABEL[p])
    for k, key in enumerate(["planned", "complete", "partial", "failed", "blocked", "pending"], 2):
        c = s.cell(r, k, cov.get(key, 0))
        c.font = Font(name=F, color="0000FF")  # inputs from the run ledger
    s.cell(r, 8, f'=COUNTIFS({col("A")},A{r})')
    s.cell(r, 9, f'=COUNTIFS({col("A")},A{r},{col("F")},"Yes")')
    s.cell(r, 10, f'=COUNTIFS({col("A")},A{r},{col("J")},"Needs handling")')
    s.cell(r, 11, f'=COUNTIFS({col("A")},A{r},{col("G")},"P0")+COUNTIFS({col("A")},A{r},{col("G")},"P1")+COUNTIFS({col("A")},A{r},{col("G")},"P2")')
    s.cell(r, 12, f'=COUNTIFS({col("A")},A{r},{col("I")},"MY")')
    s.cell(r, 13, f'=IF(H{r}=0,0,J{r}/H{r})')
    s.cell(r, 13).number_format = "0.0%"
tot = start + 1 + len(PLATFORMS)
s.cell(tot, 1, "Total").font = Font(name=F, bold=True)
for k in range(2, 13):
    L = get_column_letter(k)
    s.cell(tot, k, f"=SUM({L}{start+1}:{L}{tot-1})").font = Font(name=F, bold=True)
s.cell(tot, 13, f"=IF(H{tot}=0,0,J{tot}/H{tot})").number_format = "0.0%"
s.cell(tot + 1, 1, "Blue = taken from each run's capture ledger; black = formulas over All Posts.").font = Font(name=F, italic=True, size=9)
for i, w in enumerate([12, 10, 9, 8, 8, 8, 11, 11, 11, 15, 8, 10, 15], 1):
    s.column_dimensions[get_column_letter(i)].width = w

# A/B scorecard
ab = wb.create_sheet("A-B Scorecard", 1)
ab.append(["Anchor comparison (a post found via several anchors counts for each)"])
ab["A1"].font = Font(name=F, bold=True, size=13)
heads = ["Platform", "Style", "Unique posts", "Needs CS handling", "MY market", "Needs handling %"]
ab.append(heads)
for c in ab[2]:
    c.font, c.fill = hdr_font, hdr_fill
r = 3
for p in PLATFORMS + ["All"]:
    for sty, key in ((k, k) for k in STYLES):
        ab.cell(r, 1, LABEL.get(p, "All platforms"))
        ab.cell(r, 2, STYLE[sty])
        crit = f'{col("E")},"*{key[0]}*"' if False else None
        plat = f'{col("A")},A{r},' if p != "All" else ""
        sty_match = f'{col("E")},"' + key.replace('"', '""') + '"'
        both = f'{col("E")},"Several anchors"'
        ab.cell(r, 3, f'=COUNTIFS({plat}{sty_match})+COUNTIFS({plat}{both})')
        ab.cell(r, 4, f'=COUNTIFS({plat}{sty_match},{col("J")},"Needs handling")+COUNTIFS({plat}{both},{col("J")},"Needs handling")')
        ab.cell(r, 5, f'=COUNTIFS({plat}{sty_match},{col("I")},"MY")+COUNTIFS({plat}{both},{col("I")},"MY")')
        ab.cell(r, 6, f"=IF(C{r}=0,0,D{r}/C{r})")
        ab.cell(r, 6).number_format = "0.0%"
        r += 1
for i, w in enumerate([14, 28, 13, 18, 11, 16], 1):
    ab.column_dimensions[get_column_letter(i)].width = w

# Search coverage
cv = wb.create_sheet("Searches")
cv.append(["Platform", "Search", "Style", "Status", "Readable posts", "Needs CS handling found", "Reason / notes"])
for c in cv[1]:
    c.font, c.fill = hdr_font, hdr_fill
handled_by_q = Counter()
for r0 in posts:
    if r0["handling"] == "needs_handling":
        for q in r0["queries"]:
            handled_by_q[(r0["platform"], q)] += 1
for q in queries:
    cv.append([LABEL[q["platform"]], q["query"], STYLE[q["style"]], q["status"], q["readable"], handled_by_q[(q["platform"], q["query"])], q["reason"][:300]])
for row in cv.iter_rows(min_row=2):
    for c in row:
        c.font = body
for i, w in enumerate([10, 32, 26, 10, 14, 22, 80], 1):
    cv.column_dimensions[get_column_letter(i)].width = w
for wsx in wb.worksheets:
    for row in wsx.iter_rows():
        for c in row:
            if c.font is None or c.font.name != F:
                c.font = Font(name=F, bold=c.font.bold if c.font else False, size=c.font.size if c.font else 11,
                              color=c.font.color, italic=c.font.italic if c.font else False)
xlsx = os.path.join(OUT, "PULSE_tracker.xlsx")
wb.save(xlsx)

# ---------------- HTML report ----------------
e = lambda v: html.escape(str(v if v is not None else ""))
by_p = defaultdict(list)
for r0 in posts:
    by_p[r0["platform"]].append(r0)
def pct(a, b):
    return f"{(100*a/b):.0f}%" if b else "—"
plat_rows = ""
for p in PLATFORMS:
    cov, ps = fin.get(p, {}).get("coverage", {}), by_p[p]
    nh = sum(1 for x in ps if x["handling"] == "needs_handling")
    plat_rows += (f"<tr><td>{LABEL[p]}</td><td>{cov.get('complete',0)}/{cov.get('planned',0)}</td><td>{cov.get('partial',0)}</td>"
                  f"<td>{cov.get('failed',0)+cov.get('blocked',0)+cov.get('pending',0)}</td><td>{len(ps)}</td>"
                  f"<td>{sum(1 for x in ps if x['new_in_this_run'])}</td><td>{nh}</td><td>{sum(1 for x in ps if x['market']=='MY')}</td><td>{pct(nh,len(ps))}</td></tr>")
ab_rows = ""
for p in PLATFORMS + ["all"]:
    ps = posts if p == "all" else by_p[p]
    for sty in STYLES:
        sel = [x for x in ps if sty in x["styles"]]
        nh = sum(1 for x in sel if x["handling"] == "needs_handling")
        ab_rows += f"<tr><td>{'All platforms' if p=='all' else LABEL[p]}</td><td>{e(STYLE[sty])}</td><td>{len(sel)}</td><td>{nh}</td><td>{sum(1 for x in sel if x['market']=='MY')}</td><td>{pct(nh,len(sel))}</td></tr>"
top = sorted([x for x in posts if x["handling"] == "needs_handling"], key=lambda x: (PRIO_ORDER.get(x["priority"], 9), not x["new_in_this_run"]))
top_rows = "".join(
    f"<tr><td>{e(x['priority'])}</td><td>{LABEL[x['platform']]}</td><td>{e(x['market'])}</td><td>{e(x['topic'])}</td>"
    f"<td>{e(x['published'])}</td><td class='t'>{e(x['english'][:300])}</td><td><a href='{e(x['url'])}' target='_blank' rel='noopener'>open</a></td></tr>"
    for x in top[:60])
q_rows = ""
for q in queries:
    found = handled_by_q[(q["platform"], q["query"])]
    verdict = "keep" if found >= 2 else ("watch" if found == 1 else ("drop?" if q["status"] in ("complete",) else "no data"))
    q_rows += f"<tr><td>{LABEL[q['platform']]}</td><td>{e(q['query'])}</td><td>{e(STYLE[q['style']])}</td><td>{e(q['status'])}</td><td>{q['readable']}</td><td>{found}</td><td>{verdict}</td></tr>"
gaps = "".join(f"<li><b>{LABEL[p]}</b>: {len(v.get('pending_at_finalize', []))} searches never captured — {e(', '.join(v.get('pending_at_finalize', [])) or 'none')}</li>"
               for p, v in fin.items() if isinstance(v, dict) and v.get("pending_at_finalize"))
warn = "<p class='warn'>REHEARSAL — contains SYNTHETIC rows, not real data.</p>" if synthetic else ""
page = f"""<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>PULSE · Multi-platform run report</title><style>
:root{{--bg:#fff;--fg:#1a1a1a;--mute:#666;--line:#e3e3e3;--head:#1f3864;--headfg:#fff;--warn:#b00020;--link:#0b57d0}}
@media (prefers-color-scheme: dark){{:root{{color-scheme:dark;--bg:#141414;--fg:#eaeaea;--mute:#a0a0a0;--line:#333;--head:#2b4a80;--headfg:#fff;--warn:#ff6b7a;--link:#8ab4ff}}}}
body{{font-family:Arial,system-ui,sans-serif;background:var(--bg);color:var(--fg);margin:0 auto;max-width:1200px;padding:24px;line-height:1.45}}
h1{{margin:0 0 4px}} h2{{margin-top:32px;border-bottom:2px solid var(--line);padding-bottom:4px}} .mute{{color:var(--mute);font-size:13px}}
.wrap{{overflow-x:auto}} table{{border-collapse:collapse;width:100%;font-size:13px}} th{{background:var(--head);color:var(--headfg);text-align:left}}
th,td{{padding:6px 8px;border-bottom:1px solid var(--line);vertical-align:top}} td.t{{min-width:320px}} a{{color:var(--link)}} .warn{{color:var(--warn);font-weight:bold}}
</style></head><body>
<h1>PULSE · Multi-platform run report</h1><p class="mute">Threads, X, TikTok and YouTube · every Malaysia anchor (\"Shopee Malaysia\", @shopeemy, shopeemy, \"Shopee MY\", #shopeemalaysia) alone and combined with the XHS issue categories ·
first 12 visible results per search · captured by the PULSE Runner extension and processed by the shared PULSE engine. Triage = unvalidated pilot rules; this is not full-platform coverage.</p>{warn}
<h2>Platform overview</h2><div class="wrap"><table><tr><th>Platform</th><th>Searches complete</th><th>Partial</th><th>Not captured</th><th>Unique posts</th><th>New this run</th><th>Needs CS handling</th><th>MY market</th><th>Handling rate</th></tr>{plat_rows}</table></div>
{('<ul>'+gaps+'</ul>') if gaps else ''}
<h2>Anchor scorecard</h2><p class=\"mute\">Which Malaysia anchor finds the most posts needing CS handling. A post found via several anchors counts for each.</p>
<div class="wrap"><table><tr><th>Platform</th><th>Style</th><th>Unique posts</th><th>Needs CS handling</th><th>MY market</th><th>Handling rate</th></tr>{ab_rows}</table></div>
<h2>Posts needing CS handling ({len(top)})</h2><p class="mute">Sorted by priority. English shown (original text in the tracker). Allegations are unverified.</p>
<div class="wrap"><table><tr><th>Priority</th><th>Platform</th><th>Market</th><th>Topic</th><th>Published</th><th>Post (English)</th><th>Link</th></tr>{top_rows}</table></div>
<h2>Search-by-search result</h2><p class="mute">keep = 2+ posts needing handling · watch = 1 · drop? = complete but none · no data = not captured.</p>
<div class="wrap"><table><tr><th>Platform</th><th>Search</th><th>Style</th><th>Status</th><th>Readable</th><th>Needs handling</th><th>Verdict</th></tr>{q_rows}</table></div>
<p class="mute">Per-platform dashboards, trackers and run summaries are in the threads/, x/, tiktok/ and youtube/ folders. Combined data: PULSE_tracker.xlsx.</p>
</body></html>"""
open(os.path.join(OUT, "PULSE_report.html"), "w").write(page)
print(json.dumps({"posts": len(posts), "searches": len(queries), "needs_handling": len(top), "synthetic": synthetic, "xlsx": xlsx}))
