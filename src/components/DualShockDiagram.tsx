import type { DualShockInputState } from '../types/gamepad';

interface DualShockDiagramProps {
  input: DualShockInputState;
  player: 1 | 2;
}

export function DualShockDiagram({ input, player }: DualShockDiagramProps) {
  const accent = player === 1 ? '#3B82F6' : '#F59E0B';
  const accentSoft = player === 1 ? 'rgba(59,130,246,0.22)' : 'rgba(245,158,11,0.22)';
  const b = input.buttons;

  const lxOffset = input.axes.lx * 9;
  const lyOffset = input.axes.ly * 9;
  const rxOffset = input.axes.rx * 9;
  const ryOffset = input.axes.ry * 9;

  return (
    <svg
      viewBox="0 0 360 220"
      className="w-full max-w-[320px] mx-auto select-none"
      role="img"
      aria-label={`Diagrama en tiempo real del mando DualShock 3 para Jugador ${player}`}
    >
      {/* Gatillos superiores L2 / R2 y L1 / R1 */}
      <rect
        x="62"
        y="14"
        width="48"
        height="14"
        rx="5"
        fill={b.l2 ? accent : '#1E232C'}
        stroke={b.l2 ? accent : 'rgba(255,255,255,0.12)'}
      />
      <text x="86" y="24" textAnchor="middle" fontSize="9" fontWeight="600" fill={b.l2 ? '#FFFFFF' : '#9AA3B2'}>
        L2
      </text>

      <rect
        x="250"
        y="14"
        width="48"
        height="14"
        rx="5"
        fill={b.r2 ? accent : '#1E232C'}
        stroke={b.r2 ? accent : 'rgba(255,255,255,0.12)'}
      />
      <text x="274" y="24" textAnchor="middle" fontSize="9" fontWeight="600" fill={b.r2 ? '#FFFFFF' : '#9AA3B2'}>
        R2
      </text>

      <rect
        x="60"
        y="31"
        width="52"
        height="13"
        rx="5"
        fill={b.l1 ? accent : '#232934'}
        stroke={b.l1 ? accent : 'rgba(255,255,255,0.15)'}
      />
      <text x="86" y="40.5" textAnchor="middle" fontSize="9" fontWeight="600" fill={b.l1 ? '#FFFFFF' : '#9AA3B2'}>
        L1
      </text>

      <rect
        x="248"
        y="31"
        width="52"
        height="13"
        rx="5"
        fill={b.r1 ? accent : '#232934'}
        stroke={b.r1 ? accent : 'rgba(255,255,255,0.15)'}
      />
      <text x="274" y="40.5" textAnchor="middle" fontSize="9" fontWeight="600" fill={b.r1 ? '#FFFFFF' : '#9AA3B2'}>
        R1
      </text>

      {/* Silueta clásica DualShock 3 */}
      <path
        d="M84 46 C55 46 38 68 32 104 L21 168 C18 188 30 202 47 202 C61 202 72 192 80 176 L99 144 C106 134 114 132 125 132 L235 132 C246 132 254 134 261 144 L280 176 C288 192 299 202 313 202 C330 202 342 188 339 168 L328 104 C322 68 305 46 276 46 L236 46 C225 46 218 51 208 51 L152 51 C142 51 135 46 124 46 Z"
        fill={input.connected ? '#181C24' : '#13161C'}
        stroke={input.connected ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.07)'}
        strokeWidth="1.5"
      />

      {/* Base circular izquierda (Cruceta) */}
      <circle cx="88" cy="92" r="30" fill="#12151B" stroke="rgba(255,255,255,0.06)" />
      {/* Arriba */}
      <rect
        x="81"
        y="68"
        width="14"
        height="17"
        rx="3"
        fill={b.up ? accent : '#242934'}
      />
      {/* Abajo */}
      <rect
        x="81"
        y="99"
        width="14"
        height="17"
        rx="3"
        fill={b.down ? accent : '#242934'}
      />
      {/* Izquierda */}
      <rect
        x="64"
        y="85"
        width="17"
        height="14"
        rx="3"
        fill={b.left ? accent : '#242934'}
      />
      {/* Derecha */}
      <rect
        x="95"
        y="85"
        width="17"
        height="14"
        rx="3"
        fill={b.right ? accent : '#242934'}
      />

      {/* Botones Select / PS / Start */}
      <rect
        x="140"
        y="87"
        width="18"
        height="8"
        rx="3"
        fill={b.select ? accent : '#262B36'}
      />
      <text x="149" y="106" textAnchor="middle" fontSize="7.5" fill="#7D8696">
        SELECT
      </text>

      <circle
        cx="180"
        cy="91"
        r="10"
        fill={b.ps ? accent : '#20242E'}
        stroke={input.connected ? accent : 'rgba(255,255,255,0.12)'}
        strokeWidth="1.2"
      />
      <text x="180" y="94" textAnchor="middle" fontSize="7.5" fontWeight="700" fill={b.ps ? '#FFFFFF' : '#AEB6C4'}>
        PS
      </text>

      <polygon
        points="203,87 221,91 203,95"
        fill={b.start ? accent : '#262B36'}
      />
      <text x="212" y="106" textAnchor="middle" fontSize="7.5" fill="#7D8696">
        START
      </text>

      {/* Base circular derecha (Botones Acción) */}
      <circle cx="272" cy="92" r="30" fill="#12151B" stroke="rgba(255,255,255,0.06)" />

      {/* Triángulo */}
      <circle
        cx="272"
        cy="71"
        r="10"
        fill={b.triangle ? accent : '#222731'}
        stroke={b.triangle ? accent : 'rgba(255,255,255,0.1)'}
      />
      <polygon
        points="272,66 277,75 267,75"
        fill="none"
        stroke={b.triangle ? '#FFFFFF' : '#5EEAD4'}
        strokeWidth="1.4"
      />

      {/* Círculo */}
      <circle
        cx="293"
        cy="92"
        r="10"
        fill={b.circle ? accent : '#222731'}
        stroke={b.circle ? accent : 'rgba(255,255,255,0.1)'}
      />
      <circle
        cx="293"
        cy="92"
        r="4.5"
        fill="none"
        stroke={b.circle ? '#FFFFFF' : '#FB7185'}
        strokeWidth="1.4"
      />

      {/* Equis (Cross) */}
      <circle
        cx="272"
        cy="113"
        r="10"
        fill={b.cross ? accent : '#222731'}
        stroke={b.cross ? accent : 'rgba(255,255,255,0.1)'}
      />
      <path
        d="M268.5 109.5 L275.5 116.5 M275.5 109.5 L268.5 116.5"
        stroke={b.cross ? '#FFFFFF' : '#60A5FA'}
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Cuadrado */}
      <circle
        cx="251"
        cy="92"
        r="10"
        fill={b.square ? accent : '#222731'}
        stroke={b.square ? accent : 'rgba(255,255,255,0.1)'}
      />
      <rect
        x="247"
        y="88"
        width="8"
        height="8"
        fill="none"
        stroke={b.square ? '#FFFFFF' : '#E879F9'}
        strokeWidth="1.4"
      />

      {/* Joystick Analógico Izquierdo (L3) */}
      <circle cx="134" cy="134" r="22" fill="#101318" stroke="rgba(255,255,255,0.08)" />
      <circle
        cx={134 + lxOffset}
        cy={134 + lyOffset}
        r="13"
        fill={b.l3 ? accent : '#262C38'}
        stroke={Math.abs(input.axes.lx) > 0.05 || Math.abs(input.axes.ly) > 0.05 ? accent : 'rgba(255,255,255,0.18)'}
        strokeWidth="1.5"
      />
      <circle
        cx={134 + lxOffset}
        cy={134 + lyOffset}
        r="5"
        fill={accentSoft}
      />

      {/* Joystick Analógico Derecho (R3) */}
      <circle cx="226" cy="134" r="22" fill="#101318" stroke="rgba(255,255,255,0.08)" />
      <circle
        cx={226 + rxOffset}
        cy={134 + ryOffset}
        r="13"
        fill={b.r3 ? accent : '#262C38'}
        stroke={Math.abs(input.axes.rx) > 0.05 || Math.abs(input.axes.ry) > 0.05 ? accent : 'rgba(255,255,255,0.18)'}
        strokeWidth="1.5"
      />
      <circle
        cx={226 + rxOffset}
        cy={134 + ryOffset}
        r="5"
        fill={accentSoft}
      />

      {/* Indicador LED de Puerto (J1 / J2) */}
      <text x="180" y="138" textAnchor="middle" fontSize="10" fontWeight="700" fill={input.connected ? accent : '#565E6D'}>
        {player === 1 ? 'LED 1' : 'LED 2'}
      </text>
    </svg>
  );
}
