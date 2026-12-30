'use client';
import { useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import type { RaffleWinner } from '@/lib/types';
import { PixelDuck } from './PixelUI';
import { soundEngine } from '@/lib/sound-engine';

export function RaffleTrack({
  winnerRecord,
  clockOffsetMs,
  projectorMode = false,
}: {
  winnerRecord: RaffleWinner | null;
  clockOffsetMs: number;
  projectorMode?: boolean;
}) {
  const [phase, setPhase] = useState<'idle' | 'countdown' | 'racing' | 'finished'>('idle');
  const [countdownText, setCountdownText] = useState('3');
  const [progressRatio, setProgressRatio] = useState(0);

  useEffect(() => {
    if (!winnerRecord?.race_data?.racers?.length) {
      setPhase('idle');
      return;
    }

    const { startedAt, durationMs } = winnerRecord.race_data;
    const startMs = new Date(startedAt).getTime();
    let celebrated = false;
    let rafId = 0;

    const frame = () => {
      const now = Date.now() + clockOffsetMs;
      const diff = startMs - now;

      if (diff > 0) {
        setPhase('countdown');
        setProgressRatio(0);
        const label = diff > 2200 ? '3' : diff > 1300 ? '2' : diff > 450 ? '1' : 'GO!';
        setCountdownText(label);
        rafId = requestAnimationFrame(frame);
      } else if (now < startMs + durationMs) {
        setPhase('racing');
        setProgressRatio(Math.min(1, (now - startMs) / durationMs));
        rafId = requestAnimationFrame(frame);
      } else {
        setPhase('finished');
        setProgressRatio(1);
        if (!celebrated) {
          celebrated = true;
          soundEngine.play('victory');
          confetti({ particleCount: projectorMode ? 140 : 70, spread: 80, origin: { y: 0.6 } });
        }
      }
    };

    soundEngine.play('race');
    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [winnerRecord?.id, clockOffsetMs, projectorMode]);

  if (!winnerRecord?.race_data?.racers?.length) {
    return (
      <div className="pixel-box bg-white p-10 text-center">
        <PixelDuck size={72} className="mx-auto mb-3 animate-bounce" />
        <p className="font-pixel text-lg">DUCK DERBY READY!</p>
        <p className="text-ink/70 font-bold mt-2">Waiting for the Host to start the Raffle Race...</p>
      </div>
    );
  }

  const racers = winnerRecord.race_data.racers;

  const interpolate = (checkpoints: number[], t: number) => {
    const scaled = t * (checkpoints.length - 1);
    const idx = Math.floor(scaled);
    const next = Math.min(checkpoints.length - 1, idx + 1);
    const frac = scaled - idx;
    return checkpoints[idx] + (checkpoints[next] - checkpoints[idx]) * frac;
  };

  return (
    <div className="relative w-full space-y-4">
      {phase === 'countdown' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-ink/50 backdrop-blur-sm">
          <div className="pixel-box bg-pastelYellow px-14 py-10 font-pixel text-6xl md:text-8xl animate-bounce">
            {countdownText}
          </div>
        </div>
      )}

      <div className="pixel-box bg-mintGreen/40 p-4 md:p-6 relative overflow-hidden">
        <div
          className="absolute top-0 bottom-0 right-10 w-5 opacity-80"
          style={{
            backgroundImage: 'repeating-conic-gradient(#2D2A32 0% 25%, #FFF8E7 0% 50%)',
            backgroundSize: '14px 14px',
          }}
        />
        <div className="space-y-3 relative z-10 max-h-[55vh] overflow-y-auto pr-2">
          {racers.map((racer) => {
            const pct = phase === 'finished' ? racer.checkpoints[racer.checkpoints.length - 1] : interpolate(racer.checkpoints, progressRatio);
            return (
              <div key={racer.id} className="relative h-12 bg-white/80 rounded-lg border-2 border-ink flex items-center px-3">
                <span className="font-extrabold text-xs md:text-sm z-10 bg-cream/90 px-2 py-0.5 rounded border border-ink truncate max-w-[40%]">
                  {racer.name}
                </span>
                <div
                  className="absolute top-1/2 -translate-y-1/2 transition-none"
                  style={{ left: `calc(${Math.min(pct, 92)}% - 8px)` }}
                >
                  <PixelDuck color={racer.color} size={projectorMode ? 44 : 36} className={phase === 'racing' ? 'animate-bounce' : ''} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {phase === 'finished' && (
        <div className="pixel-box bg-pastelYellow p-6 md:p-8 text-center space-y-3">
          <p className="font-pixel text-lg md:text-3xl text-ink">WE HAVE A WINNER!</p>
          <div className="flex items-center justify-center gap-4">
            <PixelDuck color={winnerRecord.avatar_color} size={projectorMode ? 84 : 60} className="animate-bounce" />
            <p className="font-pixel text-2xl md:text-5xl text-ink break-words">{winnerRecord.winner_name}</p>
          </div>
        </div>
      )}
    </div>
  );
}
