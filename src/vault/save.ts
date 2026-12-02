import { MasterSaveData, VaultId } from './types';

export const MASTER_SAVE_KEY = 'KINETIC_VAULT_MASTER_SAVE';

const DEFAULT_SAVE: MasterSaveData = {
  unlockedVaults: [1],
  completedVaults: [],
  currentVault: 1,
  muted: false,
};

function sanitizeVaultList(raw: unknown, fallback: VaultId[]): VaultId[] {
  if (!Array.isArray(raw)) return [...fallback];
  const valid = raw.filter((v): v is VaultId => v === 1 || v === 2 || v === 3);
  return Array.from(new Set(valid)).sort((a, b) => a - b) as VaultId[];
}

export function loadMasterSave(): MasterSaveData {
  try {
    const raw = window.localStorage.getItem(MASTER_SAVE_KEY);
    if (!raw) return { ...DEFAULT_SAVE };
    const parsed = JSON.parse(raw) as Partial<MasterSaveData>;
    const unlockedVaults = sanitizeVaultList(parsed.unlockedVaults, [1]);
    if (!unlockedVaults.includes(1)) unlockedVaults.unshift(1);
    const completedVaults = sanitizeVaultList(parsed.completedVaults, []);
    const currentVault: VaultId =
      parsed.currentVault === 1 || parsed.currentVault === 2 || parsed.currentVault === 3
        ? unlockedVaults.includes(parsed.currentVault)
          ? parsed.currentVault
          : 1
        : 1;
    return {
      unlockedVaults,
      completedVaults,
      currentVault,
      muted: Boolean(parsed.muted),
    };
  } catch {
    return { ...DEFAULT_SAVE };
  }
}

export function writeMasterSave(data: MasterSaveData): void {
  try {
    window.localStorage.setItem(MASTER_SAVE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or restricted iframe errors cleanly
  }
}

export function recordVaultCompletion(save: MasterSaveData, vaultId: VaultId): MasterSaveData {
  const completedVaults = Array.from(new Set([...save.completedVaults, vaultId])).sort(
    (a, b) => a - b,
  ) as VaultId[];
  const nextUnlock: VaultId | null = vaultId === 1 ? 2 : vaultId === 2 ? 3 : null;
  const unlockedVaults = (
    nextUnlock ? Array.from(new Set([...save.unlockedVaults, nextUnlock])) : [...save.unlockedVaults]
  ).sort((a, b) => a - b) as VaultId[];

  const updated: MasterSaveData = {
    ...save,
    unlockedVaults,
    completedVaults,
  };
  writeMasterSave(updated);
  return updated;
}
