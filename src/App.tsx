import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Download,
  ExternalLink,
  FolderPlus,
  Gamepad2,
  HelpCircle,
  Keyboard,
  Maximize2,
  Minimize2,
  Play,
  SlidersHorizontal,
  Trash2,
  Vibrate,
} from 'lucide-react';
import { BluetoothGuideModal } from './components/BluetoothGuideModal';
import { DualShockDiagram } from './components/DualShockDiagram';
import { LocalArenaModal } from './components/LocalArenaModal';
import { useDualShockPads } from './hooks/useDualShockPads';
import type { GameEntry, GamePlatform, LowLatencySettings } from './types/gamepad';
import {
  buildControlsIni,
  buildPpssppIni,
  downloadTextFile,
  tryOpenInIGamesPsp,
} from './utils/igamesBridge';
import { inspectLocalRomFile } from './utils/isoInspector';

const LATENCY_STORAGE_KEY = 'dualplay_tv_latency_v1';
const LIBRARY_STORAGE_KEY = 'dualplay_tv_local_library_v1';

const DEFAULT_LATENCY: LowLatencySettings = {
  tvLowLatencyMode: true,
  renderScale: 1,
  frameskipMode: 'off',
  audioLatency: 'low',
};

const BUILTIN_GAMES: GameEntry[] = [
  {
    id: 'builtin-cancha',
    title: 'Cancha Neo 2P',
    platform: 'LOCAL_2P',
    players: '2 Jugadores',
    sourceType: 'builtin',
    formatLabel: 'Arena Directa 60 FPS',
    coverImage: '/src/assets/images/cover_cancha_duelo_1796935967697.jpg',
    builtinGameKey: 'cancha',
  },
  {
    id: 'builtin-orbita',
    title: 'Órbita Duelo 2P',
    platform: 'LOCAL_2P',
    players: '2 Jugadores',
    sourceType: 'builtin',
    formatLabel: 'Arena Directa 60 FPS',
    coverImage: '/src/assets/images/cover_orbita_duelo_1796935966687.jpg',
    builtinGameKey: 'orbita',
  },
];

function platformLabel(platform: GamePlatform): string {
  if (platform === 'LOCAL_2P') return 'TV Local';
  if (platform === 'PSP') return 'PSP · iGames';
  return 'PlayStation 1';
}

