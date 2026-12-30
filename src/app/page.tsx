'use client';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Gamepad2, Crown, Sparkles } from 'lucide-react';
import { PixelDuck } from '@/components/PixelUI';

export default function LandingPage() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-6 text-center">
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="max-w-2xl w-full pixel-box bg-white p-8 md:p-12 space-y-6"
      >
        <div className="flex justify-center gap-4">
          <PixelDuck color="#FFE66D" size={56} className="animate-bounce" />
          <PixelDuck color="#FFB6C1" size={56} className="animate-bounce [animation-delay:150ms]" />
          <PixelDuck color="#A8D8EA" size={56} className="animate-bounce [animation-delay:300ms]" />
        </div>

        <div className="inline-flex items-center gap-2 bg-lavender px-4 py-1.5 rounded-full border-2 border-ink text-xs font-extrabold">
          <Sparkles className="w-4 h-4" /> LIVE MULTIPLAYER REUNION EDITION
        </div>

        <h1 className="font-pixel text-2xl md:text-4xl leading-relaxed text-ink">
          FAMILY PARTY ARCADE!
        </h1>

        <p className="text-lg md:text-xl font-bold text-ink/80">
          One family. Countless memories. Let the games begin!
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
          <Link
            href="/join"
            className="pixel-btn bg-mintGreen px-6 py-5 font-pixel text-sm md:text-base flex items-center justify-center gap-3"
          >
            <Gamepad2 className="w-6 h-6" /> JOIN A PARTY
          </Link>
          <Link
            href="/host/login"
            className="pixel-btn bg-pastelYellow px-6 py-5 font-pixel text-sm md:text-base flex items-center justify-center gap-3"
          >
            <Crown className="w-6 h-6" /> HOST A PARTY
          </Link>
        </div>
      </motion.div>
    </main>
  );
}
