"""Generate the drawing-heavy slides of the 'Air gaps are nice. In theory' deck.
Writes project/slides/<id>.html under the deck root given as argv[1].
Usage (repo root): python3 -I tools/airgap/gen.py deck/airgap
Hand-written slides (title, s1, s2, s4, s7, s8, s11, s12, s13, s16, s18, thanks) are not touched."""
import sys, pathlib, html

ROOT = pathlib.Path(sys.argv[1]) / "project" / "slides"
ROOT.mkdir(parents=True, exist_ok=True)

FG = "#e9e6df"; AMB = "#ffb020"; RED = "#ff5a4e"; GREY = "#4a5059"; MUT = "#a9aeb6"
BLOB = {
    "llama": "/_blob/33b921ff0222b18118a369fed0e093a8",
    "fig1": "/_blob/025f92d4dbd62c3230c49a84d4e6b5a8",
    "kvm": "/_blob/d3fc7bfd3ad5029728001530d44f05ea",
}


def notes(text):
    return "<aside>" + html.escape(text.strip(), quote=False) + "</aside>"


def write(sid, body):
    (ROOT / f"{sid}.html").write_text(body.strip() + "\n")


def svg(w, h, inner, left, top, cls="", label="", extra="", idx=None):
    c = f' class="{cls}"' if cls else ""
    if idx is not None:
        c += f' data-fragment-index="{idx}"'
    a = f' aria-label="{label}"' if label else ""
    return (f'<svg{c}{a} style="position:absolute; left:{left}px; top:{top}px{extra}" '
            f'width="{w}" height="{h}" viewBox="0 0 {w} {h}">{inner}</svg>')


def rect(x, y, w, h, stroke=FG, sw=3, dash=None, fill="none"):
    d = f' stroke-dasharray="{dash}"' if dash else ""
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"{d}/>'


def line(x1, y1, x2, y2, stroke=FG, sw=3, dash=None):
    d = f' stroke-dasharray="{dash}"' if dash else ""
    return f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{stroke}" stroke-width="{sw}" stroke-linecap="round"{d}/>'


def chev_r(x, y, s=14, stroke=FG, sw=3):  # arrow head pointing right, tip at (x, y)
    return f'<path d="M{x-s} {y-s*0.8:.0f} L{x} {y} L{x-s} {y+s*0.8:.0f}" fill="none" stroke="{stroke}" stroke-width="{sw}" stroke-linejoin="round" stroke-linecap="round"/>'


def chev_l(x, y, s=14, stroke=FG, sw=3):
    return f'<path d="M{x+s} {y-s*0.8:.0f} L{x} {y} L{x+s} {y+s*0.8:.0f}" fill="none" stroke="{stroke}" stroke-width="{sw}" stroke-linejoin="round" stroke-linecap="round"/>'


def chev_u(x, y, s=14, stroke=FG, sw=3):
    return f'<path d="M{x-s*0.8:.0f} {y+s} L{x} {y} L{x+s*0.8:.0f} {y+s}" fill="none" stroke="{stroke}" stroke-width="{sw}" stroke-linejoin="round" stroke-linecap="round"/>'


def diode_link(x1, x2, y, half=22, stroke=FG):
    """One-way link from x1 to x2 at height y with a diode symbol in the middle."""
    cx = (x1 + x2) / 2
    tl, tr = cx - half, cx + half * 0.8
    return (line(x1, y, tl - 2, y, stroke) + line(tr + 6, y, x2 - 2, y, stroke) + chev_r(x2 - 1, y, stroke=stroke)
            + f'<path d="M{tl:.0f} {y-half} L{tl:.0f} {y+half} L{tr:.0f} {y} Z" fill="{AMB}"/>'
            + line(round(tr + 3), y - half, round(tr + 3), y + half, AMB, 6))


def diode_up(x, y1, y2, half=18):
    """Vertical one-way link going up from y1 (bottom) to y2 (top)."""
    cy = (y1 + y2) / 2
    tb, tt = cy + half, cy - half * 0.8
    return (line(x, y1, x, tb + 2) + line(x, tt - 6, x, y2 + 2) + chev_u(x, y2 + 1)
            + f'<path d="M{x-half} {tb:.0f} L{x+half} {tb:.0f} L{x} {tt:.0f} Z" fill="{AMB}"/>'
            + line(x - half, round(tt - 3), x + half, round(tt - 3), AMB, 6))