export default function App() {
  const {
    players,
    livePlayersRef,
    prefs,
    swapPlayers,
    setDeadzone,
    toggleKeyboardFallback,
    vibrateController,
  } = useDualShockPads();

  const [latency, setLatency] = useState<LowLatencySettings>(() => {
    try {
      const saved = localStorage.getItem(LATENCY_STORAGE_KEY);
      if (saved) return { ...DEFAULT_LATENCY, ...JSON.parse(saved) };
    } catch {
      // Ignorar errores de lectura
    }
    return DEFAULT_LATENCY;
  });

  const [userGames, setUserGames] = useState<GameEntry[]>(() => {
    try {
      const saved = localStorage.getItem(LIBRARY_STORAGE_KEY);
      if (saved) return JSON.parse(saved) as GameEntry[];
    } catch {
      // Ignorar errores de lectura
    }
    return [];
  });

  const [filter, setFilter] = useState<'ALL' | GamePlatform>('ALL');
  const [selectedCardIndex, setSelectedCardIndex] = useState(0);
  const [activeArena, setActiveArena] = useState<{ key: 'cancha' | 'orbita'; title: string } | null>(null);
  const [showGuide, setShowGuide] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [bridgeNotice, setBridgeNotice] = useState<string | null>(null);
  const [showIniPreview, setShowIniPreview] = useState(false);
  const [isScanningFiles, setIsScanningFiles] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(LATENCY_STORAGE_KEY, JSON.stringify(latency));
    } catch {
      // Ignorar errores de escritura
    }
  }, [latency]);

  useEffect(() => {
    try {
      localStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(userGames));
    } catch {
      // Ignorar errores de escritura
    }
  }, [userGames]);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const allGames = [...BUILTIN_GAMES, ...userGames];
  const visibleGames = filter === 'ALL' ? allGames : allGames.filter((g) => g.platform === filter);

  const handleLaunchGame = useCallback((game: GameEntry) => {
    if (game.builtinGameKey) {
      setActiveArena({ key: game.builtinGameKey, title: game.title });
      return;
    }
    const result = tryOpenInIGamesPsp(game);
    setBridgeNotice(result.platformNote);
    document.getElementById('igames-psp')?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  // Navegación desde el sofá con D-Pad de DualShock 3 (Izquierda/Derecha/✕)
  useEffect(() => {
    if (activeArena || showGuide || visibleGames.length === 0) return;

    let prevLeft = false;
    let prevRight = false;
    let prevCross = false;
    let rafId = 0;

    const tick = () => {
      const p1 = livePlayersRef.current.p1;
      const leftNow = p1.buttons.left || p1.axes.lx < -0.65;
      const rightNow = p1.buttons.right || p1.axes.lx > 0.65;
      const crossNow = p1.buttons.cross;

      if (leftNow && !prevLeft) {
        setSelectedCardIndex((idx) => (idx - 1 + visibleGames.length) % visibleGames.length);
      }
      if (rightNow && !prevRight) {
        setSelectedCardIndex((idx) => (idx + 1) % visibleGames.length);
      }
      if (crossNow && !prevCross && p1.source === 'gamepad') {
        const target = visibleGames[selectedCardIndex];
        if (target) {
          handleLaunchGame(target);
        }
      }

      prevLeft = leftNow;
      prevRight = rightNow;
      prevCross = crossNow;
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [activeArena, showGuide, visibleGames, selectedCardIndex, livePlayersRef, handleLaunchGame]);

  const toggleTvFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Algunos iframes restringen fullscreen; no interrumpir flujo
    }
  };

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setIsScanningFiles(true);
    try {
      const parsed: GameEntry[] = [];
      for (const file of Array.from(files)) {
        const entry = await inspectLocalRomFile(file);
        parsed.push(entry);
      }
      setUserGames((prev) => [...parsed, ...prev]);
      setBridgeNotice(
        `${parsed.length === 1 ? 'Juego añadido' : `${parsed.length} juegos añadidos`} a tu lista local. Si usas iGames PSP en TV o Android, descarga el perfil sin lag abajo.`
      );
    } finally {
      setIsScanningFiles(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRemoveUserGame = (id: string) => {
    setUserGames((prev) => prev.filter((g) => g.id !== id));
  };

  const connectedCount = (players.p1.connected ? 1 : 0) + (players.p2.connected ? 1 : 0);

  return (
    <div className="min-h-screen bg-[#0D0F12] text-[#F1F3F5] flex flex-col">
      {/* Barra superior minimalista — Contrato estricto de 3 zonas */}
      <header className="sticky top-0 z-30 bg-[#0D0F12]/90 backdrop-blur-md border-b border-white/8">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#mandos"
            className="text-lg font-semibold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            DualPlay TV
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#9AA3B2]">
            <a href="#mandos" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Mandos
            </a>
            <a href="#juegos" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Juegos
            </a>
            <a href="#sin-lag" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Sin Lag
            </a>
            <a href="#igames-psp" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              iGames PSP
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={toggleTvFullscreen}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              {isFullscreen ? 'Salir TV' : 'Modo TV'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-10 md:py-12 space-y-16">
        {/* SECCIÓN 1: MANDOS DUALSHOCK 3 */}
        <section id="mandos" className="space-y-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <h1 className="text-3xl md:text-4xl font-semibold tracking-tight text-white [text-wrap:balance]">
                Dos mandos DualShock 3 en una sola TV
              </h1>
              <p className="text-base text-[#9AA3B2] leading-relaxed">
                Enciende tus mandos por Bluetooth o USB OTG y pulsa cualquier botón para probar los joysticks y botones en tiempo real.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={swapPlayers}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-white/10 bg-[#161A20] hover:bg-[#1D222A] text-xs font-medium text-[#E5E7EB] transition-colors whitespace-nowrap"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                Intercambiar J1 / J2
              </button>
              <button
                type="button"
                onClick={toggleKeyboardFallback}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                  prefs.keyboardFallback
                    ? 'border-[#3B82F6]/60 bg-[#3B82F6]/15 text-white'
                    : 'border-white/10 bg-[#161A20] hover:bg-[#1D222A] text-[#9AA3B2]'
                }`}
              >
                <Keyboard className="w-3.5 h-3.5" />
                {prefs.keyboardFallback ? 'Teclado 2P activo' : 'Probar con teclado'}
              </button>
              <button
                type="button"
                onClick={() => setShowGuide(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-white/10 bg-[#161A20] hover:bg-[#1D222A] text-xs font-medium text-[#E5E7EB] transition-colors whitespace-nowrap"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                Guía Bluetooth / OTG
              </button>
            </div>
          </div>

          {/* Tarjetas lado a lado Jugador 1 y Jugador 2 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
            {([1, 2] as const).map((num) => {
              const state = num === 1 ? players.p1 : players.p2;
              const deadzone = num === 1 ? prefs.deadzoneP1 : prefs.deadzoneP2;
              const accentText = num === 1 ? 'text-[#60A5FA]' : 'text-[#FBBF24]';

              return (
                <div
                  key={num}
                  className="bg-[#14181F] border border-white/8 rounded-xl p-6 flex flex-col justify-between gap-6"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2.5 text-xs text-[#9AA3B2]">
                        <span className={`font-semibold ${accentText}`}>Jugador {num}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{state.connectionHint}</span>
                      </div>
                      <h2 className="text-lg font-semibold text-white truncate">
                        {state.connected ? state.name : `Esperando DualShock 3 (${num})`}
                      </h2>
                    </div>

                    {state.canVibrate && (
                      <button
                        type="button"
                        onClick={() => vibrateController(num)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/10 bg-[#1B2029] hover:bg-[#232934] text-xs font-medium text-[#D1D5DB] transition-colors whitespace-nowrap shrink-0"
                      >
                        <Vibrate className="w-3.5 h-3.5" />
                        Vibrar
                      </button>
                    )}
                  </div>

                  {/* Esquema DualShock 3 interactivo */}
                  <div className="py-2">
                    <DualShockDiagram input={state} player={num} />
                  </div>

                  {/* Lectura limpia de joysticks y zona muerta */}
                  <div className="pt-4 border-t border-white/8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                    <div className="flex items-center gap-4 font-mono tabular-nums text-[#9AA3B2]">
                      <span>
                        L: {state.axes.lx.toFixed(2)}, {state.axes.ly.toFixed(2)}
                      </span>
                      <span>
                        R: {state.axes.rx.toFixed(2)}, {state.axes.ry.toFixed(2)}
                      </span>
                    </div>

                    <label className="flex items-center gap-3 text-[#9AA3B2]">
                      <span className="whitespace-nowrap">Zona muerta</span>
                      <input
                        type="range"
                        min={4}
                        max={28}
                        value={Math.round(deadzone * 100)}
                        onChange={(e) => setDeadzone(num, Number(e.target.value) / 100)}
                        className="w-24 accent-[#3B82F6] cursor-pointer"
                      />
                      <span className="font-mono tabular-nums text-white w-8 text-right">
                        {Math.round(deadzone * 100)}%
                      </span>
                    </label>
                  </div>
                </div>
              );
            })}
          </div>

          <p className="text-xs text-[#7D8696]">
            Estado actual: {connectedCount} de 2 mandos activos en la sesión · Si un joystick se mueve solo, sube su zona muerta al 12%–15%.
          </p>
        </section>

        {/* SECCIÓN 2: BIBLIOTECA DE JUEGOS Y CARGA LOCAL ISO / CSO */}
        <section id="juegos" className="space-y-6 pt-4 border-t border-white/8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-2xl font-semibold text-white">Juegos locales e iGames PSP</h2>
              <p className="text-sm text-[#9AA3B2]">
                Juega al instante en 1 TV o carga tus archivos .ISO, .CSO, .PBP y .BIN de PlayStation y PSP.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Filtro segmentado interactivo */}
              <div className="flex items-center gap-1 p-1 bg-[#14181F] border border-white/8 rounded-lg">
                {(
                  [
                    { key: 'ALL', label: 'Todos' },
                    { key: 'LOCAL_2P', label: 'Arena 2P' },
                    { key: 'PSP', label: 'PSP' },
                    { key: 'PS1', label: 'PS1' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      setFilter(tab.key);
                      setSelectedCardIndex(0);
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      filter === tab.key
                        ? 'bg-[#232934] text-white'
                        : 'text-[#9AA3B2] hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".iso,.cso,.pbp,.bin,.cue,.chd"
                className="hidden"
                onChange={(e) => handleFilesSelected(e.target.files)}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isScanningFiles}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] disabled:opacity-60 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                {isScanningFiles ? 'Leyendo...' : 'Cargar juego (.ISO / .CSO)'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleGames.map((game, index) => {
              const isSelected = index === selectedCardIndex;
              return (
                <article
                  key={game.id}
                  onMouseEnter={() => setSelectedCardIndex(index)}
                  className={`group bg-[#14181F] rounded-xl border transition-colors overflow-hidden flex flex-col justify-between ${
                    isSelected ? 'border-[#3B82F6]/70' : 'border-white/8 hover:border-white/20'
                  }`}
                >
                  <div>
                    {game.coverImage ? (
                      <div className="relative aspect-video bg-[#101318] overflow-hidden">
                        <img
                          src={game.coverImage}
                          alt={`Portada de ${game.title}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#14181F] via-transparent to-transparent" />
                      </div>
                    ) : (
                      <div className="aspect-video bg-[#11151B] border-b border-white/6 flex flex-col items-center justify-center p-6 text-center">
                        <Gamepad2 className="w-8 h-8 text-[#60A5FA] mb-2" />
                        <span className="font-mono text-xs text-[#9AA3B2] tabular-nums">
                          {game.discId || game.formatLabel || 'DISCO LOCAL'}
                        </span>
                      </div>
                    )}

                    <div className="p-5 space-y-2">
                      <div className="flex items-center gap-2 text-xs text-[#9AA3B2]">
                        <span>{platformLabel(game.platform)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{game.players}</span>
                        {game.fileSizeLabel && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{game.fileSizeLabel}</span>
                          </>
                        )}
                      </div>
                      <h3 className="text-lg font-semibold text-white truncate">{game.title}</h3>
                      {game.fileName && (
                        <p className="text-xs font-mono text-[#7D8696] truncate">{game.fileName}</p>
                      )}
                    </div>
                  </div>

                  <div className="px-5 pb-5 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => handleLaunchGame(game)}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#232934] hover:bg-[#3B82F6] text-white text-xs font-medium transition-colors whitespace-nowrap"
                    >
                      {game.builtinGameKey ? (
                        <>
                          <Play className="w-3.5 h-3.5" />
                          Jugar 2P en esta TV
                        </>
                      ) : (
                        <>
                          <ExternalLink className="w-3.5 h-3.5" />
                          Abrir en iGames PSP
                        </>
                      )}
                    </button>

                    {game.sourceType === 'local-file' && (
                      <button
                        type="button"
                        onClick={() => handleRemoveUserGame(game.id)}
                        className="p-2.5 rounded-lg border border-white/10 text-[#9AA3B2] hover:text-white hover:bg-[#1E242E] transition-colors"
                        aria-label={`Quitar ${game.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}

            {/* Tarjeta limpia para añadir más ISOs desde la carpeta iGames PSP */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[260px] rounded-xl border border-dashed border-white/15 bg-[#11141A] hover:bg-[#151922] hover:border-white/25 p-6 flex flex-col items-center justify-center text-center gap-3 transition-colors"
            >
              <FolderPlus className="w-7 h-7 text-[#9AA3B2]" />
              <div className="space-y-1">
                <p className="text-sm font-medium text-white">Añadir juegos de tu carpeta</p>
                <p className="text-xs text-[#7D8696] max-w-[230px]">
                  Selecciona archivos .ISO, .CSO, .PBP o .BIN de PlayStation y PSP.
                </p>
              </div>
            </button>
          </div>
        </section>

        {/* SECCIÓN 3: AJUSTES SIN LAG */}
        <section id="sin-lag" className="space-y-6 pt-4 border-t border-white/8">
          <div className="flex items-center gap-3">
            <SlidersHorizontal className="w-5 h-5 text-[#60A5FA]" />
            <div>
              <h2 className="text-2xl font-semibold text-white">Emulación fluida y sin lag</h2>
              <p className="text-sm text-[#9AA3B2]">
                Configuración optimizada para evitar tirones de video y retraso en los mandos sobre TV.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Control 1: Modo Baja Latencia */}
            <div className="bg-[#14181F] border border-white/8 rounded-xl p-5 flex items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm font-medium text-white">Modo baja latencia en TV</p>
                <p className="text-xs text-[#9AA3B2]">
                  Desactiva efectos lentos de búfer para respuesta inmediata.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLatency((s) => ({ ...s, tvLowLatencyMode: !s.tvLowLatencyMode }))}
                className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  latency.tvLowLatencyMode
                    ? 'bg-[#3B82F6] text-white'
                    : 'bg-[#1D222B] text-[#9AA3B2] hover:text-white'
                }`}
              >
                {latency.tvLowLatencyMode ? 'Activado' : 'Desactivado'}
              </button>
            </div>

            {/* Control 2: Resolución de Render */}
            <div className="bg-[#14181F] border border-white/8 rounded-xl p-5 flex items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm font-medium text-white">Resolución de emulación</p>
                <p className="text-xs text-[#9AA3B2]">
                  1x prioriza 60 FPS constantes; 2x mejora nitidez en TV.
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 bg-[#101318] rounded-lg border border-white/8 shrink-0">
                <button
                  type="button"
                  onClick={() => setLatency((s) => ({ ...s, renderScale: 1 }))}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    latency.renderScale === 1 ? 'bg-[#232934] text-white' : 'text-[#9AA3B2]'
                  }`}
                >
                  1x Fluida
                </button>
                <button
                  type="button"
                  onClick={() => setLatency((s) => ({ ...s, renderScale: 2 }))}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    latency.renderScale === 2 ? 'bg-[#232934] text-white' : 'text-[#9AA3B2]'
                  }`}
                >
                  2x HD
                </button>
              </div>
            </div>

            {/* Control 3: Salto de cuadros */}
            <div className="bg-[#14181F] border border-white/8 rounded-xl p-5 flex items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm font-medium text-white">Salto de cuadros (Frameskip)</p>
                <p className="text-xs text-[#9AA3B2]">
                  Desactivado mantiene fluidez real sin saltos visuales.
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 bg-[#101318] rounded-lg border border-white/8 shrink-0">
                <button
                  type="button"
                  onClick={() => setLatency((s) => ({ ...s, frameskipMode: 'off' }))}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    latency.frameskipMode === 'off' ? 'bg-[#232934] text-white' : 'text-[#9AA3B2]'
                  }`}
                >
                  Desactivado
                </button>
                <button
                  type="button"
                  onClick={() => setLatency((s) => ({ ...s, frameskipMode: 'auto' }))}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    latency.frameskipMode === 'auto' ? 'bg-[#232934] text-white' : 'text-[#9AA3B2]'
                  }`}
                >
                  Automático
                </button>
              </div>
            </div>

            {/* Control 4: Audio */}
            <div className="bg-[#14181F] border border-white/8 rounded-xl p-5 flex items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm font-medium text-white">Latencia de audio</p>
                <p className="text-xs text-[#9AA3B2]">
                  Reduce el búfer de sonido para evitar desfase en la TV.
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 bg-[#101318] rounded-lg border border-white/8 shrink-0">
                <button
                  type="button"
                  onClick={() => setLatency((s) => ({ ...s, audioLatency: 'low' }))}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    latency.audioLatency === 'low' ? 'bg-[#232934] text-white' : 'text-[#9AA3B2]'
                  }`}
                >
                  Baja (32ms)
                </button>
                <button
                  type="button"
                  onClick={() => setLatency((s) => ({ ...s, audioLatency: 'balanced' }))}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    latency.audioLatency === 'balanced' ? 'bg-[#232934] text-white' : 'text-[#9AA3B2]'
                  }`}
                >
                  Estándar
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* SECCIÓN 4: PUENTE DIRECTO CON iGAMES PSP */}
        <section id="igames-psp" className="space-y-6 pt-4 border-t border-white/8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
            <div className="bg-[#14181F] border border-white/8 rounded-xl p-6 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <h2 className="text-2xl font-semibold text-white">Puente con iGames PSP</h2>
                <p className="text-sm text-[#9AA3B2] leading-relaxed">
                  Si ejecutas tus juegos de PlayStation y PSP desde la aplicación <span className="text-white">iGames PSP</span> conectada a la TV, exporta aquí el perfil listo para ambos DualShock 3 sin lag y abre el emulador.
                </p>
              </div>

              {bridgeNotice && (
                <div className="p-4 rounded-lg bg-[#10141C] border border-[#3B82F6]/30 text-xs text-[#D1D5DB] leading-relaxed">
                  {bridgeNotice}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const res = tryOpenInIGamesPsp();
                    setBridgeNotice(res.platformNote);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] text-white text-xs font-medium transition-colors whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Abrir iGames PSP
                </button>
                <button
                  type="button"
                  onClick={() => downloadTextFile('controls.ini', buildControlsIni(prefs))}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#232934] hover:bg-[#2C3340] text-white text-xs font-medium transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Descargar controls.ini
                </button>
                <button
                  type="button"
                  onClick={() => downloadTextFile('ppsspp.ini', buildPpssppIni(latency))}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#232934] hover:bg-[#2C3340] text-white text-xs font-medium transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Descargar ppsspp.ini
                </button>
              </div>
            </div>

            <div className="bg-[#14181F] border border-white/8 rounded-xl p-6 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-4">
                  <h3 className="text-base font-semibold text-white">Cómo aplicar en iGames PSP</h3>
                  <button
                    type="button"
                    onClick={() => setShowIniPreview((v) => !v)}
                    className="text-xs text-[#60A5FA] hover:underline whitespace-nowrap"
                  >
                    {showIniPreview ? 'Ocultar código .ini' : 'Ver código .ini'}
                  </button>
                </div>

                {showIniPreview ? (
                  <pre className="p-4 rounded-lg bg-[#0D0F12] border border-white/8 text-[11px] font-mono text-[#9AA3B2] overflow-x-auto max-h-48">
                    {buildControlsIni(prefs)}
                  </pre>
                ) : (
                  <ol className="space-y-2.5 text-sm text-[#9AA3B2]">
                    <li>
                      <span className="text-white font-medium">1.</span> Conecta ambos DualShock 3 al TV Box, móvil o PC conectado por HDMI a tu televisor.
                    </li>
                    <li>
                      <span className="text-white font-medium">2.</span> Descarga <span className="font-mono text-white">controls.ini</span> y <span className="font-mono text-white">ppsspp.ini</span> y cópialos en la carpeta <span className="font-mono text-white">/PSP/SYSTEM/</span>.
                    </li>
                    <li>
                      <span className="text-white font-medium">3.</span> Inicia <span className="text-white">iGames PSP</span>: ambos mandos responderán con zona muerta calibrada y emulación fluida sin lag.
                    </li>
                  </ol>
                )}
              </div>

              <p className="text-xs text-[#7D8696]">
                Consejo: Usa la cruceta del DualShock 3 del Jugador 1 para moverte por los juegos de arriba y pulsa ✕ para iniciar.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/8 py-6">
        <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#7D8696]">
          <span>DualPlay TV · Juego local para dos jugadores en una sola pantalla</span>
          <span>Compatible con DualShock 3 Bluetooth / USB OTG e iGames PSP</span>
        </div>
      </footer>

      {activeArena && (
        <LocalArenaModal
          gameKey={activeArena.key}
          gameTitle={activeArena.title}
          livePlayersRef={livePlayersRef}
          latencySettings={latency}
          onClose={() => setActiveArena(null)}
        />
      )}

      {showGuide && <BluetoothGuideModal onClose={() => setShowGuide(false)} />}
    </div>
  );
}
