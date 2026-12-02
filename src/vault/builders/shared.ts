import * as THREE from 'three';
import { VaultAudio } from '../audio';
import { VaultTextureSet } from '../textures';
import {
  PlateSocketState,
  PlateTheme,
  PropertyPlateWord,
  SubjectPlateWord,
  VaultLayer,
} from '../types';

export const CUBE_HALF = 1.55;

export interface GearSpec {
  teeth: number;
  outerR: number;
  innerR: number;
  holeR: number;
  thickness: number;
}

export function createGearGeometry(spec: GearSpec): THREE.ExtrudeGeometry {
  const { teeth, outerR, innerR, holeR, thickness } = spec;
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;

  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.34;
    const a3 = a0 + step * 0.66;
    const a4 = a0 + step * 0.78;

    const p0x = Math.cos(a0) * innerR;
    const p0y = Math.sin(a0) * innerR;
    if (i === 0) shape.moveTo(p0x, p0y);
    else shape.lineTo(p0x, p0y);

    shape.lineTo(Math.cos(a1) * innerR, Math.sin(a1) * innerR);
    shape.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    shape.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
    shape.lineTo(Math.cos(a4) * innerR, Math.sin(a4) * innerR);
  }
  shape.closePath();

  const hole = new THREE.Path();
  hole.absarc(0, 0, holeR, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.013,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

export interface CustomInteractable {
  id: string;
  hitbox: THREE.Mesh;
  highlightMesh?: THREE.Mesh;
  /** Optional parent group + [width, height, zOffset] for diagonal shimmer sweep & golden hint frame */
  shimmerMount?: {
    parent: THREE.Object3D;
    width: number;
    height: number;
    zOffset: number;
  };
  /** True for secret sliding panels/latches that receive subtle periodic ambient glint */
  isSecretLatch?: boolean;
  /** Optional check for whether this latch is still closed / undiscovered */
  isClosedLatch?: () => boolean;
  skipFrontNormalCheck?: boolean;
  isEnabled: () => boolean;
  onClick: () => void;
}

export type BurstKind = 'water' | 'glass' | 'ember' | 'frost' | 'violet' | 'victory';

export interface HintQueryHost {
  selectedSocketId: string | null;
  getSocketWord: (socketId: string) => PropertyPlateWord | undefined;
  isSocketUnlocked: (socketId: string) => boolean;
  findUnlockedSocketWithWord: (
    word: PropertyPlateWord,
    excludeSocketId?: string,
  ) => string | null;
}

export interface HintTarget {
  type: 'socket' | 'custom';
  id: string;
  cameraPos?: THREE.Vector3;
  cameraTarget?: THREE.Vector3;
}

/**
 * Smart 2-step swap hint resolver:
 * - If player already picked the needed plate, points to the target socket.
 * - If player already picked the target socket, points to the needed plate.
 * - Otherwise points to the needed plate first so the player discovers it naturally.
 */
export function resolveSwapHint(
  query: HintQueryHost,
  targetSocketId: string,
  neededWord: PropertyPlateWord,
): HintTarget | null {
  if (query.getSocketWord(targetSocketId) === neededWord) return null;
  const sourceSocketId = query.findUnlockedSocketWithWord(neededWord, targetSocketId);
  if (!sourceSocketId) return null;

  if (query.selectedSocketId === sourceSocketId) {
    return { type: 'socket', id: targetSocketId };
  }
  if (query.selectedSocketId === targetSocketId) {
    return { type: 'socket', id: sourceSocketId };
  }
  return { type: 'socket', id: sourceSocketId };
}

export interface VaultBuildHost {
  root: THREE.Group;
  textures: VaultTextureSet;
  audio: VaultAudio;
  theme: PlateTheme;
  addSocket: (
    parent: THREE.Group,
    def: PlateSocketState,
    x: number,
    y: number,
    z: number,
    bezelMat: THREE.Material,
  ) => void;
  addSubjectPlate: (
    parent: THREE.Group,
    word: SubjectPlateWord,
    x: number,
    y: number,
    z: number,
  ) => void;
  addPlus: (
    parent: THREE.Group,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
  ) => void;
  addCarvedWallSlab: (
    parent: THREE.Group,
    panelMat: THREE.Material,
    trimMat: THREE.Material,
  ) => void;
  registerCustomInteractable: (item: CustomInteractable) => void;
  getSocketWord: (socketId: string) => PropertyPlateWord | undefined;
  setSocketUnlocked: (socketId: string, unlocked: boolean) => void;
  spawnBurst: (origin: THREE.Vector3, kind: BurstKind) => void;
  focusCamera: (pos: THREE.Vector3, target: THREE.Vector3) => void;
  setScreenShake: (amount: number) => void;
  setLayer: (layer: VaultLayer) => void;
  markCompleted: () => void;
}

export interface VaultChapterController {
  isActiveGlowingPlate: (socketId: string, word: PropertyPlateWord) => boolean;
  getNextHint: (query: HintQueryHost) => HintTarget | null;
  onRulesChanged: () => void;
  update: (dt: number, elapsed: number) => void;
}
