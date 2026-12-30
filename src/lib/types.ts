export type PartyStatus = 'not_started' | 'lobby' | 'ongoing' | 'finished';
export type GameType = 'none' | 'raffle' | 'do_not_copy' | 'guess_the_song';
export type RoundStatus = 'pending' | 'active' | 'paused' | 'locked' | 'revealed';

export interface Party {
  id: string;
  room_code: string;
  title: string;
  status: PartyStatus;
  current_game: GameType;
  active_session_id: string | null;
  show_leaderboard: boolean;
  audio_muted: boolean;
  created_at: string;
}

export interface Participant {
  id: string;
  party_id: string;
  display_name: string;
  avatar_seed: number;
  is_connected: boolean;
  joined_at: string;
}

export interface GameRound {
  id: string;
  session_id: string;
  party_id: string;
  round_number: number;
  game_type: Exclude<GameType, 'none'>;
  status: RoundStatus;
  public_payload: Record<string, any>;
  revealed_payload: Record<string, any> | null;
  duration_seconds: number;
  ends_at: string | null;
  remaining_ms_on_pause: number | null;
}

export interface LeaderboardEntry {
  participant_id: string;
  display_name: string;
  avatar_seed: number;
  total_points: number;
  rank: number;
  breakdown: {
    raffle: number;
    do_not_copy: number;
    guess_the_song: number;
  };
}

export interface RaffleEntry {
  id: string;
  party_id: string;
  participant_id: string | null;
  display_name: string;
  avatar_color: string;
  is_active: boolean;
}

export interface RacerCurve {
  id: string;
  name: string;
  color: string;
  isWinner: boolean;
  checkpoints: number[];
}

export interface RaffleWinner {
  id: string;
  party_id: string;
  entry_id: string | null;
  winner_name: string;
  avatar_color: string;
  race_data: {
    raceId: string;
    startedAt: string;
    durationMs: number;
    racers: RacerCurve[];
  };
  drawn_at: string;
}

export interface Song {
  id: string;
  title: string;
  artist: string;
  release_year: number;
  genre: string;
  language: string;
  difficulty: 'easy' | 'medium' | 'hard';
  audio_url: string | null;
  clip_duration: number;
  lyrics_clue: string | null;
  artist_hint: string | null;
  extra_hint: string | null;
}

export interface PartyHydratedState {
  serverNow: number;
  party: Party;
  participants: Participant[];
  activeSession: any | null;
  currentRound: GameRound | null;
  leaderboard: LeaderboardEntry[];
  raffleEntries: RaffleEntry[];
  raffleWinners: RaffleWinner[];
  recentEvents: { id: string; event_type: string; message: string; created_at: string }[];
  me?: {
    participant: Participant;
    myAnswer: { submitted_value: string; is_correct: boolean | null; points_awarded: number } | null;
  } | null;
  roundStats?: {
    totalSubmissions: number;
    distribution?: Record<string, number>;
  };
}
