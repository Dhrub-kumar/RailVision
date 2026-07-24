class VoiceAlertSystem {
  constructor() {
    this.synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
    this.enabled = true;
    this.lastSpokenText = '';
    this.lastSpokenTime = 0;
    this.voices = [];

    // Voices load asynchronously in most browsers
    if (this.synth) {
      const load = () => { this.voices = this.synth.getVoices(); };
      load();
      this.synth.addEventListener('voiceschanged', load);
    }
  }

  speak(text, priority = false) {
    if (!this.synth || !this.enabled || !text) return;

    const now = Date.now();
    // Prevent audio spam within 3 seconds for the same message unless priority
    if (!priority && text === this.lastSpokenText && (now - this.lastSpokenTime) < 3000) return;

    if (priority) this.synth.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate   = 0.95;
    utterance.pitch  = 1.0;
    utterance.volume = 1.0;
    utterance.lang   = 'en-IN';

    const preferred = this.voices.find(
      (v) => v.lang.includes('en-IN') || v.lang.includes('en-GB') || v.lang.includes('en-US')
    );
    if (preferred) utterance.voice = preferred;

    this.lastSpokenText = text;
    this.lastSpokenTime = now;
    this.synth.speak(utterance);
  }

  toggleVoice() {
    this.enabled = !this.enabled;
    if (!this.enabled && this.synth) this.synth.cancel();
    return this.enabled;
  }

  isEnabled() {
    return this.enabled;
  }
}

export const voiceSystem = new VoiceAlertSystem();
