import { X } from 'lucide-react';

interface BluetoothGuideModalProps {
  onClose: () => void;
}

export function BluetoothGuideModal({ onClose }: BluetoothGuideModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 bg-[#080A0C]/85 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Guía rápida de conexión DualShock 3"
    >
      <div className="bg-[#161A20] border border-white/10 rounded-xl max-w-xl w-full p-6 md:p-8 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-white">
              Conectar dos DualShock 3 en una TV
            </h2>
            <p className="text-sm text-[#9AA3B2] mt-1">
              Sigue estos pasos rápidos por Bluetooth o cable USB OTG.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg border border-white/10 text-[#9AA3B2] hover:text-white transition-colors"
            aria-label="Cerrar guía"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <ol className="space-y-4 text-sm text-[#D1D5DB]">
          <li className="p-4 rounded-lg bg-[#11141A] border border-white/8 space-y-1">
            <p className="font-medium text-white">01. Enlazar el primer mando (Jugador 1)</p>
            <p className="text-[#9AA3B2] leading-relaxed">
              Conecta el cable Mini-USB (o adaptador OTG) 5 segundos al televisor, Android TV Box o PC para emparejarlo, o mantén pulsados los botones <span className="text-white font-mono">PS + Share</span> / <span className="text-white font-mono">PS</span> desde Bluetooth del sistema hasta que quede fijo el LED 1.
            </p>
          </li>
          <li className="p-4 rounded-lg bg-[#11141A] border border-white/8 space-y-1">
            <p className="font-medium text-white">02. Enlazar el segundo mando (Jugador 2)</p>
            <p className="text-[#9AA3B2] leading-relaxed">
              Repite el enlace con el segundo DualShock 3. El sistema le asignará el LED 2 automáticamente. Luego pulsa <span className="text-white font-mono">✕</span> o mueve un joystick para que DualPlay TV lo reconozca al instante.
            </p>
          </li>
          <li className="p-4 rounded-lg bg-[#11141A] border border-white/8 space-y-1">
            <p className="font-medium text-white">03. Evitar retraso (lag) en la TV</p>
            <p className="text-[#9AA3B2] leading-relaxed">
              Activa el <span className="text-white">Modo Juego</span> en los ajustes de imagen de tu televisor y evita conectar más de dos dispositivos Bluetooth de audio a la vez mientras juegas.
            </p>
          </li>
        </ol>

        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] text-white text-sm font-medium transition-colors whitespace-nowrap"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}
