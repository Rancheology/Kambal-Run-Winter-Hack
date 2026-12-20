"""Phase 2: voice cleanup + music bed with sidechain ducking + two-pass loudnorm + mux.
Run after sync/sync_vo.py and the silent render. Usage: .venv/Scripts/python sync/final_mix.py [duck_db_target]"""
import json, re, subprocess, sys, tempfile, os
MUSIC = r"C:\Users\A0SKZ\Downloads\Paper_Thin_Morning.mp3"
T = tempfile.gettempdir()
MIX_UNDER = float(sys.argv[1]) if len(sys.argv) > 1 else 14.0  # music LUFS below voice LUFS before ducking

def ff(*a):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-y", *a], capture_output=True, text=True)
    assert r.returncode == 0, r.stderr[-1500:]
    return r.stderr

def lufs(path, af=""):
    e = ff("-i", path, "-af", (af + "," if af else "") + "loudnorm=print_format=json", "-f", "null", "-")
    return json.loads(re.search(r"\{[^{}]*\}", e[e.rindex("[Parsed_loudnorm"):], re.S).group())

# voice: 80 Hz high-pass + gentle compression only
ff("-i", "out/vo-sync-preview.wav", "-af", "highpass=f=80,acompressor=threshold=0.032:ratio=3:attack=10:release=200:makeup=3,apad=whole_dur=165,atrim=0:165",
   "-ar", "48000", "-ac", "2", "out/kambal-run-final-voice.wav")
v = float(lufs("out/kambal-run-final-voice.wav")["input_i"])
MF = "aresample=48000,atrim=0:165,afade=t=in:d=1.5,afade=t=out:st=161:d=4"
m = float(lufs(MUSIC, MF)["input_i"])
gain = v - MIX_UNDER - m
print(f"voice {v:.1f} LUFS, music {m:.1f} LUFS, music gain {gain:.1f} dB")
g = f"[1:a]{MF},volume={gain}dB[m];[0:a]asplit[v][k];[m][k]sidechaincompress=threshold=0.02:ratio=2:attack=20:release=500:makeup=1[d];[v][d]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.35:level=0:attack=5:release=60[mix]"
pre = os.path.join(T, "kr-premix.wav")
ff("-i", "out/kambal-run-final-voice.wav", "-i", MUSIC, "-filter_complex", g, "-map", "[mix]", "-ar", "48000", "-c:a", "pcm_f32le", pre)
LN = "I=-14:TP=-1.5:LRA=11"
s = lufs(pre, "")  # pass 1 measures the pre-master
ff("-i", pre, "-af", f"loudnorm={LN}:measured_I={s['input_i']}:measured_TP={s['input_tp']}:measured_LRA={s['input_lra']}:measured_thresh={s['input_thresh']}:offset={s['target_offset']}:linear=true,aresample=48000,atrim=0:165",
   "-ar", "48000", "-c:a", "pcm_s16le", "out/kambal-run-final-audio.wav")
ff("-i", "out/kambal-run-final-silent.mp4", "-i", "out/kambal-run-final-audio.wav", "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "out/kambal-run-final.mp4")
print("final", json.dumps({k: v for k, v in lufs("out/kambal-run-final-audio.wav").items() if k in ("input_i", "input_tp", "input_lra")}))