def rack(x, y, w=80, h=170, stroke=MUT):
    s = rect(x, y, w, h, stroke, 2.5)
    for yy in range(y + 22, y + h - 8, 22):
        s += line(x + 10, yy, x + w - 10, yy, stroke, 2.5)
    return s


def desk(cx, top, stroke=FG):
    """Line drawing of an admin desk: monitor, stand, table. Monitor top-centre at (cx, top)."""
    return (rect(cx - 60, top, 120, 70, stroke) + line(cx, top + 70, cx, top + 86, stroke)
            + line(cx - 120, top + 86, cx + 120, top + 86, stroke) + line(cx - 100, top + 86, cx - 100, top + 150, stroke)
            + line(cx + 100, top + 86, cx + 100, top + 150, stroke))


def nl(text, left, top, width, cls="", extra=""):
    c = ("nl " + cls).strip()
    return f'<p class="{c}" style="left:{left}px; top:{top}px; width:{width}px{extra}">{text}</p>'


# ---------------------------------------------------------------- S3 three places
def s3():
    L, T = 128, 200
    rooms = [(2, 2), (634, 2), (1266, 2)]
    base = "".join(rect(x, y, 396, 318) for x, y in rooms) + diode_link(400, 632, 160) + diode_link(1032, 1264, 160)
    racks = "".join(rack(cx - 100, 110) + rack(cx + 20, 110) for cx in (200, 832, 1464))
    floor = line(200, 438, 1464, 438, "#5a6069", 3, "4 12")
    walker = ('<circle cx="20" cy="12" r="10" fill="none" stroke="#f2f0ea" stroke-width="3"/>'
              + line(20, 22, 20, 58, "#f2f0ea") + line(20, 32, 6, 50, "#f2f0ea") + line(20, 32, 34, 50, "#f2f0ea")
              + line(20, 58, 8, 94, "#f2f0ea") + line(20, 58, 32, 94, "#f2f0ea"))
    deskart = desk(832, 470) + "".join(line(832, 470, x, 322, AMB, 3) for x in (200, 832, 1464))
    body = f'''<section id="s3" data-transition="fade">
{svg(1664, 700, base, L, T, label="Three rooms in a row, joined by one-way links: sending side, transfer zone, receiving side")}
{nl("Sending side", 128, 228, 400)}
{nl("Transfer zone", 760, 228, 400)}
{nl("Receiving side", 1392, 228, 400)}
{svg(1664, 700, racks, L, T, "fragment", "Two server racks inside each room", "", 1)}
{svg(1664, 700, floor, L, T, "fragment", "A corridor between the rooms", "", 2)}
<div class="fragment" data-fragment-index="2" style="position:absolute; left:308px; top:540px; width:40px; height:96px"><div class="fragment hideout walker" data-fragment-index="3" style="width:40px; height:96px"><svg aria-label="A person walking between the rooms" width="40" height="96" viewBox="0 0 40 96">{walker}</svg></div></div>
{svg(1664, 700, deskart, L, T, "fragment", "One desk with lines to all three rooms", "", 3)}
{notes("""
S3 · Three places · 1:15
• In theory, the transfer zone is a black box that never needs touching.
▶ (racks appear) In practice, each side is a cluster of servers running multiple services, watched 24/7.
• When something stalls, you need admin access to both sides and the zone in between.
▶ (a person walks between the rooms) The first time, you walk between rooms.
▶ (one desk, lines to all three) By the tenth time, someone asks for one desk wired to all three.
MUST SAY: "That desk is now the most connected seat in the building."
""")}
</section>'''
    write("s3", body)


# ---------------------------------------------------------------- S5 alert chain
def s5():
    L, T = 128, 200
    xs = [0, 356, 712, 1068]
    inner = "".join(rect(x + 2, 290, 236, 140) for x in xs) + rect(1426, 290, 236, 140, AMB)
    for x in xs:
        inner += diode_link(x + 240, x + 356, 360, half=16)
    for x, y in [(356, 60), (1068, 60), (712, 570)]:
        inner += rect(x + 2, y, 236, 120, GREY, 3, "12 10")
    inner += f'<circle cx="248" cy="360" r="10" fill="{AMB}"><animateMotion path="M0 0 H1168" dur="4.5s" repeatCount="indefinite"/></circle>'
    labels = "".join(nl("Network", L + x, T + 338, 240) for x in xs)
    labels += nl("Ops center", L + 1424, T + 338, 240, extra="; color:#ffb020")
    labels += "".join(nl("No path out", L + x, T + y + 41, 240, "small grey") for x, y in [(356, 60), (1068, 60), (712, 570)])
    body = f'''<section id="s5" data-transition="fade">
{svg(1664, 700, inner, L, T, "in", "Four networks chained by one-way links to an ops center; an alert hops along the chain. Three other networks have no path out.")}
{labels}
{notes("""
S5 · How our alerts got out · 0:45
• To get alerts to the ops center without breaking the air gap, we chained one-way links from network to network until one reached a monitoring screen.
• Not every network had a path out. When it didn’t, the only alert was a business alert: the receiving side noticed data had stopped arriving.
""")}
</section>'''
    write("s5", body)


