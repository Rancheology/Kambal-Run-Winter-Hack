"""Phase 1: split vo-words.json into lines, place each line on the video timeline, write the plan table
and a draft preview wav. Usage: .venv/Scripts/python sync/sync_vo.py [words.json]"""
import json, subprocess, sys, wave
import numpy as np

VO = r"C:\Users\A0SKZ\Downloads\WhatsApp Audio 2026-12-20 at 4.50.51 AM.mp4"
W = json.load(open(sys.argv[1] if len(sys.argv) > 1 else "out/vo-words.json"))
SR, TOTAL, PAD, FADE, TAIL_PAD = 48000, 165.0, 0.08, 0.030, 0.15
f = lambda fr: fr / 30  # frame -> seconds

# on-screen text: name -> (readable frame, start-to-disappear frame), from src/*.tsx (see vo-sync-plan.md)
T = {
 "Intro 'Shelters ask for blankets in group chats.'": (218, 288),
 "Chat 'Simulated chat' tag + messages": (318, 828),
 "Problem caption 'Some shelters get three times the blankets. Some get none.'": (598, 805),
 "Title 'Kambal Run'": (864, 1008),
 "Beat1 caption 'A caretaker's message, read by Amazon Nova.'": (1034, 1467),
 "Beat1 caption 'Check it, correct it, approve it.'": (1490, 1935),
 "Beat2 caption 'No double claims.' (+ label 'Amazon DynamoDB, conditional write')": (1964, 2835),
 "Beat3 caption 'A claim holds the blankets, for now.'": (2864, 3015),
 "Beat3 caption '2 minutes later, the blankets reopen by themselves.'": (3038, 3195),
 "Console 1 caption 'Every claim runs its own Step Functions workflow.'": (3218, 3435),
 "Beat4 caption 'Tonight, updating live.'": (3458, 3615),
 "Beat4 caption 'And what is still uncovered.'": (3638, 3795),
 "Console 2 caption 'Needs and shelters in one DynamoDB table.'": (3818, 4035),
 "Arch caption 'One request, seven AWS services.' (nodes light 4090-4365)": (4078, 4615),
 "End card 'Built on AWS' (+ URLs)": (4674, 4938),
}
K = list(T)
# line id -> (matched text index, new start in s). Hand-placed: start 0.2-0.4 s after readable, >= 0.3 s between lines.
P = {
 1: (0, 6.8), 2: (1, 11.8), 3: (2, 20.15), 4: (2, 23.3), 5: (3, 29.1),
 6: (4, 34.8), 7: (4, 39.6), 8: (5, 47.4),
 9: (6, 65.8), 10: (6, 69.0), 11: (6, 70.3), 12: (6, 75.5), 13: (6, 78.8),
 14: (7, 95.8), "15a": (8, 101.6), "15b": (8, 103.05),
 16: (9, 107.5), 17: (9, 110.6),
 18: (10, 115.5), 19: (11, 121.5), 20: (12, 127.5), 21: (12, 130.9),
 22: (13, 136.2), 23: (13, 139.4), 24: (13, 142.6), 25: (13, 145.85), 26: (13, 149.5), 27: (13, 151.75),
 28: (14, 156.1),
}

# lines = sentences (words ending in '.'), plus one clause split at the pause after "delivers,"
lines, cur = [], []
for w in W:
    cur.append(w)
    if w["w"].endswith(".") or w["w"] == "delivers,":
        lines.append(cur); cur = []
assert not cur
ids = [str(i) for i in range(1, 16)]
ids = list(range(1, 15)) + ["15a", "15b"] + list(range(16, 29))
assert len(lines) == len(ids) == len(P), (len(lines), len(ids), len(P))

# lines that break the window rule, with the fix applied
X = {
 1: "FIX a+b: starts at text fade-in (6.8 s); window is 2.3 s for a 4.5 s line, so it runs ~1.7 s into the chat scene, which shows the group chat it names",
 8: "FINAL: moved from 49.9 to 47.4 s so 'corrects' (source 42.50) lands at 49.36 s, 0.26 s after the deadline zoom (49.1 s); starts over the end of caption 1, ends in caption 2",
}
rows, plan = [], []
for lid, ws in zip(ids, lines):
    a, b = ws[0]["s"], ws[-1]["e"]
    k, ns = P[lid]
    vis0, vis1 = f(T[K[k]][0]), f(T[K[k]][1])
    ne = ns + (b - a)
    ok = ns >= vis0 + 0.2 and ne <= vis1
    note = X.get(lid) or "fits" if ok else X.get(lid) or f"CHECK (starts {ns - vis0:+.2f}s after readable, ends {vis1 - ne:+.2f}s before fade-out)"
    rows.append(f"| {lid} | {' '.join(x['w'] for x in ws)} | {a:.2f}-{b:.2f} | {b - a:.2f} | {K[k]} | {vis0:.2f}-{vis1:.2f} | {ns:.2f}-{ne:.2f} | {note} |")
    plan.append((lid, a, b, ns, ne))
