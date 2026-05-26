import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Trophy, Flame, Award, Scroll, RefreshCw, Compass, ArrowRight, 
  Sparkles, HelpCircle, User, Zap, Heart, AlertTriangle, KeyRound
} from 'lucide-react';
import { Ball, PlayerState, Opponent, GameStats, BallType } from './types';
import { audio } from './utils/audio';
import { GameCanvas } from './components/GameCanvas';
import { JeffProbst } from './components/JeffProbst';
import { InstructionModal } from './components/InstructionModal';

const INITIAL_OPPONENTS: Opponent[] = [
  { id: '1', name: 'Sandra', avatar: '👵', color: '#ec4899', focus: 0.90, speed: 0.45, fatigue: 0, status: 'alive', ballsInPlay: 1, lastAction: 'Studying the track...' },
  { id: '2', name: 'Boston Rob', avatar: '🧢', color: '#3b82f6', focus: 0.85, speed: 0.72, fatigue: 0, status: 'alive', ballsInPlay: 1, lastAction: 'Calm and collected' },
  { id: '3', name: 'Parvati', avatar: '🌸', color: '#a855f7', focus: 0.88, speed: 0.80, fatigue: 0, status: 'alive', ballsInPlay: 1, lastAction: 'Beautiful cadence...' },
  { id: '4', name: 'Tony', avatar: '🥷', color: '#eab308', focus: 0.74, speed: 0.95, fatigue: 0, status: 'alive', ballsInPlay: 1, lastAction: 'Sprinting up and down!' }
];

