'use client';
import { motion } from 'framer-motion';
import type { LeaderboardEntry } from '@/lib/types';
import { PixelTrophy } from './PixelUI';

export function LeaderboardPanel({
  entries,
  highlightParticipantId,
  projectorMode = false,
}: {
  entries: LeaderboardEntry[];
  highlightParticipantId?: string;
  projectorMode?: boolean;
}) {
  const visible = projectorMode ? entries.slice(0, 10) : entries;

  return (
    <div className="space-y-3 w-full">
      {visible.length === 0 && (
        <div className="pixel-box bg-white p-6 text-center text-ink/70 font-bold">
          No players on the board yet!
        </div>
      )}
      {visible.map((item) => {
        const isMe = highlightParticipantId === item.participant_id;
        const bg =
          item.rank === 1
            ? 'bg-pastelYellow'
            : item.rank === 2
            ? 'bg-babyBlue/70'
            : item.rank === 3
            ? 'bg-pastelPink/70'
            : isMe
            ? 'bg-mintGreen'
            : 'bg-white';

        return (
          <motion.div
            key={item.participant_id}
            layout
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className={`pixel-box ${bg} flex items-center justify-between ${
              projectorMode ? 'px-6 py-4 text-2xl' : 'px-4 py-3 text-base'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 flex justify-center shrink-0">
                {item.rank <= 3 ? (
                  <PixelTrophy place={item.rank as 1 | 2 | 3} />
                ) : (
                  <span className="font-pixel text-sm">#{item.rank}</span>
                )}
              </div>
              <div className="truncate">
                <p className="font-extrabold truncate">
                  {item.display_name} {isMe && <span className="text-xs bg-ink text-cream px-2 py-0.5 rounded ml-1">YOU</span>}
                </p>
                <p className={`${projectorMode ? 'text-sm' : 'text-xs'} text-ink/70 font-bold`}>
                  DNC: {item.breakdown.do_not_copy} pts • Songs: {item.breakdown.guess_the_song} pts
                </p>
              </div>
            </div>
            <div className="font-pixel text-right shrink-0 ml-3">
              {item.total_points} <span className="text-xs font-sans font-black">PTS</span>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