for (l1, *_, e1), (l2, _a, _b, s2, _e) in zip(plan, plan[1:]):
    assert s2 - e1 >= 0.3, f"lines {l1}/{l2} too close: {s2 - e1:.2f}s"
assert plan[-1][4] <= TOTAL
HEAD = "# Voice-over sync plan (phase 1, nothing exported)\n\nTimes in seconds on the 165.0 s video timeline. 'Text visible' = readable (fade-in about half way) to start of fade-out. Source = voice-over file time.\n\n| # | Spoken text | Source start-end | Length (s) | Matched on-screen text | Text visible from-to | New start-end | Fits / fix applied |\n|---|---|---|---|---|---|---|---|\n"
TAIL = """
## Unmatched
- Spoken lines with no on-screen text: none (every line maps to a caption, card or scene text).
- On-screen text with no spoken line (stays silent): Intro 'A winter night.' (1.6-5.0 s), Title tagline 'Every blanket has exactly one person bringing it.' (30.3-33.6 s), End-card URLs and 'Shelters in this demo are simulated.'.

## Lines that needed a fix or a flag
- 1: window is 2.3 s, line is 4.5 s. Started at the fade-in and let run ~1.7 s into the chat scene (fixes a+b). No tempo change.
- 8: FINAL start 47.4 s (was 49.9): 'corrects' lands at 49.36 s, 0.26 s after the deadline zoom (49.1 s). Line 7 unchanged (ends 44.20 s, gap 3.2 s).
- 22-27 (architecture): fit the caption window; the node highlights in Arch.tsx were re-timed to the placed words (each node lights 0.2 s before its name).
- 3, 21, 17, 27: fit with under 0.25 s to spare (Whisper word ends can be a little late, so the real margin is larger).
- No tempo-up (atempo) was needed anywhere.
- Gaps between lines are 0.3-1.5 s, shorter than the source's 0.5-1.2 s in places. Spoken order is unchanged.
"""
open("out/vo-sync-plan.md", "w").write(HEAD + "\n".join(rows) + "\n" + TAIL)
print("\n".join(rows))

# preview: cut at word boundaries (pad clamped to half the gap to the neighbouring word), 10 ms fades
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", VO, "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
src = np.frombuffer(raw, np.float32).reshape(-1, 2)
mono = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", VO, "-ac", "1", "-ar", str(SR), "-af", "highpass=f=80", "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32)
env = 20 * np.log10(np.sqrt((mono[:len(mono) // 480 * 480].reshape(-1, 480) ** 2).mean(1)) + 1e-9)  # 10 ms RMS in dB
FLOOR = np.median(env[:800])  # first 8 s: room noise before the first word
def true_end(e, nxt):
    # first moment after e-0.05 where 3 windows (30 ms) in a row sit within 8 dB of room noise; capped at e+0.6 and the next word
    cap = int(min(e + 0.6, nxt - 0.05) * 100)
    for k in range(int((e - 0.05) * 100), cap):
        if (env[k:k + 3] < FLOOR + 8).all(): return k / 100
    return cap / 100
EXT = []
out = np.zeros((int(TOTAL * SR), 2), np.float32)
for q, (lid, a, b, ns, ne) in enumerate(plan):
    i = next(n for n, w in enumerate(W) if w["s"] == a); j = next(n for n, w in enumerate(W) if w["e"] == b and n >= i)
    pb = min(PAD, (a - W[i - 1]["e"]) / 2) if i else PAD
    pa = min(PAD, (W[j + 1]["s"] - b) / 2) if j + 1 < len(W) else PAD
    nxt = W[j + 1]["s"] if j + 1 < len(W) else a + 1e9
    te = true_end(b, nxt)  # energy-based end of the last consonant, not Whisper's word end
    room = plan[q + 1][3] - 0.08 - 0.03 - ne if q + 1 < len(plan) else 9  # do not run into the next placed line
    new = min(te + TAIL_PAD, nxt - 0.03, b + 0.6 + TAIL_PAD, b + room) - b
    if new > pa + 0.01: pa = new; EXT.append((lid, b, te, b + pa))
    seg = src[int((a - pb) * SR):int((b + pa) * SR)].copy()
    n = int(0.010 * SR); seg[:n] *= np.linspace(0, 1, n, dtype=np.float32)[:, None]
    n = int((0.060 if lid == 28 else FADE) * SR); seg[-n:] *= np.linspace(1, 0, n, dtype=np.float32)[:, None]
    o = int((ns - pb) * SR); assert not out[o:o + len(seg)].any(), f"line {lid} cut overlaps another"
    out[o:o + len(seg)] += seg
with wave.open("out/vo-sync-preview.wav", "wb") as wf:
    wf.setnchannels(2); wf.setsampwidth(2); wf.setframerate(SR)
    wf.writeframes((np.clip(out, -1, 1) * 32767).astype("<i2").tobytes())
print("wrote out/vo-sync-preview.wav")
print("floor dB", round(float(FLOOR), 1))
for lid, b, te, ce in EXT: print(f"line {lid}: whisper end {b:.2f} -> energy end {te:.2f} -> cut end {ce:.2f} (source s)")
