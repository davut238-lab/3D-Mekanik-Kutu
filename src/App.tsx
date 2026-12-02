import { useEffect, useRef, useState } from 'react';
import { RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { KineticVaultScene } from './vault/VaultScene';
import { PLATE_WORD_LABELS, VaultHudSnapshot } from './vault/types';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<KineticVaultScene | null>(null);
  const [hud, setHud] = useState<VaultHudSnapshot | null>(null);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const controller = new KineticVaultScene(el, (snap) => {
      setHud(snap);
    });
    sceneRef.current = controller;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'r' || e.key === 'R') {
        controller.resetVault();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      controller.dispose();
      sceneRef.current = null;
    };
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0c0e12] select-none">
      {/* Full-Viewport 3D Mechanical Cube Canvas */}
      <div
        ref={mountRef}
        className="fixed inset-0 w-full h-full"
        aria-label="Kinetic Vault 3D Mekanik Bulmaca Kutusu"
      />

      {/* Minimalist Top-Left Title + Layer Indicator + Top-Right Reset & Audio Icons */}
      {hud && (
        <header className="fixed top-0 inset-x-0 z-20 pointer-events-none flex items-start justify-between px-5 pt-4 sm:px-7 sm:pt-5">
          {/* Top-Left: Subtle Title & Tiny Layer Indicator (Unboxed Clean Typography) */}
          <div className="pointer-events-auto">
            <h1 className="font-display text-base sm:text-lg font-semibold tracking-[0.18em] text-[#ecd7ae] whitespace-nowrap">
              KINETIC VAULT
            </h1>
            <div className="mt-1 flex items-center gap-2 text-xs text-[#9ea6b2]">
              <span className="font-mono-num text-[#62e8ff]">
                {hud.completed ? 'AÇILDI' : `Katman ${hud.layer}/3`}
              </span>
              {hud.selectedWord && (
                <>
                  <span className="text-[#5e6672]" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-[#f4c96b] font-medium">
                    Seçili: [{PLATE_WORD_LABELS[hud.selectedWord]}]
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Top-Right: Subtle Icon Controls (Audio + Reset Vault) */}
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => sceneRef.current?.toggleMute()}
              aria-label={hud.muted ? 'Sesi aç' : 'Sesi kapat'}
              title={hud.muted ? 'Sesi aç' : 'Sesi kapat'}
              className="h-9 w-9 inline-flex items-center justify-center rounded-lg bg-[#14171d]/88 border border-[#d4a44e]/20 text-[#b7bec8] hover:text-[#f5e7ce] hover:border-[#d4a44e]/45 transition-colors cursor-pointer"
            >
              {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => sceneRef.current?.resetVault()}
              aria-label="Kasayı Sıfırla"
              title="Kasayı Sıfırla"
              className="h-9 px-3 inline-flex items-center gap-1.5 rounded-lg bg-[#14171d]/88 border border-[#d4a44e]/25 text-xs font-medium text-[#e6dac6] hover:text-[#fff6e5] hover:border-[#d4a44e]/55 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#d9aa52]" />
              <span className="hidden sm:inline">Kasayı Sıfırla</span>
            </button>
          </div>
        </header>
      )}

      {/* Subtle Unobtrusive Completion Action at Bottom Center Only When Vault Unfolds */}
      {hud?.completed && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-20 pointer-events-auto">
          <button
            type="button"
            onClick={() => sceneRef.current?.resetVault()}
            className="px-5 py-2.5 inline-flex items-center gap-2 rounded-lg bg-[#141922]/92 border border-[#62e8ff]/50 text-sm font-medium text-[#e9fbff] hover:border-[#62e8ff] transition-colors shadow-xl whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-[#62e8ff]" />
            <span>Kasayı Sıfırla</span>
          </button>
        </div>
      )}
    </div>
  );
}
