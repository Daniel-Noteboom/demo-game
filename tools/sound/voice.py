"""Records the announcer's lines, and what tributes say to you, and writes them to sound/voice as MP3.

The voices are Kokoro's (Apache 2.0). Get kokoro-v1.0.onnx and voices-v1.0.bin from
https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0

    pip install kokoro-onnx numpy scipy soundfile   # and ffmpeg on the PATH
    python tools/sound/voice.py path/to/models [announcer | tribute ...]
"""
import sys
from pathlib import Path

import numpy as np
from kokoro_onnx import Kokoro
from scipy.signal import resample_poly

from recordings import RATE, highpass, loudness, lowpass, mp3

OUT = Path(__file__).resolve().parents[2] / 'sound' / 'voice'
NUMBERS = 'One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve'.split()
LINES = {
    'feast': 'Attention, tributes. In thirty seconds there will be a feast, at the Cornucopia. Something each of you needs.',
    'fallen': 'The fallen.',
    'victor': 'The Games are over. We have a victor.',
    **{f'count-{n}': f'{NUMBERS[n - 1]}.' for n in range(1, 6)},
    **{f'district-{n}': f'District {NUMBERS[n - 1]}.' for n in range(1, 13)},
}

# Each tribute who might speak to you, which is everyone but the Careers, has a voice of their own.
TRIBUTES = {
    'sable': 'af_nova', 'thorne': 'am_onyx', 'bram': 'am_fenrir', 'hollis': 'am_michael', 'linnet': 'af_heart', 'tobin': 'am_echo', 'mira': 'af_bella', 'orin': 'am_puck', 'ash': 'bf_lily', 'cade': 'am_eric',
    'wren': 'af_sky', 'odell': 'bm_lewis', 'lio': 'am_liam', 'nell': 'bf_emma', 'juno': 'af_kore', 'kit': 'bm_fable', 'tamsin': 'af_aoede', 'pia': 'bf_isabella',
}
PARTNERS = 'linnet', 'tobin'  # only one of them is in any Games, depending on who you play as
NAMES = [*TRIBUTES, 'rowan', 'brynn', 'cole', 'dax', 'vera', 'marlo']
SAID = {  # js/voices.js puts a name and a bearing together
    'why': 'Why would you do that?', 'even': "Now we're even.", 'weapon': 'Come back with a weapon.', 'found': "I hoped I'd find you.",
    'careers': 'Careers!', **{name: f'{name.capitalize()}!' for name in NAMES},
    **{way: f'To the {way}!' for way in ('north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west')},
}
LOUD = -18  # dB, see loudness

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


def nearby(x):
    """Someone close by in the open: no echo, and every line as loud as the next."""
    x = highpass(spoken(x), 120)
    fade = int(.05 * RATE)
    x[-fade:] *= np.linspace(1, 0, fade)  # or the breath at the end is heard as another sound
    x = np.tanh(1.5 * x / np.abs(x).max())
    return np.clip(x * 10 ** ((LOUD - loudness(x)) / 20), -.95, .95)


if __name__ == '__main__':
    models, wanted = Path(sys.argv[1]), sys.argv[2:] or ['announcer', *TRIBUTES]
    kokoro = Kokoro(str(models / 'kokoro-v1.0.onnx'), str(models / 'voices-v1.0.bin'))

    def speak(words, voice, speed):
        x, rate = kokoro.create(words, voice=voice, speed=speed, lang='en-gb' if voice[0] == 'b' else 'en-us')
        return resample_poly(x, RATE, rate)

    for who in wanted:
        if who == 'announcer':
            for name, words in LINES.items():
                mp3(loudspeaker(spoken(speak(words, 'bm_george', .86))), OUT / f'{name}.mp3', 64)
            continue
        for name, words in SAID.items():
            if name != who and (name != 'found' or who in PARTNERS) and not (name in PARTNERS and who in PARTNERS):
                mp3(nearby(speak(words, TRIBUTES[who], 1)), OUT / who / f'{name}.mp3', 48)
