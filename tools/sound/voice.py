"""Records the announcer's lines and writes them to sound/voice as MP3.

The voice is Kokoro (Apache 2.0). Get kokoro-v1.0.onnx and voices-v1.0.bin from
https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0

    pip install kokoro-onnx numpy scipy soundfile   # and ffmpeg on the PATH
    python tools/sound/voice.py path/to/models
"""
import sys
from pathlib import Path

import numpy as np
from kokoro_onnx import Kokoro
from scipy.signal import resample_poly

from music import RATE, highpass, lowpass, save_mp3

OUT = Path(__file__).resolve().parents[2] / 'sound' / 'voice'
NUMBERS = 'One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve'.split()
LINES = {
    'feast': 'Attention, tributes. In thirty seconds there will be a feast, at the Cornucopia. Something each of you needs.',
    'fallen': 'The fallen.',
    'victor': 'The Games are over. We have a victor.',
    **{f'count-{n}': f'{NUMBERS[n - 1]}.' for n in range(1, 6)},
    **{f'district-{n}': f'District {NUMBERS[n - 1]}.' for n in range(1, 13)},
}
TAIL = 1.5  # seconds of echo after the last word. js/recordings.js starts the next line over it


def loudspeaker(x):
    """A stadium's worth of loudspeakers: a narrow voice, and echoes from the far side."""
    x = np.concatenate([x, np.zeros(int(TAIL * RATE))])
    x = lowpass(highpass(x, 170), 5200)
    x = np.tanh(x / np.abs(x).max() * 1.6)
    far, out = lowpass(x, 2600), np.stack([x, x], 1)
    for i, (delay, gain) in enumerate(((.17, .3), (.36, .19), (.58, .1))):
        n = int(delay * RATE)
        out[n:, i % 2] += far[:-n] * gain * 1.4
        out[n:, 1 - i % 2] += far[:-n] * gain * .7
    out *= .85 / np.abs(out).max()
    fade = int(.4 * RATE)
    out[-fade:] *= np.linspace(1, 0, fade)[:, None]
    return out


def spoken(x):
    """Without the silence around the words."""
    loud = np.flatnonzero(np.abs(x) > .02 * np.abs(x).max())
    return x[max(0, loud[0] - 400):loud[-1] + 800]


if __name__ == '__main__':
    models = Path(sys.argv[1])
    kokoro = Kokoro(str(models / 'kokoro-v1.0.onnx'), str(models / 'voices-v1.0.bin'))
    for name, words in LINES.items():
        x, rate = kokoro.create(words, voice='bm_george', speed=.86, lang='en-gb')
        save_mp3(loudspeaker(resample_poly(spoken(x), RATE, rate)), OUT / f'{name}.mp3', 64)
