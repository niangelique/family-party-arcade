'use client';
import React from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { soundEngine } from '@/lib/sound-engine';

export function PixelDuck({ color = '#FFE66D', size = 44, className = '' }: { color?: string; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" className={className} style={{ imageRendering: 'pixelated' }}>
      <rect x="6" y="2" width="5" height="4" fill={color} stroke="#2D2A32" strokeWidth="0.7" />
      <rect x="11" y="4" width="3" height="2" fill="#FF9F1C" stroke="#2D2A32" strokeWidth="0.7" />
      <rect x="9" y="3" width="1.2" height="1.2" fill="#2D2A32" />
      <rect x="3" y="6" width="9" height="5" fill={color} stroke="#2D2A32" strokeWidth="0.7" />
      <rect x="2" y="5" width="2" height="2" fill={color} stroke="#2D2A32" strokeWidth="0.7" />
      <rect x="5" y="7" width="4" height="2" fill="#FFFFFF" opacity="0.5" />
      <rect x="5" y="11" width="1.5" height="2" fill="#FF9F1C" />
      <rect x="8.5" y="11" width="1.5" height="2" fill="#FF9F1C" />
    </svg>
  );
}

export function PixelTrophy({ place }: { place: 1 | 2 | 3 }) {
  const fill = place === 1 ? '#FFD700' : place === 2 ? '#D9E2EC' : '#E09F5A';
  return (
    <svg width="34" height="34" viewBox="0 0 16 16" style={{ imageRendering: 'pixelated' }}>
      <rect x="4" y="2" width="8" height="6" fill={fill} stroke="#2D2A32" strokeWidth="0.8" />
      <rect x="2" y="3" width="2" height="3" fill={fill} stroke="#2D2A32" strokeWidth="0.7" />
      <rect x="12" y="3" width="2" height="3" fill={fill} stroke="#2D2A32" strokeWidth="0.7" />
      <rect x="7" y="8" width="2" height="3" fill={fill} stroke="#2D2A32" strokeWidth="0.7" />
      <rect x="4" y="11" width="8" height="2.5" fill="#2D2A32" />
    </svg>
  );
}

export function AudioToggle({ muted, onToggle }: { muted: boolean; onToggle: () => void }) {
  return (
    <button
      onClick={() => {
        soundEngine.unlock();
        onToggle();
      }}
      className="pixel-btn bg-pastelYellow px-3 py-2 flex items-center gap-2 text-xs font-extrabold"
      aria-label="Toggle Audio"
    >
      {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
      <span>{muted ? 'MUTED' : 'SFX ON'}</span>
    </button>
  );
}