# ---------------------------------------------------------------- S6 triangle
def s6():
    L, T = 128, 140
    a = [(832, 90), (432, 640), (1232, 640)]
    b = [(832, 260), (300, 700), (1232, 640)]
    poly = lambda pts, st: f'<polygon points="{" ".join(f"{x},{y}" for x, y in pts)}" fill="none" stroke="{st}" stroke-width="3" stroke-linejoin="round"/>'
    A = poly(a, FG) + "".join(f'<circle cx="{x}" cy="{y}" r="12" fill="{FG}"/>' for x, y in a)
    B = (poly(b, FG) + f'<circle cx="832" cy="260" r="7" fill="#8a9099"/>' + f'<circle cx="300" cy="700" r="22" fill="{AMB}"/>'
         + f'<circle cx="1232" cy="640" r="12" fill="{FG}"/>')
    lab = "font-size:48px; font-weight:700"
    body = f'''<section id="s6" data-transition="fade">
{svg(1664, 760, A, L, T, "fragment dimout", "A triangle with corners Remote access, Insiders and Downtime", "", 1)}
{svg(1664, 760, B, L, T, "fragment", "The triangle pulled toward Insiders: less remote access means more insiders", "", 1)}
<p class="nl fragment shrink" data-fragment-index="1" style="left:710px; top:158px; width:500px; {lab}">Remote access</p>
<p class="nl fragment grow" data-fragment-index="1" style="left:410px; top:810px; width:300px; {lab}">Insiders</p>
<p class="nl" style="left:1210px; top:810px; width:300px; {lab}">Downtime</p>
{notes("""
S6 · The triangle · 0:45
• Those three options are the corners of a triangle: remote access, insiders, downtime. Push one down and another goes up.
• What we had: an on-site team 24/7, for every site and every profession (data, servers, network), with remote access only from specific sites.
▶ (Remote access shrinks, Insiders grows)
MUST SAY: "Removing remote access means adding insiders."
""")}
</section>'''
    write("s6", body)


# ---------------------------------------------------------------- S9 / S10 SL5 Standard figure
FX, FY, FS = 148, 116, 0.739


def fig_common():
    return (f'<div class="paper"></div>\n<img src="{BLOB["fig1"]}" alt="Figure 1 of the SL5 Standard: a Weight Enclave and the Broader SL5 Network inside a datacenter, secure work areas, physical transfers, encrypted dark fiber to other SL5 locations and a remote office" '
            f'style="position:absolute; left:{FX}px; top:{FY}px; width:1096px; height:784px; object-fit:contain">')


def counter(n, cls="", idx=None):
    i = f' data-fragment-index="{idx}"' if idx else ""
    c = ("cnt " + cls).strip()
    return f'<div class="{c}"{i}><p class="cn">{n}</p><p class="cw">networks</p></div>'


CREDIT_FIG = '<p class="credit">Figure 1, SL5 Standard (standard.sl5.org/security-architecture)</p>'


def s9():
    body = f'''<section id="s9" class="foot" data-transition="fade">
{fig_common()}
{counter(2)}
{CREDIT_FIG}
{notes("""
S9 · What the standard draws · 0:30
• The SL5 Standard draws two networks: the broader SL5 Network, air-gapped and spanning facilities and remote offices, and Weight Enclaves inside it.
""")}
</section>'''
    write("s9", body)


