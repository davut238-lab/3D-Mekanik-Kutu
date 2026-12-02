export type VaultId = 1 | 2 | 3;
export type VaultLayer = 1 | 2 | 3;

export type SubjectPlateWord =
  | 'GLASS'
  | 'SPHERE'
  | 'SHADOW'
  | 'GEAR'
  | 'STEEL'
  | 'ICE'
  | 'TORCH'
  | 'TIME'
  | 'MIRROR'
  | 'BEAM'
  | 'OBSIDIAN';

export type PropertyPlateWord =
  | 'SOLID'
  | 'LIQUID'
  | 'HEAVY'
  | 'TRANSPARENT'
  | 'RUSTED'
  | 'MAGNETIC'
  | 'LIT'
  | 'MELT'
  | 'BROKEN'
  | 'FORWARD'
  | 'REVERSE'
  | 'FIXED'
  | 'ENERGY'
  | 'ROTATABLE'
  | 'LIGHT';

export type PlateWord = SubjectPlateWord | PropertyPlateWord;
export type PlateTheme = 'brass' | 'frost' | 'obsidian';

export const PLATE_WORD_TR: Record<PlateWord, string> = {
  // Subjects
  GLASS: 'CAM',
  SPHERE: 'KÜRE',
  SHADOW: 'GÖLGE',
  GEAR: 'DİŞLİ',
  STEEL: 'ÇELİK',
  ICE: 'BUZ',
  TORCH: 'MEŞALE',
  TIME: 'ZAMAN',
  MIRROR: 'AYNA',
  BEAM: 'IŞIN',
  OBSIDIAN: 'OBSİDYEN',
  // Properties
  SOLID: 'KATI',
  LIQUID: 'SIVI',
  HEAVY: 'AĞIR',
  TRANSPARENT: 'ŞEFFAF',
  RUSTED: 'PASLI',
  MAGNETIC: 'MANYETİK',
  LIT: 'YANAN',
  MELT: 'ERİT',
  BROKEN: 'KIRIK',
  FORWARD: 'İLERİ',
  REVERSE: 'GERİ',
  FIXED: 'SABİT',
  ENERGY: 'ENERJİ',
  ROTATABLE: 'DÖNER',
  LIGHT: 'HAFİF',
};

export interface VaultMeta {
  id: VaultId;
  name: string;
  subtitle: string;
  theme: PlateTheme;
}

export const VAULT_CATALOG: VaultMeta[] = [
  {
    id: 1,
    name: 'Pirinç Kasa',
    subtitle: 'Cam · Gölge · Manyetizma',
    theme: 'brass',
  },
  {
    id: 2,
    name: 'Zaman ve Buz Kasası',
    subtitle: 'Buz · Ateş · Ters Zaman',
    theme: 'frost',
  },
  {
    id: 3,
    name: 'Obsidyen Prizma Kasası',
    subtitle: 'Lazer · Ayna · Katı Işın',
    theme: 'obsidian',
  },
];

export interface PlateSocketState {
  socketId: string;
  subject?: SubjectPlateWord;
  word: PropertyPlateWord;
  unlocked: boolean;
}

export interface MasterSaveData {
  unlockedVaults: VaultId[];
  completedVaults: VaultId[];
  currentVault: VaultId;
  muted: boolean;
}

export interface VaultHudSnapshot {
  vaultId: VaultId;
  vaultName: string;
  layer: VaultLayer;
  completed: boolean;
  selectedWord: PropertyPlateWord | null;
  hintActive: boolean;
  muted: boolean;
  unlockedVaults: VaultId[];
  completedVaults: VaultId[];
}
