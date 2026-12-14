// Zen mode's calming sound, made in the browser as it plays (an
// AudioWorklet), so there are no recordings or music to license and nothing
// is downloaded or streamed. The same sounds as the Mac app's Zen mode:
//
// - Ocean waves: a swell about every 10 seconds (six a minute), the pace of
//   slow, calming breathing.
// - Gentle rain: a soft, steady hush with light drops here and there.
// - Soft tones: slow notes from a five-note scale, at most one a second,
//   over a low drone that swells and fades six times a minute.
//
// The page sends { sound, volume }; the volume glides, so the sound fades in
// and out gently. The research behind the choices is in the Mac app's
// docs/zen-mode-research.md.

class ZenSound extends AudioWorkletProcessor {
  constructor() {
    super();
    this.sound = "ocean";
    this.target = 0;
    this.gain = 0;
    this.sr = sampleRate;
    this.gainStep = 1 / (this.sr * 5); // about 5 seconds to fade in fully
    this.rng = 0x9e3779b9;
    // Per-channel state (left, right).
    this.pink = [new Float32Array(7), new Float32Array(7)];
    this.brown = [0, 0];
    this.lowpass = [0, 0];
    this.foam = [0, 0];
    this.hpIn = [0, 0];
    this.hpOut = [0, 0];
    this.bed = [0, 0];
    this.drop = [0, 0];
    this.dropTone = [0, 0];
    // Ocean
    this.wavePhase = 0;
    this.waveLength = 10;
    // Soft tones
    this.voices = Array.from({ length: 8 }, () => ({ freq: 0, phase: 0, level: 0, attack: false, pan: 0.5 }));
    this.beat = 0;
    this.beatLength = Math.round(this.sr); // 60 beats a minute
    this.droneA = 0; this.droneB = 0; this.droneC = 0;
    this.breath = 0;
    this.echoCount = Math.round(this.sr * 0.75);
    this.echoL = new Float32Array(this.echoCount);
    this.echoR = new Float32Array(this.echoCount);
    this.echoAt = 0;
    // D major pentatonic, low and middle notes (Hz).
    this.scale = [146.83, 164.81, 185.0, 220.0, 246.94, 293.66, 329.63, 369.99, 440.0];
    this.port.onmessage = (e) => {
      if (e.data.sound) this.sound = e.data.sound;
      if (typeof e.data.volume === "number") this.target = Math.min(Math.max(e.data.volume, 0), 1);
    };
  }

  white() {
    let r = this.rng;
    r ^= r << 13; r >>>= 0;
    r ^= r >>> 17;
    r ^= r << 5; r >>>= 0;
    this.rng = r;
    return (r / 4294967295) * 2 - 1;
  }
  random() { return (this.white() + 1) / 2; }

  // Pink noise (Paul Kellet's filter): softer than white, like wind or surf.
  pinkNoise(ch) {
    const w = this.white(), b = this.pink[ch];
    b[0] = 0.99886 * b[0] + w * 0.0555179;
    b[1] = 0.99332 * b[1] + w * 0.0750759;
    b[2] = 0.969 * b[2] + w * 0.153852;
    b[3] = 0.8665 * b[3] + w * 0.3104856;
    b[4] = 0.55 * b[4] + w * 0.5329522;
    b[5] = -0.7616 * b[5] - w * 0.016898;
    const out = b[0] + b[1] + b[2] + b[3] + b[4] + b[5] + b[6] + w * 0.5362;
    b[6] = w * 0.115926;
    return out * 0.11;
  }

  // Brown noise: deeper still, a low rumble.
  brownNoise(ch) {
    this.brown[ch] = (this.brown[ch] + 0.02 * this.white()) / 1.02;
    return this.brown[ch] * 3.5;
  }

  process(_inputs, outputs) {
    const out = outputs[0];
    const left = out[0], right = out[1] || out[0];
    const sound = this.sound;
    for (let i = 0; i < left.length; i++) {
      // Glide toward the chosen volume (a slow fade in, a quicker one out).
      if (this.gain < this.target) this.gain = Math.min(this.target, this.gain + this.gainStep);
      else if (this.gain > this.target) this.gain = Math.max(this.target, this.gain - this.gainStep * 2.5);
      let l = 0, r = 0;
      if (this.gain > 0) {
        if (sound === "ocean") { [l, r] = this.ocean(); l *= 2.6; r *= 2.6; }
        else if (sound === "rain") { [l, r] = this.rain(); l *= 3.4; r *= 3.4; }
        else if (sound === "tones") { [l, r] = this.tones(); l *= 3; r *= 3; }
      }
      // Volume on a curve that feels even; tanh rounds off any peak.
      const g = this.gain * this.gain;
      left[i] = Math.tanh(l * g);
      if (right !== left) right[i] = Math.tanh(r * g);
    }
    return true;
  }

