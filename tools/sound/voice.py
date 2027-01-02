"""Records the announcer's lines, what tributes say to you and the victor's interview, and writes them to sound/voice as MP3.

The voices are Kokoro's (Apache 2.0). Get kokoro-v1.0.onnx and voices-v1.0.bin from
https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0

    pip install kokoro-onnx numpy scipy soundfile   # and ffmpeg and node on the PATH
    python tools/sound/voice.py path/to/models [announcer | tribute ... | staff | interview]

For only the lines whose names start a certain way, add that: interview/score9
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from kokoro_onnx import Kokoro
from scipy.signal import fftconvolve, resample_poly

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
# What everyone may say in the Training Centre is in js/hall-talks.js, the Careers included, and its staff: the trainers and the Head Gamemaker.
CAREERS = {'rowan': 'am_adam', 'brynn': 'af_jessica', 'cole': 'bm_daniel', 'vera': 'bf_alice', 'dax': 'am_puck', 'marlo': 'am_liam'}
STAFF = {**dict.fromkeys(('well', 'fair', 'badly'), 'am_michael'), **dict.fromkeys(('up', 'ready'), 'af_river')}  # the rest is the Head Gamemaker
TALKS = Path(__file__).resolve().parents[2] / 'js' / 'hall-talks.js'
LOUD = -18  # dB, see loudness

# The victor's interview: what is said is in js/interview-script.js. Nobody in the arena has these voices, each a mix of two.
STUDIO = {'host': ('bm_fable', 'bm_daniel'), 'boy': ('am_fenrir', 'am_puck'), 'girl': ('af_sarah', 'af_bella')}
SCRIPT = Path(__file__).resolve().parents[2] / 'js' / 'interview-script.js'
STUDIO_RATE = 24000  # all that the voices have in them, and half the size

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


def studio(x):
    """On a stage, in front of a full house: close to the microphone, with a little of the hall."""
    hall = np.random.default_rng(3).normal(size=int(.7 * RATE)) * np.exp(-np.arange(int(.7 * RATE)) / RATE * 9)
    hall = lowpass(hall / np.sqrt((hall ** 2).sum()), 3000)
    x = np.concatenate([nearby(x), np.zeros(int(.25 * RATE))])
    x = x + .22 * fftconvolve(x, hall)[:len(x)]
    fade = int(.2 * RATE)
    x[-fade:] *= np.linspace(1, 0, fade)
    return np.clip(x, -.95, .95)


def hall_lines():
    """{ kind of speaker: { clip: words } }"""
    return json.loads(subprocess.run(['node', '-p', f'{TALKS.read_text()}; JSON.stringify(hallLines())'], capture_output=True, check=True, text=True).stdout)


def interview_lines():
    """{ who: { clip: words } }"""
    lines = json.loads(subprocess.run(['node', '-p', f'{SCRIPT.read_text()}; JSON.stringify(recordedLines())'], capture_output=True, check=True, text=True).stdout)
    names = {f'name-{name}': f'{name.capitalize()}.' for name in NAMES}
    return {'host': {**lines['host'], **names}, 'boy': lines['you'], 'girl': lines['you']}


if __name__ == '__main__':
    models, wanted = Path(sys.argv[1]), sys.argv[2:] or ['announcer', *TRIBUTES, *CAREERS, 'staff', 'interview']
    kokoro = Kokoro(str(models / 'kokoro-v1.0.onnx'), str(models / 'voices-v1.0.bin'))

    def speak(words, voice, speed):
        x, rate = kokoro.create(words, voice=voice, speed=speed, lang='en-gb' if voice[0] == 'b' else 'en-us')
        return resample_poly(x, RATE, rate)

    for who, _, only in (one.partition('/') for one in wanted):
        if who == 'announcer':
            for name, words in LINES.items():
                mp3(loudspeaker(spoken(speak(words, 'bm_george', .86))), OUT / f'{name}.mp3', 64)
            continue
        if who == 'interview':
            for speaker, lines in interview_lines().items():
                first, second = (kokoro.get_voice_style(voice) for voice in STUDIO[speaker])
                for name, words in lines.items():
                    if not name.startswith(only):
                        continue
                    x, rate = kokoro.create(words, voice=(first + second) / 2, speed=.95 if speaker == 'host' else 1, lang='en-gb' if speaker == 'host' else 'en-us')
                    mp3(studio(resample_poly(x, RATE, rate)), OUT / who / speaker / f'{name}.mp3', 32, STUDIO_RATE)
            continue
        hall = hall_lines()
        if who == 'staff':
            for name, words in hall['staff'].items():
                mp3(studio(speak(words, STAFF.get(name, 'bm_george'), 1)), OUT / who / f'{name}.mp3', 32, STUDIO_RATE)
            continue
        for name, words in hall['partner' if who in PARTNERS else 'career' if who in CAREERS else 'other'].items():
            if name.startswith(only):
                mp3(nearby(speak(words, {**TRIBUTES, **CAREERS}[who], 1)), OUT / who / f'{name}.mp3', 32, STUDIO_RATE)
        if who in CAREERS:
            continue
        for name, words in SAID.items():
            if name.startswith(only) and name != who and (name != 'found' or who in PARTNERS) and not (name in PARTNERS and who in PARTNERS):
                mp3(nearby(speak(words, TRIBUTES[who], 1)), OUT / who / f'{name}.mp3', 48)
