// Ember Cup — sound: tiny synthesized effects via WebAudio, no audio files.
// One job: whistle, kick thump, and a crowd cheer made of filtered noise.
let ctx = null;
let muted = false;

function ac() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function unlockAudio() { try { ac(); } catch { /* audio unavailable: play silent */ } }
export function toggleMute() { muted = !muted; return muted; }

function tone(freq, dur, type, gain, slideTo) {
  if (muted) return;
  try {
    const c = ac();
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    g.gain.setValueAtTime(gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    o.connect(g).connect(c.destination);
    o.start(); o.stop(c.currentTime + dur);
  } catch { /* ignore */ }
}

export function playKick(hard) {
  tone(hard ? 130 : 170, 0.09, 'triangle', 0.25, 60);
}

export function playWhistle(times) {
  for (let i = 0; i < times; i++) {
    setTimeout(() => tone(2350, 0.22, 'square', 0.08), i * 300);
  }
}

// Crowd cheer: a burst of shaped noise that swells and fades.
export function playCheer() {
  if (muted) return;
  try {
    const c = ac();
    const dur = 1.6;
    const buf = c.createBuffer(1, c.sampleRate * dur, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const t = i / data.length;
      data[i] = (Math.random() * 2 - 1) * Math.min(1, t * 8) * (1 - t * 0.7);
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.6;
    const g = c.createGain();
    g.gain.value = 0.22;
    src.connect(f).connect(g).connect(c.destination);
    src.start();
  } catch { /* ignore */ }
}
