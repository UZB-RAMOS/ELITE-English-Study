/** Short tones made in the browser; off until the student turns them on. */
const KEY = 'sound';
let context: AudioContext | undefined;
export const soundOn = (): boolean => {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
};
export const setSound = (on: boolean): void => {
  try {
    localStorage.setItem(KEY, on ? '1' : '0');
  } catch {
    /* Private mode: the choice lasts until the page closes. */
  }
};
export const playTone = (kind: 'good' | 'bad' | 'start'): void => {
  if (!soundOn()) return;
  context ??= new AudioContext();
  const notes = { good: [660, 880], bad: [220, 180], start: [440, 660] }[kind];
  notes.forEach((pitch, index) => {
    const [wave, volume, at] = [context!.createOscillator(), context!.createGain(), context!.currentTime + index * 0.09];
    wave.type = 'triangle';
    wave.frequency.value = pitch;
    volume.gain.setValueAtTime(0.12, at);
    volume.gain.exponentialRampToValueAtTime(0.001, at + 0.16);
    wave.connect(volume).connect(context!.destination);
    wave.start(at);
    wave.stop(at + 0.17);
  });
};
