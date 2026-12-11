import type { GameEntry, GamePlatform } from '../types/gamepad';

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(0)} MB`;
  }
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function cleanFileTitle(fileName: string): string {
  return fileName
    .replace(/\.(iso|cso|pbp|bin|cue|chd|zip)$/i, '')
    .replace(/\[.*?\]|\(.*?\)/g, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function inspectLocalRomFile(file: File): Promise<GameEntry> {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  let platform: GamePlatform = 'PSP';
  let formatLabel = ext.toUpperCase() || 'ROM';
  let discId: string | undefined;

  if (ext === 'bin' || ext === 'cue' || ext === 'chd') {
    platform = 'PS1';
    formatLabel = ext === 'bin' ? 'PS1 BIN' : `PS1 ${ext.toUpperCase()}`;
  } else if (ext === 'cso') {
    platform = 'PSP';
    formatLabel = 'PSP CSO';
  } else if (ext === 'pbp') {
    platform = 'PS1';
    formatLabel = 'EBOOT PBP';
  } else if (ext === 'iso') {
    platform = 'PSP';
    formatLabel = 'PSP ISO';
  }

  // Leer únicamente las cabeceras iniciales (sin cargar todo el ISO en memoria)
  try {
    const headerSlice = await file.slice(0, 128 * 1024).arrayBuffer();
    const bytes = new Uint8Array(headerSlice);
    const ascii = new TextDecoder('latin1').decode(bytes);

    // Detectar firma de volumen ISO9660 de PSP ("PSP GAME" en sector 16)
    if (ascii.includes('PSP GAME') || ascii.includes('UMD')) {
      platform = 'PSP';
      formatLabel = ext === 'cso' ? 'PSP CSO' : 'PSP ISO';
    }

    // Buscar identificador de disco estándar PlayStation / PSP (ej. ULUS-10041, SLUS_012.34)
    const pspIdMatch = ascii.match(/\b(ULUS|ULES|ULJM|UCUS|UCES|NPJH|NPUH)[-_]?(\d{5})\b/);
    if (pspIdMatch) {
      discId = `${pspIdMatch[1]}-${pspIdMatch[2]}`;
      platform = 'PSP';
    } else {
      const ps1IdMatch = ascii.match(/\b(SLUS|SCUS|SLES|SCES|SLPS|SCPS)[_-]?(\d{3})\.?(\d{2})\b/);
      if (ps1IdMatch) {
        discId = `${ps1IdMatch[1]}-${ps1IdMatch[2]}${ps1IdMatch[3]}`;
        platform = 'PS1';
      }
    }

    // Cabecera CSO ("CISO")
    if (ascii.startsWith('CISO')) {
      platform = 'PSP';
      formatLabel = 'PSP CSO';
    }
  } catch {
    // Continuar con detección por extensión si el navegador restringe lectura parcial
  }

  const title = cleanFileTitle(file.name) || 'Juego Local';

  return {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title,
    platform,
    players: '1-2 Jugadores',
    sourceType: 'local-file',
    discId,
    fileName: file.name,
    fileSizeLabel: formatBytes(file.size),
    formatLabel,
  };
}
