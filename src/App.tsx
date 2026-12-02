import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Eye,
  Lock,
  RotateCcw,
  Unlock,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { KineticVaultScene } from './vault/VaultScene';
import { PLATE_WORD_TR, VAULT_CATALOG, VaultHudSnapshot, VaultId } from './vault/types';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<KineticVaultScene | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const [hud, setHud] = useState<VaultHudSnapshot | null>(null);
  const [selectorOpen, setSelectorOpen] = useState(false);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const controller = new KineticVaultScene(el, (snap) => {
      setHud(snap);
    });
    sceneRef.current = controller;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectorOpen(false);
      if (e.key === 'r' || e.key === 'R') controller.resetCurrentVault();
      if (e.key === 'h' || e.key === 'H') controller.triggerHintLens();
    };
    const onPointerDownOutside = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setSelectorOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDownOutside);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDownOutside);
      controller.dispose();
      sceneRef.current = null;
    };
  }, []);

  const handleSelectVault = (id: VaultId) => {
    if (!hud?.unlockedVaults.includes(id)) return;
    sceneRef.current?.loadVault(id, true);
    setSelectorOpen(false);
  };

  const nextVaultId: VaultId | null =
    hud?.vaultId === 1 ? 2 : hud?.vaultId === 2 ? 3 : null;
  const allUnlocked = hud ? hud.unlockedVaults.length >= 3 : false;

  const accentText =
    hud?.vaultId === 2
      ? 'text-[#ff9c47]'
      : hud?.vaultId === 3
        ? 'text-[#d984ff]'
        : 'text-[#62e8ff]';

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0c0e12] select-none">
      {/* Full-Viewport 3D Mechanical Puzzle Box Canvas */}
      <div
        ref={mountRef}
        className="fixed inset-0 w-full h-full"
        aria-label="Kinetic Vault 3B Mekanik Bulmaca Kutusu"
      />

      {/* Minimalist Top Bar: Title + Layer Status on Left, Vault Selector + Reset + Audio on Right */}
      {hud && (
        <header className="fixed top-0 inset-x-0 z-20 pointer-events-none flex items-start justify-between gap-4 px-4 pt-3.5 sm:px-7 sm:pt-5">
          {/* Top-Left: Subtle Title, Chapter Subtitle & Tiny Layer Indicator */}
          <div className="pointer-events-auto min-w-0">
            <h1 className="font-display text-base sm:text-lg font-semibold tracking-[0.18em] text-[#ecd7ae] whitespace-nowrap">
              KINETIC VAULT
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#9ea6b2]">
              <span className="text-[#d6cec0] font-medium truncate">
                Kasa {hud.vaultId} · {hud.vaultName}
              </span>
              <span className="text-[#5e6672]" aria-hidden="true">
                /
              </span>
              <span className={`font-mono-num font-medium whitespace-nowrap ${accentText}`}>
                {hud.completed ? 'AÇILDI' : `Katman ${hud.layer}/3`}
              </span>
              {hud.selectedWord && (
                <>
                  <span className="text-[#5e6672]" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-[#f4c96b] font-medium whitespace-nowrap">
                    Seçili [{PLATE_WORD_TR[hud.selectedWord]}]
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Top-Right: Vault Selector Dropdown + Audio + Reset Current Vault */}
          <div className="pointer-events-auto flex items-center gap-2 shrink-0">
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setSelectorOpen((v) => !v)}
                aria-expanded={selectorOpen}
                aria-haspopup="menu"
                className="h-9 px-3 inline-flex items-center gap-2 rounded-lg bg-[#14171e]/92 border border-[#d4a44e]/25 text-xs font-medium text-[#ede3d2] hover:border-[#d4a44e]/55 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Kasalar ({hud.completedVaults.length}/3)</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#c9a259] transition-transform duration-150 ${
                    selectorOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {selectorOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-72 rounded-xl bg-[#14171e]/96 border border-[#d4a44e]/30 p-2 shadow-2xl"
                >
                  <div className="px-2.5 py-1.5 flex items-center justify-between text-[11px] font-medium text-[#8e96a3] border-b border-white/10 mb-1.5">
                    <span>Kasa Seç</span>
                    {!allUnlocked && (
                      <button
                        type="button"
                        onClick={() => sceneRef.current?.unlockAllVaults()}
                        className="inline-flex items-center gap-1 text-[#d9aa52] hover:text-[#f4cf7a] transition-colors cursor-pointer"
                      >
                        <Unlock className="w-3 h-3" />
                        <span>Tümünü Aç</span>
                      </button>
                    )}
                  </div>

                  <div className="space-y-1">
                    {VAULT_CATALOG.map((vault) => {
                      const unlocked = hud.unlockedVaults.includes(vault.id);
                      const completed = hud.completedVaults.includes(vault.id);
                      const active = hud.vaultId === vault.id;

                      return (
                        <button
                          key={vault.id}
                          type="button"
                          role="menuitem"
                          disabled={!unlocked}
                          onClick={() => handleSelectVault(vault.id)}
                          className={`w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-lg text-left transition-colors ${
                            active
                              ? 'bg-[#252b36] border border-[#d4a44e]/45 text-[#fff6e5]'
                              : unlocked
                                ? 'hover:bg-[#1e232c] border border-transparent text-[#ddd5c7] cursor-pointer'
                                : 'opacity-45 border border-transparent text-[#8c94a1] cursor-not-allowed'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">
                              {vault.id}. {vault.name}
                            </div>
                            <div className="text-[11px] text-[#8d96a4] truncate mt-0.5">
                              {vault.subtitle}
                            </div>
                          </div>
                          <div className="shrink-0">
                            {completed ? (
                              <Check className="w-4 h-4 text-[#62e8ff]" aria-label="Tamamlandı" />
                            ) : !unlocked ? (
                              <Lock className="w-3.5 h-3.5 text-[#7c8491]" aria-label="Kilitli" />
                            ) : (
                              <span className="font-mono-num text-[10px] text-[#d9aa52]">
                                {active ? 'AÇIK' : 'HAZIR'}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {!hud.completed && (
              <button
                type="button"
                onClick={() => sceneRef.current?.triggerHintLens()}
                aria-label="İpucu Merceği"
                title="İpucu Merceği (H)"
                className={`h-9 px-3 inline-flex items-center gap-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  hud.hintActive
                    ? 'bg-[#2a2212]/94 border-[#f5c75c]/80 text-[#ffe394]'
                    : 'bg-[#14171e]/92 border-[#d4a44e]/25 text-[#e6dac6] hover:text-[#fff6e5] hover:border-[#d4a44e]/60'
                }`}
              >
                <Eye
                  className={`w-3.5 h-3.5 ${
                    hud.hintActive ? 'text-[#ffd86b]' : 'text-[#d9aa52]'
                  }`}
                />
                <span className="hidden sm:inline">İpucu</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => sceneRef.current?.toggleMute()}
              aria-label={hud.muted ? 'Sesi Aç' : 'Sesi Kapat'}
              title={hud.muted ? 'Sesi Aç' : 'Sesi Kapat'}
              className="h-9 w-9 inline-flex items-center justify-center rounded-lg bg-[#14171e]/92 border border-[#d4a44e]/20 text-[#b7bec8] hover:text-[#f5e7ce] hover:border-[#d4a44e]/45 transition-colors cursor-pointer"
            >
              {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => sceneRef.current?.resetCurrentVault()}
              aria-label="Kasayı Sıfırla"
              title="Kasayı Sıfırla"
              className="h-9 px-3 inline-flex items-center gap-1.5 rounded-lg bg-[#14171e]/92 border border-[#d4a44e]/25 text-xs font-medium text-[#e6dac6] hover:text-[#fff6e5] hover:border-[#d4a44e]/55 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#d9aa52]" />
              <span className="hidden sm:inline">Kasayı Sıfırla</span>
            </button>
          </div>
        </header>
      )}

      {/* Unobtrusive Bottom Completion Action When Current Vault Unfolds */}
      {hud?.completed && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-20 pointer-events-auto flex items-center gap-3">
          <button
            type="button"
            onClick={() => sceneRef.current?.resetCurrentVault()}
            className="px-4 py-2.5 inline-flex items-center gap-2 rounded-lg bg-[#141922]/94 border border-[#d4a44e]/35 text-sm font-medium text-[#ede3d2] hover:border-[#d4a44e]/70 transition-colors shadow-xl whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-[#d9aa52]" />
            <span>Tekrar Oyna</span>
          </button>

          {nextVaultId && (
            <button
              type="button"
              onClick={() => handleSelectVault(nextVaultId)}
              className="px-5 py-2.5 inline-flex items-center gap-2 rounded-lg bg-[#d9a648] hover:bg-[#e8b85c] text-[#14100a] text-sm font-semibold transition-colors shadow-xl whitespace-nowrap cursor-pointer"
            >
              <span>{nextVaultId === 2 ? "Kasa 2'ye Geç" : "Kasa 3'e Geç"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
