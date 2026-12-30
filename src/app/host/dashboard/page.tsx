'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import {
  Crown, ExternalLink, Gamepad2, LogOut, Music, Pause, Play, Plus, RefreshCw, Trophy, Tv, Users, Trash2, Pencil,
} from 'lucide-react';
import { usePartySync } from '@/hooks/usePartySync';
import { LeaderboardPanel } from '@/components/LeaderboardPanel';
import { CountdownTimer } from '@/components/CountdownTimer';
import type { Song } from '@/lib/types';

export default function HostDashboardPage() {
  const router = useRouter();
  const [roomCode, setRoomCode] = useState<string>('');
  const [partyTitle, setPartyTitle] = useState('Family Reunion 2026!');
  const [activeTab, setActiveTab] = useState<'overview' | 'raffle' | 'dnc' | 'gts' | 'leaderboard'>('overview');
  const [notice, setNotice] = useState('');

  const [raffleName, setRaffleName] = useState('');
  const [raffleBulk, setRaffleBulk] = useState('');
  const [useAllPlayers, setUseAllPlayers] = useState(true);
  const [excludeWinners, setExcludeWinners] = useState(true);

  const [dncQuestion, setDncQuestion] = useState('Do NOT pick the same hand as the Host!');
  const [dncChoicesText, setDncChoicesText] = useState('ROCK, PAPER, SCISSORS');
  const [dncHostPick, setDncHostPick] = useState('ROCK');
  const [dncRandomize, setDncRandomize] = useState(false);
  const [dncTimeLimit, setDncTimeLimit] = useState(15);
  const [dncTotalRounds, setDncTotalRounds] = useState(5);

  const [songs, setSongs] = useState<Song[]>([]);
  const [gtsGenre, setGtsGenre] = useState('ALL');
  const [gtsLang, setGtsLang] = useState('ALL');
  const [gtsDiff, setGtsDiff] = useState('ALL');
  const [gtsYearFrom, setGtsYearFrom] = useState('');
  const [gtsYearTo, setGtsYearTo] = useState('');
  const [gtsFormat, setGtsFormat] = useState<'multiple_choice' | 'fill_in_blank'>('multiple_choice');
  const [gtsCount, setGtsCount] = useState(8);
  const [gtsTime, setGtsTime] = useState(25);
  const [bulkSongsText, setBulkSongsText] = useState('');
  const [newSong, setNewSong] = useState({
    title: '', artist: '', release_year: 2010, genre: 'OPM', language: 'Filipino',
    difficulty: 'easy', lyrics_clue: '', artist_hint: '', audio_url: '',
  });

  useEffect(() => {
    fetch('/api/host/party')
      .then((r) => r.json())
      .then((d) => {
        if (d.parties?.[0]?.room_code) setRoomCode(d.parties[0].room_code);
      });
    loadSongs();
  }, []);

  async function loadSongs() {
    const res = await fetch('/api/host/songs');
    if (res.ok) {
      const d = await res.json();
      setSongs(d.songs || []);
    }
  }

  const { state, clockOffsetMs, onlineIds, refresh } = usePartySync({
    roomCode,
    presenceKey: 'host-ipad',
    presenceMeta: { role: 'host' },
  });

  const party = state?.party;
  const round = state?.currentRound;

  async function createNewParty() {
    const res = await fetch('/api/host/party', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: partyTitle }),
    });
    const d = await res.json();
    if (d.party?.room_code) {
      setRoomCode(d.party.room_code);
      setNotice(`Created room ${d.party.room_code}!`);
    }
  }

  async function patchParty(payload: Record<string, unknown>) {
    if (!party) return;
    await fetch(`/api/host/party/${party.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    refresh();
  }

  async function handleRaffleAction(payload: Record<string, unknown>) {
    if (!party) return;
    const res = await fetch('/api/host/raffle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ partyId: party.id, ...payload }),
    });
    const d = await res.json();
    if (!res.ok) setNotice(d.error || 'Raffle action failed.');
    else setNotice('Raffle updated!');
    refresh();
  }

  async function handleDncAction(payload: Record<string, unknown>) {
    if (!party) return;
    const res = await fetch('/api/host/dnc', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ partyId: party.id, ...payload }),
    });
    const d = await res.json();
    if (!res.ok) setNotice(d.error || 'Do Not Copy error.');
    else setNotice('Do Not Copy round updated!');
    refresh();
  }

  async function handleGtsAction(payload: Record<string, unknown>) {
    if (!party) return;
    const res = await fetch('/api/host/gts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ partyId: party.id, ...payload }),
    });
    const d = await res.json();
    if (!res.ok) setNotice(d.error || 'Guess the Song error.');
    else setNotice(d.finished ? 'Song quiz finished!' : 'Guess the Song updated!');
    refresh();
  }

  async function handleUploadAudio(file: File) {
    const fd = new FormData();
    fd.append('audio', file);
    const res = await fetch('/api/host/songs', { method: 'POST', body: fd });
    const d = await res.json();
    if (d.audioUrl) {
      setNewSong((s) => ({ ...s, audio_url: d.audioUrl }));
      setNotice('Audio clip uploaded!');
    }
  }

  async function handleAddSong(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/host/songs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newSong),
    });
    if (res.ok) {
      setNewSong({
        title: '', artist: '', release_year: 2010, genre: 'OPM', language: 'Filipino',
        difficulty: 'easy', lyrics_clue: '', artist_hint: '', audio_url: '',
      });
      loadSongs();
      setNotice('Song added to database!');
    }
  }

  async function handleBulkImportSongs() {
    if (!bulkSongsText.trim()) return;
    const res = await fetch('/api/host/songs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'bulk_import', rawLines: bulkSongsText }),
    });
    const d = await res.json();
    if (res.ok) {
      setBulkSongsText('');
      loadSongs();
      setNotice(`Imported ${d.imported} songs!`);
    } else {
      setNotice(d.error || 'Import failed.');
    }
  }

  async function handleDeleteSong(id: string) {
    await fetch(`/api/host/songs?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    loadSongs();
  }

  const joinUrl =
    typeof window !== 'undefined' && party
      ? `${window.location.origin}/join?code=${party.room_code}`
      : '';
  const projectorUrl = party ? `/display/${party.room_code}` : '#';
  const parsedChoices = dncChoicesText.split(',').map((c) => c.trim()).filter(Boolean);

  return (
    <div className="min-h-screen p-4 md:p-6 max-w-[1440px] mx-auto space-y-5">
      <header className="pixel-box bg-white p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 pixel-box bg-pastelYellow flex items-center justify-center">
            <Crown className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-pixel text-sm md:text-base">HOST CONTROL CENTER</h1>
            <p className="text-xs font-extrabold text-ink/70">
              {party ? `Room ${party.room_code} • Status: ${party.status.toUpperCase()} • Online: ${onlineIds.size}/${state?.participants.length || 0}` : 'Click "+ NEW PARTY" below to begin!'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {party && (
            <Link
              href={projectorUrl}
              target="_blank"
              className="pixel-btn bg-babyBlue px-4 py-2.5 text-xs font-pixel flex items-center gap-2"
            >
              <Tv className="w-4 h-4" /> OPEN TV PROJECTOR <ExternalLink className="w-3 h-3" />
            </Link>
          )}
          <button
            onClick={async () => {
              await fetch('/api/host/logout', { method: 'POST' });
              router.push('/host/login');
            }}
            className="pixel-btn bg-pastelPink px-3 py-2.5 text-xs font-extrabold flex items-center gap-1"
          >
            <LogOut className="w-4 h-4" /> LOGOUT
          </button>
        </div>
      </header>

      {notice && (
        <div className="pixel-box bg-mintGreen px-4 py-2.5 text-sm font-extrabold flex justify-between">
          <span>{notice}</span>
          <button onClick={() => setNotice('')} className="underline">Dismiss</button>
        </div>
      )}

      <nav className="grid grid-cols-5 gap-2">
        {[
          { id: 'overview', label: 'LOBBY & QR', icon: Users },
          { id: 'raffle', label: '1. RAFFLE', icon: Gamepad2 },
          { id: 'dnc', label: '2. DO NOT COPY', icon: Play },
          { id: 'gts', label: '3. GUESS SONG', icon: Music },
          { id: 'leaderboard', label: 'LEADERBOARD', icon: Trophy },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`pixel-btn py-3.5 px-2 font-pixel text-[10px] md:text-xs flex items-center justify-center gap-2 ${
              activeTab === tab.id ? 'bg-pastelYellow' : 'bg-white'
            }`}
          >
            <tab.icon className="w-4 h-4 shrink-0" />
            <span className="truncate">{tab.label}</span>
          </button>
        ))}
      </nav>

      <div className="grid grid-cols-12 gap-5">
        <div className="col-span-12 lg:col-span-8 space-y-5">
          {activeTab === 'overview' && (
            <div className="space-y-5">
              <div className="pixel-box bg-white p-5 space-y-4">
                <h2 className="font-pixel text-sm">PARTY SESSION CONTROLS</h2>
                <div className="flex flex-wrap gap-3">
                  <input
                    value={partyTitle}
                    onChange={(e) => setPartyTitle(e.target.value)}
                    className="flex-1 pixel-box bg-cream px-4 py-2.5 font-bold"
                  />
                  <button onClick={createNewParty} className="pixel-btn bg-mintGreen px-5 py-2.5 font-pixel text-xs">
                    + NEW PARTY
                  </button>
                </div>

                {party && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                    <button
                      onClick={() => patchParty({ status: 'lobby', current_game: 'none', show_leaderboard: false, eventMessage: 'Returned to Waiting Lobby' })}
                      className="pixel-btn bg-babyBlue py-3 font-extrabold text-xs"
                    >
                      RETURN TO LOBBY
                    </button>
                    <button
                      onClick={() => patchParty({ show_leaderboard: !party.show_leaderboard })}
                      className="pixel-btn bg-pastelYellow py-3 font-extrabold text-xs"
                    >
                      {party.show_leaderboard ? 'HIDE BOARD ON TV' : 'SHOW BOARD ON TV'}
                    </button>
                    <button
                      onClick={() => patchParty({ audio_muted: !party.audio_muted })}
                      className="pixel-btn bg-lavender py-3 font-extrabold text-xs"
                    >
                      {party.audio_muted ? 'UNMUTE ALL AUDIO' : 'MUTE ALL AUDIO'}
                    </button>
                    <button
                      onClick={() => {
                        if (confirm('End the entire party and show Grand Champion fireworks?')) {
                          patchParty({ status: 'finished', show_leaderboard: true, eventMessage: 'Party ended! Grand Champion announced!' });
                        }
                      }}
                      className="pixel-btn bg-coralRed text-white py-3 font-extrabold text-xs"
                    >
                      END PARTY
                    </button>
                  </div>
                )}
              </div>

              <div className="pixel-box bg-white p-5 space-y-3">
                <h3 className="font-pixel text-xs">PARTICIPANTS ({state?.participants.length || 0})</h3>
                <div className="flex flex-wrap gap-2 max-h-60 overflow-y-auto">
                  {(state?.participants || []).map((p) => (
                    <span key={p.id} className="pixel-box bg-cream px-3 py-1.5 text-sm font-extrabold flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full ${onlineIds.has(p.id) ? 'bg-arcadeGreen' : 'bg-ink/30'}`} />
                      {p.display_name}
                    </span>
                  ))}
                  {(!state?.participants || state.participants.length === 0) && (
                    <p className="text-sm font-bold text-ink/60">No players yet—have family scan the QR code!</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'raffle' && (
            <div className="pixel-box bg-white p-5 space-y-4">
              <h2 className="font-pixel text-sm">GAME 1: RAFFLE RACING</h2>
              <div className="flex flex-wrap gap-4 text-sm font-extrabold">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={useAllPlayers} onChange={(e) => setUseAllPlayers(e.target.checked)} />
                  Use All Joined Party Participants ({state?.participants.length || 0})
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={excludeWinners} onChange={(e) => setExcludeWinners(e.target.checked)} />
                  Exclude Previous Winners
                </label>
              </div>

              {!useAllPlayers && (
                <div className="space-y-3 bg-cream p-4 rounded-xl border-2 border-ink">
                  <div className="flex gap-2">
                    <input
                      value={raffleName}
                      onChange={(e) => setRaffleName(e.target.value)}
                      placeholder="Add single name..."
                      className="flex-1 pixel-box bg-white px-3 py-2 font-bold"
                    />
                    <button
                      onClick={() => {
                        handleRaffleAction({ action: 'add_entry', displayName: raffleName });
                        setRaffleName('');
                      }}
                      className="pixel-btn bg-mintGreen px-4 font-extrabold text-xs"
                    >
                      <Plus className="w-4 h-4 inline" /> ADD
                    </button>
                  </div>
                  <textarea
                    value={raffleBulk}
                    onChange={(e) => setRaffleBulk(e.target.value)}
                    placeholder="Or paste names (one per line or comma-separated)..."
                    rows={3}
                    className="w-full pixel-box bg-white p-3 text-sm font-bold"
                  />
                  <button
                    onClick={() => {
                      handleRaffleAction({ action: 'bulk_import', rawText: raffleBulk });
                      setRaffleBulk('');
                    }}
                    className="pixel-btn bg-babyBlue px-4 py-2 text-xs font-extrabold"
                  >
                    IMPORT NAME LIST
                  </button>

                  <div className="flex flex-wrap gap-2 pt-2">
                    {(state?.raffleEntries || []).map((e) => (
                      <span key={e.id} className="pixel-box bg-white px-3 py-1 text-xs font-extrabold flex items-center gap-2">
                        {e.display_name}
                        <button
                          title="Edit name"
                          onClick={() => {
                            const updated = prompt('Edit racer name:', e.display_name);
                            if (updated && updated.trim()) {
                              handleRaffleAction({ action: 'edit_entry', entryId: e.id, displayName: updated.trim() });
                            }
                          }}
                        >
                          <Pencil className="w-3.5 h-3.5 text-ink/70" />
                        </button>
                        <button title="Remove" onClick={() => handleRaffleAction({ action: 'remove_entry', entryId: e.id })}>
                          <Trash2 className="w-3.5 h-3.5 text-coralRed" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <button
                onClick={() =>
                  handleRaffleAction({
                    action: 'start_race',
                    useAllParticipants: useAllPlayers,
                    excludePreviousWinners: excludeWinners,
                  })
                }
                className="w-full pixel-btn bg-pastelYellow py-4 font-pixel text-sm"
              >
                START RAFFLE RACE ON TV!
              </button>

              <div className="pt-2">
                <h3 className="font-pixel text-xs mb-2">PREVIOUS WINNERS</h3>
                <div className="flex flex-wrap gap-2">
                  {(state?.raffleWinners || []).map((w) => (
                    <span key={w.id} className="pixel-box bg-pastelYellow/70 px-3 py-1.5 text-xs font-extrabold">
                      🏆 {w.winner_name}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'dnc' && (
            <div className="pixel-box bg-white p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-pixel text-sm">GAME 2: DO NOT COPY THE HOST!</h2>
                {round?.game_type === 'do_not_copy' && (
                  <CountdownTimer
                    endsAt={round.ends_at}
                    status={round.status}
                    remainingMsOnPause={round.remaining_ms_on_pause}
                    clockOffsetMs={clockOffsetMs}
                  />
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-pixel">QUESTION</label>
                  <input value={dncQuestion} onChange={(e) => setDncQuestion(e.target.value)} className="w-full pixel-box bg-cream px-3 py-2 font-bold mt-1" />
                </div>
                <div>
                  <label className="text-xs font-pixel">CHOICES (COMMA SEPARATED)</label>
                  <input value={dncChoicesText} onChange={(e) => setDncChoicesText(e.target.value)} className="w-full pixel-box bg-cream px-3 py-2 font-bold mt-1" />
                </div>
                <div>
                  <label className="text-xs font-pixel">TIME LIMIT (SEC)</label>
                  <input type="number" value={dncTimeLimit} onChange={(e) => setDncTimeLimit(Number(e.target.value))} className="w-full pixel-box bg-cream px-3 py-2 font-bold mt-1" />
                </div>
                <div>
                  <label className="text-xs font-pixel">TOTAL ROUNDS</label>
                  <input type="number" value={dncTotalRounds} onChange={(e) => setDncTotalRounds(Number(e.target.value))} className="w-full pixel-box bg-cream px-3 py-2 font-bold mt-1" />
                </div>
              </div>

              <div className="pixel-box bg-pastelPink/40 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="font-pixel text-xs">HOST SECRET ANSWER (HIDDEN FROM TV & PHONES)</p>
                  <label className="text-xs font-extrabold flex items-center gap-1">
                    <input type="checkbox" checked={dncRandomize} onChange={(e) => setDncRandomize(e.target.checked)} />
                    Auto-Randomize
                  </label>
                </div>
                {!dncRandomize && (
                  <div className="flex flex-wrap gap-2">
                    {parsedChoices.map((c) => (
                      <button
                        key={c}
                        onClick={() => setDncHostPick(c)}
                        className={`pixel-btn px-4 py-2.5 font-pixel text-xs ${dncHostPick === c ? 'bg-coralRed text-white' : 'bg-white'}`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  onClick={() =>
                    handleDncAction({
                      action: 'start_round',
                      question: dncQuestion,
                      choices: parsedChoices,
                      hostAnswer: dncHostPick,
                      randomizeHostAnswer: dncRandomize,
                      timeLimit: dncTimeLimit,
                      totalRounds: dncTotalRounds,
                    })
                  }
                  className="pixel-btn bg-mintGreen py-3.5 font-pixel text-xs"
                >
                  START ROUND
                </button>
                <button
                  disabled={!round || round.game_type !== 'do_not_copy' || round.status === 'revealed'}
                  onClick={() =>
                    handleDncAction({
                      action: round?.status === 'paused' ? 'resume_round' : 'pause_round',
                      roundId: round?.id,
                    })
                  }
                  className="pixel-btn bg-babyBlue py-3.5 font-pixel text-xs flex items-center justify-center gap-2"
                >
                  {round?.status === 'paused' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                  {round?.status === 'paused' ? 'RESUME' : 'PAUSE'}
                </button>
                <button
                  disabled={!round || round.game_type !== 'do_not_copy' || round.status === 'revealed'}
                  onClick={() => handleDncAction({ action: 'reveal_round', roundId: round?.id })}
                  className="pixel-btn bg-pastelYellow py-3.5 font-pixel text-xs"
                >
                  REVEAL & SCORE
                </button>
              </div>
            </div>
          )}

          {activeTab === 'gts' && (
            <div className="space-y-5">
              <div className="pixel-box bg-white p-5 space-y-4">
                <h2 className="font-pixel text-sm">GAME 3: GUESS THE SONG — FILTERS & CONTROLS</h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm font-bold">
                  <select value={gtsGenre} onChange={(e) => setGtsGenre(e.target.value)} className="pixel-box bg-cream p-2.5">
                    <option value="ALL">All Genres</option>
                    {['Pop', 'OPM', 'Rock', 'Alternative', 'Hip-hop', 'R&B', 'Ballad', 'K-pop', 'Other'].map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                  <select value={gtsLang} onChange={(e) => setGtsLang(e.target.value)} className="pixel-box bg-cream p-2.5">
                    <option value="ALL">All Languages</option>
                    {['Filipino', 'English', 'Korean', 'Japanese', 'Other'].map((l) => (
                      <option key={l} value={l}>{l}</option>
                    ))}
                  </select>
                  <select value={gtsDiff} onChange={(e) => setGtsDiff(e.target.value)} className="pixel-box bg-cream p-2.5">
                    <option value="ALL">All Difficulties</option>
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                  <input placeholder="Year From (e.g. 2000)" value={gtsYearFrom} onChange={(e) => setGtsYearFrom(e.target.value)} className="pixel-box bg-cream p-2.5" />
                  <input placeholder="Year To (e.g. 2020)" value={gtsYearTo} onChange={(e) => setGtsYearTo(e.target.value)} className="pixel-box bg-cream p-2.5" />
                  <select value={gtsFormat} onChange={(e) => setGtsFormat(e.target.value as any)} className="pixel-box bg-cream p-2.5">
                    <option value="multiple_choice">Multiple Choice (4)</option>
                    <option value="fill_in_blank">Fill in the Blank</option>
                  </select>
                  <input type="number" placeholder="Questions" value={gtsCount} onChange={(e) => setGtsCount(Number(e.target.value))} className="pixel-box bg-cream p-2.5" />
                  <input type="number" placeholder="Time (sec)" value={gtsTime} onChange={(e) => setGtsTime(Number(e.target.value))} className="pixel-box bg-cream p-2.5" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    onClick={() =>
                      handleGtsAction({
                        action: 'start_session',
                        filters: { genre: gtsGenre, language: gtsLang, difficulty: gtsDiff, yearFrom: gtsYearFrom || undefined, yearTo: gtsYearTo || undefined },
                        questions: gtsCount,
                        timeLimit: gtsTime,
                        format: gtsFormat,
                      })
                    }
                    className="pixel-btn bg-lavender py-3.5 font-pixel text-xs"
                  >
                    1. BUILD PLAYLIST
                  </button>
                  <button
                    onClick={() => handleGtsAction({ action: 'next_question' })}
                    className="pixel-btn bg-mintGreen py-3.5 font-pixel text-xs"
                  >
                    2. NEXT SONG
                  </button>
                  <button
                    disabled={!round || round.game_type !== 'guess_the_song' || round.status === 'revealed'}
                    onClick={() => handleGtsAction({ action: 'reveal_question', roundId: round?.id })}
                    className="pixel-btn bg-pastelYellow py-3.5 font-pixel text-xs"
                  >
                    3. REVEAL ANSWER
                  </button>
                </div>
              </div>

              <form onSubmit={handleAddSong} className="pixel-box bg-white p-5 space-y-3">
                <h3 className="font-pixel text-xs">ADD SONG TO LIBRARY ({songs.length} TOTAL)</h3>
                <p className="text-xs font-bold text-ink/70">Upload only audio clips you have permission to use, or use lyrics & artist hints.</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm font-bold">
                  <input required placeholder="Song Title" value={newSong.title} onChange={(e) => setNewSong({ ...newSong, title: e.target.value })} className="pixel-box bg-cream p-2" />
                  <input required placeholder="Artist" value={newSong.artist} onChange={(e) => setNewSong({ ...newSong, artist: e.target.value })} className="pixel-box bg-cream p-2" />
                  <input type="number" required placeholder="Year" value={newSong.release_year} onChange={(e) => setNewSong({ ...newSong, release_year: Number(e.target.value) })} className="pixel-box bg-cream p-2" />
                  <select value={newSong.genre} onChange={(e) => setNewSong({ ...newSong, genre: e.target.value })} className="pixel-box bg-cream p-2">
                    {['Pop', 'OPM', 'Rock', 'Alternative', 'Hip-hop', 'R&B', 'Ballad', 'K-pop', 'Other'].map((g) => <option key={g}>{g}</option>)}
                  </select>
                  <select value={newSong.language} onChange={(e) => setNewSong({ ...newSong, language: e.target.value })} className="pixel-box bg-cream p-2">
                    {['Filipino', 'English', 'Korean', 'Japanese', 'Other'].map((l) => <option key={l}>{l}</option>)}
                  </select>
                  <select value={newSong.difficulty} onChange={(e) => setNewSong({ ...newSong, difficulty: e.target.value })} className="pixel-box bg-cream p-2">
                    <option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
                  </select>
                </div>
                <input placeholder="Lyrics clue snippet (optional)" value={newSong.lyrics_clue} onChange={(e) => setNewSong({ ...newSong, lyrics_clue: e.target.value })} className="w-full pixel-box bg-cream p-2 text-sm font-bold" />
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={(e) => e.target.files?.[0] && handleUploadAudio(e.target.files[0])}
                    className="text-xs font-bold"
                  />
                  <button type="submit" className="pixel-btn bg-mintGreen px-5 py-2.5 font-pixel text-xs ml-auto">
                    SAVE SONG
                  </button>
                </div>
              </form>

              <div className="pixel-box bg-white p-5 space-y-3">
                <h3 className="font-pixel text-xs">BULK IMPORT OR MANAGE SONGS</h3>
                <textarea
                  value={bulkSongsText}
                  onChange={(e) => setBulkSongsText(e.target.value)}
                  rows={3}
                  placeholder="One song per line: Title | Artist | Year | Genre | Language | Difficulty | Lyrics Clue"
                  className="w-full pixel-box bg-cream p-2.5 text-xs font-bold"
                />
                <button onClick={handleBulkImportSongs} className="pixel-btn bg-babyBlue px-4 py-2 text-xs font-extrabold">
                  IMPORT SONG LINES
                </button>
                <div className="max-h-56 overflow-y-auto space-y-2 pt-2">
                  {songs.map((s) => (
                    <div key={s.id} className="flex items-center justify-between bg-cream px-3 py-2 rounded-lg border border-ink/20 text-xs font-bold">
                      <span>{s.title} — {s.artist} ({s.release_year}, {s.genre}/{s.language})</span>
                      <button onClick={() => handleDeleteSong(s.id)} className="text-coralRed p-1">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'leaderboard' && (
            <div className="pixel-box bg-white p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-pixel text-sm">PARTY LEADERBOARD</h2>
                <button
                  onClick={() => {
                    if (confirm('Reset ALL scores for this party? This cannot be undone.')) {
                      patchParty({ action: 'reset_scores' });
                    }
                  }}
                  className="pixel-btn bg-coralRed text-white px-4 py-2 text-xs font-extrabold flex items-center gap-1"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> RESET SCORES
                </button>
              </div>
              <LeaderboardPanel entries={state?.leaderboard || []} />
            </div>
          )}
        </div>

        <aside className="col-span-12 lg:col-span-4 space-y-5">
          {party && (
            <div className="pixel-box bg-white p-5 text-center space-y-3">
              <p className="font-pixel text-xs">LATECOMER JOIN QR</p>
              <div className="inline-block p-3 bg-cream rounded-xl border-2 border-ink">
                <QRCodeSVG value={joinUrl} size={170} />
              </div>
              <p className="font-pixel text-xl">{party.room_code}</p>
            </div>
          )}

          <div className="pixel-box bg-white p-5 space-y-3">
            <h3 className="font-pixel text-xs">LIVE PARTY ACTIVITY</h3>
            <div className="space-y-2 max-h-64 overflow-y-auto text-xs font-bold">
              {(state?.recentEvents || []).map((ev) => (
                <div key={ev.id} className="bg-cream p-2.5 rounded-lg border border-ink/20">
                  {ev.message}
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
