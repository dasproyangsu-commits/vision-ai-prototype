let audioContext: AudioContext | null = null;

export function playTransitionSound() {
  const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return;

  audioContext ??= new AudioContextClass();
  void audioContext.resume();

  const now = audioContext.currentTime;
  const gain = audioContext.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.055, now + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
  gain.connect(audioContext.destination);

  const first = audioContext.createOscillator();
  first.type = 'sine';
  first.frequency.setValueAtTime(392, now);
  first.frequency.exponentialRampToValueAtTime(523.25, now + 0.18);
  first.connect(gain);
  first.start(now);
  first.stop(now + 0.42);

  const second = audioContext.createOscillator();
  second.type = 'sine';
  second.frequency.setValueAtTime(659.25, now + 0.1);
  second.connect(gain);
  second.start(now + 0.1);
  second.stop(now + 0.34);
}
