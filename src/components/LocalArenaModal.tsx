import { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import type { DualShockInputState, LowLatencySettings } from '../types/gamepad';

interface LocalArenaModalProps {
  gameKey: 'cancha' | 'orbita';
  gameTitle: string;
  livePlayersRef: React.MutableRefObject<{
    p1: DualShockInputState;
    p2: DualShockInputState;
  }>;
  latencySettings: LowLatencySettings;
  onClose: () => void;
}

type ArenaState = 'PLAYING' | 'PAUSED' | 'GAME_OVER';

function playTone(
  ctx: AudioContext | null,
  freq: number,
  duration: number,
  gainAmount: number,
  type: OscillatorType = 'triangle'
) {
  if (!ctx || ctx.state !== 'running') return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(gainAmount, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration);
}

export function LocalArenaModal({
  gameKey,
  gameTitle,
  livePlayersRef,
  latencySettings,
  onClose,
}: LocalArenaModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const [arenaState, setArenaState] = useState<ArenaState>('PLAYING');
  const [scores, setScores] = useState<{ p1: number; p2: number }>({ p1: 0, p2: 0 });
  const [winner, setWinner] = useState<1 | 2 | null>(null);
  const [muted, setMuted] = useState(false);
  const [resetToken, setResetToken] = useState(0);

  const arenaStateRef = useRef(arenaState);
  arenaStateRef.current = arenaState;
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  useEffect(() => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        audioCtxRef.current = new AudioCtx({
          latencyHint: latencySettings.audioLatency === 'low' ? 'interactive' : 'balanced',
        });
      }
    } catch {
      audioCtxRef.current = null;
    }

    return () => {
      audioCtxRef.current?.close().catch(() => {});
    };
  }, [latencySettings.audioLatency]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setArenaState((prev) => (prev === 'PLAYING' ? 'PAUSED' : prev === 'PAUSED' ? 'PLAYING' : prev));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const baseWidth = 960;
    const baseHeight = 540;
    const scale = latencySettings.renderScale;
    canvas.width = baseWidth * scale;
    canvas.height = baseHeight * scale;

    const MAX_SCORE = 7;

    // Estado del juego Cancha Neo 2P
    const cancha = {
      p1: { x: 110, y: baseHeight / 2, vx: 0, vy: 0, r: 24, boostCooldown: 0 },
      p2: { x: baseWidth - 110, y: baseHeight / 2, vx: 0, vy: 0, r: 24, boostCooldown: 0 },
      ball: { x: baseWidth / 2, y: baseHeight / 2, vx: 320, vy: 150, r: 12 },
      score1: 0,
      score2: 0,
    };

    // Estado del juego Órbita Duelo 2P
    const orbita = {
      s1: { x: 170, y: baseHeight / 2, vx: 0, vy: 0, angle: 0, hp: 5, cooldown: 0, dash: 0 },
      s2: { x: baseWidth - 170, y: baseHeight / 2, vx: 0, vy: 0, angle: Math.PI, hp: 5, cooldown: 0, dash: 0 },
      bullets: [] as Array<{ x: number; y: number; vx: number; vy: number; owner: 1 | 2; life: number }>,
      asteroids: [
        { x: baseWidth / 2, y: 150, r: 28 },
        { x: baseWidth / 2, y: 390, r: 28 },
      ],
      score1: 0,
      score2: 0,
    };

    let lastTime = performance.now();
    let prevStartPressed = false;
    let rafId = 0;

    const beep = (freq: number, dur: number, vol = 0.08, type: OscillatorType = 'triangle') => {
      if (mutedRef.current) return;
      if (audioCtxRef.current?.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
      playTone(audioCtxRef.current, freq, dur, vol, type);
    };

    const readMoveVector = (pad: DualShockInputState) => {
      let mx = pad.axes.lx;
      let my = pad.axes.ly;
      if (Math.abs(mx) < 0.08 && Math.abs(my) < 0.08) {
        mx = (pad.buttons.right ? 1 : 0) - (pad.buttons.left ? 1 : 0);
        my = (pad.buttons.down ? 1 : 0) - (pad.buttons.up ? 1 : 0);
      }
      const len = Math.hypot(mx, my);
      if (len > 1) {
        mx /= len;
        my /= len;
      }
      return { mx, my };
    };

    const resetBall = (direction: 1 | -1) => {
      cancha.ball.x = baseWidth / 2;
      cancha.ball.y = baseHeight / 2;
      const angle = (Math.random() - 0.5) * 0.9;
      const speed = 370;
      cancha.ball.vx = Math.cos(angle) * speed * direction;
      cancha.ball.vy = Math.sin(angle) * speed;
    };

    const step = (now: number) => {
      const dt = Math.min(0.033, (now - lastTime) / 1000);
      lastTime = now;

      const { p1, p2 } = livePlayersRef.current;

      // Botón Start en cualquier mando alterna pausa
      const startNow = p1.buttons.start || p2.buttons.start;
      if (startNow && !prevStartPressed) {
        if (arenaStateRef.current === 'PLAYING') {
          setArenaState('PAUSED');
        } else if (arenaStateRef.current === 'PAUSED') {
          setArenaState('PLAYING');
        }
      }
      prevStartPressed = startNow;

      ctx.save();
      ctx.scale(scale, scale);

      // Fondo limpio mate TV
      ctx.fillStyle = '#0D0F12';
      ctx.fillRect(0, 0, baseWidth, baseHeight);

      if (gameKey === 'cancha') {
        if (arenaStateRef.current === 'PLAYING') {
          const m1 = readMoveVector(p1);
          const m2 = readMoveVector(p2);

          cancha.p1.boostCooldown = Math.max(0, cancha.p1.boostCooldown - dt);
          cancha.p2.boostCooldown = Math.max(0, cancha.p2.boostCooldown - dt);

          const speed1 = p1.buttons.cross && cancha.p1.boostCooldown <= 0 ? 590 : 410;
          const speed2 = p2.buttons.cross && cancha.p2.boostCooldown <= 0 ? 590 : 410;

          cancha.p1.vx = m1.mx * speed1;
          cancha.p1.vy = m1.my * speed1;
          cancha.p2.vx = m2.mx * speed2;
          cancha.p2.vy = m2.my * speed2;

          cancha.p1.x = Math.max(40, Math.min(baseWidth / 2 - 34, cancha.p1.x + cancha.p1.vx * dt));
          cancha.p1.y = Math.max(40, Math.min(baseHeight - 40, cancha.p1.y + cancha.p1.vy * dt));

          cancha.p2.x = Math.max(baseWidth / 2 + 34, Math.min(baseWidth - 40, cancha.p2.x + cancha.p2.vx * dt));
          cancha.p2.y = Math.max(40, Math.min(baseHeight - 40, cancha.p2.y + cancha.p2.vy * dt));

          // Movimiento del disco
          cancha.ball.x += cancha.ball.vx * dt;
          cancha.ball.y += cancha.ball.vy * dt;

          // Rebotes superior/inferior
          if (cancha.ball.y - cancha.ball.r < 24) {
            cancha.ball.y = 24 + cancha.ball.r;
            cancha.ball.vy = Math.abs(cancha.ball.vy);
            beep(320, 0.05, 0.05);
          } else if (cancha.ball.y + cancha.ball.r > baseHeight - 24) {
            cancha.ball.y = baseHeight - 24 - cancha.ball.r;
            cancha.ball.vy = -Math.abs(cancha.ball.vy);
            beep(320, 0.05, 0.05);
          }

          // Porterías centrales
          const goalTop = baseHeight / 2 - 92;
          const goalBottom = baseHeight / 2 + 92;
          const inGoalZone = cancha.ball.y > goalTop && cancha.ball.y < goalBottom;

          if (cancha.ball.x - cancha.ball.r < 20) {
            if (inGoalZone) {
              cancha.score2 += 1;
              setScores({ p1: cancha.score1, p2: cancha.score2 });
              beep(520, 0.16, 0.1, 'sine');
              if (cancha.score2 >= MAX_SCORE) {
                setWinner(2);
                setArenaState('GAME_OVER');
              } else {
                resetBall(-1);
              }
            } else {
              cancha.ball.x = 20 + cancha.ball.r;
              cancha.ball.vx = Math.abs(cancha.ball.vx);
              beep(320, 0.05, 0.05);
            }
          } else if (cancha.ball.x + cancha.ball.r > baseWidth - 20) {
            if (inGoalZone) {
              cancha.score1 += 1;
              setScores({ p1: cancha.score1, p2: cancha.score2 });
              beep(640, 0.16, 0.1, 'sine');
              if (cancha.score1 >= MAX_SCORE) {
                setWinner(1);
                setArenaState('GAME_OVER');
              } else {
                resetBall(1);
              }
            } else {
              cancha.ball.x = baseWidth - 20 - cancha.ball.r;
              cancha.ball.vx = -Math.abs(cancha.ball.vx);
              beep(320, 0.05, 0.05);
            }
          }

          // Colisión con paletas J1 y J2
          for (const paddle of [cancha.p1, cancha.p2]) {
            const dx = cancha.ball.x - paddle.x;
            const dy = cancha.ball.y - paddle.y;
            const dist = Math.hypot(dx, dy);
            const minDist = cancha.ball.r + paddle.r;
            if (dist < minDist && dist > 0.001) {
              const nx = dx / dist;
              const ny = dy / dist;
              cancha.ball.x = paddle.x + nx * (minDist + 1);
              cancha.ball.y = paddle.y + ny * (minDist + 1);
              const currentSpeed = Math.min(720, Math.max(410, Math.hypot(cancha.ball.vx, cancha.ball.vy) * 1.04));
              cancha.ball.vx = nx * currentSpeed + paddle.vx * 0.35;
              cancha.ball.vy = ny * currentSpeed + paddle.vy * 0.35;
              beep(460, 0.06, 0.08);
            }
          }
        }

        // Dibujo de cancha
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 2;
        ctx.strokeRect(20, 24, baseWidth - 40, baseHeight - 48);

        ctx.beginPath();
        ctx.moveTo(baseWidth / 2, 24);
        ctx.lineTo(baseWidth / 2, baseHeight - 24);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(baseWidth / 2, baseHeight / 2, 68, 0, Math.PI * 2);
        ctx.stroke();

        // Arcos
        ctx.strokeStyle = '#3B82F6';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(20, baseHeight / 2 - 92);
        ctx.lineTo(20, baseHeight / 2 + 92);
        ctx.stroke();

        ctx.strokeStyle = '#F59E0B';
        ctx.beginPath();
        ctx.moveTo(baseWidth - 20, baseHeight / 2 - 92);
        ctx.lineTo(baseWidth - 20, baseHeight / 2 + 92);
        ctx.stroke();

        // Paleta J1
        ctx.fillStyle = '#3B82F6';
        ctx.beginPath();
        ctx.arc(cancha.p1.x, cancha.p1.y, cancha.p1.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0D0F12';
        ctx.beginPath();
        ctx.arc(cancha.p1.x, cancha.p1.y, 9, 0, Math.PI * 2);
        ctx.fill();

        // Paleta J2
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.arc(cancha.p2.x, cancha.p2.y, cancha.p2.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0D0F12';
        ctx.beginPath();
        ctx.arc(cancha.p2.x, cancha.p2.y, 9, 0, Math.PI * 2);
        ctx.fill();

        // Disco
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.arc(cancha.ball.x, cancha.ball.y, cancha.ball.r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Órbita Duelo 2P
        if (arenaStateRef.current === 'PLAYING') {
          const updateShip = (ship: typeof orbita.s1, pad: DualShockInputState, owner: 1 | 2) => {
            const { mx, my } = readMoveVector(pad);
            ship.cooldown = Math.max(0, ship.cooldown - dt);
            ship.dash = Math.max(0, ship.dash - dt);

            if (Math.hypot(mx, my) > 0.12) {
              ship.angle = Math.atan2(my, mx);
              const accel = pad.buttons.circle && ship.dash <= 0 ? 780 : 480;
              if (pad.buttons.circle && ship.dash <= 0) {
                ship.dash = 0.7;
                beep(220, 0.08, 0.04);
              }
              ship.vx += mx * accel * dt;
              ship.vy += my * accel * dt;
            }

            ship.vx *= 0.96;
            ship.vy *= 0.96;
            ship.x += ship.vx * dt;
            ship.y += ship.vy * dt;

            // Bordes envolventes limpios
            if (ship.x < 26) ship.x = baseWidth - 26;
            if (ship.x > baseWidth - 26) ship.x = 26;
            if (ship.y < 26) ship.y = baseHeight - 26;
            if (ship.y > baseHeight - 26) ship.y = 26;

            if (pad.buttons.cross && ship.cooldown <= 0) {
              ship.cooldown = 0.24;
              orbita.bullets.push({
                x: ship.x + Math.cos(ship.angle) * 20,
                y: ship.y + Math.sin(ship.angle) * 20,
                vx: Math.cos(ship.angle) * 560 + ship.vx * 0.2,
                vy: Math.sin(ship.angle) * 560 + ship.vy * 0.2,
                owner,
                life: 1.5,
              });
              beep(owner === 1 ? 580 : 460, 0.05, 0.05, 'square');
            }
          };

          updateShip(orbita.s1, p1, 1);
          updateShip(orbita.s2, p2, 2);

          // Actualizar proyectiles
          for (let i = orbita.bullets.length - 1; i >= 0; i--) {
            const b = orbita.bullets[i];
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            b.life -= dt;

            let hit = b.life <= 0 || b.x < 0 || b.x > baseWidth || b.y < 0 || b.y > baseHeight;

            if (!hit) {
              for (const ast of orbita.asteroids) {
                if (Math.hypot(b.x - ast.x, b.y - ast.y) < ast.r + 4) {
                  hit = true;
                  break;
                }
              }
            }

            if (!hit && b.owner === 1 && Math.hypot(b.x - orbita.s2.x, b.y - orbita.s2.y) < 18) {
              hit = true;
              orbita.s2.hp -= 1;
              beep(180, 0.14, 0.09, 'sawtooth');
              if (orbita.s2.hp <= 0) {
                orbita.score1 += 1;
                setScores({ p1: orbita.score1, p2: orbita.score2 });
                orbita.s2.hp = 5;
                orbita.s2.x = baseWidth - 170;
                orbita.s2.y = baseHeight / 2;
                orbita.s2.vx = 0;
                orbita.s2.vy = 0;
                if (orbita.score1 >= 5) {
                  setWinner(1);
                  setArenaState('GAME_OVER');
                }
              }
            }

            if (!hit && b.owner === 2 && Math.hypot(b.x - orbita.s1.x, b.y - orbita.s1.y) < 18) {
              hit = true;
              orbita.s1.hp -= 1;
              beep(180, 0.14, 0.09, 'sawtooth');
              if (orbita.s1.hp <= 0) {
                orbita.score2 += 1;
                setScores({ p1: orbita.score1, p2: orbita.score2 });
                orbita.s1.hp = 5;
                orbita.s1.x = 170;
                orbita.s1.y = baseHeight / 2;
                orbita.s1.vx = 0;
                orbita.s1.vy = 0;
                if (orbita.score2 >= 5) {
                  setWinner(2);
                  setArenaState('GAME_OVER');
                }
              }
            }

            if (hit) {
              orbita.bullets.splice(i, 1);
            }
          }
        }

        // Borde y obstáculos
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.lineWidth = 2;
        ctx.strokeRect(18, 18, baseWidth - 36, baseHeight - 36);

        for (const ast of orbita.asteroids) {
          ctx.fillStyle = '#1B2029';
          ctx.strokeStyle = 'rgba(255,255,255,0.16)';
          ctx.beginPath();
          ctx.arc(ast.x, ast.y, ast.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        const drawShip = (ship: typeof orbita.s1, color: string) => {
          ctx.save();
          ctx.translate(ship.x, ship.y);
          ctx.rotate(ship.angle);
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.moveTo(18, 0);
          ctx.lineTo(-14, -12);
          ctx.lineTo(-8, 0);
          ctx.lineTo(-14, 12);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          // Barra de integridad minimalista debajo de la nave
          ctx.fillStyle = 'rgba(255,255,255,0.12)';
          ctx.fillRect(ship.x - 16, ship.y + 20, 32, 4);
          ctx.fillStyle = color;
          ctx.fillRect(ship.x - 16, ship.y + 20, (ship.hp / 5) * 32, 4);
        };

        drawShip(orbita.s1, '#3B82F6');
        drawShip(orbita.s2, '#F59E0B');

        for (const b of orbita.bullets) {
          ctx.fillStyle = b.owner === 1 ? '#60A5FA' : '#FBBF24';
          ctx.beginPath();
          ctx.arc(b.x, b.y, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [gameKey, livePlayersRef, latencySettings.renderScale, resetToken]);

  const handleRestart = () => {
    setScores({ p1: 0, p2: 0 });
    setWinner(null);
    setArenaState('PLAYING');
    setResetToken((t) => t + 1);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#080A0C]/95 flex flex-col justify-between p-4 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Arena local: ${gameTitle}`}
    >
      {/* Barra superior compacta */}
      <div className="max-w-6xl w-full mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <h2 className="text-lg font-semibold text-white whitespace-nowrap">{gameTitle}</h2>
          <span className="text-xs text-[#9AA3B2] whitespace-nowrap">
            Render {latencySettings.renderScale}x · Audio {latencySettings.audioLatency === 'low' ? 'Baja latencia' : 'Estándar'}
          </span>
        </div>

        {/* Marcador 2 Jugadores */}
        <div className="flex items-center gap-6 font-mono tabular-nums text-xl font-semibold">
          <div className="flex items-center gap-2 text-[#60A5FA]">
            <span className="text-xs font-sans uppercase tracking-wider text-[#9AA3B2]">J1</span>
            <span>{scores.p1}</span>
          </div>
          <span className="text-[#4B5563]">:</span>
          <div className="flex items-center gap-2 text-[#FBBF24]">
            <span>{scores.p2}</span>
            <span className="text-xs font-sans uppercase tracking-wider text-[#9AA3B2]">J2</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="p-2.5 rounded-lg border border-white/10 bg-[#141820] text-[#D1D5DB] hover:text-white transition-colors"
            aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setArenaState((s) => (s === 'PLAYING' ? 'PAUSED' : 'PLAYING'))}
            className="p-2.5 rounded-lg border border-white/10 bg-[#141820] text-[#D1D5DB] hover:text-white transition-colors"
            aria-label={arenaState === 'PLAYING' ? 'Pausar partida' : 'Reanudar partida'}
          >
            {arenaState === 'PLAYING' ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-white/10 bg-[#141820] text-sm font-medium text-white hover:bg-[#1E2430] transition-colors whitespace-nowrap"
          >
            <X className="w-4 h-4" />
            Salir
          </button>
        </div>
      </div>

      {/* Área de juego */}
      <div className="relative max-w-6xl w-full mx-auto flex-1 my-4 flex items-center justify-center">
        <canvas
          ref={canvasRef}
          className="w-full max-h-[74vh] aspect-video rounded-xl border border-white/10 bg-[#0D0F12] shadow-2xl"
        />

        {arenaState !== 'PLAYING' && (
          <div className="absolute inset-0 bg-[#0D0F12]/80 backdrop-blur-sm rounded-xl flex items-center justify-center p-6">
            <div className="bg-[#161A20] border border-white/10 rounded-xl p-8 max-w-md w-full text-center space-y-5">
              <h3 className="text-2xl font-semibold text-white">
                {arenaState === 'GAME_OVER' ? `Victoria para Jugador ${winner}` : 'Partida en pausa'}
              </h3>
              <p className="text-sm text-[#9AA3B2]">
                {arenaState === 'GAME_OVER'
                  ? `Resultado final: J1 ${scores.p1} — ${scores.p2} J2`
                  : 'Pulsa Start en tu mando DualShock 3 o el botón inferior para continuar.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                {arenaState === 'PAUSED' && (
                  <button
                    type="button"
                    onClick={() => setArenaState('PLAYING')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] text-white text-sm font-medium transition-colors whitespace-nowrap"
                  >
                    <Play className="w-4 h-4" />
                    Continuar
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleRestart}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#232934] hover:bg-[#2C3340] text-white text-sm font-medium transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4" />
                  Jugar de nuevo
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-lg border border-white/10 text-[#D1D5DB] hover:text-white text-sm font-medium transition-colors whitespace-nowrap"
                >
                  Volver al catálogo
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Ayuda de controles al pie */}
      <div className="max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-[#9AA3B2]">
        <span>
          Controles DualShock 3: Joystick Izquierdo o Cruceta para mover · Botón ✕ para {gameKey === 'cancha' ? 'impulso' : 'disparar'} · Botón ○ para {gameKey === 'orbita' ? 'esquivar' : 'frenar'}
        </span>
        <span>Start o Esc para pausar</span>
      </div>
    </div>
  );
}
