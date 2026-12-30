'use client';
import { useEffect, useState } from 'react';
import { soundEngine } from '@/lib/sound-engine';

interface CountdownTimerProps {
  endsAt: string | null;
  status: string;
  remainingMsOnPause?: number | null;
  clockOffsetMs: number;
  large?: boolean;
}

export function CountdownTimer({ endsAt, status, remainingMsOnPause, clockOffsetMs, large }: CountdownTimerProps) {
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (status === 'paused' && remainingMsOnPause) {
      setSecondsLeft(Math.ceil(remainingMsOnPause / 1000));
      return;
    }
    if (status !== 'active' || !endsAt) {
      setSecondsLeft(0);
      return;
    }

    let lastWhole = -1;
    const tick = () => {
      const serverNow = Date.now() + clockOffsetMs;
      const ms = Math.max(0, new Date(endsAt).getTime() - serverNow);
      const sec = Math.ceil(ms / 1000);
      setSecondsLeft(sec);
      if (sec <= 5 && sec > 0 && sec !== lastWhole) {
        soundEngine.play('tick');
      }
      lastWhole = sec;
    };

    tick();
    const interval = setInterval(tick, 200);
    return () => clearInterval(interval);
  }, [endsAt, status, remainingMsOnPause, clockOffsetMs]);

  const urgent = secondsLeft <= 5 && status === 'active';

  return (
    <div
      className={`pixel-box inline-flex items-center justify-center font-pixel ${
        urgent ? 'bg-coralRed text-white animate-pulse' : 'bg-pastelYellow text-ink'
      } ${large ? 'px-8 py-4 text-4xl md:text-5xl' : 'px-4 py-2 text-lg'}`}
    >
      {status === 'paused' ? `PAUSED (${secondsLeft}s)` : status === 'active' ? `${secondsLeft}s` : 'LOCKED'}
    </div>
  );
}
