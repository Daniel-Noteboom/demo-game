"""Builds the audience of the victor's interview and writes it to sound/effects as MP3: many of Kokoro's voices laughing, cheering and
gasping over each other, and clapping that is synthesised, in a big hall. Get the models as tools/sound/voice.py says.

    python tools/sound/crowd.py path/to/models

It prints the lines for EFFECTS in js/config.js.
"""
import sys
from pathlib import Path

import numpy as np
from kokoro_onnx import Kokoro
from scipy.signal import fftconvolve, resample_poly

from recordings import RATE, cut, faster, highpass, loudness, lowpass, mp3

OUT = Path(__file__).resolve().parents[2] / 'sound' / 'effects'
rng = np.random.default_rng(9)
VOICES = 'af_alloy af_aoede af_bella af_heart af_jessica af_kore af_nova af_river af_sarah af_sky am_echo am_eric am_fenrir am_liam am_michael am_onyx am_puck bf_emma bf_isabella bm_fable bm_lewis'.split()


def hall(x, wet):
    n = int(1.3 * RATE)
    echo = lowpass(rng.normal(size=(n, 2)), 3500) * np.exp(-5 * np.arange(n) / RATE)[:, None]
    return x + wet * fftconvolve(x, echo / np.sqrt((echo ** 2).sum(0)), axes=0)[:len(x)]


class House:
    def __init__(self, seconds): self.x = np.zeros((int(seconds * RATE), 2))

    def put(self, x, at, gain):
        """Somebody in the audience: the farther off, the duller."""
        i, side = int(at * RATE), rng.uniform(.1, .9)
        x = lowpass(x, rng.uniform(1800, 6000))[:len(self.x) - i]
        self.x[i:i + len(x)] += gain * np.stack([x * np.cos(side * np.pi / 2), x * np.sin(side * np.pi / 2)], 1)

    def claps(self, people, since, until, gain):
        """Everyone claps at a pace of their own, and tires."""
        for _ in range(people):
            at, pace, ring, near = since + rng.exponential(.25), rng.uniform(.17, .3), rng.uniform(900, 2600), rng.uniform(.3, 1)
            stops = until - rng.exponential((until - since) * .2)
            while at < stops:
                n = int(.03 * RATE)
                clap = rng.normal(size=n) * np.exp(-np.arange(n) / RATE * rng.uniform(150, 260))
                self.put(highpass(lowpass(clap, ring * 2), ring * .5), at, gain * near * rng.uniform(.7, 1))
                at += pace * rng.uniform(.9, 1.1)


def main(models):
    kokoro = Kokoro(str(models / 'kokoro-v1.0.onnx'), str(models / 'voices-v1.0.bin'))

    def choir(*cries):
        """Each cry from a good few voices."""
        made = []
        for i, voice in enumerate(VOICES):
            x, rate = kokoro.create(cries[i % len(cries)], voice=voice, speed=rng.uniform(.85, 1.15), lang='en-us')
            loud = np.flatnonzero(np.abs(x) > .03 * np.abs(x).max())
            made.append(resample_poly(x[loud[0]:loud[-1]] / np.abs(x).max(), RATE, rate))
        return made

    def shout(house, cries, people, since, spread, gain, pitch=(.85, 1.2)):
        for _ in range(people):
            house.put(faster(cries[rng.integers(len(cries))], rng.uniform(*pitch)), since + abs(rng.normal(0, spread)), gain * rng.uniform(.25, 1))

    def crowd_laugh(h):
        laughs = choir('Ha ha ha ha ha!', 'Hahahaha!', 'Hee hee hee hee!', 'Ah, ha ha ha!')
        shout(h, laughs, 70, .05, .45, .2)
        h.claps(25, .9, 2.8, .1)

    def crowd_cheer(h):
        shout(h, choir('Yeah!', 'Woo hoo!', 'Hooray!', 'Yes!', 'Bravo!'), 150, .02, 1.1, .16)
        h.claps(110, .1, 4.2, .16)

    def crowd_weep(h): shout(h, choir('Awwww.', 'Ohhh.', 'Aww.'), 60, .05, .22, .2, (.75, 1.05))

    def crowd_gasp(h):
        shout(h, choir('Oh!', 'Ooh!', 'Hah!'), 55, .02, .09, .2, (.9, 1.25))
        for _ in range(40):  # breath, drawn in
            n = int(rng.uniform(.25, .45) * RATE)
            h.put(highpass(rng.normal(size=n), 1400) * np.linspace(0, 1, n) ** 2, rng.uniform(0, .12), .035)
        shout(h, choir('What did they say?', 'Well, I never.', 'Did you hear that?', 'They can\'t say that.'), 26, .7, .5, .05)

    def crowd_applause(h):
        h.claps(150, 0, 6, .16)
        shout(h, choir('Bravo!', 'Woo!', 'Yes!'), 22, .5, 1.6, .07)

    for fill, seconds, loud in ((crowd_laugh, 3.4, -24), (crowd_cheer, 4.8, -22), (crowd_weep, 2.4, -26), (crowd_gasp, 3, -24), (crowd_applause, 6.6, -24)):
        house = House(seconds)
        fill(house)
        x = cut(hall(house.x, .5), seconds, seconds * .25)
        x = .8 * np.tanh(1.6 * x / np.abs(x).max()) / np.tanh(1.6)
        name = fill.__name__.replace('crowd_', 'crowd-')
        mp3(x, OUT / f'{name}.mp3', 96)
        print(f"  '{name}': {{ takes: 1, seconds: {seconds}, level: {10 ** ((loud - loudness(x)) / 20):.2f} }},", flush=True)


if __name__ == '__main__':
    main(Path(sys.argv[1]))
