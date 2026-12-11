import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ControllerPreferences,
  DualShockButtonKey,
  DualShockInputState,
} from '../types/gamepad';

const PREFS_STORAGE_KEY = 'dualplay_tv_controller_prefs_v1';

const DEFAULT_PREFS: ControllerPreferences = {
  swapped: false,
  deadzoneP1: 0.1,
  deadzoneP2: 0.1,
  keyboardFallback: false,
};

const EMPTY_BUTTONS: Record<DualShockButtonKey, boolean> = {
  cross: false,
  circle: false,
  square: false,
  triangle: false,
  l1: false,
  r1: false,
  l2: false,
  r2: false,
  select: false,
  start: false,
  l3: false,
  r3: false,
  up: false,
  down: false,
  left: false,
  right: false,
  ps: false,
};

export function createEmptyInputState(): DualShockInputState {
  return {
    connected: false,
    source: 'none',
    gamepadIndex: null,
    name: 'Mando no detectado',
    isDualShock3: false,
    connectionHint: 'Sin conectar',
    canVibrate: false,
    axes: { lx: 0, ly: 0, rx: 0, ry: 0 },
    buttons: { ...EMPTY_BUTTONS },
    triggers: { l2Value: 0, r2Value: 0 },
  };
}

function applyDeadzone(value: number, deadzone: number): number {
  const abs = Math.abs(value);
  if (abs <= deadzone) return 0;
  const scaled = (abs - deadzone) / (1 - deadzone);
  return Math.sign(value) * Math.min(1, scaled);
}

function detectDualShock3(id: string): { isDs3: boolean; cleanName: string; hint: 'Bluetooth / HID' | 'Cable USB OTG' } {
  const upper = id.toUpperCase();
  const isDs3 =
    upper.includes('054C') ||
    upper.includes('0268') ||
    upper.includes('PLAYSTATION(R)3') ||
    upper.includes('DUALSHOCK 3') ||
    upper.includes('SIXAXIS') ||
    upper.includes('SHANWAN') ||
    upper.includes('GASIA');

  const isBluetooth = upper.includes('BLUETOOTH') || upper.includes('WIRELESS') || upper.includes('BTHID');

  let cleanName = id.replace(/\s*\(STANDARD GAMEPAD.*?\)/i, '').trim();
  if (isDs3) {
    cleanName = upper.includes('SIXAXIS') ? 'Sony DualShock 3 / Sixaxis' : 'Mando DualShock 3 (PS3)';
  } else if (cleanName.length > 34) {
    cleanName = cleanName.slice(0, 34).trim();
  }

  return {
    isDs3,
    cleanName: cleanName || 'Mando Bluetooth Genérico',
    hint: isBluetooth ? 'Bluetooth / HID' : 'Cable USB OTG',
  };
}

function readGamepad(pad: Gamepad, deadzone: number): DualShockInputState {
  const { isDs3, cleanName, hint } = detectDualShock3(pad.id);
  const b = pad.buttons;
  const pressed = (idx: number) => Boolean(b[idx]?.pressed || (b[idx]?.value ?? 0) > 0.5);
  const value = (idx: number) => b[idx]?.value ?? 0;

  // Mapeo estándar W3C + respaldo para ejes D-pad en DualShock 3 Linux/Android
  const lxRaw = pad.axes[0] ?? 0;
  const lyRaw = pad.axes[1] ?? 0;
  const rxRaw = pad.axes[2] ?? 0;
  const ryRaw = pad.axes[3] ?? 0;

  return {
    connected: true,
    source: 'gamepad',
    gamepadIndex: pad.index,
    name: cleanName,
    isDualShock3: isDs3,
    connectionHint: hint,
    canVibrate: typeof (pad as Gamepad & { vibrationActuator?: { playEffect?: unknown } }).vibrationActuator?.playEffect === 'function',
    axes: {
      lx: applyDeadzone(lxRaw, deadzone),
      ly: applyDeadzone(lyRaw, deadzone),
      rx: applyDeadzone(rxRaw, deadzone),
      ry: applyDeadzone(ryRaw, deadzone),
    },
    buttons: {
      cross: pressed(0),
      circle: pressed(1),
      square: pressed(2),
      triangle: pressed(3),
      l1: pressed(4),
      r1: pressed(5),
      l2: pressed(6),
      r2: pressed(7),
      select: pressed(8),
      start: pressed(9),
      l3: pressed(10),
      r3: pressed(11),
      up: pressed(12),
      down: pressed(13),
      left: pressed(14),
      right: pressed(15),
      ps: pressed(16),
    },
    triggers: {
      l2Value: value(6),
      r2Value: value(7),
    },
  };
}

