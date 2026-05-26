export type BallType = 'steel' | 'brass' | 'wood';

export interface Ball {
  id: string;
  type: BallType;
  label: string;
  t: number;               // parametric position along track, from 0 to 1
  speed: number;           // custom speed multiplier
  color: string;
  glow: string;
  exit: 'left' | 'right';  // assigned when crossing the turnstile in the middle
  turnstilePassed: boolean; 
  restingTime?: number;    // accumulated wait time in seconds at bottom exit
}

export type PlayerLocation = 'bottom' | 'top' | 'climbing_up' | 'climbing_down';

export interface PlayerState {
  location: PlayerLocation;
  progress: number;        // climbing progress from 0 (bottom) to 1 (top)
  heldBall: Ball | null;
  heldBallTimeLeft: number; // 5.0 second countdown to drop
  score: number;
  ballsCaught: number;
  ballsDropped: number;
}

export interface Opponent {
  id: string;
  name: string;
  avatar: string;
  color: string;
  focus: number;           // 0 to 1 (affects survival chance)
  speed: number;           // 0 to 1
  fatigue: number;         // 0 to 1, increases over time
  status: 'alive' | 'eliminated';
  ballsInPlay: number;
  eliminatedAt?: string;   // game time elapsed
  lastAction?: string;     // text description
}

export interface GameStats {
  elapsedTime: number;     // in seconds
  gameState: 'joining' | 'playing' | 'game_over';
  ballsInPlay: number;
  rackCount: number;       // balls waiting to be launched
  level: number;
  highScore: number;
  turnstileGate: 'left' | 'right'; // next ball will go to this side
  deadlineTimeLeft: number | null; // time left to drop the new ball of this level (e.g. 15 seconds)
  stageTimeLeft: number;           // countdown timer till the next level / new ball is added
}

