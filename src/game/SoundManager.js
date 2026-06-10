export class SoundManager {
  constructor() {
    this.audioContext = null;
    this.enabled = true;
  }

  _initAudio() {
    if (!this.audioContext) {
      try {
        this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
      } catch (e) {
        this.enabled = false;
      }
    }
    if (this.audioContext && this.audioContext.state === 'suspended') {
      this.audioContext.resume();
    }
  }

  setEnabled(enabled) {
    this.enabled = enabled;
  }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  _playTone(frequency, duration, type = 'sine', volume = 0.3) {
    if (!this.enabled) return;
    this._initAudio();
    if (!this.audioContext) return;

    const oscillator = this.audioContext.createOscillator();
    const gainNode = this.audioContext.createGain();

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, this.audioContext.currentTime);

    gainNode.gain.setValueAtTime(volume, this.audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + duration);

    oscillator.connect(gainNode);
    gainNode.connect(this.audioContext.destination);

    oscillator.start(this.audioContext.currentTime);
    oscillator.stop(this.audioContext.currentTime + duration);
  }

  click() {
    this._playTone(600, 0.05, 'square', 0.15);
  }

  allocate() {
    this._playTone(523, 0.1, 'sine', 0.2);
    setTimeout(() => this._playTone(659, 0.1, 'sine', 0.2), 50);
    setTimeout(() => this._playTone(784, 0.15, 'sine', 0.2), 100);
  }

  monthAdvance() {
    this._playTone(440, 0.1, 'triangle', 0.2);
    setTimeout(() => this._playTone(554, 0.1, 'triangle', 0.2), 80);
  }

  gain() {
    this._playTone(523, 0.1, 'sine', 0.25);
    setTimeout(() => this._playTone(659, 0.1, 'sine', 0.25), 60);
    setTimeout(() => this._playTone(784, 0.15, 'sine', 0.25), 120);
    setTimeout(() => this._playTone(1047, 0.2, 'sine', 0.25), 180);
  }

  loss() {
    this._playTone(392, 0.15, 'sawtooth', 0.15);
    setTimeout(() => this._playTone(330, 0.15, 'sawtooth', 0.15), 80);
    setTimeout(() => this._playTone(262, 0.2, 'sawtooth', 0.15), 160);
  }

  eventAppear() {
    this._playTone(880, 0.08, 'square', 0.15);
    setTimeout(() => this._playTone(1108, 0.12, 'square', 0.15), 80);
  }

  gameWin() {
    const notes = [523, 587, 659, 698, 784, 880, 988, 1047];
    notes.forEach((freq, i) => {
      setTimeout(() => this._playTone(freq, 0.2, 'sine', 0.25), i * 100);
    });
  }

  gameLose() {
    const notes = [392, 349, 330, 294, 262, 247, 220, 196];
    notes.forEach((freq, i) => {
      setTimeout(() => this._playTone(freq, 0.25, 'triangle', 0.2), i * 120);
    });
  }
}

export const soundManager = new SoundManager();