def s10():
    # (label html, left, top, width, height, rotate)
    marks = [
        ("Corporate<br>(internet)", 178, 752, 320, 128, -1.5),
        ("Management", 556, 464, 248, 80, 1),
        ("Physical<br>security", 1262, 150, 266, 140, -1),
        ("Building &amp;<br>cooling", 1262, 330, 266, 140, 1.2),
        ("Power<br>plant", 540, 752, 270, 128, 1),
        ("Transfer<br>zone", 540, 250, 236, 186, -1),
    ]
    # click 1: margin note on the paper, right of the figure (Nitzan: the 2-network design may work if very small, in one location)
    out = ['<p class="mkt fragment" data-fragment-index="1" style="position:absolute; left:1262px; top:540px; width:270px; font-size:36px; transform:rotate(-2deg)">Works if it’s small, in one place</p>']
    for k, (t, l, tp, w, h, r) in enumerate(marks, start=2):
        if k == 7:  # label at the bottom of the box, under the figure's arrows
            inner, jc = '<p class="mkt" style="font-size:28px">Transfer zone</p>', "; justify-content:flex-end; padding-bottom:4px"
        else:
            inner, jc = f'<p class="mkt">{t}</p>', ""
        out.append(f'<div class="mk fragment" data-fragment-index="{k}" style="left:{l}px; top:{tp}px; width:{w}px; height:{h}px; transform:rotate({r}deg){jc}">{inner}</div>')
        out.append(counter(1 + k, "fragment", k))
    body = f'''<section id="s10" class="foot" data-transition="fade">
{fig_common()}
{counter(2)}
{chr(10).join(out)}
{CREDIT_FIG}
{notes("""
S10 · The networks everybody misses · 1:15
(7 clicks: a margin note, then one red box per click; the counter goes up by one per box, from 2 to 8)
▶ (margin note) This architecture may work if it’s very small, in one location.
• Grow it, and the things that diagram doesn’t show need networks of their own: cameras, badge readers, rack cooling, power monitoring.
▶ Corporate (internet). In our environment, building systems lived on a separate corporate network that was itself air-gapped. At an AI lab, corporate IT is on the internet.
▶ Management.
▶ Physical security. Put physical security or HVAC on corporate IT and you recreate the Target breach, except the pivot leads to model weights instead of credit cards.
▶ Building & cooling.
▶ Power plant. Some AI campuses run their own power plants (xAI, Stargate Abilene), which is critical infrastructure.
▶ Transfer zones.
• Isolate them, and your two-network diagram quietly becomes eight.
""")}
</section>'''
    write("s10", body)


# ---------------------------------------------------------------- S14 did it arrive
def s14():
    def ends():
        return (f'<circle cx="40" cy="110" r="16" fill="{FG}"/>'
                f'<circle cx="472" cy="110" r="16" fill="none" stroke="{FG}" stroke-width="3"/>')
    c1 = ends() + line(66, 84, 444, 84) + chev_r(446, 84) + line(66, 136, 444, 136) + chev_r(446, 136)
    c2 = ends() + line(66, 110, 444, 110) + chev_r(446, 110)
    for k in range(7):
        x = 100 + k * 46
        c2 += f'<rect x="{x}" y="99" width="22" height="22" fill="{AMB if k >= 5 else FG}"/>'
    c3 = ends() + line(66, 84, 444, 84) + chev_r(446, 84)
    back = line(444, 136, 68, 136, AMB) + chev_l(66, 136, stroke=AMB)
    col = lambda label, inner, extra="": (
        f'<div style="position:relative; width:512px; display:flex; flex-direction:column; align-items:center; gap:40px">'
        f'<p style="font-size:48px; font-weight:700; text-align:center">{label}</p>'
        f'<svg aria-label="{label}: a sender and a receiver" width="512" height="220" viewBox="0 0 512 220">{inner}</svg>{extra}</div>')
    back_svg = (f'<svg class="fragment" data-fragment-index="1" aria-label="An arrow back from the receiver" style="position:absolute; left:0px; top:98px" '
                f'width="512" height="220" viewBox="0 0 512 220">{back}</svg>')
    body = f'''<section id="s14" data-transition="fade" style="display:flex; flex-direction:column">
<p class="h">Did it arrive?</p>
<div style="display:flex; gap:64px; margin-top:auto; margin-bottom:auto">
{col("Send twice", c1)}
{col("Error-correct", c2)}
{col("Ask", c3, back_svg)}
</div>
{notes("""
S14 · How do you know it arrived? · 0:45
• A pure one-way link gives the sender no confirmation.
• To know a transfer actually arrived, you need retries, error correction, or an acknowledgment.
▶ (arrow back under Ask) An acknowledgment requires a path back.
• On our Owl link, we ran a low-bandwidth return channel just for acks. It was debated, accepted as a managed risk, and monitored.
""")}
</section>'''
    write("s14", body)


