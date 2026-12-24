'use client';
import { useEffect, useRef, useState } from 'react';

export interface Voice {
  blob: Blob;
  seconds: number;
}
interface Options {
  maxSeconds: number;
  onVoice?: (voice: Voice | null) => void;
  /** Loudness of the moment from 0 to 1, for a drawing that moves with the voice. */
  onLevel?: (level: number) => void;
}
/** Records from the microphone in the browser's own format. The sound stays in the page: this hook never sends it anywhere. */
export const useRecorder = ({ maxSeconds, onVoice, onLevel }: Options) => {
  const recorder = useRef<MediaRecorder | null>(null);
  const [seconds, setSeconds] = useState<number | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [problem, setProblem] = useState<'micError' | 'micOld' | null>(null);
  useEffect(() => () => recorder.current?.stream.getTracks().forEach((track) => track.stop()), []);
  useEffect(() => (url ? () => URL.revokeObjectURL(url) : undefined), [url]);

  const start = async () => {
    setProblem(null);
    setUrl(null);
    onVoice?.(null);
    if (!('MediaRecorder' in window) || !navigator.mediaDevices) return setProblem('micOld');
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      return setProblem('micError');
    }
    const chunks: Blob[] = [];
    const node = new MediaRecorder(stream, { audioBitsPerSecond: 64_000 });
    recorder.current = node;
    const started = performance.now();
    const passed = () => Math.min(maxSeconds, (performance.now() - started) / 1000);
    const timer = setInterval(() => {
      setSeconds(Math.floor(passed()));
      if (passed() >= maxSeconds && node.state === 'recording') node.stop();
    }, 200);
    const quiet = onLevel && listen(stream, onLevel);
    node.ondataavailable = (event) => chunks.push(event.data);
    node.onstop = () => {
      clearInterval(timer);
      quiet?.();
      stream.getTracks().forEach((track) => track.stop());
      const blob = new Blob(chunks, { type: node.mimeType });
      setSeconds(null);
      setUrl(URL.createObjectURL(blob));
      onVoice?.({ blob, seconds: Math.max(1, Math.round(passed())) });
    };
    node.start();
    setSeconds(0);
  };
  return { seconds, url, problem, start, stop: () => recorder.current?.stop() };
};
const listen = (stream: MediaStream, onLevel: (level: number) => void) => {
  const context = new AudioContext();
  const meter = new AnalyserNode(context, { fftSize: 256 });
  context.createMediaStreamSource(stream).connect(meter);
  const wave = new Uint8Array(meter.fftSize);
  let frame = requestAnimationFrame(function measure() {
    meter.getByteTimeDomainData(wave);
    onLevel(Math.min(1, Math.max(...wave.map((value) => Math.abs(value - 128))) / 90));
    frame = requestAnimationFrame(measure);
  });
  return () => {
    cancelAnimationFrame(frame);
    onLevel(0);
    void context.close();
  };
};
