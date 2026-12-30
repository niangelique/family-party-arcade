import { randomInt, randomUUID } from 'crypto';
import type { LeaderboardEntry, Participant, RacerCurve } from './types';

export const DUCK_COLORS = [
  '#FFE66D', '#A8D8EA', '#FFB6C1', '#D4BBFC', '#B8F2E6', '#FFCC99', '#C7F9CC', '#FDE2E4',
];

export function generateRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += alphabet[randomInt(0, alphabet.length)];
  return code;
}

export function buildRaffleRace(entries: { id: string; display_name: string; avatar_color: string }[]) {
  if (entries.length === 0) throw new Error('At least one raffle entry is required.');
  const winnerIdx = randomInt(0, entries.length);
  const winner = entries[winnerIdx];

  const racers: RacerCurve[] = entries.map((entry, idx) => {
    const isWinner = idx === winnerIdx;
    const checkpoints: number[] = [0];
    let progress = 0;

    for (let step = 1; step <= 8; step++) {
      const target = (step / 9) * (isWinner ? 90 : 84);
      const jitter = randomInt(-7, 9);
      progress = Math.max(progress + 4, Math.min(93, Math.round(target + jitter)));
      checkpoints.push(progress);
    }
    checkpoints.push(isWinner ? 100 : randomInt(78, 96));

    return {
      id: entry.id,
      name: entry.display_name,
      color: entry.avatar_color || DUCK_COLORS[idx % DUCK_COLORS.length],
      isWinner,
      checkpoints,
    };
  });

  return {
    winner,
    raceData: {
      raceId: randomUUID(),
      startedAt: new Date(Date.now() + 3500).toISOString(),
      durationMs: 7500,
      racers,
    },
  };
}

export function evaluateDoNotCopy(submitted: string, hostAnswer: string, pointsPerRound: number) {
  const normSub = submitted.trim().toUpperCase();
  const normHost = hostAnswer.trim().toUpperCase();
  const survived = normSub.length > 0 && normSub !== normHost;
  return {
    isCorrect: survived,
    pointsAwarded: survived ? pointsPerRound : 0,
  };
}

export function normalizeSongAnswer(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshtein(a: string, b: string): number {
  const dp: number[][] = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
  }
  return dp[a.length][b.length];
}

export function evaluateGuessTheSong(
  submitted: string,
  secret: { format: 'multiple_choice' | 'fill_in_blank'; correctTitle: string; correctArtist: string; acceptArtist?: boolean },
  pointsPerQuestion: number
) {
  if (secret.format === 'multiple_choice') {
    const ok = normalizeSongAnswer(submitted) === normalizeSongAnswer(secret.correctTitle);
    return { isCorrect: ok, pointsAwarded: ok ? pointsPerQuestion : 0 };
  }

  const guess = normalizeSongAnswer(submitted);
  if (!guess) return { isCorrect: false, pointsAwarded: 0 };

  const targets = [normalizeSongAnswer(secret.correctTitle)];
  if (secret.acceptArtist) targets.push(normalizeSongAnswer(secret.correctArtist));

  const matched = targets.some((target) => {
    if (!target) return false;
    if (guess === target) return true;
    const maxTypos = target.length >= 10 ? 2 : target.length >= 5 ? 1 : 0;
    return levenshtein(guess, target) <= maxTypos;
  });

  return { isCorrect: matched, pointsAwarded: matched ? pointsPerQuestion : 0 };
}

export function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randomInt(0, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function computeLeaderboard(
  participants: Participant[],
  scores: { participant_id: string; game_type: string; points: number }[]
): LeaderboardEntry[] {
  const map = new Map<string, LeaderboardEntry>();
  for (const p of participants) {
    map.set(p.id, {
      participant_id: p.id,
      display_name: p.display_name,
      avatar_seed: p.avatar_seed,
      total_points: 0,
      rank: 1,
      breakdown: { raffle: 0, do_not_copy: 0, guess_the_song: 0 },
    });
  }
  for (const s of scores) {
    const entry = map.get(s.participant_id);
    if (!entry) continue;
    entry.total_points += s.points;
    if (s.game_type === 'raffle') entry.breakdown.raffle += s.points;
    if (s.game_type === 'do_not_copy') entry.breakdown.do_not_copy += s.points;
    if (s.game_type === 'guess_the_song') entry.breakdown.guess_the_song += s.points;
  }

  const sorted = Array.from(map.values()).sort(
    (a, b) => b.total_points - a.total_points || a.display_name.localeCompare(b.display_name)
  );

  let currentRank = 1;
  sorted.forEach((entry, idx) => {
    if (idx > 0 && entry.total_points < sorted[idx - 1].total_points) {
      currentRank = idx + 1;
    }
    entry.rank = currentRank;
  });

  return sorted;
}
