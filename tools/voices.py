"""Record every line again. Needs kokoro-onnx, its model files and ffmpeg.

  LINES=tools/lines.json npm test        # writes the list of lines
  python3 tools/voices.py <folder with kokoro-v1.0.int8.onnx and voices-v1.0.bin>
"""
import json, pathlib, subprocess, sys
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
root = pathlib.Path(__file__).parent.parent; m = pathlib.Path(sys.argv[1]); k = Kokoro(str(m / 'kokoro-v1.0.int8.onnx'), str(m / 'voices-v1.0.bin'))
WHO = {'odile': ('bf_emma', .98), 'nell': ('af_nicole', 1.05), 'sen': ('bf_isabella', 1.02), 'teo': ('am_santa', .98), 'you': ('am_michael', 1), 'corrigan': ('bm_george', .92), 'voice': ('am_onyx', .95), 'resa': ('bf_alice', 1), 'resb': ('am_eric', .97), 'resc': ('af_sarah', 1.05), 'resd': ('bm_lewis', .95), 'guard0': ('am_fenrir', 1.15), 'guard1': ('am_adam', 1.12), 'guard2': ('am_puck', 1.15)}
old = root / 'voice/index.json'; index = json.load(open(old)) if old.exists() else {}
for who, lines in json.load(open(root / 'tools/lines.json')).items():
    if all(t in index.get(who, {}) for t in lines): continue      # nothing new for this speaker
    voice, speed = WHO[who]; parts, at, index[who] = [], 0, {}
    for t in dict.fromkeys(lines):
        s, r = k.create(t, voice=voice, speed=speed, lang='en-gb' if voice[0] == 'b' else 'en-us'); s = s / max(.01, abs(s).max()) * .85
        index[who][t] = [round(at, 3), round(len(s) / r, 3)]; parts += [s, np.zeros(int(r * .25), 'float32')]; at += len(parts[-2]) / r + int(r * .25) / r
    sf.write('/tmp/v.wav', np.concatenate(parts), r); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', '/tmp/v.wav', '-ac', '1', '-b:a', '48k', str(root / f'voice/{who}.mp3')], check=True); print(who, len(index[who]), 'lines', round(at), 's')
json.dump(index, open(root / 'voice/index.json', 'w'), indent=0)
