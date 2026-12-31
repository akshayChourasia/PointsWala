import { useEffect, useRef, useState } from 'react';
import { useI18n } from '@/i18n';
import { Button } from '@/ui/kit';

const LOOK_EVERY_MS = 200;
const WIDTH = 480;

/** Shows the back camera and reports the first QR code it reads that `accept` turns into a value. */
export function Scanner({ accept, onFound, onFail, onStop }: {
  accept: (text: string) => string | null; onFound: (code: string) => void; onFail: () => void; onStop: () => void;
}) {
  const { t } = useI18n();
  const video = useRef<HTMLVideoElement>(null);
  const calls = useRef({ accept, onFound, onFail });
  useEffect(() => void (calls.current = { accept, onFound, onFail }));
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;

    const start = async () => {
      const [{ default: read }, camera] = await Promise.all([
        import('jsqr'),
        navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }),
      ]);
      stream = camera;
      if (stopped) return stop();
      const el = video.current!;
      el.srcObject = camera;
      await el.play();
      setReady(true);
      const paper = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
      const look = () => {
        if (el.videoWidth > 0) {
          const [w, h] = [WIDTH, Math.round((WIDTH * el.videoHeight) / el.videoWidth)];
          Object.assign(paper.canvas, { width: w, height: h });
          paper.drawImage(el, 0, 0, w, h);
          const text = read(paper.getImageData(0, 0, w, h).data, w, h)?.data;
          const code = text && calls.current.accept(text);
          if (code) return calls.current.onFound(code);
        }
        timer = setTimeout(look, LOOK_EVERY_MS);
      };
      look();
    };
    const stop = () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
    start().catch(() => !stopped && calls.current.onFail());
    return stop;
  }, []);

  return (
    <>
      <div className="relative aspect-square overflow-hidden rounded-3xl bg-ink">
        <video ref={video} muted playsInline className="size-full object-cover" />
        {ready && <div aria-hidden className="absolute inset-[18%] rounded-3xl border-4 border-white/90" />}
      </div>
      <p className="my-3 text-center">{t.counter.discount.aim}</p>
      <Button look="plain" onClick={onStop}>{t.counter.discount.stop}</Button>
    </>
  );
}
