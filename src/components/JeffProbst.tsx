import React, { useState, useEffect } from 'react';
import { Quote } from 'lucide-react';

interface JeffVoiceProps {
  ballsCount: number;
  elapsedTime: number;
  lastEvent: string;
  isRackPending: boolean;
  gameState: 'joining' | 'playing' | 'game_over';
  winnerName: string | null;
}

const JEFF_START_PHRASES = [
  "Welcome back to Survivor Trial! This is the ultimate test of endurance and focus: SIMMOTION.",
  "One hand tied behind your back. Your task is to keep these solid steel balls rolling inside this spiral helix.",
  "If a single ball hits the wooden bottom deck, you are OUT! No second chances.",
  "Step up to your station, lock in your concentration. Let's get it started!"
];

const JEFF_TENSION_PHRASES = [
  "Gotta keep moving! Survivor is all about rhythm!",
  "Look at the focus! This is how you win individual immunity!",
  "You've got to dig deep! Your muscles are screaming, but you cannot slip!",
  "One mistake, one ball slips by, and your game is OVER!",
  "The concentration is absolute on the tribe today!",
  "Always on the run! Simmotion will break you if you lose your cadence!"
];

const JEFF_RACK_ALERT_PHRASES = [
  "Alright, it's time to test your limits! A new ball is ready on your rack at the top! Climb up and introduce it!",
  "Time to kick it up a notch. We are adding another ball into the equation! Go to the top funnel!",
  "Two balls are not enough! Jeff is calling for a THIRD ball! Get up there!",
  "FOUR balls in the chute! This is madness! Absolute chaos! Keep them separated!"
];

export const JeffProbst: React.FC<JeffVoiceProps> = ({
  ballsCount,
  elapsedTime,
  lastEvent,
  isRackPending,
  gameState,
  winnerName
}) => {
  const [currentQuote, setCurrentQuote] = useState<string>(JEFF_START_PHRASES[0]);
  const [quoteHistory, setQuoteHistory] = useState<string[]>([]);

  // Update quote based on events
  useEffect(() => {
    if (gameState === 'joining') {
      const idx = Math.floor((elapsedTime / 4) % JEFF_START_PHRASES.length);
      setCurrentQuote(JEFF_START_PHRASES[idx]);
    } else if (gameState === 'game_over') {
      if (winnerName === 'You') {
        setCurrentQuote("YOU WIN IMMUNITY! Unbelievable achievement! Safe from tribal council tonight!");
      } else if (winnerName) {
        setCurrentQuote(`${winnerName.toUpperCase()} wins individual immunity! You fought hard, but you fell just short.`);
      } else {
        setCurrentQuote("Gong! The ball hits the plate! You have been eliminated from Simmotion! Grab your things.");
      }
    } else {
      // playing
      if (isRackPending) {
        const pIdx = Math.min(ballsCount, JEFF_RACK_ALERT_PHRASES.length - 1);
        setCurrentQuote(JEFF_RACK_ALERT_PHRASES[pIdx]);
      } else if (lastEvent) {
        setCurrentQuote(lastEvent);
      } else {
        // Random tension quote periodically based on seconds
        if (Math.floor(elapsedTime) % 15 === 0) {
          const randIdx = Math.floor(Math.random() * JEFF_TENSION_PHRASES.length);
          setCurrentQuote(JEFF_TENSION_PHRASES[randIdx]);
        }
      }
    }
  }, [gameState, ballsCount, lastEvent, isRackPending, elapsedTime, winnerName]);

  // Keep a small history of quotes
  useEffect(() => {
    setQuoteHistory(prev => {
      if (prev[0] === currentQuote) return prev;
      return [currentQuote, ...prev.slice(0, 4)];
    });
  }, [currentQuote]);

  return (
    <div className="bg-stone-900 border-2 border-amber-800/40 p-4 rounded-xl text-stone-100 shadow-xl flex gap-3 relative overflow-hidden">
      {/* Decorative vertical torch line */}
      <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-gradient-to-b from-amber-500 via-orange-600 to-amber-900"></div>

      {/* Jeff Face Holder */}
      <div className="flex-shrink-0 flex flex-col items-center gap-1">
        <div className="w-14 h-14 rounded-full border-2 border-amber-500 bg-stone-950 flex items-center justify-center font-bold text-2xl relative shadow-lg overflow-hidden group">
          <span className="cursor-default select-none animate-bounce">🤠</span>
          <div className="absolute bottom-0 inset-x-0 bg-amber-600/20 text-[8px] font-mono text-center text-amber-300 font-bold tracking-tight uppercase">
            Jeff
          </div>
        </div>
        <span className="text-[9px] font-sans text-stone-400 uppercase tracking-widest font-black text-center mt-1">
          The Host
        </span>
      </div>

      {/* Quote bubble content */}
      <div className="flex-1 flex flex-col justify-center min-w-0">
        <div className="relative bg-stone-950 border border-stone-800/80 px-4 py-2.5 rounded-lg text-stone-200">
          {/* Audio voice quote pin */}
          <div className="absolute -left-2.5 top-5 w-0 h-0 border-t-8 border-t-transparent border-r-8 border-r-stone-950 border-b-8 border-b-transparent"></div>
          
          <div className="flex items-start gap-1">
            <Quote className="w-3.5 h-3.5 text-amber-500 flex-shrink-0 mt-0.5 opacity-60" />
            <p className="text-xs md:text-sm font-serif italic text-amber-100 font-medium leading-relaxed leading-snug">
              "{currentQuote}"
            </p>
          </div>
        </div>

        {/* Small ticker for historical events */}
        <div className="mt-2.5 flex flex-col gap-1 pr-1 max-h-[50px] overflow-hidden">
          {quoteHistory.slice(1, 3).map((hist, i) => (
            <div key={i} className="text-[10px] text-stone-400 truncate flex items-center gap-1 font-mono">
              <span className="text-amber-600/70">➢</span>
              <span>{hist}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