# ---------------------------------------------------------------- S15 the way back
def s15():
    L, T = 128, 560
    base = rect(262, 40, 396, 160) + rect(1006, 40, 396, 160) + diode_link(660, 1004, 120)
    redp = (f'<path d="M1204 202 C1204 330 460 330 460 214" fill="none" stroke="{RED}" stroke-width="5" stroke-dasharray="18 14" stroke-linecap="round"/>'
            + chev_u(460, 206, 18, RED, 5))
    body = f'''<section id="s15" data-transition="fade">
<p style="font-size:64px; font-weight:700; line-height:1.15; letter-spacing:-1px; width:1500px">“We moved information in all kinds of improper ways.”</p>
<p class="lab mut" style="margin-top:28px">A former team member</p>
{svg(1664, 340, base, L, T, "fragment", "Network A sends one way to Network B", "", 1)}
<p class="nl fragment" data-fragment-index="1" style="left:390px; top:658px; width:396px">Network A</p>
<p class="nl fragment" data-fragment-index="1" style="left:1134px; top:658px; width:396px">Network B</p>
<svg class="fragment later" data-fragment-index="1" aria-label="A red dashed line: an improvised way back from Network B to Network A" style="position:absolute; left:{L}px; top:{T}px" width="1664" height="340" viewBox="0 0 1664 340">{redp}</svg>
{notes("""
S15 · The way back · 0:45
• (quote on screen, from a former team member, translated)
▶ (two networks; a red dashed line appears between them) When operators have no approved return path to troubleshoot or confirm transfers, they build cross-connections between networks to get the job done.
MUST SAY: "When the design gives no way back, people build one."
""")}
</section>'''
    write("s15", body)


# ---------------------------------------------------------------- S17 agent requests
REQS = [
    ("14:02:01", "agent-07", "pip install einops==0.8.1"),
    ("14:02:03", "agent-12", "pip install safetensors==0.4.5"),
    ("14:02:04", "agent-03", "npm install zod@3.23.8"),
    ("14:02:07", "agent-12", "pip install flash-attn==2.6.3"),
    ("14:02:08", "agent-21", "cargo add rayon@1.10.0"),
    ("14:02:11", "agent-07", "pip install sentencepiece==0.2.0"),
    ("14:02:12", "agent-03", "pip install triton==3.1.0"),
    ("14:02:15", "agent-18", "npm install undici@6.19.8"),
    ("14:02:16", "agent-12", "pip install datasets==3.0.1"),
    ("14:02:19", "agent-07", "pip install hypothesis==6.112.1"),
    ("14:02:21", "agent-21", "pip install jaxtyping==0.2.34"),
    ("14:02:22", "agent-03", "go get golang.org/x/sync@v0.8.0"),
    ("14:02:25", "agent-18", "pip install xformers==0.0.28"),
    ("14:02:27", "agent-12", "pip install numba==0.60.0"),
    ("14:02:28", "agent-07", "npm install ws@8.18.0"),
    ("14:02:31", "agent-21", "pip install peft==0.13.2"),
    ("14:02:32", "agent-03", "pip install scipy==1.14.1"),
    ("14:02:35", "agent-18", "pip install msgspec==0.18.6"),
    ("14:02:36", "agent-12", "cargo add tokio@1.40.0"),
    ("14:02:39", "agent-07", "pip install pyarrow==17.0.0"),
    ("14:02:41", "agent-21", "pip install orjson==3.10.7"),
    ("14:02:42", "agent-03", "pip install accelerate==1.0.1"),
    ("14:02:45", "agent-18", "npm install esbuild@0.24.0"),
    ("14:02:47", "agent-12", "pip install tiktoken==0.8.0"),
]


def s17():
    nb = "&#160;"
    lines = []
    for i, (t, a, cmd) in enumerate(REQS):
        pad = nb * (38 - len(cmd))
        lines.append(f'<p class="ln" style="--i:{i}"><span style="color:#8a9099">{t}</span>{nb*2}<span style="color:#a9aeb6">{a}</span>{nb*2}{html.escape(cmd)}{pad}<span style="color:#ffb020">waiting for review</span></p>')
    body = f'''<section id="s17" class="ink" data-transition="fade">
<div class="term">
<div class="tbar"><p class="mono" style="font-size:28px; color:#a9aeb6">Package requests from AI agents</p><div style="display:flex; gap:20px; align-items:baseline"><p class="mono" style="font-size:28px; color:#a9aeb6">waiting for a human</p><p class="mono amb n rq" style="font-size:44px; font-weight:700; font-variant-numeric:tabular-nums">24</p></div></div>
<div class="twin"><div class="feed">
{chr(10).join(lines)}
</div></div>
</div>
{notes("""
S17 · The researcher is the model · 1:00
(new requests keep arriving every couple of seconds while the slide is up)
• RAND’s secure inference design assumes frozen software. An RSI lab is the opposite: AI agents writing and running new code continuously.
• The entity requesting external packages is now the model, at machine speed.
• A human cannot review every dependency, and a queue in the transfer zone stalls the research itself.
• At that point, the agent is an insider too: count both humans and AI.
""")}
</section>'''
    write("s17", body)


