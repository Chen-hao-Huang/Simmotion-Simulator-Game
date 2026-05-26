import React from 'react';
import { Opponent } from '../types';
import { Award, Skull, Flame, Trophy, Battery } from 'lucide-react';

interface ContestantsListProps {
  opponents: Opponent[];
  playerName: string;
  playerPosition: number; // e.g. calculated player standing
  playerBallsInPlay: number;
}

export const ContestantsList: React.FC<ContestantsListProps> = ({
  opponents,
  playerName,
  playerPosition,
  playerBallsInPlay
}) => {
  // Sort list: living opponents first, then eliminated, sorted by who survived longest
  const sortedContestants = [...opponents].sort((a, b) => {
    if (a.status === 'alive' && b.status === 'eliminated') return -1;
    if (a.status === 'eliminated' && b.status === 'alive') return 1;
    // Both same style
    return 0;
  });

  return (
    <div className="bg-stone-900 border-2 border-amber-800/40 p-4 rounded-xl flex flex-col h-full gap-3 text-stone-100 shadow-xl overflow-hidden relative">
      {/* Wooden corner/top border decoration */}
      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-amber-700 via-yellow-600 to-amber-700"></div>

      <div className="flex items-center gap-2 pb-2 border-b border-stone-800">
        <Trophy className="w-5 h-5 text-amber-500 animate-pulse" />
        <h2 className="text-lg font-serif font-bold text-amber-100 tracking-wide">
          Tribal Competitors
        </h2>
      </div>

      <div className="flex flex-col gap-3 overflow-y-auto pr-1 flex-1">
        {/* PLAYER ROW */}
        <div 
          className="border border-amber-500/50 bg-amber-950/20 rounded-lg p-3 relative overflow-hidden flex flex-col gap-1 shadow-md"
        >
          <div className="absolute top-1 right-2 bg-amber-500 text-stone-950 font-sans font-black px-1.5 py-0.5 text-[9px] rounded uppercase tracking-wider">
            You (Active)
          </div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full border-2 border-amber-500 bg-amber-900 flex items-center justify-center font-serif text-amber-100 font-bold shadow-inner">
              👑
            </div>
            <div>
              <div className="font-serif font-bold text-amber-300 text-sm flex items-center gap-1.5">
                {playerName}
              </div>
              <p className="text-[11px] text-stone-400 font-mono">
                Standing: #{playerPosition} in Tribal
              </p>
            </div>
          </div>

          <div className="flex justify-between items-center mt-2 pt-2 border-t border-stone-800/60">
            <div className="flex gap-1.5 items-center">
              <span className="text-[10px] text-stone-400 font-mono">Rhythm Balls:</span>
              <div className="flex gap-1">
                {Array.from({ length: playerBallsInPlay }).map((_, i) => (
                  <span
                    key={i}
                    className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-md shadow-emerald-500/50 ring-1 ring-emerald-300 animate-pulse"
                  />
                ))}
                {playerBallsInPlay === 0 && (
                  <span className="text-[10px] text-rose-500 font-medium">Ready to Drop</span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1 text-[11px] font-mono text-amber-400">
              <Flame className="w-3.5 h-3.5 text-orange-500" />
              <span>Alive</span>
            </div>
          </div>
        </div>

        {/* OPPONENTS ROWS */}
        {sortedContestants.map((opponent) => {
          const isAlive = opponent.status === 'alive';
          return (
            <div
              key={opponent.id}
              className={`border rounded-lg p-3 relative flex flex-col gap-1 transition-all ${
                isAlive
                  ? 'border-stone-800 bg-stone-900 shadow'
                  : 'border-stone-950 bg-stone-950/40 opacity-60'
              }`}
            >
              {opponent.status === 'eliminated' && (
                <div className="absolute top-1 right-2 text-stone-400 font-mono text-[9px] flex items-center gap-1">
                  <Skull className="w-3 h-3 text-stone-500" />
                  <span>Out @ {opponent.eliminatedAt}</span>
                </div>
              )}
              {isAlive && (
                <div className="absolute top-1 right-2 flex items-center gap-1 text-[10px] font-mono text-emerald-500 text-[9px]">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
                  <span>Active</span>
                </div>
              )}

              <div className="flex items-center gap-2">
                <div
                  className={`w-8 h-8 rounded-full border flex items-center justify-center font-bold text-sm`}
                  style={{
                    borderColor: opponent.color,
                    backgroundColor: isAlive ? `${opponent.color}22` : '#1c1917',
                    color: isAlive ? opponent.color : '#78716c',
                  }}
                >
                  {opponent.avatar}
                </div>
                <div>
                  <h4 className={`font-serif font-bold text-sm ${isAlive ? 'text-stone-200' : 'text-stone-500 line-through'}`}>
                    {opponent.name}
                  </h4>
                  {isAlive && (
                    <div className="flex items-center gap-3 text-[10px] text-stone-400 mt-0.5">
                      <div className="flex items-center gap-0.5 font-mono">
                        <Battery className="w-3 h-3 text-amber-600" />
                        <span>F: {Math.max(0, Math.floor((1 - opponent.fatigue) * 100))}%</span>
                      </div>
                      <div className="text-amber-500/70">{opponent.lastAction || 'Watching track...'}</div>
                    </div>
                  )}
                </div>
              </div>

              {/* Status footer for each AI */}
              {isAlive && (
                <div className="flex justify-between items-center mt-2 pt-2 border-t border-stone-800/40">
                  <div className="flex gap-1.5 items-center">
                    <span className="text-[10px] text-stone-400 font-mono">Balls:</span>
                    <div className="flex gap-1">
                      {Array.from({ length: opponent.ballsInPlay }).map((_, i) => (
                        <span
                          key={i}
                          className="w-2 rounded-full h-2 bg-amber-500 shadow-sm"
                        />
                      ))}
                      {opponent.ballsInPlay === 0 && (
                        <span className="text-[10px] text-stone-500 font-mono">None</span>
                      )}
                    </div>
                  </div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
                    AI Competitor
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="text-[11px] text-stone-500 text-center font-mono py-1.5 border-t border-stone-800">
        In Survivor, the final immunity challenge demands absolute focus.
      </div>
    </div>
  );
};
