'use client';
import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { PixelDuck } from '@/components/PixelUI';
import { soundEngine } from '@/lib/sound-engine';

function JoinForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [roomCode, setRoomCode] = useState((searchParams.get('code') || '').toUpperCase());
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    soundEngine.unlock();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/participant/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomCode, displayName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not join party.');
      soundEngine.play('join');
      router.push(`/party/${data.roomCode}`);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-5">
      <form onSubmit={handleJoin} className="pixel-box bg-white p-7 w-full max-w-md space-y-5">
        <div className="text-center space-y-2">
          <PixelDuck color="#A8D8EA" size={60} className="mx-auto" />
          <h1 className="font-pixel text-xl">JOIN PARTY</h1>
          <p className="text-sm font-bold text-ink/70">No account needed—pick your fun family nickname!</p>
        </div>

        <div>
          <label className="block text-xs font-pixel mb-2">ROOM CODE</label>
          <input
            value={roomCode}
            onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
            placeholder="e.g. K7M9PX"
            maxLength={8}
            required
            className="w-full pixel-box bg-cream px-4 py-3 font-pixel text-lg uppercase text-center tracking-widest"
          />
        </div>

        <div>
          <label className="block text-xs font-pixel mb-2">YOUR DISPLAY NAME</label>
          <input
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Tita Lorna, Kuya Jay..."
            maxLength={28}
            required
            className="w-full pixel-box bg-cream px-4 py-3 text-lg font-extrabold"
          />
        </div>

        {error && <p className="pixel-box bg-coralRed/20 text-coralRed p-3 text-sm font-extrabold">{error}</p>}

        <button
          type="submit"
          disabled={submitting}
          className="w-full pixel-btn bg-mintGreen py-4 font-pixel text-sm"
        >
          {submitting ? 'JOINING...' : 'JOIN PARTY!'}
        </button>
      </form>
    </main>
  );
}

export default function JoinPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center font-pixel">LOADING...</div>}>
      <JoinForm />
    </Suspense>
  );
}