# ---------------------------------------------------------------- S19 in practice
def s19():
    L, T = 128, 230
    # node list (svg coords): row1 y0..110: corp 0..300, phys 340..640, bldg 680..980, power 1020..1320, ops 1364..1664
    # row2 y200..360: A 0..360, TZ 652..1012, B 1304..1664 ; row3 y420..500 mgmt under each ; desk top 560 at x832
    core = (rect(2, 200, 356, 160) + rect(654, 200, 356, 160) + rect(1306, 200, 356, 160)
            + diode_link(360, 652, 280) + diode_link(1012, 1304, 280))
    mg = "".join(rect(cx - 140, 420, 280, 80, MUT) + line(cx, 362, cx, 418, MUT) for cx in (180, 832, 1484))
    row1 = (rect(2, 2, 296, 108, FG, 3, "12 10") + "".join(rect(x + 2, 2, 296, 108, MUT) for x in (340, 680, 1020))
            + rect(1366, 2, 296, 108, AMB) + diode_up(1600, 198, 112))
    dsk = desk(832, 540) + "".join(line(832, 540, x, 502, AMB) for x in (180, 832, 1484))
    red = (f'<path d="M1400 198 L1400 155 L260 155 L260 206" fill="none" stroke="{RED}" stroke-width="5" stroke-dasharray="18 14" stroke-linecap="round" stroke-linejoin="round"/>'
           + f'<path d="M244 186 L260 204 L276 186" fill="none" stroke="{RED}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>')
    d = lambda s: f"; --d:{s}s"
    lab = lambda t, x, y, w, cls="", s=0.0, col="": nl(t, L + x, T + y, w, (cls + " in").strip(), d(s) + (f"; color:{col}" if col else ""))
    body = f'''<section id="s19" data-transition="fade">
<p class="h">In practice</p>
{svg(1664, 710, core, L, T, "in", "Network A, a transfer zone and Network B joined by one-way links", "; --d:0s")}
{lab("Network A", 0, 255, 360)}{lab("Transfer zone", 652, 255, 360)}{lab("Network B", 1304, 255, 360)}
{svg(1664, 710, mg, L, T, "in", "A management network under each of them", "; --d:.5s")}
{lab("Management", 40, 442, 280, "small mut", .5)}{lab("Management", 692, 442, 280, "small mut", .5)}{lab("Management", 1344, 442, 280, "small mut", .5)}
{svg(1664, 710, row1, L, T, "in", "Corporate network on the internet, physical security, building and cooling, power plant, and an ops center fed one way from Network B", "; --d:1s")}
{lab("Corporate<br>(internet)", 0, 21, 300, "small", 1)}{lab("Physical<br>security", 340, 21, 300, "small", 1)}{lab("Building &amp;<br>cooling", 680, 21, 300, "small", 1)}{lab("Power plant", 1020, 38, 300, "small", 1)}{lab("Ops center", 1364, 38, 300, "small", 1, "#ffb020")}
{svg(1664, 710, dsk, L, T, "in", "One admin desk wired to every management network", "; --d:1.5s")}
{svg(1664, 710, red, L, T, "in", "A red dashed improvised return path from Network B back to Network A", "; --d:2s")}
{notes("""
S19 · Close · 0:45
(the S1 drawing again, with everything this talk added: transfer zone, management networks, building systems, ops center, the desk, the way back)
• Air-gapped networks are expensive to build and painful to operate, and that investment is wasted if daily operational friction forces engineers to route around the controls.
• Design the management networks, the return paths, and the on-site staffing before day one, or your team will improvise them in production.
→ next slide: final words, thank you.
""")}
</section>'''
    write("s19", body)


for f in (s3, s5, s6, s9, s10, s14, s15, s17, s19):
    f()
print("ok")
