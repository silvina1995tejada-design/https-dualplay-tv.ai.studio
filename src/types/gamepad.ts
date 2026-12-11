export type DualShockButtonKey =
  | 'cross'
  | 'circle'
  | 'square'
  | 'triangle'
  | 'l1'
  | 'r1'
  | 'l2'
  | 'r2'
  | 'select'
  | 'start'
  | 'l3'
  | 'r3'
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'ps';

export interface DualShockInputState {
  connected: boolean;
  source: 'gamepad' | 'keyboard' | 'none';
  gamepadIndex: number | null;
  name: string;
  isDualShock3: boolean;
  connectionHint: 'Bluetooth / HID' | 'Cable USB OTG' | 'Teclado Local' | 'Sin conectar';
  canVibrate: boolean;
  axes: {
    lx: number;
    ly: number;
    rx: number;
    ry: number;
  };
  buttons: Record<DualShockButtonKey, boolean>;
  triggers: {
    l2Value: number;
    r2Value: number;
  };
}

export interface ControllerPreferences {
  swapped: boolean;
  deadzoneP1: number; // 0.04 a 0.28
  deadzoneP2: number;
  keyboardFallback: boolean;
}

export interface LowLatencySettings {
  tvLowLatencyMode: boolean;
  renderScale: 1 | 2;
  frameskipMode: 'off' | 'auto';
  audioLatency: 'low' | 'balanced';
}

export type GamePlatform = 'LOCAL_2P' | 'PSP' | 'PS1';

export interface GameEntry {
  id: string;
  title: string;
  platform: GamePlatform;
  players: '2 Jugadores' | '1-2 Jugadores';
  sourceType: 'builtin' | 'igames-catalog' | 'local-file';
  discId?: string;
  fileName?: string;
  fileSizeLabel?: string;
  formatLabel?: string;
  coverImage?: string;
  builtinGameKey?: 'cancha' | 'orbita';
}
