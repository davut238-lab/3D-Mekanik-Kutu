export type CubeFace = 'front' | 'right' | 'left' | 'back' | 'top';

export type SubjectPlateWord = 'GLASS' | 'SPHERE' | 'SHADOW' | 'GEAR' | 'STEEL';
export type PropertyPlateWord =
  | 'SOLID'
  | 'LIQUID'
  | 'HEAVY'
  | 'TRANSPARENT'
  | 'RUSTED'
  | 'MAGNETIC';

export type PlateWord = SubjectPlateWord | PropertyPlateWord;

export type SocketId =
  | 'front-glass-prop'
  | 'front-sphere-prop'
  | 'right-spare'
  | 'left-shadow-prop'
  | 'left-gear-prop'
  | 'back-spare-1'
  | 'back-spare-2'
  | 'top-steel-prop';

export interface PlateSocketState {
  socketId: SocketId;
  face: CubeFace;
  subject?: SubjectPlateWord;
  word: PropertyPlateWord;
  unlocked: boolean;
}

export type VaultLayer = 1 | 2 | 3;

export interface VaultHudSnapshot {
  layer: VaultLayer;
  completed: boolean;
  selectedSocketId: SocketId | null;
  selectedWord: PropertyPlateWord | null;
  muted: boolean;
  backPanelOpen: boolean;
}

export const PLATE_WORD_LABELS: Record<PlateWord, string> = {
  GLASS: 'CAM',
  SPHERE: 'KÜRE',
  SHADOW: 'GÖLGE',
  GEAR: 'ÇARK',
  STEEL: 'ÇELİK',
  SOLID: 'KATI',
  LIQUID: 'SIVI',
  HEAVY: 'AĞIR',
  TRANSPARENT: 'SAYDAM',
  RUSTED: 'PASLI',
  MAGNETIC: 'MANYETİK',
};

