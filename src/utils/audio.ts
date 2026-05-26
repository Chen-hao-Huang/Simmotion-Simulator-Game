// Web Audio API Synthesizer for Simmotion Survivor Challenge
// Fully client-side, synthesize drums, gongs, horn blasts, and catches without external assets!

class AudioEngine {
  private ctx: AudioContext | null = null;
  private enabled: boolean = true;

  constructor() {
    // Lazy initialize on first interaction
  }

  init() {
    if (this.ctx) return;
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AudioContextClass();
    } catch (e) {
      console.warn("Web Audio API not supported", e);
    }
  }

  toggle(state?: boolean) {
    if (state !== undefined) {
      this.enabled = state;
    } else {
      this.enabled = !this.enabled;
    }
    return this.enabled;
  }

  isEnabled() {
    return this.enabled;
  }

  private createGain(duration: number, startVal: number = 0.5): { gainNode: GainNode; time: number } {
    this.init();
    if (!this.ctx || !this.enabled) throw new Error("Audio disabled");
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    const gainNode = this.ctx.createGain();
    gainNode.gain.setValueAtTime(startVal, this.ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + duration);
    return { gainNode, time: this.ctx.currentTime };
  }

  // 1. Double Drum Strike (Tribal Beat)
  playDrumBeat() {
    try {
      this.init();
      if (!this.ctx || !this.enabled) return;

      const strike = (delay: number) => {
        if (!this.ctx) return;
        const time = this.ctx.currentTime + delay;
        
        const osc = this.ctx.createOscillator();
        const gainNode = this.ctx.createGain();
        
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(140, time);
        osc.frequency.exponentialRampToValueAtTime(50, time + 0.3);
        
        gainNode.gain.setValueAtTime(0.6, time);
        gainNode.gain.exponentialRampToValueAtTime(0.0001, time + 0.35);
        
        osc.connect(gainNode);
        gainNode.connect(this.ctx.destination);
        
        osc.start(time);
        osc.stop(time + 0.4);
      };

      strike(0);
      strike(0.18);
    } catch {
      // Ignore audio errors
    }
  }

  // 2. Ball Catch Sound (High-pitched metal ping/click)
  playCatch() {
    try {
      this.init();
      if (!this.ctx || !this.enabled) return;
      const t = this.ctx.currentTime;

      // Base metal chime
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(988, t); // B5 note
      osc1.frequency.exponentialRampToValueAtTime(300, t + 0.15);

      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(1480, t); // F#6 resonator
      osc2.frequency.exponentialRampToValueAtTime(400, t + 0.1);

      gainNode.gain.setValueAtTime(0.4, t);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);

      osc1.connect(gainNode);
      osc2.connect(gainNode);
      gainNode.connect(this.ctx.destination);

      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + 0.22);
      osc2.stop(t + 0.22);
    } catch {
      // Ignore
    }
  }

  // 3. Drop Sound (satisfying sliding plop)
  playDrop() {
    try {
      this.init();
      if (!this.ctx || !this.enabled) return;
      const t = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(260, t);
      osc.frequency.exponentialRampToValueAtTime(440, t + 0.15); // slides up

      gainNode.gain.setValueAtTime(0.3, t);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);

      osc.connect(gainNode);
      gainNode.connect(this.ctx.destination);

      osc.start(t);
      osc.stop(t + 0.25);
    } catch {
      // Ignore
    }
  }

  // 4. Survivor Tribal Conch Horn (Level Up / Stage Shift)
  playConchHorn() {
    try {
      this.init();
      if (!this.ctx || !this.enabled) return;
      const t = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const oscHarmonic = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gainNode = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, t);
      osc.frequency.linearRampToValueAtTime(200, t + 0.4);
      osc.frequency.linearRampToValueAtTime(150, t + 1.2);

      oscHarmonic.type = 'triangle';
      oscHarmonic.frequency.setValueAtTime(320, t);
      oscHarmonic.frequency.linearRampToValueAtTime(400, t + 0.4);
      oscHarmonic.frequency.linearRampToValueAtTime(300, t + 1.2);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(350, t);
      filter.frequency.exponentialRampToValueAtTime(700, t + 0.3);
      filter.frequency.exponentialRampToValueAtTime(250, t + 1.2);

      gainNode.gain.setValueAtTime(0.0001, t);
      gainNode.gain.linearRampToValueAtTime(0.5, t + 0.2);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);

      osc.connect(filter);
      oscHarmonic.connect(filter);
      filter.connect(gainNode);
      gainNode.connect(this.ctx.destination);

      osc.start(t);
      oscHarmonic.start(t);
      osc.stop(t + 1.5);
      oscHarmonic.stop(t + 1.5);
    } catch {
      // Ignore
    }
  }

  // 5. Tribal Gong (Failure / Out Sound)
  playGong() {
    try {
      this.init();
      if (!this.ctx || !this.enabled) return;
      const t = this.ctx.currentTime;

      // Deep gong resonance
      const freqs = [65.4, 110, 146.8, 220, 311]; // solid, dark chord nodes
      freqs.forEach((f, i) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gainNode = this.ctx.createGain();

        // lower notes ring longer, higher notes decay faster
        const decay = 2.5 - i * 0.3;
        const volume = 0.22 - (i * 0.03);

        osc.type = i % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(f, t);
        
        // Add subtle pitch detune drift
        osc.frequency.linearRampToValueAtTime(f - 2, t + decay);

        gainNode.gain.setValueAtTime(volume, t);
        gainNode.gain.exponentialRampToValueAtTime(0.0001, t + decay);

        osc.connect(gainNode);
        gainNode.connect(this.ctx.destination);

        osc.start(t);
        osc.stop(t + decay + 0.1);
      });

      // Add a bit of white noise burst for metal crash impact
      const bufferSize = this.ctx.sampleRate * 0.4; // 0.4 seconds of friction
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const noiseFilter = this.ctx.createBiquadFilter();
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.value = 500;
      noiseFilter.Q.value = 1.0;

      const noiseGain = this.ctx.createGain();
      noiseGain.gain.setValueAtTime(0.2, t);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);

      noise.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(this.ctx.destination);

      noise.start(t);
      noise.stop(t + 0.4);

    } catch {
      // Ignore
    }
  }

  // 6. Ambience drum tap (polyrhythm generator)
  playAmbientTap() {
    try {
      this.init();
      if (!this.ctx || !this.enabled) return;
      const t = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(80, t);
      osc.frequency.exponentialRampToValueAtTime(40, t + 0.1);

      gainNode.gain.setValueAtTime(0.15, t);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);

      osc.connect(gainNode);
      gainNode.connect(this.ctx.destination);

      osc.start(t);
      osc.stop(t + 0.15);
    } catch {
      // Ignore
    }
  }
}

export const audio = new AudioEngine();
