'use client';

type SfxName =
  | 'join'
  | 'tick'
  | 'start'
  | 'click'
  | 'correct'
  | 'wrong'
  | 'race'
  | 'victory'
  | 'leaderboard';

class ArcadeSoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private lobbyTimer: ReturnType<typeof setInterval> | null = null;
  private noteIndex = 0;

  public unlock() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx?.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (muted) this.stopLobbyMusic();
  }

  public isMuted() {
    return this.muted;
  }

  private playTone(freq: number, duration: number, type: OscillatorType = 'square', volume = 0.08, delay = 0) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  public play(sfx: SfxName) {
    if (this.muted) return;
    switch (sfx) {
      case 'join':
        this.playTone(523.25, 0.09, 'triangle', 0.1, 0);
        this.playTone(659.25, 0.12, 'triangle', 0.1, 0.08);
        break;
      case 'tick':
        this.playTone(880, 0.05, 'square', 0.06);
        break;
      case 'click':
        this.playTone(440, 0.06, 'triangle', 0.09);
        break;
      case 'start':
        [523, 659, 784, 1046].forEach((f, i) => this.playTone(f, 0.12, 'square', 0.08, i * 0.09));
        break;
      case 'correct':
        [587, 784, 987, 1174].forEach((f, i) => this.playTone(f, 0.14, 'triangle', 0.12, i * 0.07));
        break;
      case 'wrong':
        this.playTone(300, 0.18, 'sawtooth', 0.08, 0);
        this.playTone(210, 0.28, 'sawtooth', 0.08, 0.16);
        break;
      case 'race':
        [330, 392, 440, 523, 440, 523].forEach((f, i) => this.playTone(f, 0.07, 'square', 0.05, i * 0.09));
        break;
      case 'victory':
        [523, 659, 784, 1046, 784, 1046].forEach((f, i) =>
          this.playTone(f, i === 5 ? 0.45 : 0.13, 'square', 0.09, i * 0.11)
        );
        break;
      case 'leaderboard':
        [440, 554, 659, 880].forEach((f, i) => this.playTone(f, 0.18, 'triangle', 0.1, i * 0.1));
        break;
    }
  }

  public startLobbyMusic() {
    if (this.muted || this.lobbyTimer) return;
    this.unlock();
    const melody = [523, 659, 784, 659, 587, 698, 880, 698, 523, 659, 784, 1046, 987, 784, 659, 587];
    this.lobbyTimer = setInterval(() => {
      if (this.muted) return;
      const note = melody[this.noteIndex % melody.length];
      this.playTone(note, 0.22, 'triangle', 0.04);
      this.noteIndex++;
    }, 320);
  }

  public stopLobbyMusic() {
    if (this.lobbyTimer) {
      clearInterval(this.lobbyTimer);
      this.lobbyTimer = null;
    }
  }
}

export const soundEngine = new ArcadeSoundEngine();
