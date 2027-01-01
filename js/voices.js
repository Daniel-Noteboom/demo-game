// What tributes say to you, heard from where they stand. Each has a voice of their own, recorded by tools/sound/voice.py. You read the same
// words in the log or above them. It changes nothing in the Games. Mixed into GameScene.
const VoiceMixin = {
  // said is a line from SAID in tools/sound/voice.py.
  speak(t, ...said) {
    const who = t.info.name.toLowerCase();
    this.soundAt(t, (loud, pan) => TributeVoices.sayFrom({ loud, pan }, ...said.map((line) => `${who}/${line}`)), CFG.EARSHOT_VOICE);
  },
  // Who t has seen and where: the words, and what to speak().
  sighting(hunter) {
    const who = hunter.info.pack && this.packOf(hunter) ? 'Careers' : hunter.info.name, way = this.bearing(hunter);
    return { words: `${who}, to the ${way}`, said: [who.toLowerCase(), way] };
  },
};
