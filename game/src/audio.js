// All sound is synthesized with WebAudio: no audio files, nothing fetched.
// A kick thump, a referee whistle, a rising crowd cheer, a goal horn and a
// soft crowd bed that swells with the excitement of the match.

export function createAudio() {
  let context = null;
  let master = null;
  let crowdGain = null;
  let crowdSource = null;
  let muted = false;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') void context.resume();
      return true;
    }
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContext) return false;
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = muted ? 0 : 0.55;
    master.connect(context.destination);
    startCrowdBed();
    return true;
  }

  // A looped wash of filtered noise, quiet at rest, that swells on big moments.
  function startCrowdBed() {
    const length = context.sampleRate * 2;
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    crowdSource = context.createBufferSource();
    crowdSource.buffer = buffer;
    crowdSource.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.4;
    crowdGain = context.createGain();
    crowdGain.gain.value = 0.015;
    crowdSource.connect(filter);
    filter.connect(crowdGain);
    crowdGain.connect(master);
    crowdSource.start();
  }

  function setExcitement(level) {
    if (crowdGain && context) {
      crowdGain.gain.setTargetAtTime(0.015 + level * 0.05, context.currentTime, 0.4);
    }
  }

  function blip(frequency, duration, type, volume, slideTo) {
    if (!ensure()) return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function noiseBurst(duration, volume, frequency) {
    if (!ensure()) return;
    const now = context.currentTime;
    const length = Math.ceil(context.sampleRate * duration);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = 0.6;
    const gain = context.createGain();
    gain.gain.value = volume;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(now);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.55;
      return muted;
    },
    get muted() {
      return muted;
    },
    setExcitement,
    kick(power) {
      noiseBurst(0.09, 0.25 + power * 0.35, 320);
      blip(150 + power * 60, 0.1, 'sine', 0.4, 55);
    },
    pass() {
      blip(420, 0.07, 'triangle', 0.18, 300);
    },
    tackle() {
      noiseBurst(0.12, 0.3, 500);
    },
    bounce() {
      blip(190, 0.06, 'sine', 0.16, 120);
    },
    whistle(blasts) {
      const notes = blasts === 3 ? [2350, 2350, 2900] : [2350];
      notes.forEach((frequency, i) => {
        window.setTimeout(() => blip(frequency, blasts === 3 && i === 2 ? 0.7 : 0.35, 'square', 0.12), i * 220);
      });
    },
    cheer() {
      noiseBurst(1.8, 0.5, 1100);
      noiseBurst(1.2, 0.35, 700);
      setExcitement(1);
      window.setTimeout(() => setExcitement(0.25), 2600);
    },
    goalHorn() {
      [392, 494, 587].forEach((frequency) => blip(frequency, 0.9, 'sawtooth', 0.1, frequency));
      window.setTimeout(() => [392, 494, 587].forEach((frequency) => blip(frequency, 0.7, 'sawtooth', 0.09, frequency)), 500);
    },
    click() {
      blip(660, 0.05, 'triangle', 0.15);
    },
  };
}
