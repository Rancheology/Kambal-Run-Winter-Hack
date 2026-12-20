"""Transcribe the voice-over locally with word timings -> out/vo-words.json."""
import json, subprocess, sys
import numpy as np
from faster_whisper import WhisperModel

VO = r"C:\Users\A0SKZ\Downloads\WhatsApp Audio 2026-12-20 at 4.50.51 AM.mp4"
model = WhisperModel(sys.argv[1] if len(sys.argv) > 1 else "small.en", device="cpu", compute_type="int8")
# ffmpeg decode: the bundled PyAV open() call fails here
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", VO, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], capture_output=True, check=True).stdout
segs, _ = model.transcribe(
    np.frombuffer(raw, np.float32), word_timestamps=True, vad_filter=False, language="en", condition_on_previous_text=False,
    initial_prompt="Kambal Run, Amazon Nova, Bedrock, DynamoDB, Step Functions, Amplify, API Gateway, Lambda, SNS, Hinglish.",
)
words = [{"w": w.word.strip(), "s": round(w.start, 3), "e": round(w.end, 3)} for s in segs for w in s.words]
json.dump(words, open(sys.argv[2] if len(sys.argv) > 2 else "out/vo-words.json", "w"), indent=0)
print(len(words), "words")
print(" ".join(w["w"] for w in words))
