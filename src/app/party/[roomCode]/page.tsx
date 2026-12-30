'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Music, Play, Pause, Users, WifiOff, XCircle } from 'lucide-react';
import { usePartySync } from '@/hooks/usePartySync';
import { AudioToggle, PixelDuck } from '@/components/PixelUI';
import { CountdownTimer } from '@/components/CountdownTimer';
import { LeaderboardPanel } from '@/components/LeaderboardPanel';
import { RaffleTrack } from '@/components/RaffleTrack';
import { soundEngine } from '@/lib/sound-engine';

export default function ParticipantPartyPage({ params }: { params: { roomCode: string } }) {
  const { roomCode } = params;
  const [muted, setMuted] = useState(false);
  const [textAnswer, setTextAnswer] = useState('');
  const [submitMsg, setSubmitMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [replaysUsed, setReplaysUsed] = useState(0);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastRoundIdRef = useRef<string | null>(null);

  const { state, loading, error, clockOffsetMs, connectionStatus, refresh } = usePartySync({
    roomCode,
    presenceMeta: { role: 'participant' },
  });

  const me = state?.me?.participant;
  const myAnswer = state?.me?.myAnswer;
  const round = state?.currentRound;
  const party = state?.party;

  useEffect(() => {
    if (round?.id && round.id !== lastRoundIdRef.current) {
      lastRoundIdRef.current = round.id;
      setTextAnswer('');
      setSubmitMsg('');
      setReplaysUsed(0);
      setIsPlayingAudio(false);
      soundEngine.play('start');
    }
  }, [round?.id]);

  useEffect(() => {
    if (round?.status === 'revealed' && myAnswer) {
      soundEngine.play(myAnswer.is_correct ? 'correct' : 'wrong');
    }
  }, [round?.status, myAnswer?.is_correct]);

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

  async function submitAnswer(value: string) {
    if (!round || submitting || myAnswer) return;
    soundEngine.unlock();
    soundEngine.play('click');
    setSubmitting(true);
    setSubmitMsg('');
    try {
      const res = await fetch('/api/participant/answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roundId: round.id, submittedValue: value }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not submit.');
      setSubmitMsg('Answer locked in!');
      await refresh();
    } catch (err: any) {
      setSubmitMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  function handlePlayClip() {
    const audio = audioRef.current;
    if (!audio || !round) return;
    const maxReplays = round.public_payload.maxReplays || 3;
    if (isPlayingAudio) {
      audio.pause();
      setIsPlayingAudio(false);
      return;
    }
    if (replaysUsed >= maxReplays) return;
    audio.currentTime = 0;
    audio.play().catch(() => {});
    setIsPlayingAudio(true);
    setReplaysUsed((r) => r + 1);
  }

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 gap-4">
        <PixelDuck size={64} className="animate-bounce" />
        <p className="font-pixel text-sm">CONNECTING TO ARCADE...</p>
      </div>
    );
  }

  if (error || !state || !party) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="pixel-box bg-white p-6 max-w-sm text-center space-y-4">
          <p className="font-pixel text-sm text-coralRed">OOPS!</p>
          <p className="font-bold">{error || 'Party not found.'}</p>
          <Link href="/join" className="pixel-btn bg-pastelYellow px-5 py-3 inline-block font-pixel text-xs">
            BACK TO JOIN
          </Link>
        </div>
      </div>
    );
  }

  if (!me) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="pixel-box bg-white p-6 max-w-sm text-center space-y-4">
          <PixelDuck size={56} className="mx-auto" />
          <p className="font-bold">Enter your name to join room <strong>{party.room_code}</strong>!</p>
          <Link href={`/join?code=${party.room_code}`} className="pixel-btn bg-mintGreen px-5 py-3 inline-block font-pixel text-xs">
            ENTER NAME
          </Link>
        </div>
      </div>
    );
  }

  const myBoard = state.leaderboard.find((l) => l.participant_id === me.id);

  return (
    <div className="min-h-screen flex flex-col max-w-lg mx-auto p-4 pb-10 space-y-4">
      <header className="pixel-box bg-white px-4 py-3 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="font-extrabold text-sm truncate">{me.display_name}</p>
          <p className="text-xs font-bold text-ink/70">
            Rank #{myBoard?.rank ?? '-'} • {myBoard?.total_points ?? 0} pts
          </p>
        </div>
        <AudioToggle muted={muted} onToggle={() => setMuted((m) => !m)} />
      </header>

      {connectionStatus !== 'connected' && (
        <div className="pixel-box bg-coralRed text-white px-4 py-2 text-xs font-extrabold flex items-center gap-2">
          <WifiOff className="w-4 h-4" /> Connection unstable—reconnecting automatically...
        </div>
      )}

      {(party.show_leaderboard || party.status === 'finished') && (
        <section className="space-y-4">
          <div className="pixel-box bg-pastelYellow p-4 text-center">
            <h2 className="font-pixel text-base">{party.status === 'finished' ? 'FINAL RESULTS!' : 'LIVE LEADERBOARD'}</h2>
          </div>
          <LeaderboardPanel entries={state.leaderboard} highlightParticipantId={me.id} />
        </section>
      )}

      {!party.show_leaderboard && party.status !== 'finished' && (party.status === 'lobby' || party.current_game === 'none') && (
        <section className="pixel-box bg-white p-7 text-center space-y-5 flex-1 flex flex-col justify-center">
          <div className="flex justify-center gap-3">
            <PixelDuck color="#FFE66D" size={56} className="animate-bounce" />
            <PixelDuck color="#FFB6C1" size={56} className="animate-bounce [animation-delay:200ms]" />
          </div>
          <h1 className="font-pixel text-base leading-relaxed">
            Please wait for the host to start the party!
          </h1>
          <p className="font-extrabold text-ink/75">Get ready! The fun is about to begin!</p>
          <div className="pixel-box bg-babyBlue/50 px-4 py-3 inline-flex items-center justify-center gap-2 mx-auto font-extrabold">
            <Users className="w-5 h-5" /> {state.participants.length} Family Members Ready
          </div>
        </section>
      )}

      {!party.show_leaderboard && party.status === 'ongoing' && party.current_game === 'raffle' && (
        <section className="space-y-4">
          <div className="pixel-box bg-lavender p-4 text-center font-pixel text-sm">RAFFLE RACING!</div>
          <RaffleTrack winnerRecord={state.raffleWinners[0] || null} clockOffsetMs={clockOffsetMs} />
        </section>
      )}

      {!party.show_leaderboard && party.status === 'ongoing' && party.current_game === 'do_not_copy' && round && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="pixel-box bg-pastelPink px-3 py-1.5 font-pixel text-xs">
              ROUND {round.round_number}
            </span>
            <CountdownTimer
              endsAt={round.ends_at}
              status={round.status}
              remainingMsOnPause={round.remaining_ms_on_pause}
              clockOffsetMs={clockOffsetMs}
            />
          </div>

          <div className="pixel-box bg-white p-5 text-center">
            <p className="text-xs font-pixel text-ink/60 mb-2">DO NOT COPY THE HOST!</p>
            <h2 className="text-xl font-black">{round.public_payload.question}</h2>
          </div>

          {round.status !== 'revealed' ? (
            myAnswer ? (
              <div className="pixel-box bg-mintGreen p-6 text-center space-y-2">
                <CheckCircle2 className="w-10 h-10 mx-auto" />
                <p className="font-pixel text-sm">LOCKED IN!</p>
                <p className="font-extrabold text-lg">Your pick: {myAnswer.submitted_value}</p>
                <p className="text-sm font-bold text-ink/70">Waiting for host reveal...</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3">
                {(round.public_payload.choices as string[]).map((choice) => (
                  <button
                    key={choice}
                    disabled={round.status !== 'active' || submitting}
                    onClick={() => submitAnswer(choice)}
                    className="pixel-btn bg-pastelYellow py-5 px-4 font-pixel text-base active:bg-mintGreen"
                  >
                    {choice}
                  </button>
                ))}
              </div>
            )
          ) : (
            <div
              className={`pixel-box p-6 text-center space-y-3 ${
                myAnswer?.is_correct ? 'bg-arcadeGreen text-ink' : 'bg-coralRed text-white'
              }`}
            >
              {myAnswer?.is_correct ? <CheckCircle2 className="w-12 h-12 mx-auto" /> : <XCircle className="w-12 h-12 mx-auto" />}
              <p className="font-pixel text-base">
                {!myAnswer ? 'NO ANSWER' : myAnswer.is_correct ? 'YOU SURVIVED! +1' : 'COPIED THE HOST!'}
              </p>
              <p className="font-extrabold">Host picked: {round.revealed_payload?.hostAnswer}</p>
              {myAnswer && <p className="font-bold">You picked: {myAnswer.submitted_value}</p>}
              <p className="font-pixel text-sm pt-2">TOTAL SCORE: {myBoard?.total_points ?? 0} PTS</p>
            </div>
          )}

          {submitMsg && <p className="text-center text-sm font-extrabold text-ink/80">{submitMsg}</p>}
        </section>
      )}

      {!party.show_leaderboard && party.status === 'ongoing' && party.current_game === 'guess_the_song' && round && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="pixel-box bg-babyBlue px-3 py-1.5 font-pixel text-xs">
              SONG {round.round_number}/{round.public_payload.totalQuestions}
            </span>
            <CountdownTimer
              endsAt={round.ends_at}
              status={round.status}
              remainingMsOnPause={round.remaining_ms_on_pause}
              clockOffsetMs={clockOffsetMs}
            />
          </div>

          <div className="pixel-box bg-white p-5 space-y-3 text-center">
            <Music className="w-8 h-8 mx-auto text-ink" />
            <h2 className="text-lg font-black">{round.public_payload.question}</h2>

            {round.public_payload.audioUrl && (
              <div className="space-y-2 pt-2">
                <audio
                  ref={audioRef}
                  src={round.public_payload.audioUrl}
                  onEnded={() => setIsPlayingAudio(false)}
                />
                <button
                  onClick={handlePlayClip}
                  className="pixel-btn bg-pastelYellow px-5 py-3 font-pixel text-xs inline-flex items-center gap-2"
                >
                  {isPlayingAudio ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  {isPlayingAudio ? 'PAUSE CLIP' : `PLAY CLIP (${replaysUsed}/${round.public_payload.maxReplays || 3})`}
                </button>
              </div>
            )}

            {round.public_payload.clues?.lyrics && (
              <p className="pixel-box bg-cream p-3 text-sm italic font-bold">
                &ldquo;{round.public_payload.clues.lyrics}&rdquo;
              </p>
            )}
            <p className="text-xs font-extrabold text-ink/70">
              Hint: {round.public_payload.clues?.yearHint}
              {round.public_payload.clues?.artistHint ? ` • ${round.public_payload.clues.artistHint}` : ''}
            </p>
          </div>

          {round.status !== 'revealed' ? (
            myAnswer ? (
              <div className="pixel-box bg-mintGreen p-5 text-center space-y-1">
                <p className="font-pixel text-sm">ANSWER SUBMITTED!</p>
                <p className="font-extrabold">{myAnswer.submitted_value}</p>
              </div>
            ) : round.public_payload.format === 'multiple_choice' ? (
              <div className="grid grid-cols-1 gap-3">
                {(round.public_payload.options as string[]).map((opt, idx) => (
                  <button
                    key={opt}
                    disabled={round.status !== 'active' || submitting}
                    onClick={() => submitAnswer(opt)}
                    className="pixel-btn bg-lavender/70 py-4 px-4 text-left font-extrabold text-base flex items-center gap-3"
                  >
                    <span className="font-pixel text-xs bg-white px-2 py-1 border-2 border-ink rounded">
                      {['A', 'B', 'C', 'D'][idx]}
                    </span>
                    <span>{opt}</span>
                  </button>
                ))}
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submitAnswer(textAnswer);
                }}
                className="space-y-3"
              >
                <input
                  value={textAnswer}
                  onChange={(e) => setTextAnswer(e.target.value)}
                  disabled={round.status !== 'active'}
                  placeholder="Type the song title..."
                  className="w-full pixel-box bg-white px-4 py-4 text-lg font-extrabold"
                />
                <button
                  type="submit"
                  disabled={round.status !== 'active' || submitting || !textAnswer.trim()}
                  className="w-full pixel-btn bg-mintGreen py-4 font-pixel text-sm"
                >
                  SUBMIT GUESS
                </button>
              </form>
            )
          ) : (
            <div
              className={`pixel-box p-6 text-center space-y-2 ${
                myAnswer?.is_correct ? 'bg-arcadeGreen text-ink' : 'bg-coralRed text-white'
              }`}
            >
              <p className="font-pixel text-base">{myAnswer?.is_correct ? 'CORRECT! +1' : 'NICE TRY!'}</p>
              <p className="text-xl font-black">{round.revealed_payload?.correctTitle}</p>
              <p className="font-bold">
                by {round.revealed_payload?.correctArtist} ({round.revealed_payload?.releaseYear})
              </p>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
