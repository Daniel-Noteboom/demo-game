"""Builds the sound of the Training Centre and writes it to sound/music/hall.mp3, a loop that plays there in place of music: many of Kokoro's
voices talking over each other, and weapons and falls across a big room, from the effects in sound/effects. Get the models as
tools/sound/voice.py says.

    python tools/sound/hall.py path/to/models

It prints the line for MUSIC in js/config.js.
"""
import sys
from pathlib import Path

import numpy as np
from kokoro_onnx import Kokoro
from scipy.signal import resample_poly

from crowd import VOICES
from recordings import RATE, load, loudness, lowpass, mp3

SOUND = Path(__file__).resolve().parents[2] / 'sound'
SECONDS, LEAD, LOUD = 32, .5, -30
rng = np.random.default_rng(23)
TALK = ('No, hold it lower, like this.', 'Have you seen the one from District Two?', 'I have never climbed anything in my life.', 'Again. And keep your elbow in.',
        'They are watching us from up there.', 'Which of these can you eat?', 'My brother showed me how.', 'Do not look at them. Just keep going.')
# what is heard across the room: the effect, how many takes its file holds, how long each is, how often it comes and how loud
BLOWS = (('block', 4, .7, 14, .1), ('parry', 4, 1.1, 5, .05), ('stuck', 4, .6, 9, .09), ('thud', 4, .6, 8, .12))


def main(models):
    kokoro = Kokoro(str(models / 'kokoro-v1.0.onnx'), str(models / 'voices-v1.0.bin'))
    n = SECONDS * RATE
    room = np.zeros((n, 2))

    def put(x, gain, dull):
        """Somewhere in the hall, at any moment: what runs past the end goes on at the beginning."""
        side, x = rng.uniform(.1, .9) * np.pi / 2, lowpass(x, dull) * gain
        np.add.at(room, (rng.integers(n) + np.arange(len(x))) % n, np.stack([x * np.cos(side), x * np.sin(side)], 1))

    for i, voice in enumerate(VOICES):
        for words in (TALK[i % len(TALK)], TALK[(i * 3 + 1) % len(TALK)]):
            x, rate = kokoro.create(words, voice=voice, speed=rng.uniform(.9, 1.1), lang='en-us')
            x = resample_poly(x / np.abs(x).max(), RATE, rate)
            for _ in range(3):
                put(x, rng.uniform(.03, .1), rng.uniform(700, 1800))
    for name, takes, seconds, times, gain in BLOWS:
        x = load(SOUND / 'effects' / f'{name}.mp3')
        for _ in range(times):
            at = int(rng.integers(takes) * seconds * RATE)
            put(x[at:at + int(seconds * RATE)], gain * rng.uniform(.4, 1), rng.uniform(1500, 4000))

    tail = int(1.8 * RATE)
    echo = lowpass(rng.normal(size=(tail, 2)), 2500) * np.exp(-3.5 * np.arange(tail) / RATE)[:, None]
    echo /= np.sqrt((echo ** 2).sum(0))
    x = room + .8 * np.fft.irfft(np.fft.rfft(room, axis=0) * np.fft.rfft(echo, n, axis=0), n, axis=0)  # round and round, as the loop goes
    x = .8 * x / np.abs(x).max()
    lead = int(LEAD * RATE)
    mp3(np.concatenate([x[-lead:], x, x[:lead]]), SOUND / 'music' / 'hall.mp3', 96)
    print(f'  hall: {{ seconds: {SECONDS}, level: {10 ** ((LOUD - loudness(x)) / 20):.2f}, fade: 1.5 }},', flush=True)


if __name__ == '__main__':
    main(Path(sys.argv[1]))
