import React, { useRef, useEffect, useState } from 'react';
import { Ball, PlayerState, GameStats } from '../types';
import { Volume2, VolumeX, ShieldCheck } from 'lucide-react';
import { audio } from '../utils/audio';

interface GameCanvasProps {
  balls: Ball[];
  playerState: PlayerState;
  gameState: 'joining' | 'playing' | 'game_over';
  onCatch: (side: 'left' | 'right') => void;
  onDrop: () => void;
  onDropFailed: () => void;
  onMiss: (ball: Ball) => void;
  onLaunchRack: () => void;
  rackWaiting: number;
  stats: GameStats;
}

export const GameCanvas: React.FC<GameCanvasProps> = ({
  balls,
  playerState,
  gameState,
  onCatch,
  onDrop,
  onDropFailed,
  onMiss,
  onLaunchRack,
  rackWaiting,
  stats
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number | null>(null);
  const particlesRef = useRef<Array<{ x: number; y: number; vx: number; vy: number; r: number; color: string; alpha: number; decay: number }>>([]);
  const flameParticlesRef = useRef<Array<{ x: number; y: number; vx: number; vy: number; r: number; color: string; alpha: number }>>([]);
  const [isPlayingAudio, setIsPlayingAudio] = useState(true);

  // Drag and drop state
  const [pointerPos, setPointerPos] = useState({ x: 300, y: 375 });
  const [isInsideCanvas, setIsInsideCanvas] = useState(false);
  const [dragSource, setDragSource] = useState<'left_exit' | 'right_exit' | 'basket' | null>(null);

  // Audio system initial hook
  const handleInteraction = () => {
    audio.init();
  };

  const toggleSound = (e: React.MouseEvent) => {
    e.stopPropagation();
    const state = audio.toggle();
    setIsPlayingAudio(state);
  };

  // Physical Layout Constants
  const width = 600;
  const height = 750;
  const centerX = width / 2;
  const topY = 90;
  const bottomY = height - 120;
  const turnstileY = topY + (bottomY - topY) * 0.42;

  // Basket coordinate
  const basketX = 65;
  const basketY = 320;

  // Exact math representing uniform loops (all circles same radius as requested)
  const getExitCoordinates = (t: number, exitSide: 'left' | 'right') => {
    if (t <= 0.5) {
      // Upper cylinder shared track (exactly uniform loops with constant radius = 95)
      const rangeProgress = t / 0.5; // reaches 0 to 1
      const theta = rangeProgress * 3.0 * 2 * Math.PI; // 3 loops
      const radius = 95; // constant radius
      const dx = radius * Math.cos(theta);
      const dy = radius * Math.sin(theta) * 0.22; // perspective visual tilt

      const x = centerX + dx;
      const y = topY + (turnstileY - topY) * rangeProgress + dy;
      return { x, y, isFront: Math.sin(theta) >= 0 };
    } else {
      // Lower split spiral track (exactly uniform loops with constant radius = 55)
      const rangeProgress = Math.min(1.0, (t - 0.5) / 0.5); // reaches 0 to 1
      const theta = rangeProgress * 3.0 * 2 * Math.PI; // 3 loops
      const radius = 55; // constant radius
      const dx = radius * Math.cos(theta);
      const dy = radius * Math.sin(theta) * 0.22; // perspective visual tilt

      // Left exits move left, Right exits move right
      const shiftX = exitSide === 'left' ? -150 * rangeProgress : 150 * rangeProgress;
      const directionFactor = exitSide === 'left' ? 1 : -1;

      const x = centerX + shiftX + dx * directionFactor;
      const y = turnstileY + (bottomY - turnstileY) * rangeProgress + dy;
      return { x, y, isFront: Math.sin(theta) * directionFactor >= 0 || rangeProgress >= 1.0 };
    }
  };

  // Pre-calculate exact terminal coordinate vectors at t = 1.0
  const leftCatchPos = getExitCoordinates(1.0, 'left');
  const rightCatchPos = getExitCoordinates(1.0, 'right');

  // Input interactions via pointer capture
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    handleInteraction();
    if (gameState !== 'playing') return;

    const canvas = e.currentTarget;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * width;
    const y = ((e.clientY - rect.top) / rect.height) * height;

    canvas.setPointerCapture(e.pointerId);

    // 1. Grab Left bottom ball
    const distToLeft = Math.hypot(x - leftCatchPos.x, y - leftCatchPos.y);
    const hasLeftBall = balls.some(b => b.exit === 'left' && b.t >= 1.0);
    if (distToLeft < 55 && hasLeftBall && !playerState.heldBall) {
      onCatch('left');
      setDragSource('left_exit');
      return;
    }

    // 2. Grab Right bottom ball
    const distToRight = Math.hypot(x - rightCatchPos.x, y - rightCatchPos.y);
    const hasRightBall = balls.some(b => b.exit === 'right' && b.t >= 1.0);
    if (distToRight < 55 && hasRightBall && !playerState.heldBall) {
      onCatch('right');
      setDragSource('right_exit');
      return;
    }

    // 3. Grab New pending ball from the auxiliary Side Basket
    const distToBasket = Math.hypot(x - basketX, y - basketY);
    if (distToBasket < 50 && rackWaiting > 0 && !playerState.heldBall) {
      setDragSource('basket');
      audio.playCatch();
      return;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = e.currentTarget;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * width;
    const y = ((e.clientY - rect.top) / rect.height) * height;
    setPointerPos({ x, y });
    setIsInsideCanvas(true);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = e.currentTarget;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * width;
    const y = ((e.clientY - rect.top) / rect.height) * height;

    canvas.releasePointerCapture(e.pointerId);

    const funnelX = centerX;
    const funnelY = topY - 32;
    const distToFunnel = Math.hypot(x - funnelX, y - funnelY);

    if (dragSource === 'basket') {
      if (distToFunnel < 70) {
        onLaunchRack();
        audio.playDrop();
        // Fire particles
        for (let i = 0; i < 20; i++) {
          particlesRef.current.push({
            x: funnelX,
            y: funnelY,
            vx: (Math.random() - 0.5) * 6,
            vy: (Math.random() - 0.5) * 6,
            r: 2 + Math.random() * 2.5,
            color: '#fbbf24',
            alpha: 1.0,
            decay: 0.04
          });
        }
      }
      setDragSource(null);
    } else if (playerState.heldBall) {
      if (distToFunnel < 70) {
        onDrop();
        audio.playDrop();
        // Splendor particle fountain
        for (let i = 0; i < 20; i++) {
          particlesRef.current.push({
            x: funnelX,
            y: funnelY,
            vx: (Math.random() - 0.5) * 7,
            vy: (Math.random() - 0.5) * 7,
            r: 2 + Math.random() * 2.5,
            color: '#ea580c',
            alpha: 1.0,
            decay: 0.035
          });
        }
      } else {
        // Did not drop over funnel! Return ball back to bottom
        onDropFailed();
      }
      setDragSource(null);
    } else {
      setDragSource(null);
    }
  };

  const handlePointerLeave = () => {
    setIsInsideCanvas(false);
  };

  // Rendering Cycle Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let localFrame = 0;

    const render = () => {
      localFrame++;
      
      // Background with hot magma volcanic tribal atmosphere
      ctx.clearRect(0, 0, width, height);
      const bgGrad = ctx.createRadialGradient(centerX, height / 2, 50, centerX, height / 2, width);
      bgGrad.addColorStop(0, '#1c1917');
      bgGrad.addColorStop(0.5, '#0c0a09');
      bgGrad.addColorStop(1, '#020101');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Frame pillars
      ctx.fillStyle = '#311b0e';
      ctx.strokeStyle = '#1a0d07';
      ctx.lineWidth = 3.5;

      const leftPoleX = centerX - 215;
      const rightPoleX = centerX + 215;

      ctx.fillRect(leftPoleX - 6, 25, 12, height - 50);
      ctx.strokeRect(leftPoleX - 6, 25, 12, height - 50);
      ctx.fillRect(rightPoleX - 6, 25, 12, height - 50);
      ctx.strokeRect(rightPoleX - 6, 25, 12, height - 50);

      // Beams at top and bottom
      ctx.fillRect(leftPoleX - 10, topY - 35, (rightPoleX - leftPoleX) + 20, 14);
      ctx.strokeRect(leftPoleX - 10, topY - 35, (rightPoleX - leftPoleX) + 20, 14);
      ctx.fillRect(leftPoleX - 10, bottomY + 35, (rightPoleX - leftPoleX) + 20, 14);
      ctx.strokeRect(leftPoleX - 10, bottomY + 35, (rightPoleX - leftPoleX) + 20, 14);

      // Centered divider hub node
      ctx.fillStyle = '#78350f';
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(centerX, turnstileY, 24, 0, 2 * Math.PI);
      ctx.fill();
      ctx.stroke();

      // BACK part of identical loops
      // Back side: left helix split
      ctx.strokeStyle = 'rgba(78, 51, 33, 0.4)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let t = 0; t <= 1.0; t += 0.04) {
        const pt = getExitCoordinates(t, 'left');
        if (!pt.isFront) ctx.lineTo(pt.x, pt.y);
        else { ctx.stroke(); ctx.beginPath(); }
      }
      ctx.stroke();

      // Back side: right helix split
      ctx.beginPath();
      for (let t = 0.5; t <= 1.0; t += 0.04) {
        const pt = getExitCoordinates(t, 'right');
        if (!pt.isFront) ctx.lineTo(pt.x, pt.y);
        else { ctx.stroke(); ctx.beginPath(); }
      }
      ctx.stroke();

      // Back half balls
      balls.forEach(ball => {
        const pt = getExitCoordinates(ball.t, ball.exit);
        if (!pt.isFront && ball.t < 1.0) {
          drawBall(ctx, pt.x, pt.y, ball, true);
        }
      });

      // FRONT part of identical loops with bright neons
      // Shared top cylinder loops
      ctx.strokeStyle = '#ea580c'; // magma orange
      ctx.lineWidth = 5.5;
      ctx.shadowBlur = 8;
      ctx.shadowColor = 'rgba(234, 88, 12, 0.4)';
      ctx.beginPath();
      for (let t = 0; t <= 0.5; t += 0.02) {
        const pt = getExitCoordinates(t, 'left');
        if (pt.isFront) ctx.lineTo(pt.x, pt.y);
        else { ctx.stroke(); ctx.beginPath(); }
      }
      ctx.stroke();

      // Lower Left loops (Vibrant cyan)
      ctx.strokeStyle = '#06b6d4';
      ctx.shadowColor = 'rgba(6, 182, 212, 0.5)';
      ctx.beginPath();
      for (let t = 0.5; t <= 1.0; t += 0.02) {
        const pt = getExitCoordinates(t, 'left');
        if (pt.isFront) ctx.lineTo(pt.x, pt.y);
        else { ctx.stroke(); ctx.beginPath(); }
      }
      ctx.stroke();

      // Lower Right loops (Vibrant amber gold)
      ctx.strokeStyle = '#fbbf24';
      ctx.shadowColor = 'rgba(251, 191, 36, 0.5)';
      ctx.beginPath();
      for (let t = 0.5; t <= 1.0; t += 0.02) {
        const pt = getExitCoordinates(t, 'right');
        if (pt.isFront) ctx.lineTo(pt.x, pt.y);
        else { ctx.stroke(); ctx.beginPath(); }
      }
      ctx.stroke();
      ctx.shadowBlur = 0; // reset shadow

      // White shiny steel wire core inside tracks
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let t = 0; t <= 1.0; t += 0.02) {
        const ptL = getExitCoordinates(t, 'left');
        if (ptL.isFront) ctx.lineTo(ptL.x, ptL.y);
        else { ctx.stroke(); ctx.beginPath(); }
      }
      ctx.stroke();

      ctx.beginPath();
      for (let t = 0; t <= 1.0; t += 0.02) {
        const ptR = getExitCoordinates(t, 'right');
        if (ptR.isFront) ctx.lineTo(ptR.x, ptR.y);
        else { ctx.stroke(); ctx.beginPath(); }
      }
      ctx.stroke();

      // Draw middle Turnstile Deflector paddle
      ctx.save();
      ctx.translate(centerX, turnstileY);
      const gateAngle = stats.turnstileGate === 'left' ? -Math.PI / 4 : Math.PI / 4;
      ctx.rotate(gateAngle);
      ctx.fillStyle = '#b45309';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-5, -28);
      ctx.lineTo(5, -28);
      ctx.lineTo(8, -12);
      ctx.lineTo(15, 0);
      ctx.lineTo(8, 12);
      ctx.lineTo(5, 28);
      ctx.lineTo(-5, 28);
      ctx.lineTo(-8, 12);
      ctx.lineTo(-15, 0);
      ctx.lineTo(-8, -12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, 2 * Math.PI);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Top Funnel Entry Chute
      ctx.fillStyle = '#ea580c';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(centerX - 42, topY - 32);
      ctx.lineTo(centerX + 42, topY - 32);
      ctx.lineTo(centerX + 12, topY + 4);
      ctx.lineTo(centerX - 12, topY + 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(centerX, topY - 32, 42, 6, 0, 0, 2 * Math.PI);
      ctx.stroke();

      // Drawing top funnel hovering glow if dragging and near
      const distToFunnel = Math.hypot(pointerPos.x - centerX, pointerPos.y - (topY - 32));
      const hasDraggedItem = playerState.heldBall || dragSource === 'basket';
      if (hasDraggedItem && distToFunnel < 70) {
        ctx.strokeStyle = 'rgba(251, 146, 60, 0.85)';
        ctx.lineWidth = 3;
        ctx.shadowBlur = 12;
        ctx.shadowColor = '#f97316';
        ctx.beginPath();
        ctx.ellipse(centerX, topY - 32, 54, 9, 0, 0, 2 * Math.PI);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      // BOTTOM LEFT CATCH BOWL
      const pulseAmt = 4 + Math.sin(localFrame * 0.18) * 3.5;
      const leftResting = balls.find(b => b.exit === 'left' && b.t >= 1.0);

      ctx.save();
      ctx.shadowBlur = pulseAmt;
      ctx.shadowColor = '#06b6d4';
      ctx.strokeStyle = 'rgba(6, 182, 212, 0.75)';
      ctx.lineWidth = leftResting ? 6 : 4;
      ctx.beginPath();
      ctx.arc(leftCatchPos.x, leftCatchPos.y, 38, 0, 2 * Math.PI);
      ctx.stroke();
      ctx.fillStyle = 'rgba(6, 182, 212, 0.12)';
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#06b6d4';
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.arc(leftCatchPos.x, leftCatchPos.y + 6, 26, 0, Math.PI, false);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // BOTTOM RIGHT CATCH BOWL
      const rightResting = balls.find(b => b.exit === 'right' && b.t >= 1.0);

      ctx.save();
      ctx.shadowBlur = pulseAmt;
      ctx.shadowColor = '#f59e0b';
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.75)';
      ctx.lineWidth = rightResting ? 6 : 4;
      ctx.beginPath();
      ctx.arc(rightCatchPos.x, rightCatchPos.y, 38, 0, 2 * Math.PI);
      ctx.stroke();
      ctx.fillStyle = 'rgba(245, 158, 11, 0.11)';
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.arc(rightCatchPos.x, rightCatchPos.y + 6, 26, 0, Math.PI, false);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Front side balls (the moving falling balls)
      balls.forEach(ball => {
        const pt = getExitCoordinates(ball.t, ball.exit);
        if (pt.isFront && ball.t < 1.0) {
          drawBall(ctx, pt.x, pt.y, ball, false);
          
          if (ball.t >= 0.82) {
            ctx.fillStyle = '#ef4444';
            ctx.font = 'bold 11px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText("⚠️ ARRIVING!", pt.x, pt.y - 28);
          }
        }
      });

      // Drawing Resting/Settled Balls inside left/right bottom bowls
      if (leftResting) {
        drawBall(ctx, leftCatchPos.x, leftCatchPos.y, leftResting, false);
        
        // Show emergency tick alarm circle countdown remaining
        const limit = stats.level >= 4 ? 4.2 : stats.level >= 2 ? 5.2 : 6.0;
        const remaining = Math.max(0, limit - (leftResting.restingTime || 0));
        ctx.fillStyle = remaining < 2.2 ? '#f87171' : '#22c55e';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`🚨 WAIT ${remaining.toFixed(1)}s`, leftCatchPos.x, leftCatchPos.y - 28);
      }

      if (rightResting) {
        drawBall(ctx, rightCatchPos.x, rightCatchPos.y, rightResting, false);
        
        const limit = stats.level >= 4 ? 4.2 : stats.level >= 2 ? 5.2 : 6.0;
        const remaining = Math.max(0, limit - (rightResting.restingTime || 0));
        ctx.fillStyle = remaining < 2.2 ? '#f87171' : '#22c55e';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`🚨 WAIT ${remaining.toFixed(1)}s`, rightCatchPos.x, rightCatchPos.y - 28);
      }

      // SIDE RESERVE BAMBOO BASKET FOR STACKED NEW BALLS
      if (rackWaiting > 0) {
        ctx.fillStyle = '#451a03'; // bamboo wood
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(basketX, basketY + 14, 34, 15, 0, 0, Math.PI);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = 'rgba(217, 119, 6, 0.45)';
        ctx.beginPath();
        ctx.ellipse(basketX, basketY + 3, 34, 10, 0, 0, 2 * Math.PI);
        ctx.stroke();

        // If not dragged right now from the basket, draw the ball inside
        if (dragSource !== 'basket') {
          const dummyBasketBall: Ball = { id: 'basket-ball', type: 'steel', label: 'R', t: 0, speed: 0, color: '#fbbf24', glow: '#fb7185', exit: 'left', turnstilePassed: true };
          drawBall(ctx, basketX, basketY + 2, dummyBasketBall, false);
        }

        ctx.strokeStyle = '#f59e0b';
        ctx.beginPath();
        ctx.ellipse(basketX, basketY + 3, 34, 10, 0, 0, Math.PI);
        ctx.stroke();

        ctx.fillStyle = '#f87171';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`RELEASE TIMEOUT`, basketX, basketY - 34);

        if (stats.deadlineTimeLeft !== null) {
          ctx.font = 'bold 16px monospace';
          ctx.fillStyle = stats.deadlineTimeLeft < 4.0 ? '#ef4444' : '#eab308';
          ctx.fillText(`⚠️ ${stats.deadlineTimeLeft.toFixed(1)}s`, basketX, basketY - 16);
        } else {
          ctx.font = 'bold 11px monospace';
          ctx.fillStyle = '#fbbf24';
          ctx.fillText(`STANDBY`, basketX, basketY - 16);
        }
      } else {
        // Idle empty stone basket container
        ctx.fillStyle = '#1c1917';
        ctx.strokeStyle = '#44403c';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(basketX, basketY + 12, 34, 15, 0, 0, Math.PI);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = 'rgba(120, 113, 108, 0.2)';
        ctx.beginPath();
        ctx.ellipse(basketX, basketY + 3, 34, 10, 0, 0, 2 * Math.PI);
        ctx.stroke();

        ctx.fillStyle = '#78716c';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText("BASKET EMPTY", basketX, basketY);
      }

      // Central rope climber ladder structure decoration (adds majestic tribal symmetry)
      const ladderX = centerX;
      ctx.strokeStyle = '#4e3829';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ladderX - 16, 30);
      ctx.lineTo(ladderX - 16, height - 90);
      ctx.moveTo(ladderX + 16, 30);
      ctx.lineTo(ladderX + 16, height - 90);
      ctx.stroke();

      ctx.strokeStyle = '#311b0e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let y = 35; y < height - 90; y += 22) {
        ctx.moveTo(ladderX - 22, y);
        ctx.lineTo(ladderX + 22, y);
      }
      ctx.stroke();

      // Side ambient tiki torch fire sparks
      drawTorch(ctx, leftPoleX - 25, topY - 35, localFrame, flameParticlesRef);
      drawTorch(ctx, rightPoleX + 25, topY - 35, localFrame, flameParticlesRef);

      // Particle update
      updateAndDrawParticles(ctx, particlesRef);

      // Carry countdown ticker overlay if hand carries a ball
      if (playerState.heldBall) {
        ctx.fillStyle = playerState.heldBallTimeLeft <= 2.2 ? '#f87171' : '#fef08a';
        ctx.font = 'black 14px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`🚨 Carrying: ${playerState.heldBallTimeLeft.toFixed(1)}s!`, centerX, topY - 55);
      } else if (rackWaiting > 0) {
        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText("⚡ GRAB BALL FROM RESERVES AND DROP AT TOP CHUTE! ⚡", centerX, topY - 55);
      } else {
        ctx.fillStyle = '#a8a29e';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText("HOW TO PLAY: DRAG BALLS FROM BOTTOM TO TOP FUNNEL", centerX, topY - 55);
      }

      // Draw client custom cursor hand overlay (empty or holding ball!)
      if (isInsideCanvas) {
        const carriesBall = playerState.heldBall !== null || dragSource === 'basket';
        const carriesColor = playerState.heldBall?.color || '#fbbf24';
        drawHand(ctx, pointerPos.x, pointerPos.y, carriesBall, carriesColor);
      }

      animationRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, [balls, playerState, rackWaiting, stats, dragSource, pointerPos, isInsideCanvas]);

  // Helper: Draw ball with high fidelity metallic chrome look
  const drawBall = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    ball: Ball,
    isShadowed: boolean
  ) => {
    const ballRadius = 22;
    
    ctx.save();
    
    const fGlow = isShadowed ? ball.glow + '33' : ball.glow + 'cc';
    ctx.shadowBlur = isShadowed ? 3 : 10;
    ctx.shadowColor = fGlow;

    const ballGrad = ctx.createRadialGradient(
      x - ballRadius * 0.35,
      y - ballRadius * 0.35,
      ballRadius * 0.1,
      x,
      y,
      ballRadius
    );

    if (isShadowed) {
      ballGrad.addColorStop(0, '#a8a29e');
      ballGrad.addColorStop(0.5, '#44403c');
      ballGrad.addColorStop(1, '#1c1917');
    } else {
      ballGrad.addColorStop(0, '#ffffff');
      ballGrad.addColorStop(0.2, ball.color);
      ballGrad.addColorStop(0.8, '#2d1402');
      ballGrad.addColorStop(1, '#000000');
    }

    ctx.fillStyle = ballGrad;
    ctx.beginPath();
    ctx.arc(x, y, ballRadius, 0, 2 * Math.PI);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(x - ballRadius * 0.38, y - ballRadius * 0.38, ballRadius * 0.22, 0, 2 * Math.PI);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ball.label[0], x, y + 2.5);

    ctx.restore();
  };

  // Human styler hand cursor representation (Master craft)
  const drawHand = (ctx: CanvasRenderingContext2D, x: number, y: number, isHolding: boolean, ballColor: string) => {
    ctx.save();
    ctx.shadowBlur = 10;
    ctx.shadowColor = isHolding ? '#f59e0b' : '#38bdf8';
    
    if (isHolding) {
      // closed fist clutching
      ctx.strokeStyle = '#eab308';
      ctx.fillStyle = 'rgba(234, 179, 8, 0.25)';
      ctx.lineWidth = 3;
      
      ctx.beginPath();
      ctx.arc(x, y, 16, 0, 2 * Math.PI);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x - 16, y);
      ctx.quadraticCurveTo(x - 12, y + 10, x - 5, y + 12);
      for (let i = -10; i <= 10; i += 6) {
        ctx.moveTo(x + i, y - 14);
        ctx.quadraticCurveTo(x + i + 2, y - 5, x + i, y + 15);
      }
      ctx.stroke();

      // Ball core showing inside fingers
      if (ballColor) {
        const ballGrad = ctx.createRadialGradient(x - 4, y - 4, 2, x, y, 11);
        ballGrad.addColorStop(0, '#ffffff');
        ballGrad.addColorStop(0.35, ballColor);
        ballGrad.addColorStop(1, '#000000');
        ctx.fillStyle = ballGrad;
        ctx.beginPath();
        ctx.arc(x, y, 10, 0, 2 * Math.PI);
        ctx.fill();
      }
    } else {
      // stylized open tribal hand
      ctx.strokeStyle = '#38bdf8';
      ctx.fillStyle = 'rgba(56, 189, 248, 0.15)';
      ctx.lineWidth = 2.5;

      ctx.beginPath();
      // Wrist
      ctx.moveTo(x - 10, y + 25);
      ctx.lineTo(x - 10, y + 15);
      // Thumb
      ctx.bezierCurveTo(x - 25, y + 12, x - 25, y - 2, x - 15, y - 5);
      // Index finger
      ctx.lineTo(x - 15, y - 22);
      ctx.bezierCurveTo(x - 15, y - 27, x - 9, y - 27, x - 9, y - 22);
      // Middle
      ctx.lineTo(x - 9, y - 26);
      ctx.bezierCurveTo(x - 9, y - 31, x - 3, y - 31, x - 3, y - 26);
      // Ring
      ctx.lineTo(x - 3, y - 23);
      ctx.bezierCurveTo(x - 3, y - 28, x + 3, y - 28, x + 3, y - 23);
      // Pinky
      ctx.lineTo(x + 3, y - 16);
      ctx.bezierCurveTo(x + 3, y - 21, x + 9, y - 21, x + 9, y - 16);
      
      ctx.bezierCurveTo(x + 13, y - 5, x + 10, y + 15, x + 10, y + 25);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  };

  // Torch ambient fire representation
  const drawTorch = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    frame: number,
    particles: React.MutableRefObject<Array<any>>
  ) => {
    ctx.fillStyle = '#292524';
    ctx.strokeStyle = '#ea580c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 12, y);
    ctx.lineTo(x + 12, y);
    ctx.lineTo(x + 5, y + 20);
    ctx.lineTo(x - 5, y + 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#78350f';
    ctx.fillRect(x - 2.5, y + 20, 5, 25);

    if (frame % 2 === 0) {
      particles.current.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y - 2,
        vx: (Math.random() - 0.5) * 1.5,
        vy: -1.2 - Math.random() * 2,
        r: 6 + Math.random() * 8,
        color: Math.random() > 0.4 ? 'rgba(234, 88, 12, 0.8)' : 'rgba(251, 191, 36, 0.9)',
        alpha: 1.0
      });
    }

    if (particles.current.length > 80) {
      particles.current.shift();
    }

    particles.current.forEach((p) => {
      p.x += p.vx;
      p.y += p.vy;
      p.alpha -= 0.04;
      p.r = Math.max(1, p.r - 0.2);

      if (p.alpha > 0) {
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.shadowBlur = 10;
        ctx.shadowColor = p.color;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, 2 * Math.PI);
        ctx.fill();
        ctx.restore();
      }
    });

    particles.current = particles.current.filter(p => p.alpha > 0);
  };

  const updateAndDrawParticles = (
    ctx: CanvasRenderingContext2D,
    particles: React.MutableRefObject<Array<any>>
  ) => {
    particles.current.forEach((p) => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.16;
      p.alpha -= p.decay;

      if (p.alpha > 0) {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, 2 * Math.PI);
        ctx.fill();
      }
    });

    particles.current = particles.current.filter(p => p.alpha > 0);
    ctx.globalAlpha = 1.0;
  };

  return (
    <div className="flex flex-col items-center select-none" onClick={handleInteraction}>
      {/* Top Floating Utility HUD bar */}
      <div className="w-full flex justify-between items-center bg-stone-950 px-4 py-2 border-t-2 border-x-2 border-amber-800/40 rounded-t-xl text-stone-300 text-xs">
        <button
          onClick={toggleSound}
          className="flex items-center gap-1.5 px-2 py-1 bg-stone-900 border border-stone-800 rounded hover:bg-stone-800 transition text-amber-500 font-mono text-[10px]"
        >
          {isPlayingAudio ? (
            <>
              <Volume2 className="w-3.5 h-3.5" />
              <span>SFX: ON</span>
            </>
          ) : (
            <>
              <VolumeX className="w-3.5 h-3.5 text-stone-500" />
              <span>SFX: MUTED</span>
            </>
          )}
        </button>

        <div className="flex items-center gap-1.5 text-orange-400 font-mono text-[10px]">
          <ShieldCheck className="w-3.5 h-3.5 text-orange-500 animate-pulse" />
          <span>DRAG & DROP MECHANICS ENABLED</span>
        </div>
      </div>

      {/* Main Canvas with style to hide regular pointer */}
      <div className="relative bg-stone-950 border-x-2 border-b-2 border-amber-800/40 p-1 rounded-b-xl shadow-2xl relative overflow-hidden">
        <canvas
          ref={canvasRef}
          width={width}
          height={height}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerLeave}
          className="block max-w-full rounded cursor-none touched-none"
          style={{ cursor: 'none', touchAction: 'none' }}
        />

        {gameState === 'joining' && (
          <div className="absolute inset-0 bg-black/85 flex flex-col items-center justify-center text-center p-6 rounded">
            <h3 className="text-xl md:text-2xl font-serif font-black text-amber-400 mb-2 uppercase tracking-wide">
              SURVIVOR: SIMMOTION
            </h3>
            <p className="text-stone-300 text-xs max-w-sm mb-6 leading-relaxed">
              Experience the authentic survivor board! Drag balls directly from the bottom exit coils, sprint, and drop them in the top funnel. When stage levels proceed, click & drag the waiting new ball from the side reserve basket and drop it into action!
            </p>
            <div className="text-amber-500 font-mono text-[11px] border border-amber-500/30 px-3 py-1.5 bg-amber-950/20 rounded mb-6 animate-pulse">
              Click &quot;BEGIN TRIAL COUNCIL&quot; on the right to start your trial.
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