function readKeyboardPlayer(
  keys: Set<string>,
  player: 1 | 2
): DualShockInputState {
  if (player === 1) {
    const up = keys.has('KeyW');
    const down = keys.has('KeyS');
    const left = keys.has('KeyA');
    const right = keys.has('KeyD');
    return {
      connected: true,
      source: 'keyboard',
      gamepadIndex: null,
      name: 'Teclado J1 (WASD · J/K)',
      isDualShock3: false,
      connectionHint: 'Teclado Local',
      canVibrate: false,
      axes: {
        lx: (right ? 1 : 0) - (left ? 1 : 0),
        ly: (down ? 1 : 0) - (up ? 1 : 0),
        rx: 0,
        ry: 0,
      },
      buttons: {
        ...EMPTY_BUTTONS,
        up,
        down,
        left,
        right,
        cross: keys.has('KeyJ') || keys.has('Space'),
        circle: keys.has('KeyK'),
        square: keys.has('KeyU'),
        triangle: keys.has('KeyI'),
        l1: keys.has('KeyQ'),
        r1: keys.has('KeyE'),
        start: keys.has('Enter'),
        select: keys.has('ShiftLeft'),
      },
      triggers: { l2Value: 0, r2Value: 0 },
    };
  }

  const up = keys.has('ArrowUp');
  const down = keys.has('ArrowDown');
  const left = keys.has('ArrowLeft');
  const right = keys.has('ArrowRight');
  return {
    connected: true,
    source: 'keyboard',
    gamepadIndex: null,
    name: 'Teclado J2 (Flechas · 1/2)',
    isDualShock3: false,
    connectionHint: 'Teclado Local',
    canVibrate: false,
    axes: {
      lx: (right ? 1 : 0) - (left ? 1 : 0),
      ly: (down ? 1 : 0) - (up ? 1 : 0),
      rx: 0,
      ry: 0,
    },
    buttons: {
      ...EMPTY_BUTTONS,
      up,
      down,
      left,
      right,
      cross: keys.has('Numpad1') || keys.has('Digit1') || keys.has('Slash'),
      circle: keys.has('Numpad2') || keys.has('Digit2') || keys.has('Period'),
      square: keys.has('Numpad4') || keys.has('Digit4'),
      triangle: keys.has('Numpad5') || keys.has('Digit5'),
      l1: keys.has('Numpad7'),
      r1: keys.has('Numpad9'),
      start: keys.has('NumpadEnter') || keys.has('ShiftRight'),
      select: keys.has('Numpad0'),
    },
    triggers: { l2Value: 0, r2Value: 0 },
  };
}

export function useDualShockPads() {
  const [prefs, setPrefs] = useState<ControllerPreferences>(() => {
    try {
      const saved = localStorage.getItem(PREFS_STORAGE_KEY);
      if (saved) return { ...DEFAULT_PREFS, ...JSON.parse(saved) };
    } catch {
      // Ignorar errores de almacenamiento local
    }
    return DEFAULT_PREFS;
  });

  const [players, setPlayers] = useState<{ p1: DualShockInputState; p2: DualShockInputState }>({
    p1: createEmptyInputState(),
    p2: createEmptyInputState(),
  });

  // Referencia mutable de 60fps para juegos sin re-render de React
  const livePlayersRef = useRef<{ p1: DualShockInputState; p2: DualShockInputState }>({
    p1: createEmptyInputState(),
    p2: createEmptyInputState(),
  });

  const keysPressedRef = useRef<Set<string>>(new Set());
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;

  useEffect(() => {
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignorar errores de almacenamiento local
    }
  }, [prefs]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      keysPressedRef.current.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysPressedRef.current.delete(e.code);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useEffect(() => {
    let rafId = 0;
    let lastUiUpdate = 0;

    const poll = (now: number) => {
      const rawPads = navigator.getGamepads ? Array.from(navigator.getGamepads()).filter((g): g is Gamepad => Boolean(g && g.connected)) : [];
      const currentPrefs = prefsRef.current;

      const padA = currentPrefs.swapped ? rawPads[1] : rawPads[0];
      const padB = currentPrefs.swapped ? rawPads[0] : rawPads[1];

      const p1State = padA
        ? readGamepad(padA, currentPrefs.deadzoneP1)
        : currentPrefs.keyboardFallback
          ? readKeyboardPlayer(keysPressedRef.current, 1)
          : createEmptyInputState();

      const p2State = padB
        ? readGamepad(padB, currentPrefs.deadzoneP2)
        : currentPrefs.keyboardFallback
          ? readKeyboardPlayer(keysPressedRef.current, 2)
          : createEmptyInputState();

      livePlayersRef.current = { p1: p1State, p2: p2State };

      // Actualizar estado React a ~30Hz para visualización fluida sin saturar el hilo
      if (now - lastUiUpdate >= 32) {
        lastUiUpdate = now;
        setPlayers({ p1: p1State, p2: p2State });
      }

      rafId = requestAnimationFrame(poll);
    };

    rafId = requestAnimationFrame(poll);

    const handleConnect = () => {
      lastUiUpdate = 0;
    };
    window.addEventListener('gamepadconnected', handleConnect);
    window.addEventListener('gamepaddisconnected', handleConnect);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('gamepadconnected', handleConnect);
      window.removeEventListener('gamepaddisconnected', handleConnect);
    };
  }, []);

  const swapPlayers = useCallback(() => {
    setPrefs((prev) => ({ ...prev, swapped: !prev.swapped }));
  }, []);

  const setDeadzone = useCallback((player: 1 | 2, value: number) => {
    setPrefs((prev) => ({
      ...prev,
      [player === 1 ? 'deadzoneP1' : 'deadzoneP2']: value,
    }));
  }, []);

  const toggleKeyboardFallback = useCallback(() => {
    setPrefs((prev) => ({ ...prev, keyboardFallback: !prev.keyboardFallback }));
  }, []);

  const vibrateController = useCallback((player: 1 | 2) => {
    const state = player === 1 ? livePlayersRef.current.p1 : livePlayersRef.current.p2;
    if (state.gamepadIndex === null || !navigator.getGamepads) return;
    const pad = navigator.getGamepads()[state.gamepadIndex] as (Gamepad & {
      vibrationActuator?: {
        playEffect?: (type: string, params: Record<string, number>) => Promise<void>;
      };
    }) | null;
    if (pad?.vibrationActuator?.playEffect) {
      pad.vibrationActuator.playEffect('dual-rumble', {
        startDelay: 0,
        duration: 240,
        weakMagnitude: 0.65,
        strongMagnitude: 0.85,
      }).catch(() => {});
    }
  }, []);

  return {
    players,
    livePlayersRef,
    prefs,
    swapPlayers,
    setDeadzone,
    toggleKeyboardFallback,
    vibrateController,
  };
}
