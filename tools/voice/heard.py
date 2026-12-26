"""heard.py FOLDER [section …]: what the recogniser (asr.py) understands of the test song's sections (examples.py), five to ten
seconds at a time, with its log probability per token; and how loud they are. Run it where dl/whisper/ lies (fetch.sh)."""
import os, sys, numpy as np
from asr import readwav, transcribe
SECONDS = {'voices': 5, 'legato': 7.5, 'speech': 5, 'rap': 5, 'moods': 5, 'words': 5, 'song': 10, 'vocoder': 5}
if __name__ == '__main__':
    d, *want = sys.argv[1:]
    for n in want or [n for n in SECONDS if os.path.exists(f'{d}/{n}.wav')]:
        x, sr = readwav(f'{d}/{n}.wav'); L = SECONDS[n]; print(n, 'rms', round(20 * np.log10(np.sqrt((x ** 2).mean())), 1), 'peak', round(20 * np.log10(np.abs(x).max()), 1), 'dB')
        for i in range(max(1, int(len(x) / sr // L))): t, p = transcribe(x[int(i * L * sr):int((i + 1) * L * sr)], sr); print('   ', round(float(p), 2), t)
