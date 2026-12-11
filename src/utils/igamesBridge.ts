import type { ControllerPreferences, GameEntry, LowLatencySettings } from '../types/gamepad';

export function buildControlsIni(prefs: ControllerPreferences): string {
  const deadzone = ((prefs.deadzoneP1 + prefs.deadzoneP2) / 2).toFixed(2);
  const p1Port = prefs.swapped ? '10' : '1';
  const p2Port = prefs.swapped ? '1' : '10';

  return `[ControlMapping]
; Perfil DualPlay TV para iGames PSP / PPSSPP con 2 Mandos DualShock 3 (Bluetooth / OTG)
; Copiar en /PSP/SYSTEM/controls.ini

Up = ${p1Port}-19,1-19,${p2Port}-19
Down = ${p1Port}-20,1-20,${p2Port}-20
Left = ${p1Port}-21,1-21,${p2Port}-21
Right = ${p1Port}-22,1-22,${p2Port}-22
Circle = ${p1Port}-97,${p2Port}-97
Cross = ${p1Port}-96,${p2Port}-96
Square = ${p1Port}-99,${p2Port}-99
Triangle = ${p1Port}-100,${p2Port}-100
Start = ${p1Port}-108,${p2Port}-108
Select = ${p1Port}-109,${p2Port}-109
L = ${p1Port}-102,${p2Port}-102
R = ${p1Port}-103,${p2Port}-103
An.Up = ${p1Port}-1:1,${p2Port}-1:1
An.Down = ${p1Port}-1:0,${p2Port}-1:0
An.Left = ${p1Port}-0:1,${p2Port}-0:1
An.Right = ${p1Port}-0:0,${p2Port}-0:0
Pause = ${p1Port}-4
AxisSensitivity = 1.00
AnalogDeadzone = ${deadzone}
`;
}

export function buildPpssppIni(settings: LowLatencySettings): string {
  const skipValue = settings.frameskipMode === 'auto' ? 1 : 0;
  const autoSkip = settings.frameskipMode === 'auto' ? 'True' : 'False';
  const resolution = settings.renderScale;
  const audioBuffer = settings.audioLatency === 'low' ? 'True' : 'False';

  return `[Graphics]
; Ajustes Sin Lag en TV — Generado por DualPlay TV para iGames PSP
FrameSkip = ${skipValue}
AutoFrameSkip = ${autoSkip}
InternalResolution = ${resolution}
HardwareTransform = True
SoftwareSkinning = True
VertexCache = True
LazyTextureCaching = True
RetainChangedTextures = True
DisableSlowFramebufEffects = ${settings.tvLowLatencyMode ? 'True' : 'False'}
AnisotropyLevel = 0
TextureBackoffCache = True
TextureShader = Off
BufferTransitionForPostShader = False
VSyncInterval = True

[SystemParam]
FastMemory = True
Multithreaded = True
CPUSpeed = 0
ForceRealClockSync = False

[Sound]
Enable = True
AudioBackend = 0
LowLatencyAudio = ${audioBuffer}
ExtraAudioBuffering = ${settings.audioLatency === 'low' ? 'False' : 'True'}

[Network]
; Juego local entre jugadores en la misma sesión / Ad-Hoc local
EnableWlan = True
`;
}

export function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function tryOpenInIGamesPsp(game?: GameEntry): { openedIntent: boolean; platformNote: string } {
  const ua = navigator.userAgent.toLowerCase();
  const isAndroid = ua.includes('android');

  if (isAndroid) {
    // Intento de apertura directa en Android TV / Teléfono con iGames PSP o PPSSPP instalado
    const fileParam = game?.fileName ? `?file=${encodeURIComponent(game.fileName)}` : '';
    const intentUrl = `intent://${fileParam}#Intent;scheme=ppsspp;package=org.ppsspp.ppsspp;end`;
    const link = document.createElement('a');
    link.href = intentUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    return {
      openedIntent: true,
      platformNote:
        'Se envió la señal de apertura a Android. Si tu TV Box usa iGames PSP con paquete personalizado, abre iGames PSP directamente y carga los archivos .ini sin lag exportados abajo.',
    };
  }

  return {
    openedIntent: false,
    platformNote:
      'Estás en navegador de escritorio. Exporta el perfil DualShock 3 Sin Lag (controls.ini + ppsspp.ini) a tu carpeta /PSP/SYSTEM/ en el dispositivo donde corre iGames PSP, o juega ahora en la Arena Local 2P.',
  };
}
