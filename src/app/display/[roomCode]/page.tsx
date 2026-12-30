'use client';
import { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Maximize, Minimize, Music, Users } from 'lucide-react';
import confetti from 'canvas-confetti';
import { usePartySync } from '@/hooks/usePartySync';
import { AudioToggle, PixelDuck } from '@/components/PixelUI';
import { CountdownTimer } from '@/components/CountdownTimer';
import { LeaderboardPanel } from '@/components/LeaderboardPanel';
import { RaffleTrack } from '@/components/RaffleTrack';
import { soundEngine } from '@/lib/sound-engine';

export default function ProjectorDisplayPage({ params }: { params: { roomCode: string } }) {
  const { roomCode } = params;
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [muted, setMuted] = useState(false);
  const tvAudioRef = useRef<HTMLAudioElement | null>(null);

  const { state, loading, error, clockOffsetMs } = usePartySync({
    roomCode,
    presenceKey: `projector-${roomCode}`,
    presenceMeta: { role: 'projector' },
  });

  const party = state?.party;
  const round = state?.currentRound;

  useEffect(() => {
    const effectiveMute = muted || Boolean(party?.audio_muted);
    soundEngine.setMuted(effectiveMute);
    if (!effectiveMute && party?.status === 'lobby') {
      soundEngine.startLobbyMusic();
    } else {
      soundEngine.stopLobbyMusic();
    }
    return () => soundEngine.stopLobbyMusic();
  }, [muted, party?.audio_muted, party?.status]);

  useEffect(() => {
    if (party?.status === 'finished') {
      soundEngine.play('victory');
      const timer = setInterval(() => {
        confetti({ particleCount: 90, spread: 100, origin: { x: Math.random(), y: 0.4 } });
      }, 2200);
      return () => clearInterval(timer);
    }
  }, [party?.status]);

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => {});
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center font-pixel text-2xl">
        LOADING TV DISPLAY...
      </div>
    );
  }
  if (error || !state || !party) {
    return <div className="min-h-screen flex items-center justify-center font-pixel text-xl text-coralRed">{error}</div>;
  }

  const joinUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/join?code=${party.room_code}`
      : `/join?code=${party.room_code}`;

  return (
    <div className="min-h-screen w-full flex flex-col justify-between p-6 lg:p-10 max-w-[1920px] mx-auto">
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <PixelDuck color="#FFE66D" size={50} />
          <div>
            <h1 className="font-pixel text-xl lg:text-2xl">{party.title}</h1>
            <p className="font-extrabold text-ink/70 text-base">
              ROOM CODE: <span className="font-pixel text-ink bg-pastelYellow px-2 py-0.5 rounded">{party.room_code}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="pixel-box bg-babyBlue px-4 py-2 font-extrabold text-lg flex items-center gap-2">
            <Users className="w-5 h-5" /> {state.participants.length} Players
          </div>
          <AudioToggle muted={muted} onToggle={() => setMuted((m) => !m)} />
          <button
            onClick={toggleFullscreen}
            className="pixel-btn bg-white px-4 py-2 font-extrabold text-sm flex items-center gap-2"
          >
            {isFullscreen ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
            {isFullscreen ? 'EXIT' : 'FULLSCREEN'}
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center py-6">
        {!party.show_leaderboard && party.status !== 'finished' && (party.status === 'lobby' || party.current_game === 'none') && (
          <div className="grid grid-cols-12 gap-8 w-full items-center">
            <div className="col-span-12 lg:col-span-5 pixel-box bg-white p-8 flex flex-col items-center text-center space-y-5">
              <p className="font-pixel text-lg">SCAN TO JOIN!</p>
              <div className="p-4 bg-cream rounded-xl border-4 border-ink">
                <QRCodeSVG value={joinUrl} size={270} includeMargin />
              </div>
              <p className="font-pixel text-3xl tracking-widest bg-pastelYellow px-6 py-3 border-2 border-ink rounded-xl">
                {party.room_code}
              </p>
            </div>

            <div className="col-span-12 lg:col-span-7 space-y-6">
              <div className="pixel-box bg-lavender p-6 text-center">
                <p className="font-pixel text-2xl lg:text-3xl">WAITING FOR PLAYERS...</p>
                <p className="text-xl font-extrabold mt-2">Scan the QR code on your phone to jump in!</p>
              </div>
              <div className="pixel-box bg-white p-6 min-h-[260px]">
                <div className="flex flex-wrap gap-3">
                  {state.participants.map((p, idx) => (
                    <span
                      key={p.id}
                      className="pixel-box bg-mintGreen/70 px-4 py-2 font-extrabold text-xl flex items-center gap-2"
                    >
                      <PixelDuck color={['#FFE66D', '#FFB6C1', '#A8D8EA', '#D4BBFC'][idx % 4]} size={28} />
                      {p.display_name}
                    </span>
                  ))}
                  {state.participants.length === 0 && (
                    <p className="text-xl font-bold text-ink/50 m-auto">First player to join gets bragging rights!</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {(party.show_leaderboard || party.status === 'finished') && (
          <div className="w-full max-w-5xl space-y-6">
            <div className="pixel-box bg-pastelYellow p-6 text-center">
              <h2 className="font-pixel text-3xl lg:text-4xl">
                {party.status === 'finished' ? 'GRAND FAMILY CHAMPION!' : 'LIVE LEADERBOARD'}
              </h2>
              {party.status === 'finished' && state.leaderboard[0] && (
                <p className="font-pixel text-4xl mt-4 text-ink">
                  {state.leaderboard[0].display_name} ({state.leaderboard[0].total_points} PTS)
                </p>
              )}
            </div>
            <LeaderboardPanel entries={state.leaderboard} projectorMode />
          </div>
        )}

        {!party.show_leaderboard && party.status === 'ongoing' && party.current_game === 'raffle' && (
          <div className="w-full max-w-6xl space-y-6">
            <h2 className="font-pixel text-3xl text-center">FAMILY DUCK DERBY RAFFLE!</h2>
            <RaffleTrack winnerRecord={state.raffleWinners[0] || null} clockOffsetMs={clockOffsetMs} projectorMode />
          </div>
        )}

        {!party.show_leaderboard && party.status === 'ongoing' && party.current_game === 'do_not_copy' && round && (
          <div className="w-full max-w-5xl space-y-8 text-center">
            <div className="flex items-center justify-between">
              <span className="pixel-box bg-pastelPink px-6 py-3 font-pixel text-xl">
                ROUND {round.round_number} / {round.public_payload.totalRounds}
              </span>
              <CountdownTimer
                endsAt={round.ends_at}
                status={round.status}
                remainingMsOnPause={round.remaining_ms_on_pause}
                clockOffsetMs={clockOffsetMs}
                large
              />
              <span className="pixel-box bg-mintGreen px-6 py-3 font-extrabold text-xl">
                {state.roundStats?.totalSubmissions || 0} / {state.participants.length} Answered
              </span>
            </div>

            <div className="pixel-box bg-white p-10">
              <p className="font-pixel text-base text-ink/60 mb-3">DO NOT COPY THE HOST!</p>
              <h2 className="text-4xl lg:text-5xl font-black">{round.public_payload.question}</h2>
            </div>

            <div className="grid grid-cols-3 gap-6">
              {(round.public_payload.choices as string[]).map((choice) => {
                const isHostPick = round.status === 'revealed' && round.revealed_payload?.hostAnswer === choice;
                return (
                  <div
                    key={choice}
                    className={`pixel-box p-8 font-pixel text-2xl lg:text-3xl ${
                      isHostPick ? 'bg-coralRed text-white scale-105' : round.status === 'revealed' ? 'bg-arcadeGreen' : 'bg-babyBlue/70'
                    }`}
                  >
                    <p>{choice}</p>
                    {round.status === 'revealed' && (
                      <p className="font-sans text-lg font-extrabold mt-3">
                        {isHostPick ? 'HOST PICKED THIS! (0 PTS)' : 'SAFE! (+1 PT)'} • {state.roundStats?.distribution?.[choice] || 0} picks
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {!party.show_leaderboard && party.status === 'ongoing' && party.current_game === 'guess_the_song' && round && (
          <div className="w-full max-w-5xl space-y-6 text-center">
            <div className="flex items-center justify-between">
              <span className="pixel-box bg-babyBlue px-6 py-3 font-pixel text-xl">
                SONG {round.round_number} / {round.public_payload.totalQuestions}
              </span>
              <CountdownTimer
                endsAt={round.ends_at}
                status={round.status}
                remainingMsOnPause={round.remaining_ms_on_pause}
                clockOffsetMs={clockOffsetMs}
                large
              />
              <span className="pixel-box bg-mintGreen px-6 py-3 font-extrabold text-xl">
                {state.roundStats?.totalSubmissions || 0} Guesses
              </span>
            </div>

            <div className="pixel-box bg-white p-8 space-y-4">
              <Music className="w-12 h-12 mx-auto" />
              <h2 className="text-4xl font-black">{round.public_payload.question}</h2>
              {round.public_payload.audioUrl && (
                <audio ref={tvAudioRef} src={round.public_payload.audioUrl} controls autoPlay className="mx-auto w-full max-w-md" />
              )}
              {round.public_payload.clues?.lyrics && (
                <p className="text-2xl italic font-extrabold bg-cream p-5 rounded-xl border-2 border-ink">
                  &ldquo;{round.public_payload.clues.lyrics}&rdquo;
                </p>
              )}
              <p className="text-xl font-extrabold text-ink/70">
                {round.public_payload.clues?.yearHint}
                {round.public_payload.clues?.artistHint ? ` • ${round.public_payload.clues.artistHint}` : ''}
              </p>
            </div>

            {round.status === 'revealed' ? (
              <div className="pixel-box bg-arcadeGreen p-8 space-y-2">
                <p className="font-pixel text-lg">CORRECT ANSWER</p>
                <p className="font-pixel text-3xl lg:text-4xl">{round.revealed_payload?.correctTitle}</p>
                <p className="text-2xl font-extrabold">
                  {round.revealed_payload?.correctArtist} ({round.revealed_payload?.releaseYear}) — {round.revealed_payload?.correctCount} players got it right!
                </p>
              </div>
            ) : round.public_payload.format === 'multiple_choice' ? (
              <div className="grid grid-cols-2 gap-5">
                {(round.public_payload.options as string[]).map((opt, idx) => (
                  <div key={opt} className="pixel-box bg-lavender/70 p-6 text-left text-2xl font-black flex items-center gap-4">
                    <span className="font-pixel text-lg bg-white px-3 py-2 border-2 border-ink rounded">
                      {['A', 'B', 'C', 'D'][idx]}
                    </span>
                    <span>{opt}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="pixel-box bg-pastelYellow p-6 font-pixel text-xl">
                TYPE YOUR ANSWER ON YOUR PHONE!
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
