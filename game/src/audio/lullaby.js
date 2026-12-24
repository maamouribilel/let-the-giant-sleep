// Her lullaby, written for this game: sixteen bars in F, three beats to the bar. A music box plays it
// under the whole night, and Pim hums the same tune, in step with it, when you hold F.
const NOTES = { D3: 146.83, E3: 164.81, F3: 174.61, G3: 196, A3: 220, Bb3: 233.08, C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392, A4: 440, Bb4: 466.16, C5: 523.25, D5: 587.33, F2: 87.31, C3: 130.81, Bb2: 116.54, D2: 73.42, G2: 98, C2: 65.41 };

/** [note, beats] for each bar in turn. */
const TUNE = [
  [['A4', 2], ['C5', 1]], [['G4', 3]], [['F4', 2], ['A4', 1]], [['D4', 3]],
  [['E4', 1], ['G4', 1], ['Bb4', 1]], [['A4', 2], ['F4', 1]], [['G4', 2], ['E4', 1]], [['F4', 3]],
  [['C5', 2], ['D5', 1]], [['Bb4', 3]], [['A4', 2], ['C5', 1]], [['G4', 3]],
  [['F4', 1], ['G4', 1], ['A4', 1]], [['Bb4', 2], ['G4', 1]], [['A4', 1], ['G4', 1], ['E4', 1]], [['F4', 3]],
];
const CHORDS = [
  ['F2', 'C4', 'F3'], ['C3', 'E3', 'G3'], ['D3', 'A3', 'F3'], ['Bb2', 'F3', 'Bb3'], ['C3', 'G3', 'E3'], ['F2', 'A3', 'C4'], ['C3', 'G3', 'Bb3'], ['F2', 'C4', 'A3'],
  ['F2', 'A3', 'C4'], ['G2', 'D4', 'Bb3'], ['F2', 'C4', 'A3'], ['C3', 'E3', 'G3'], ['D3', 'F3', 'A3'], ['Bb2', 'F3', 'D4'], ['C3', 'G3', 'E3'], ['F2', 'C4', 'F3'],
];
const BEAT = 0.82;

/** One tooth of a music box: a bright strike and a long soft ring. */
function tooth(context, out, frequency, when, loudness) {
  for (const [ratio, level, ring] of [[1, 1, 2.4], [2.76, 0.22, 0.7], [5.4, 0.08, 0.25]]) {
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.frequency.value = frequency * ratio;
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(loudness * level, when + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + ring);
    osc.connect(gain).connect(out);
    osc.start(when);
    osc.stop(when + ring + 0.05);
  }
}

export function createLullaby(context, boxOut, humOut) {
  let bar = 0;
  let next = 0;
  let voice = null;

  const startVoice = () => {
    const osc = context.createOscillator();
    const soft = context.createOscillator();
    const sway = context.createOscillator();
    const depth = context.createGain();
    const mouth = context.createBiquadFilter();
    const gain = context.createGain();
    osc.type = 'triangle';
    soft.type = 'sawtooth';
    sway.frequency.value = 5.2;
    depth.gain.value = 4.5;
    mouth.type = 'lowpass';
    mouth.frequency.value = 620;
    mouth.Q.value = 1.2;
    gain.gain.value = 0;
    const thin = context.createGain();
    thin.gain.value = 0.16;
    sway.connect(depth);
    depth.connect(osc.frequency);
    depth.connect(soft.frequency);
    osc.connect(mouth);
    soft.connect(thin).connect(mouth);
    mouth.connect(gain).connect(humOut);
    for (const o of [osc, soft, sway]) o.start();
    return { osc, soft, gain };
  };

  return {
    /** Keep a second of music ahead of the clock. `humming` opens Pim's voice on the same tune. */
    step(humming, night) {
      const now = context.currentTime;
      if (!voice) voice = startVoice();
      voice.gain.gain.setTargetAtTime(humming ? 0.3 : 0, now, humming ? 0.12 : 0.2);
      if (next === 0) next = now + 0.6;
      if (next < now - 1) next = now + 0.2;
      while (next < now + 1) {
        const tune = TUNE[bar % TUNE.length];
        let at = next;
        for (const [note, beats] of tune) {
          tooth(context, boxOut, NOTES[note] * 2, at, 0.16);
          for (const o of [voice.osc, voice.soft]) o.frequency.setTargetAtTime(NOTES[note], at, 0.045);
          at += beats * BEAT;
        }
        CHORDS[bar % CHORDS.length].forEach((note, i) => tooth(context, boxOut, NOTES[note] * (i === 0 ? 1 : 2), next + i * BEAT, i === 0 ? 0.11 : 0.05 + night * 0.012));
        next += 3 * BEAT;
        bar += 1;
      }
    },
  };
}
