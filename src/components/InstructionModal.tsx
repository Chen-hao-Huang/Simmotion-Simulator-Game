import React from 'react';
import { BookOpen, Key, RefreshCw, Trophy, AlertTriangle } from 'lucide-react';

export const InstructionModal: React.FC<{ onClose?: () => void }> = ({ onClose }) => {
  return (
    <div className="bg-stone-900 border-2 border-amber-850/40 p-4 rounded-xl text-stone-100 flex flex-col gap-3 shadow-lg relative h-full">
      <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-amber-600 via-orange-500 to-amber-600"></div>

      <div className="flex items-center gap-2 pb-2 border-b border-stone-850">
        <BookOpen className="w-5 h-5 text-amber-500" />
        <h3 className="text-lg font-serif font-bold text-amber-100">
          How to Play Simmotion
        </h3>
      </div>

      <div className="flex flex-col gap-3 overflow-y-auto pr-1 flex-1 text-xs text-stone-300 font-sans leading-relaxed">
        {/* The Concept */}
        <div>
          <h4 className="font-serif font-bold text-amber-400 mb-1 flex items-center gap-1.5 uppercase text-[11px] tracking-wide">
            <Trophy className="w-3.5 h-3.5" />
            The Turnstile Coils Challenge
          </h4>
          <p>
            Based on the intense final immunity challenge from <span className="font-bold text-amber-300">Survivor</span>, you must catch metallic balls rolling down a spiral track and return them back immediately. This track splits in two channels in the middle!
          </p>
        </div>

        {/* Steps */}
        <div className="border-t border-stone-800/60 pt-2 flex flex-col gap-2">
          <h4 className="font-serif font-bold text-amber-400 mb-0.5 flex items-center gap-1.5 uppercase text-[11px] tracking-wide">
            <RefreshCw className="w-3.5 h-3.5 text-orange-500" />
            The Dual-Catch & Return Loop
          </h4>
          
          <div className="flex gap-2.5 items-start">
            <div className="w-5 h-5 rounded-full bg-cyan-950 border border-cyan-500 flex items-center justify-center font-bold text-[10px] text-cyan-300 shrink-0 mt-0.5">
              1
            </div>
            <div>
              <p className="font-medium text-stone-200">Watch the Turnstile Gate & Catch</p>
              <p className="text-stone-400 text-[11px]">
                Balls spiral down a single top helix, hitting the <strong>Turnstile Gate</strong> in the middle. The gate swivels back and forth, alternating each ball to either the <strong>LEFT</strong> or <strong>RIGHT</strong> exit coil of the bottom deck!
                <br />
                - Press <kbd className="px-1.5 bg-stone-950 rounded text-cyan-400 font-mono text-[10px]">A</kbd> (or <kbd className="px-1 bg-stone-950 rounded font-mono text-[10px]">⬅️</kbd>) to catch from the <strong>Left Exit Bowl</strong>.
                <br />
                - Press <kbd className="px-1.5 bg-stone-950 rounded text-amber-300 font-mono text-[10px]">D</kbd> (or <kbd className="px-1 bg-stone-950 rounded font-mono text-[10px]">➡️</kbd>) to catch from the <strong>Right Exit Bowl</strong>.
              </p>
            </div>
          </div>

          <div className="flex gap-2.5 items-start">
            <div className="w-5 h-5 rounded-full bg-amber-900 border border-amber-600 flex items-center justify-center font-bold text-[10px] text-amber-300 shrink-0 mt-0.5">
              2
            </div>
            <div>
              <p className="font-medium text-stone-200">Climb to Top (The 5.0 Seconds Rule!)</p>
              <p className="text-stone-400 text-[11px]">
                Upon catching, a critical countdown starts. You have exactly <span className="text-red-400 font-bold font-mono">5.0 SECONDS</span> to climb to the Top Deck and recycle it! Press <kbd className="px-1 bg-stone-950 rounded text-yellow-400 font-mono text-[10px]">W</kbd> / <kbd className="px-1 bg-stone-955 rounded text-yellow-400 font-mono text-[10px]">⬆️</kbd> to run up.
              </p>
            </div>
          </div>

          <div className="flex gap-2.5 items-start">
            <div className="w-5 h-5 rounded-full bg-emerald-950 border border-emerald-600 flex items-center justify-center font-bold text-[10px] text-emerald-300 shrink-0 mt-0.5">
              3
            </div>
            <div>
              <p className="font-medium text-stone-200">Deposit and Slide Down</p>
              <p className="text-stone-400 text-[11px]">
                At the Top Deck, press <kbd className="px-1.5 bg-stone-950 rounded text-emerald-450 font-mono text-[10px]">SPACEBAR</kbd> to drop the ball in. Then immediately run back down by pressing <kbd className="px-1 bg-stone-955 rounded text-amber-400 font-mono text-[10px]">S</kbd> / <kbd className="px-1 bg-stone-955 rounded text-amber-400 font-mono text-[10px]">⬇️</kbd> to wait for the next ball!
              </p>
            </div>
          </div>
        </div>

        {/* Adding more balls */}
        <div className="border-t border-stone-800/60 pt-2">
          <h4 className="font-serif font-bold text-amber-400 mb-1 flex items-center gap-1.5 uppercase text-[11px] tracking-wide">
            <Key className="w-3.5 h-3.5" />
            Level Progression Limits
          </h4>
          <p className="text-stone-400 text-[11px]">
            Every stage transition, Jeff Probst adds an additional ball to your upper rack. You must act fast: you have a strict <strong>15 Seconds Limit</strong> (10s on Legend difficulty) to climb up and press <kbd className="px-1.5 bg-stone-900 rounded font-mono text-[10px]">SPACEBAR</kbd> to trigger the launch, or else your torch is snuffed out automatically!
          </p>
          <div className="grid grid-cols-3 gap-1.5 mt-2">
            <div className="bg-stone-950 p-1.5 rounded text-center border border-stone-850">
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-stone-100 mr-1 shadow-sm"></span>
              <p className="font-bold text-[10px] text-stone-300">Steel</p>
              <p className="text-[9px] text-stone-500">Normal Speed</p>
            </div>
            <div className="bg-stone-950 p-1.5 rounded text-center border border-stone-850">
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-amber-400 mr-1 shadow-sm"></span>
              <p className="font-bold text-[10px] text-amber-400">Brass</p>
              <p className="text-[9px] text-stone-500">Very Fast (1.45x)</p>
            </div>
            <div className="bg-stone-950 p-1.5 rounded text-center border border-stone-850">
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-400 mr-1 shadow-sm"></span>
              <p className="font-bold text-[10px] text-emerald-400">Wood</p>
              <p className="text-[9px] text-stone-500">Heavy/Slow (0.76x)</p>
            </div>
          </div>
        </div>

        {/* Pro advice */}
        <div className="bg-amber-950/20 border border-amber-500/20 p-2 rounded text-stone-300 flex gap-1.5 items-start">
          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
          <p className="italic text-[11px]">
            💡 <strong>Pro Survivor Tip:</strong> Watch the middle turning spinner gate! Knowing which rail the ball will take allows you to stand ready on either Left or Right catchers, skipping panicky delays!
          </p>
        </div>
      </div>
    </div>
  );
};