export default function App() {
  // Game Configuration States
  const [playerName, setPlayerName] = useState('Castaway');
  const [difficulty, setDifficulty] = useState<'rookie' | 'veteran' | 'survivor_legend'>('veteran');
  const [gameState, setGameState] = useState<'joining' | 'playing' | 'game_over'>('joining');
  const [viewTab, setViewTab] = useState<'game' | 'instructions'>('game');
  
  // Game Mechanics States
  const [balls, setBalls] = useState<Ball[]>([]);
  const [playerState, setPlayerState] = useState<PlayerState>({
    location: 'bottom',
    progress: 0,
    heldBall: null,
    heldBallTimeLeft: 5.0,
    score: 0,
    ballsCaught: 0,
    ballsDropped: 0
  });
  const [opponents, setOpponents] = useState<Opponent[]>(INITIAL_OPPONENTS);
  const [stats, setStats] = useState<GameStats>({
    elapsedTime: 0,
    gameState: 'joining',
    ballsInPlay: 0,
    rackCount: 0, // balls waiting in top reserve rack
    level: 1,
    highScore: 10,
    turnstileGate: 'left',
    deadlineTimeLeft: null
  });

  // Event feedback & commentary trigger
  const [lastEventMsg, setLastEventMsg] = useState('');
  const [immunityWinner, setImmunityWinner] = useState<string | null>(null);

  // Time & Leveling Configs: when to trigger ball additions
  const levelIntervalsRef = useRef<number[]>([25, 55, 90, 130]); // Time thresholds to trigger adding balls
  const rackPendingRef = useRef<boolean>(false);
  const consecutiveMissGuardRef = useRef<boolean>(false);

  // Handle Keyboard binds for fast reactions
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameState !== 'playing') return;

      const key = e.key.toLowerCase();

      if (key === 'w' || e.key === 'ArrowUp') {
        climbUp();
      } else if (key === 's' || e.key === 'ArrowDown') {
        climbDown();
      } else if (key === 'a' || e.key === 'ArrowLeft') {
        handleCatchAction('left');
      } else if (key === 'd' || e.key === 'ArrowRight') {
        handleCatchAction('right');
      } else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault(); // prevent scroll
        
        if (playerState.location === 'top') {
          if (playerState.heldBall) {
            handleDropAction();
          } else if (stats.rackCount > 0) {
            handleLaunchRackBall();
          }
        } else if (playerState.location === 'bottom') {
          // Smart Space-bar Helper
          handleSpaceActionAtBottom();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState, playerState, balls, stats]);

  // Game Loop: Animates balls down the spiral, handles climber movement, detects loss conditions
  useEffect(() => {
    if (gameState !== 'playing') return;

    let lastTime = performance.now();
    let frameId: number;

    const tick = (time: number) => {
      const delta = Math.min(35, time - lastTime); // cap jump width
      lastTime = time;

      // 1. Tick elapsed time and level-entry rack countdown / stage countdown
      setStats(prev => {
        let nextDeadline = prev.deadlineTimeLeft;
        let nextLevel = prev.level;
        let nextRack = prev.rackCount;
        let nextStageTimeLeft = prev.stageTimeLeft;

        if (prev.rackCount > 0 && nextDeadline !== null) {
          nextDeadline = Math.max(0, nextDeadline - (delta / 1000));
          if (nextDeadline <= 0) {
            // New ball deadline expired! Game over!
            if (!consecutiveMissGuardRef.current) {
              consecutiveMissGuardRef.current = true;
              setTimeout(() => {
                setLastEventMsg(`Jeff screams: '${playerName} FAILED TO LAUNCH THE STACKED BALL IN TIME! ELIMINATED!'`);
                // Spawn a dummy miss ball to trigger loss screen
                const dummyBall: Ball = { id: 'dummy', type: 'steel', label: 'Overloaded Ball', t: 1.5, speed: 1, color: '#f00', glow: '#f00', exit: 'left', turnstilePassed: true };
                handleBallMissed(dummyBall);
              }, 0);
            }
          }
        } else {
          // Normal stage countdown till next ball gets added to the launch rack!
          nextStageTimeLeft = Math.max(0, prev.stageTimeLeft - (delta / 1000));
          if (nextStageTimeLeft <= 0) {
            audio.playConchHorn();
            nextLevel += 1;
            nextRack += 1;

            const deadline = difficulty === 'rookie' ? 22 : difficulty === 'survivor_legend' ? 10 : 15;
            nextDeadline = deadline;

            setTimeout(() => {
              setLastEventMsg(`⚠️ Jeff calls: 'STAGE UP! Level ${nextLevel}: New ball stacked on upper rack! You have ${deadline} seconds to launch it!'`);
            }, 0);

            // Sync AI opponents to have more balls in play
            setOpponents(opps =>
              opps.map(opp => opp.status === 'alive' ? { ...opp, ballsInPlay: opp.ballsInPlay + 1 } : opp)
            );

            // Reset stage duration for next level addition
            const nextStageDur = difficulty === 'rookie' ? 45 : difficulty === 'survivor_legend' ? 25 : 30;
            nextStageTimeLeft = nextStageDur;
          }
        }

        return {
          ...prev,
          elapsedTime: prev.elapsedTime + (delta / 1000),
          deadlineTimeLeft: nextDeadline,
          level: nextLevel,
          rackCount: nextRack,
          stageTimeLeft: nextStageTimeLeft
        };
      });

      // 2. Animate climber movement and countdown held timer
      setPlayerState(prev => {
        let nextHeldBallTimeLeft = prev.heldBallTimeLeft;
        
        if (prev.heldBall) {
          nextHeldBallTimeLeft = Math.max(0, prev.heldBallTimeLeft - (delta / 1000));
          
          if (nextHeldBallTimeLeft <= 0) {
            // Ball dropped from hands! Auto-eliminated!
            if (!consecutiveMissGuardRef.current) {
              consecutiveMissGuardRef.current = true;
              setTimeout(() => {
                setLastEventMsg(`Jeff shouts: '${playerName} HELD THE BALL FOR MORE THAN 5 SECONDS! ELIMINATED!'`);
                handleBallMissed(prev.heldBall!);
              }, 0);
            }
          }
        }

        if (prev.location === 'climbing_up') {
          const next = prev.progress + 0.052 * (delta / 16.66); // climbing progression
          if (next >= 1) return { ...prev, location: 'top', progress: 1, heldBallTimeLeft: nextHeldBallTimeLeft };
          return { ...prev, progress: next, heldBallTimeLeft: nextHeldBallTimeLeft };
        }
        if (prev.location === 'climbing_down') {
          const next = prev.progress - 0.052 * (delta / 16.66);
          if (next <= 0) return { ...prev, location: 'bottom', progress: 0, heldBallTimeLeft: nextHeldBallTimeLeft };
          return { ...prev, progress: next, heldBallTimeLeft: nextHeldBallTimeLeft };
        }
        return { ...prev, heldBallTimeLeft: nextHeldBallTimeLeft };
      });

      // 3. Update Ball path positions (physics update) and Turnstile transitions
      let turnstileTriggeredSide: 'left' | 'right' | null = null;
      let lossBall: Ball | null = null;

      setBalls(prevBalls => {
        const nextBalls = prevBalls.map(ball => {
          const speedMultiplier = ball.type === 'brass' ? 1.45 : ball.type === 'wood' ? 0.76 : 1.0;
          let nextT = ball.t;
          let nextRestingTime = ball.restingTime || 0;

          if (ball.t < 1.0) {
            // Speed up slightly to feel very dynamic, takes ~20s to drop normally
            nextT = Math.min(1.0, ball.t + (delta / 20000) * speedMultiplier);
          } else {
            // Ball rests at the bottom, waiting to be dragged
            nextRestingTime += (delta / 1000);
            
            // If resting too long without being dragged, it drops out and triggers a loss
            const maxRestTime = difficulty === 'rookie' ? 9.5 : difficulty === 'survivor_legend' ? 4.2 : 6.0;
            if (nextRestingTime >= maxRestTime) {
              lossBall = ball;
            }
          }

          let updatedExit = ball.exit;
          let updatedPassed = ball.turnstilePassed;

          // Split Turnstile assignment at parametric t = 0.5
          if (nextT >= 0.5 && !ball.turnstilePassed) {
            updatedPassed = true;
            turnstileTriggeredSide = stats.turnstileGate;
            updatedExit = stats.turnstileGate;
          }

          return {
            ...ball,
            t: nextT,
            restingTime: nextRestingTime,
            exit: updatedExit,
            turnstilePassed: updatedPassed
          };
        });

        // Trigger dynamic turnstile switch state
        if (turnstileTriggeredSide) {
          audio.playDrop(); // mechanical tick click
          const sideOfTrigger = turnstileTriggeredSide;
          setStats(prev => ({
            ...prev,
            turnstileGate: sideOfTrigger === 'left' ? 'right' : 'left'
          }));
          setLastEventMsg(`Turnstile flipped! Future balls routing to ${sideOfTrigger === 'left' ? 'RIGHT' : 'LEFT'} exit!`);
          turnstileTriggeredSide = null;
        }

        if (lossBall && !consecutiveMissGuardRef.current) {
          consecutiveMissGuardRef.current = true;
          // Trigger death
          setTimeout(() => {
            handleBallMissed(lossBall!);
          }, 0);
        }

        return nextBalls;
      });

      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [gameState, playerName, stats.turnstileGate, difficulty]);

  // AI Opponents Simulation Tick: Ran every 1.5 seconds
  useEffect(() => {
    if (gameState !== 'playing') return;

    const aiInterval = setInterval(() => {
      setOpponents(prevOpponents => {
        const updated = prevOpponents.map(opp => {
          if (opp.status === 'eliminated') return opp;

          // Increase fatigue based on gameplay seconds and active balls
          const fatigueGain = 0.015 * (stats.level);
          const currentFatigue = Math.min(1.0, opp.fatigue + fatigueGain);

          // Calculate direct probability of dropping a ball
          let failBase = 0.007; // rookie
          if (difficulty === 'veteran') failBase = 0.004;
          if (difficulty === 'survivor_legend') failBase = 0.001;

          // Factor balls count (Simmotion is insanely harder with multiple balls)
          const ballsFactor = Math.pow(opp.ballsInPlay, 1.8) * 0.012;
          const dropChance = failBase + ballsFactor + (currentFatigue * 0.05) - (opp.focus * 0.02);

          const rolledFail = Math.random() < Math.max(0.0005, dropChance);

          if (rolledFail) {
            audio.playGong();
            
            const mins = Math.floor(stats.elapsedTime / 60).toString().padStart(2, '0');
            const secs = Math.floor(stats.elapsedTime % 60).toString().padStart(2, '0');
            const timeStr = `${mins}:${secs}`;

            setLastEventMsg(`GONG! ${opp.name} dropped a ball and has been ELIMINATED!`);

            return {
              ...opp,
              status: 'eliminated',
              fatigue: currentFatigue,
              ballsInPlay: 0,
              eliminatedAt: timeStr,
              lastAction: 'Dropped ball! Out.'
            };
          }

          // Normal AI action text updates
          const actionRoll = Math.random();
          let currentAction = opp.lastAction;
          if (actionRoll < 0.25) {
            currentAction = `Sprinting to Top Funnel`;
          } else if (actionRoll < 0.5) {
            currentAction = `Caught ball on ${Math.random() > 0.5 ? 'LEFT' : 'RIGHT'} exit!`;
          } else if (actionRoll < 0.75) {
            currentAction = `Dropped ball safely back`;
          }

          return {
            ...opp,
            fatigue: currentFatigue,
            lastAction: currentAction
          };
        });

        return updated;
      });
    }, 1500);

    return () => clearInterval(aiInterval);
  }, [gameState, stats.level, stats.elapsedTime, difficulty]);

  // Note: Level progression is now frame-accurately integrated into the main game loop tick above.

  // Periodic ambient heartbeat conch pulse
  useEffect(() => {
    if (gameState !== 'playing') return;
    
    const drumTimer = setInterval(() => {
      audio.playAmbientTap();
    }, 4500);

    return () => clearInterval(drumTimer);
  }, [gameState]);

  // Mechanics: Climb Up Ladder
  const climbUp = () => {
    if (playerState.location === 'bottom' || playerState.location === 'climbing_down') {
      audio.playCatch(); // sound marker for running
      setPlayerState(prev => ({
        ...prev,
        location: 'climbing_up'
      }));
    }
  };

  // Mechanics: Decend Ladder
  const climbDown = () => {
    if (playerState.location === 'top' || playerState.location === 'climbing_up') {
      audio.playCatch();
      setPlayerState(prev => ({
        ...prev,
        location: 'climbing_down'
      }));
    }
  };

  // Mechanics: Catch action triggered at bottom Left or Right bowl
  const handleCatchAction = (side: 'left' | 'right') => {
    if (gameState !== 'playing') return;
    if (playerState.heldBall) return; // already carrying a ball!

    // Look for a ball on that specific exit side, close to bottom exit (t >= 0.88)
    const catchableBallIdx = balls.findIndex(b => b.exit === side && b.t >= 0.88);

    if (catchableBallIdx !== -1) {
      const caughtBall = balls[catchableBallIdx];
      audio.playCatch();

      setLastEventMsg(`Grabbed ball from the ${side.toUpperCase()} exit! Drag & drop it back to top within 5s!`);

      // 5.0 second timer starts!
      setPlayerState(prev => ({
        ...prev,
        heldBall: caughtBall,
        heldBallTimeLeft: 5.0,
        score: prev.score + 10,
        ballsCaught: prev.ballsCaught + 1
      }));

      // Remove the ball from the track simulation
      setBalls(prev => prev.filter((_, idx) => idx !== catchableBallIdx));
    }
  };

  // Mechanics: Drop the ball back to top funnel
  const handleDropAction = () => {
    if (gameState !== 'playing' || !playerState.heldBall) return;

    audio.playDrop();

    const refreshedBall: Ball = {
      ...playerState.heldBall,
      t: 0.0, // reset position to start at top of shared helix
      restingTime: 0,
      turnstilePassed: false, // reset so it passes turnstile again
    };

    setBalls(prev => [...prev, refreshedBall]);
    setPlayerState(prev => ({
      ...prev,
      heldBall: null,
      heldBallTimeLeft: 5.0, // reset
      score: prev.score + 15,
      ballsDropped: prev.ballsDropped + 1
    }));

    setLastEventMsg(`Ball recycled back into the top funnel!`);
  };

  // Mechanics: Grabbing ball failed or aborted, return it to bottom
  const handleDropFailed = () => {
    if (!playerState.heldBall) return;
    const returnedBall: Ball = {
      ...playerState.heldBall,
      t: 1.0 // put back at bottom exit
    };
    setBalls(prev => [...prev, returnedBall]);
    setPlayerState(prev => ({
      ...prev,
      heldBall: null
    }));
    setLastEventMsg(`Declined loop grab. Ball dropped back to bottom exit.`);
  };

  // Key space-bar auto target at bottom
  const handleSpaceActionAtBottom = () => {
    const leftBall = balls.find(b => b.exit === 'left' && b.t >= 0.88);
    const rightBall = balls.find(b => b.exit === 'right' && b.t >= 0.88);

    if (leftBall && rightBall) {
      if (leftBall.t > rightBall.t) {
        handleCatchAction('left');
      } else {
        handleCatchAction('right');
      }
    } else if (leftBall) {
      handleCatchAction('left');
    } else if (rightBall) {
      handleCatchAction('right');
    }
  };

  // Mechanics: Release a brand new ball from storage rack at top of next level
  const handleLaunchRackBall = () => {
    if (stats.rackCount === 0 || gameState !== 'playing') return;

    audio.playDrop();
    rackPendingRef.current = false;

    // Reset deadline timer since they launched it!
    setStats(prev => ({
      ...prev,
      rackCount: Math.max(0, prev.rackCount - 1),
      deadlineTimeLeft: null // clear the warning timer!
    }));

    // Choose type randomly to add flavor
    const types: BallType[] = ['steel', 'brass', 'wood'];
    const selectedType = types[balls.length % types.length];
    
    let label = 'Steel Ball';
    let color = '#f8fafc';
    let glow = '#38bdf8';
    if (selectedType === 'brass') {
      label = 'Brass Ball';
      color = '#fbbf24';
      glow = '#fb7185';
    } else if (selectedType === 'wood') {
      label = 'Wooden Ball';
      color = '#4ade80';
      glow = '#10b981';
    }

    const newBall: Ball = {
      id: Math.random().toString(),
      type: selectedType,
      label,
      t: 0.02,
      speed: 1.1,
      color,
      glow,
      exit: 'left', // will auto-assign when crossing turnstile
      turnstilePassed: false,
      restingTime: 0
    };

    setBalls(prev => [...prev, newBall]);
    setLastEventMsg(`New ${label.toUpperCase()} launched into the top pool!`);
  };

  // Failure state handler
  const handleBallMissed = (ball: Ball) => {
    audio.playGong();
    setGameState('game_over');

    // Calculate final standings
    const livingAIsCount = opponents.filter(o => o.status === 'alive').length;
    const standing = livingAIsCount + 1; // place standings

    let winner = null;
    if (standing === 1) {
      winner = 'You';
      setImmunityWinner('You');
    } else {
      const bestAI = opponents.find(o => o.status === 'alive');
      winner = bestAI ? bestAI.name : 'Unknown';
      setImmunityWinner(winner);
    }

    // Save highscore
    const finalScore = playerState.score;
    if (finalScore > stats.highScore) {
      setStats(prev => ({ ...prev, highScore: finalScore }));
    }
  };

  // Trigger campaign Start game sequence
  const startGame = () => {
    audio.init();
    audio.playConchHorn();

    consecutiveMissGuardRef.current = false;
    rackPendingRef.current = false;

    // Spawn ball 1
    const initialBall: Ball = {
      id: 'ball-1',
      type: 'steel',
      label: 'Steel Ball',
      t: 0.1,
      speed: 0.9,
      color: '#ffffff',
      glow: '#38bdf8',
      exit: 'left',
      turnstilePassed: false
    };

    setBalls([initialBall]);
    setOpponents(INITIAL_OPPONENTS.map(opp => ({
      ...opp,
      status: 'alive',
      fatigue: 0,
      ballsInPlay: 1,
      lastAction: 'Ready to race'
    })));
    setPlayerState({
      location: 'bottom',
      progress: 0,
      heldBall: null,
      heldBallTimeLeft: 5.0,
      score: 0,
      ballsCaught: 0,
      ballsDropped: 0
    });
    setStats({
      elapsedTime: 0,
      gameState: 'playing',
      ballsInPlay: 1,
      rackCount: 0,
      level: 1,
      highScore: stats.highScore,
      turnstileGate: 'right', // starts toward Left, next routes right!
      deadlineTimeLeft: null,
      stageTimeLeft: difficulty === 'rookie' ? 45 : difficulty === 'survivor_legend' ? 25 : 30
    });
    setLastEventMsg("Go! Ball 1 is dropping. Get ready at the bottom chute!");
    setGameState('playing');
  };

  // Helper variables
  const minsStr = Math.floor(stats.elapsedTime / 60).toString().padStart(2, '0');
  const secsStr = Math.floor(stats.elapsedTime % 60).toString().padStart(2, '0');

  return (
    <div className="min-h-screen bg-stone-950 text-stone-100 flex flex-col md:p-6 p-3 selection:bg-amber-800 font-sans">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom,_var(--tw-gradient-stops))] from-amber-950/15 via-transparent to-transparent pointer-events-none"></div>

      {/* Main Single-screen viewport shell container */}
      <div className="w-full max-w-6xl mx-auto flex flex-col gap-4 flex-1">
        
        {/* TOP BRANDING BAR WITH DECORATIVE FLAME */}
        <header className="flex justify-between items-center bg-stone-900 border-2 border-amber-850/40 p-4 rounded-xl shadow-xl relative overflow-hidden shrink-0">
          <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-orange-600 via-amber-500 to-yellow-600"></div>
          <div className="flex items-center gap-2.5">
            <div className="text-3xl">🌴</div>
            <div>
              <h1 className="text-xl md:text-2xl font-serif font-black text-amber-100 tracking-wider flex items-center gap-1.5 uppercase drop-shadow">
                Simmotion <span className="text-amber-500 font-sans text-xs bg-amber-950/60 px-2 py-0.5 border border-amber-800/40 rounded">Immunity Simulator</span>
              </h1>
              <p className="text-[11px] text-stone-400 font-mono tracking-wide">
                PHYSICS TRACK DISCIPLINE ➢ FINAL IMMUNITY TRIBAL SHOWDOWN
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="bg-stone-950 border border-stone-800/60 rounded-lg px-3 py-1.5 text-right font-mono hidden sm:block">
              <span className="text-[10px] text-stone-500 block uppercase font-bold tracking-tight">Immunity Highscore</span>
              <span className="text-sm font-black text-amber-400">{stats.highScore} PTS</span>
            </div>
            
            <div className="flex gap-1.5">
              <button
                onClick={() => setViewTab('game')}
                className={`px-3 py-2 text-xs font-bold font-mono transition rounded uppercase tracking-wider flex items-center gap-1.5 ${
                  viewTab === 'game' 
                    ? 'bg-amber-600 text-stone-950' 
                    : 'bg-stone-950/50 text-stone-400 hover:text-stone-200 border border-stone-850'
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Arena</span>
              </button>
              <button
                onClick={() => setViewTab('instructions')}
                className={`px-3 py-2 text-xs font-bold font-mono transition rounded uppercase tracking-wider flex items-center gap-1.5 ${
                  viewTab === 'instructions' 
                    ? 'bg-amber-600 text-stone-950' 
                    : 'bg-stone-950/50 text-stone-400 hover:text-stone-200 border border-stone-850'
                }`}
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Manual</span>
              </button>
            </div>
          </div>
        </header>

        {/* JEFF COMMUNICATOR LOG OVERVIEW */}
        <section className="shrink-0">
          <JeffProbst
            ballsCount={balls.length}
            elapsedTime={stats.elapsedTime}
            lastEvent={lastEventMsg}
            isRackPending={stats.rackCount > 0}
            gameState={gameState}
            winnerName={immunityWinner}
          />
        </section>

        {/* MAIN GAME AND LEADERBOARD INTERACTION BOARD */}
        <main className="flex-1 min-h-0 flex flex-col lg:flex-row gap-4 relative">
          
          <AnimatePresence mode="wait">
            {viewTab === 'instructions' ? (
              <motion.div 
                key="instructions"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                className="w-full flex-1"
              >
                <InstructionModal onClose={() => setViewTab('game')} />
              </motion.div>
            ) : (
              <div className="w-full grid lg:grid-cols-12 gap-5 flex-1">

                {/* LEFT/CENTER BLOCK: CORE 3D HELIX TRACK SIMULATION */}
                <div className="lg:col-span-8 flex justify-center items-center">
                  <GameCanvas
                    balls={balls}
                    playerState={playerState}
                    gameState={gameState}
                    onCatch={handleCatchAction} 
                    onDrop={handleDropAction}                  
                    onDropFailed={handleDropFailed}
                    onMiss={handleBallMissed}
                    onLaunchRack={handleLaunchRackBall}
                    rackWaiting={stats.rackCount}
                    stats={stats}
                  />
                </div>

                {/* RIGHT CHUNK: STATS, KEYBOARD SHORTCUTS REMINDERS */}
                <div className="lg:col-span-4 flex flex-col gap-4">
                  
                  {/* REALTIME SCOREBOARDS */}
                  <div className="bg-stone-900 border-2 border-amber-850/40 p-4 rounded-xl flex flex-col gap-3.5 shadow-xl relative">
                    <div className="absolute top-0 inset-x-0 h-1 bg-amber-600"></div>
                    <h3 className="font-serif text-sm font-bold tracking-wider text-amber-200 flex items-center gap-1.5 uppercase">
                      <Zap className="w-4 h-4 text-amber-500" />
                      Rhythm Status
                    </h3>

                    <div className="grid grid-cols-2 gap-2 text-center">
                      <div className="bg-stone-950 p-2 border border-stone-850 rounded">
                        <span className="text-[10px] text-stone-500 font-mono block">LIVE TIMER</span>
                        <span className="text-xl font-bold font-mono text-stone-100">{minsStr}:{secsStr}</span>
                      </div>
                      <div className="bg-stone-950 p-2 border border-stone-850 rounded">
                        <span className="text-[10px] text-stone-500 font-mono block">CHALLENGE STAGE</span>
                        <span className="text-xl font-bold font-mono text-amber-400">STAGE {stats.level}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center text-xs">
                      <div className="bg-stone-950/70 p-1.5 rounded">
                        <span className="text-[9px] text-stone-500 font-mono block">CATCHES</span>
                        <span className="font-black font-mono text-emerald-400">{playerState.ballsCaught}</span>
                      </div>
                      <div className="bg-stone-950/70 p-1.5 rounded">
                        <span className="text-[9px] text-stone-500 font-mono block">RETURNS</span>
                        <span className="font-black font-mono text-amber-550">{playerState.ballsDropped}</span>
                      </div>
                      <div className="bg-stone-950/70 p-1.5 rounded">
                        <span className="text-[9px] text-stone-500 font-mono block">TOTAL SCORE</span>
                        <span className="font-black font-mono text-yellow-300">{playerState.score}</span>
                      </div>
                    </div>

                    {/* Stage or Launch Countdown Timer Widget */}
                    {gameState === 'playing' && (
                      <div className="bg-stone-950 p-3 border border-stone-850 rounded-lg flex flex-col gap-1.5 text-center relative overflow-hidden shadow-inner">
                        {stats.rackCount > 0 ? (
                          <>
                            <div className="absolute inset-0 bg-red-950/20 animate-pulse pointer-events-none" />
                            <span className="text-[10px] text-red-450 font-mono font-bold block uppercase tracking-wider animate-pulse flex items-center justify-center gap-1">
                              <AlertTriangle className="w-3.5 h-3.5 text-red-550 animate-bounce" />
                              LAUNCH DEADLINE COUNTDOWN
                            </span>
                            <span className="text-3xl font-black font-mono text-red-500 tracking-wider">
                              {stats.deadlineTimeLeft?.toFixed(1) || '0.0'}s
                            </span>
                            <div className="w-full bg-stone-900 rounded-full h-1.5 overflow-hidden">
                              <div 
                                className="bg-red-500 h-full transition-all duration-75"
                                style={{ width: `${Math.max(0, Math.min(100, ((stats.deadlineTimeLeft || 0) / (difficulty === 'rookie' ? 22 : difficulty === 'survivor_legend' ? 10 : 15)) * 100))}%` }}
                              />
                            </div>
                            <span className="text-[9px] text-[#f87171] font-sans block font-bold tracking-wide">
                              ⚠️ CLIMB TO TOP AND DROP LAUNCH PENALTY BALL!
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="text-[10px] text-emerald-400 font-mono block uppercase tracking-wider font-bold">
                              ⏳ TO NEXT BALL ADDITION
                            </span>
                            <span className="text-3xl font-black font-mono text-emerald-400 tracking-wider">
                              {stats.stageTimeLeft.toFixed(1)}s
                            </span>
                            <div className="w-full bg-stone-900 rounded-full h-1.5 overflow-hidden">
                              <div 
                                className="bg-emerald-500 h-full transition-all duration-75"
                                style={{ width: `${Math.max(0, Math.min(100, (stats.stageTimeLeft / (difficulty === 'rookie' ? 45 : difficulty === 'survivor_legend' ? 25 : 30)) * 100))}%` }}
                              />
                            </div>
                            <span className="text-[9px] text-stone-400 font-sans block leading-tight">
                              Maintain concentration. Extra ball will stack on upper rack when countdown hits zero!
                            </span>
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  {/* ACTIVE TRIAL SETTING STATUS CARD */}
                  {gameState === 'joining' ? (
                    <div className="bg-stone-900 border-2 border-amber-850/40 p-4 rounded-xl flex-1 flex flex-col gap-4 shadow-xl">
                      <h3 className="font-serif text-base font-bold text-amber-100 tracking-wide">
                        Choose Your Tribe Settings
                      </h3>

                      <div className="flex flex-col gap-3">
                        <div>
                          <label className="text-xs text-stone-400 font-mono block mb-1">YOUR CASTAWAY NAME</label>
                          <input
                            type="text"
                            value={playerName}
                            onChange={(e) => setPlayerName(e.target.value.slice(0, 15))}
                            className="w-full bg-stone-950 border border-stone-800 rounded px-3 py-2 text-sm text-stone-100 focus:outline-none focus:border-amber-500 font-mono"
                            placeholder="Enter Name..."
                          />
                        </div>

                        <div>
                          <label className="text-xs text-stone-400 font-mono block mb-1">CHALLENGE INTENSITY</label>
                          <div className="grid grid-cols-3 gap-2">
                             {(['rookie', 'veteran', 'survivor_legend'] as const).map((diff) => (
                               <button
                                 key={diff}
                                 onClick={() => setDifficulty(diff)}
                                 className={`py-1.5 text-[10px] font-bold font-mono transition rounded border uppercase ${
                                   difficulty === diff
                                     ? 'bg-amber-700 border-amber-500 text-stone-100'
                                     : 'bg-stone-950 border-stone-850 text-stone-400 hover:text-stone-200'
                                 }`}
                               >
                                 {diff === 'rookie' ? 'Rookie' : diff === 'veteran' ? 'Veteran' : 'Legend'}
                               </button>
                             ))}
                          </div>
                          <p className="text-[9px] text-stone-500 mt-1 font-sans leading-normal">
                            {difficulty === 'rookie' && '💡 Ideal for training. AIs make casual focus mistakes.'}
                            {difficulty === 'veteran' && '💡 Standard Survivor final immunity pacing. Competitive AIs.'}
                            {difficulty === 'survivor_legend' && '⚠️ Absolute focus required. AIs are flawless veteran players.'}
                          </p>
                        </div>
                      </div>

                      <button
                        onClick={startGame}
                        className="mt-auto w-full py-3.5 bg-gradient-to-r from-amber-600 to-yellow-600 hover:brightness-110 active:scale-[0.98] transition font-serif font-black text-stone-950 rounded-lg shadow-lg flex items-center justify-center gap-1.5 tracking-wider text-sm uppercase"
                      >
                        <span>BEGIN TRIAL COUNCIL</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  ) : gameState === 'game_over' ? (
                    <div className="bg-stone-900 border-2 border-red-950/40 p-4 rounded-xl flex-1 flex flex-col items-center justify-center text-center gap-4 shadow-xl">
                      <div className="w-14 h-14 rounded-full bg-red-950/40 border border-red-500 flex items-center justify-center text-2xl animate-pulse">
                        💀
                      </div>
                      
                      <div>
                        <h4 className="font-serif text-lg font-black text-red-500 uppercase">
                          Torch Snuffed Out!
                        </h4>
                        <p className="text-stone-400 text-xs mt-1 font-sans">
                          A split-second of hesitation and your tribal immunity is gone!
                        </p>
                      </div>

                      <div className="w-full space-y-1.5 bg-stone-950 border border-stone-850 p-3 rounded font-mono text-left text-xs">
                        <div className="flex justify-between">
                          <span className="text-stone-500">Duration survived:</span>
                          <span className="text-stone-200 font-bold">{minsStr}:{secsStr}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-stone-500">Final level achieved:</span>
                          <span className="text-amber-400 font-bold">Stage {stats.level}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-stone-500">Balls returned:</span>
                          <span className="text-stone-200 font-bold">{playerState.ballsDropped} drops</span>
                        </div>
                        <div className="flex justify-between border-t border-stone-850 pt-1.5 mt-1 text-sm font-bold">
                          <span className="text-amber-500">Final Rank in Tribe:</span>
                          <span className="text-yellow-400">
                            {immunityWinner === 'You' ? '🏆 1ST PLACE (IMMUNITY!)' : `#${opponents.filter(o => o.status === 'alive').length + 1} Place`}
                          </span>
                        </div>
                      </div>

                      <button
                        onClick={startGame}
                        className="w-full py-3 bg-red-800 hover:bg-red-700 active:scale-[0.98] transition font-serif font-bold text-white rounded-lg shadow-md flex items-center justify-center gap-2 text-xs uppercase"
                      >
                        <RefreshCw className="w-4 h-4" />
                        <span>RE-ENTER IMMUNITY TRIAL</span>
                      </button>
                    </div>
                  ) : (
                    // Active Gameplay Guide & Tactile Key Bindings
                    <div className="bg-stone-900 border-2 border-amber-850/40 p-4 rounded-xl flex-1 flex flex-col gap-3 shadow-xl">
                      <div className="flex items-center gap-2 border-b border-stone-850 pb-2">
                        <KeyRound className="w-4 h-4 text-amber-500" />
                        <h3 className="font-serif text-xs font-bold uppercase text-stone-300">Tribal Keyboard Bindings</h3>
                      </div>

                      <div className="space-y-2.5 text-xs text-stone-300 font-sans">
                        <div className="grid grid-cols-2 gap-2 text-[10px] font-mono">
                          <div className="bg-stone-950 p-2 border border-stone-850 rounded">
                            <span className="text-amber-500 font-black block text-xs">A / ⬅️ Key</span>
                            CATCH LEFT EXIT
                          </div>
                          <div className="bg-stone-950 p-2 border border-stone-850 rounded">
                            <span className="text-amber-500 font-black block text-xs">D / ➡️ Key</span>
                            CATCH RIGHT EXIT
                          </div>
                          <div className="bg-stone-950 p-2 border border-stone-850 rounded">
                            <span className="text-cyan-400 font-black block text-xs">W / ⬆️ Key</span>
                            RUN UP LADDER
                          </div>
                          <div className="bg-stone-950 p-2 border border-stone-850 rounded">
                            <span className="text-cyan-400 font-black block text-xs">S / ⬇️ Key</span>
                            CLIMB DOWN
                          </div>
                          <div className="bg-stone-950 p-2 border border-stone-850 rounded col-span-2 text-center text-emerald-400 font-sans font-bold">
                            <span className="text-emerald-300 font-black block text-xs font-mono">SPACE / ENTER</span>
                            LAUNCH OR RECYCLE HELD BALL
                          </div>
                        </div>

                        <div className="bg-stone-950/60 p-2.5 border border-amber-900/30 rounded text-[11px] text-stone-400 leading-relaxed font-sans">
                          🥇 <strong>Survivor Strategy tip:</strong> Drop the ball at the top first, then instantly press <kbd className="bg-stone-800 text-stone-200 px-1 py-0.5 rounded font-mono text-[10px]">S</kbd> to run back down. Hover near the bottom, watch the turnstile gate at the middle, and catch from the correct exit bowl!
                        </div>
                      </div>
                    </div>
                  )}

                </div>

              </div>
            )}
          </AnimatePresence>

        </main>

        {/* FOOTER COB */}
        <footer className="text-center py-2 shrink-0">
          <p className="text-[10px] text-stone-500 font-mono tracking-wide uppercase">
            © Simmotion Survivor Challenge. Deep Concentration & Perfect Cadence Wins the Day.
          </p>
        </footer>

      </div>
    </div>
  );
}