  // A swell that builds, breaks and draws back, about six times a minute.
  ocean() {
    this.wavePhase += 1 / (this.waveLength * this.sr);
    if (this.wavePhase >= 1) {
      this.wavePhase -= 1;
      this.waveLength = 8.5 + this.random() * 3; // each wave a little different
    }
    const p = this.wavePhase;
    const swell = p < 0.45 ? Math.sin((p / 0.45) * Math.PI / 2) : Math.cos(((p - 0.45) / 0.55) * Math.PI / 2);
    const level = 0.12 + 0.88 * swell * swell;
    // Brighter as the wave breaks, darker as it draws back.
    const cutoff = 250 + 1500 * swell * swell;
    const a = 1 - Math.exp((-2 * Math.PI * cutoff) / this.sr);
    const v = [0, 0];
    for (let ch = 0; ch < 2; ch++) {
      const noise = this.brownNoise(ch) * 0.6 + this.pinkNoise(ch) * 0.5;
      this.lowpass[ch] += a * (noise - this.lowpass[ch]);
      // A little hiss of foam at the top of the wave.
      const hiss = this.pinkNoise(ch);
      this.foam[ch] += 0.3 * (hiss - this.foam[ch]);
      v[ch] = this.lowpass[ch] * level * 0.9 + (hiss - this.foam[ch]) * swell * swell * swell * 0.12;
    }
    // The waves wash slowly from one side to the other.
    const pan = 0.5 + 0.15 * Math.sin(this.wavePhase * 2 * Math.PI);
    return [v[0] * (1.2 - pan), v[1] * (0.2 + pan)];
  }

  // A soft, steady hush with light drops here and there.
  rain() {
    const v = [0, 0];
    for (let ch = 0; ch < 2; ch++) {
      const n = this.pinkNoise(ch);
      this.hpOut[ch] = 0.97 * (this.hpOut[ch] + n - this.hpIn[ch]);
      this.hpIn[ch] = n;
      this.bed[ch] += 0.35 * (this.hpOut[ch] - this.bed[ch]);
      // About 25 drops a second on each side, each a tiny tap that dies away.
      if (this.random() < 25 / this.sr) this.drop[ch] = 0.05 + this.random() * 0.25;
      this.drop[ch] *= 0.9965;
      this.dropTone[ch] += 0.5 * (this.white() - this.dropTone[ch]);
      v[ch] = this.bed[ch] * 0.55 + this.dropTone[ch] * this.drop[ch] * 0.35;
    }
    return v;
  }

  // Slow notes from a five-note scale over a low, breathing drone.
  tones() {
    const sr = this.sr;
    if (++this.beat >= this.beatLength) {
      this.beat = 0;
      if (this.random() < 0.32) {
        const v = this.voices.find((x) => x.level < 0.002 && !x.attack);
        if (v) {
          v.freq = this.scale[Math.min(this.scale.length - 1, Math.floor(this.random() * this.scale.length))];
          v.phase = 0; v.level = 0; v.attack = true; v.pan = 0.25 + this.random() * 0.5;
        }
      }
    }
    let l = 0, r = 0;
    for (const v of this.voices) {
      if (v.level <= 0.0001 && !v.attack) continue;
      if (v.attack) {
        v.level += 1 / (sr * 1.2); // swells in over a second or so
        if (v.level >= 1) { v.level = 1; v.attack = false; }
      } else {
        v.level *= 1 - 1 / (sr * 2.2); // then rings away over several seconds
      }
      v.phase += v.freq / sr;
      if (v.phase >= 1) v.phase -= 1;
      const x = v.phase * 2 * Math.PI;
      const s = (Math.sin(x) + 0.18 * Math.sin(2 * x) + 0.05 * Math.sin(3 * x)) * v.level * 0.16;
      l += s * (1 - v.pan);
      r += s * v.pan;
    }
    // The drone: D, A and D, low and quiet, breathing at 0.1 Hz.
    this.breath += 0.1 / sr; if (this.breath >= 1) this.breath -= 1;
    const swell = 0.55 + 0.45 * Math.sin(this.breath * 2 * Math.PI);
    this.droneA += 73.42 / sr; if (this.droneA >= 1) this.droneA -= 1;
    this.droneB += 110.0 / sr; if (this.droneB >= 1) this.droneB -= 1;
    this.droneC += 146.83 / sr; if (this.droneC >= 1) this.droneC -= 1;
    const d = (Math.sin(this.droneA * 2 * Math.PI) * 0.07 + Math.sin(this.droneB * 2 * Math.PI) * 0.045
      + Math.sin(this.droneC * 2 * Math.PI) * 0.02) * swell;
    // A soft echo, so the notes seem to sit in a room.
    const el = this.echoL[this.echoAt], er = this.echoR[this.echoAt];
    this.echoL[this.echoAt] = l + er * 0.38;
    this.echoR[this.echoAt] = r + el * 0.38;
    if (++this.echoAt === this.echoCount) this.echoAt = 0;
    const bed = this.brownNoise(0) * 0.04;
    return [l + el * 0.45 + d + bed, r + er * 0.45 + d + bed];
  }
}

registerProcessor("zen-sound", ZenSound);
