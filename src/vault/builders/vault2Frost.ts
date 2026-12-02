import * as THREE from 'three';
import {
  createGearGeometry,
  CUBE_HALF,
  HintQueryHost,
  HintTarget,
  resolveSwapHint,
  VaultBuildHost,
  VaultChapterController,
} from './shared';
import { PropertyPlateWord, VaultLayer } from '../types';

const _colorTmp = new THREE.Color();

export function buildVault2Frost(host: VaultBuildHost): VaultChapterController {
  const { root, textures, audio } = host;

  const bronzeMat = new THREE.MeshStandardMaterial({
    map: textures.bronzeColor,
    bumpMap: textures.bronzeBump,
    bumpScale: 0.032,
    roughness: 0.52,
    metalness: 0.68,
  });

  const copperTrimMat = new THREE.MeshStandardMaterial({
    color: 0xb87644,
    bumpMap: textures.brassBump,
    bumpScale: 0.018,
    roughness: 0.34,
    metalness: 0.86,
  });

  const darkBronzeMat = new THREE.MeshStandardMaterial({
    color: 0x242c2a,
    roughness: 0.56,
    metalness: 0.7,
  });

  const woodGearMat = new THREE.MeshStandardMaterial({
    map: textures.mahoganyColor,
    bumpMap: textures.mahoganyBump,
    bumpScale: 0.03,
    color: 0x9c6b43,
    roughness: 0.78,
    metalness: 0.05,
  });

  let layer: VaultLayer = 1;
  let completed = false;
  let unfoldT = 0;

  // Inner floor + 4 glowing ember-orange corner rune columns
  const floorPlate = new THREE.Mesh(
    new THREE.BoxGeometry(CUBE_HALF * 1.96, 0.16, CUBE_HALF * 1.96),
    darkBronzeMat,
  );
  floorPlate.position.y = -CUBE_HALF + 0.08;
  root.add(floorPlate);

  const runeStripMats: THREE.MeshStandardMaterial[] = [];
  const cornerSigns: Array<[number, number]> = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];
  for (const [sx, sz] of cornerSigns) {
    const col = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, CUBE_HALF * 1.95, 0.22),
      copperTrimMat,
    );
    col.position.set(sx * (CUBE_HALF - 0.06), 0, sz * (CUBE_HALF - 0.06));
    col.castShadow = true;
    root.add(col);

    const runeMat = new THREE.MeshStandardMaterial({
      color: 0xff8a3d,
      emissive: 0xff5a12,
      emissiveIntensity: 0.85,
      roughness: 0.22,
    });
    runeStripMats.push(runeMat);
    const rune = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, CUBE_HALF * 1.65, 0.055),
      runeMat,
    );
    rune.position.set(sx * (CUBE_HALF + 0.03), 0, sz * (CUBE_HALF + 0.03));
    root.add(rune);
  }

  // =========================================================================
  // FRONT FACE (+Z) — Layer 1: Frozen Pendulum in Ice Block + Lit Torch
  // =========================================================================
  const frontHinge = new THREE.Group();
  frontHinge.position.set(0, -CUBE_HALF, CUBE_HALF);
  root.add(frontHinge);
  const frontFace = new THREE.Group();
  frontFace.position.set(0, CUBE_HALF, 0);
  frontHinge.add(frontFace);
  host.addCarvedWallSlab(frontFace, bronzeMat, copperTrimMat);

  // Recessed upper clock alcove
  const clockAlcove = new THREE.Mesh(
    new THREE.BoxGeometry(1.72, 1.15, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x131a1d, roughness: 0.82 }),
  );
  clockAlcove.position.set(-0.22, 0.62, 0.05);
  frontFace.add(clockAlcove);

  // Giant brass clock gear + pendulum inside the Ice Block
  const pendulumPivot = new THREE.Group();
  pendulumPivot.position.set(-0.22, 0.72, 0.18);
  const clockGear = new THREE.Mesh(
    createGearGeometry({ teeth: 14, outerR: 0.44, innerR: 0.34, holeR: 0.1, thickness: 0.09 }),
    copperTrimMat,
  );
  const pendRod = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.68, 0.05), copperTrimMat);
  pendRod.position.y = -0.34;
  const pendBob = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.07, 20), copperTrimMat);
  pendBob.rotation.x = Math.PI / 2;
  pendBob.position.y = -0.68;
  pendulumPivot.add(clockGear, pendRod, pendBob);
  frontFace.add(pendulumPivot);

  // Solid Frosted Blue Ice Block encasing the clock gear
  const iceBlockMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.16, 1.04, 0.38),
    new THREE.MeshPhysicalMaterial({
      map: textures.iceColor,
      bumpMap: textures.iceBump,
      bumpScale: 0.04,
      color: 0x9ae8ff,
      emissive: 0x114c6b,
      emissiveIntensity: 0.28,
      roughness: 0.14,
      metalness: 0.05,
      transparent: true,
      opacity: 0.66,
      clearcoat: 1.0,
      depthWrite: false,
    }),
  );
  iceBlockMesh.position.set(-0.22, 0.56, 0.24);
  iceBlockMesh.renderOrder = 4;
  frontFace.add(iceBlockMesh);

  // Bronze Torch Sconce with animated ember flame next to the Ice Block
  const torchGroup = new THREE.Group();
  torchGroup.position.set(0.92, 0.56, 0.22);
  const torchCup = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.06, 0.34, 14), copperTrimMat);
  torchCup.position.y = -0.14;
  const torchFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.11, 0.36, 12),
    new THREE.MeshBasicMaterial({ color: 0xff9233 }),
  );
  torchFlame.position.y = 0.18;
  const torchLight = new THREE.PointLight(0xff7722, 3.8, 7.5, 1.5);
  torchLight.position.set(0, 0.24, 0.25);
  torchGroup.add(torchCup, torchFlame, torchLight);
  frontFace.add(torchGroup);

  // Front Rule Plates: [ICE]+[SOLID] & [TORCH]+[LIT]
  host.addSubjectPlate(frontFace, 'ICE', -0.62, -0.44, 0.09);
  host.addPlus(frontFace, 0, -0.44, 0.09, copperTrimMat);
  host.addSocket(
    frontFace,
    { socketId: 'v2-ice', subject: 'ICE', word: 'SOLID', unlocked: true },
    0.62,
    -0.44,
    0.09,
    copperTrimMat,
  );

  host.addSubjectPlate(frontFace, 'TORCH', -0.62, -1.0, 0.09);
  host.addPlus(frontFace, 0, -1.0, 0.09, copperTrimMat);
  host.addSocket(
    frontFace,
    { socketId: 'v2-torch', subject: 'TORCH', word: 'LIT', unlocked: true },
    0.62,
    -1.0,
    0.09,
    copperTrimMat,
  );

  // =========================================================================
  // BACK FACE (-Z) — Sliding Bronze Latch hiding [MELT]
  // =========================================================================
  const backHinge = new THREE.Group();
  backHinge.position.set(0, -CUBE_HALF, -CUBE_HALF);
  root.add(backHinge);
  const backFace = new THREE.Group();
  backFace.position.set(0, CUBE_HALF, 0);
  backFace.rotation.y = Math.PI;
  backHinge.add(backFace);
  host.addCarvedWallSlab(backFace, bronzeMat, copperTrimMat);

  const backBay = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 1.15, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x131719, roughness: 0.85 }),
  );
  backBay.position.set(0, 0.08, 0.06);
  backFace.add(backBay);

  host.addSocket(
    backFace,
    { socketId: 'v2-back-melt', word: 'MELT', unlocked: false },
    0,
    0.08,
    0.1,
    copperTrimMat,
  );

  let backLatchOpen = false;
  let backLatchT = 0;
  const backLatchGroup = new THREE.Group();
  backLatchGroup.position.set(0, 0.08, 0.2);

  const latchPlate = new THREE.Mesh(new THREE.BoxGeometry(1.82, 1.24, 0.1), bronzeMat);
  const latchRim = new THREE.Mesh(new THREE.BoxGeometry(1.88, 1.3, 0.06), copperTrimMat);
  latchRim.position.z = -0.02;
  const latchKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.16, 16), copperTrimMat);
  latchKnob.rotation.x = Math.PI / 2;
  latchKnob.position.set(-0.62, 0, 0.09);

  const backLatchHl = new THREE.Mesh(
    new THREE.BoxGeometry(1.94, 1.36, 0.05),
    new THREE.MeshBasicMaterial({ color: 0xffa64d, transparent: true, opacity: 0 }),
  );
  backLatchHl.position.z = 0.01;
  const backLatchHit = new THREE.Mesh(
    new THREE.BoxGeometry(1.96, 1.38, 0.3),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  backLatchGroup.add(latchPlate, latchRim, latchKnob, backLatchHl, backLatchHit);
  backFace.add(backLatchGroup);

  host.registerCustomInteractable({
    id: 'v2-back-latch',
    hitbox: backLatchHit,
    highlightMesh: backLatchHl,
    shimmerMount: {
      parent: backLatchGroup,
      width: 1.8,
      height: 1.22,
      zOffset: 0.06,
    },
    isSecretLatch: true,
    isClosedLatch: () => !backLatchOpen,
    isEnabled: () => !completed,
    onClick: () => {
      backLatchOpen = !backLatchOpen;
      audio.playWoodSlide();
      host.setSocketUnlocked('v2-back-melt', backLatchOpen);
    },
  });

  // =========================================================================
  // RIGHT FACE (+X) — Layer 2: Shattered Wooden Gear & Time Rewind Chamber
  // =========================================================================
  const rightHinge = new THREE.Group();
  rightHinge.position.set(CUBE_HALF, -CUBE_HALF, 0);
  root.add(rightHinge);
  const rightFace = new THREE.Group();
  rightFace.position.set(0, CUBE_HALF, 0);
  rightFace.rotation.y = Math.PI / 2;
  rightHinge.add(rightFace);

  const rTop = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.34, 0.16), bronzeMat);
  rTop.position.set(0, 1.33, 0);
  const rBot = new THREE.Mesh(new THREE.BoxGeometry(2.96, 1.24, 0.16), bronzeMat);
  rBot.position.set(0, -0.88, 0);
  const rL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.96, 0.16), bronzeMat);
  rL.position.set(-1.35, 0, 0);
  const rR = rL.clone();
  rR.position.x = 1.35;
  rightFace.add(rTop, rBot, rL, rR);

  const rChamberBack = new THREE.Mesh(
    new THREE.BoxGeometry(2.48, 1.56, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x12171b, roughness: 0.85 }),
  );
  rChamberBack.position.set(0, 0.44, -0.4);
  rightFace.add(rChamberBack);

  // Intact companion bronze gear on left of chamber
  const rCompanionGear = new THREE.Mesh(
    createGearGeometry({ teeth: 10, outerR: 0.32, innerR: 0.24, holeR: 0.07, thickness: 0.1 }),
    copperTrimMat,
  );
  rCompanionGear.position.set(-0.62, 0.56, -0.18);
  rightFace.add(rCompanionGear);

  // Fragile Wooden Gear built from 8 individual wedges that scatter when broken & rewind together!
  const woodGearCenter = new THREE.Group();
  woodGearCenter.position.set(0.24, 0.56, -0.18);
  rightFace.add(woodGearCenter);

  interface WoodShard {
    mesh: THREE.Mesh;
    intactPos: THREE.Vector3;
    intactRotZ: number;
    brokenPos: THREE.Vector3;
    brokenRot: THREE.Euler;
  }
  const woodShards: WoodShard[] = [];
  const shardCount = 8;
  for (let i = 0; i < shardCount; i++) {
    const ang = (i / shardCount) * Math.PI * 2;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.1), woodGearMat);
    const ix = Math.cos(ang) * 0.32;
    const iy = Math.sin(ang) * 0.32;
    const bx = ix * 1.9 + (i % 2 === 0 ? 0.18 : -0.22);
    const by = -0.58 + (i % 3) * 0.14;
    const bz = (i % 2 === 0 ? 0.12 : -0.08);
    mesh.position.set(bx, by, bz);
    mesh.rotation.set(i * 0.7, i * 0.4, ang + 0.9);
    woodGearCenter.add(mesh);
    woodShards.push({
      mesh,
      intactPos: new THREE.Vector3(ix, iy, 0),
      intactRotZ: ang,
      brokenPos: new THREE.Vector3(bx, by, bz),
      brokenRot: new THREE.Euler(i * 0.7, i * 0.4, ang + 0.9),
    });
  }
  const woodHub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 16), woodGearMat);
  woodHub.rotation.x = Math.PI / 2;
  woodGearCenter.add(woodHub);

  // Glowing golden-cyan temporal rewind halo
  const chronoRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.56, 0.022, 10, 36),
    new THREE.MeshBasicMaterial({ color: 0xffd86b, transparent: true, opacity: 0 }),
  );
  chronoRing.position.set(0.24, 0.56, -0.1);
  rightFace.add(chronoRing);

  // Layer 2 Rule Plates: [GEAR]+[BROKEN] & [TIME]+[FORWARD]
  host.addSubjectPlate(rightFace, 'GEAR', -0.62, -0.56, 0.09);
  host.addPlus(rightFace, 0, -0.56, 0.09, copperTrimMat);
  host.addSocket(
    rightFace,
    { socketId: 'v2-gear', subject: 'GEAR', word: 'BROKEN', unlocked: false },
    0.62,
    -0.56,
    0.09,
    copperTrimMat,
  );

  host.addSubjectPlate(rightFace, 'TIME', -0.62, -1.1, 0.09);
  host.addPlus(rightFace, 0, -1.1, 0.09, copperTrimMat);
  host.addSocket(
    rightFace,
    { socketId: 'v2-time', subject: 'TIME', word: 'FORWARD', unlocked: false },
    0.62,
    -1.1,
    0.09,
    copperTrimMat,
  );

  // Right Face sliding doors (sealed during Layer 1)
  const rightDoorL = new THREE.Mesh(new THREE.BoxGeometry(1.36, 2.74, 0.12), bronzeMat);
  rightDoorL.position.set(-0.68, 0.02, 0.16);
  const rightDoorR = new THREE.Mesh(new THREE.BoxGeometry(1.36, 2.74, 0.12), bronzeMat);
  rightDoorR.position.set(0.68, 0.02, 0.16);
  rightFace.add(rightDoorL, rightDoorR);

  // =========================================================================
  // LEFT FACE (-X) — Sculpted Frost Relief + Lower Edge Bevel Holding [REVERSE]
  // =========================================================================
  const leftHinge = new THREE.Group();
  leftHinge.position.set(-CUBE_HALF, -CUBE_HALF, 0);
  root.add(leftHinge);
  const leftFace = new THREE.Group();
  leftFace.position.set(0, CUBE_HALF, 0);
  leftFace.rotation.y = -Math.PI / 2;
  leftHinge.add(leftFace);
  host.addCarvedWallSlab(leftFace, bronzeMat, copperTrimMat);

  // Ornate frozen sundial dial relief on upper Left Face
  const sundialRing = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.05, 12, 32), copperTrimMat);
  sundialRing.position.set(0, 0.42, 0.1);
  const sundialHand = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.92, 0.06), copperTrimMat);
  sundialHand.position.set(0, 0.42, 0.12);
  sundialHand.rotation.z = 0.65;
  leftFace.add(sundialRing, sundialHand);

  // Lower-edge angled bevel plate holding [REVERSE]
  const reverseMount = new THREE.Group();
  reverseMount.position.set(0, -1.04, 0.14);
  reverseMount.rotation.x = 0.22; // angled slightly downward/outward along the lower side edge
  host.addSocket(
    reverseMount,
    { socketId: 'v2-edge-reverse', word: 'REVERSE', unlocked: true },
    0,
    0,
    0.04,
    copperTrimMat,
  );
  leftFace.add(reverseMount);

  // =========================================================================
  // TOP PETALS + LAYER 3 THERMAL CORE (Outer Heat Ring + Inner Frost Pin)
  // =========================================================================
  const topPetals: Array<{ group: THREE.Group; dx: number; dz: number }> = [];
  for (const [dx, dz] of cornerSigns) {
    const pGroup = new THREE.Group();
    pGroup.position.set(dx * 0.74, CUBE_HALF - 0.06, dz * 0.74);
    const pSlab = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.16, 1.44), bronzeMat);
    const pTrim = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.06, 1.48), copperTrimMat);
    pTrim.position.y = -0.06;
    pGroup.add(pSlab, pTrim);
    root.add(pGroup);
    topPetals.push({ group: pGroup, dx, dz });
  }

  const coreAssembly = new THREE.Group();
  coreAssembly.position.set(0, -1.25, 0);
  coreAssembly.visible = false;
  root.add(coreAssembly);

  for (const [sx, sz] of cornerSigns) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.2, 12), copperTrimMat);
    strut.position.set(sx * 0.76, 1.55, sz * 0.76);
    coreAssembly.add(strut);
  }

  // Glowing Chrono Core Bowl at the bottom of the Thermal Core
  const chronoCoreCup = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.06, 12, 32),
    new THREE.MeshStandardMaterial({
      color: 0xffa64d,
      emissive: 0xff6a1a,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    }),
  );
  chronoCoreCup.rotation.x = Math.PI / 2;
  chronoCoreCup.position.y = 0.88;
  coreAssembly.add(chronoCoreCup);

  const coreLight = new THREE.PointLight(0xff8433, 3.4, 6.8, 1.6);
  coreLight.position.set(0, 1.65, 0);
  coreAssembly.add(coreLight);

  // Outer Heat Ring (turns molten ember-orange & opens when TORCH + MAGNETIC)
  const outerHeatMat = new THREE.MeshStandardMaterial({
    color: 0x3b4846,
    roughness: 0.42,
    metalness: 0.82,
    emissive: 0x000000,
    emissiveIntensity: 0,
  });
  const outerHeatRing = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.085, 14, 36), outerHeatMat);
  outerHeatRing.rotation.x = Math.PI / 2;
  outerHeatRing.position.y = 2.02;
  coreAssembly.add(outerHeatRing);

  // Orbiting Magnetic Flame Orb around the Outer Heat Ring
  const magFlameOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xff9d3b }),
  );
  magFlameOrb.visible = false;
  coreAssembly.add(magFlameOrb);

  // Inner Frost Lock Pin (two halves that freeze solid & snap apart when ICE + SOLID!)
  const pinMat = new THREE.MeshStandardMaterial({
    color: 0xb88b4a,
    roughness: 0.3,
    metalness: 0.85,
  });
  const pinHalfL = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.62, 14), pinMat);
  pinHalfL.rotation.z = Math.PI / 2;
  pinHalfL.position.set(-0.31, 1.78, 0);
  const pinHalfR = pinHalfL.clone();
  pinHalfR.position.x = 0.31;
  coreAssembly.add(pinHalfL, pinHalfR);

  // Brass Sphere suspended above the Chrono Core by the inner lock pin
  const coreSphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 32, 24),
    new THREE.MeshPhysicalMaterial({
      color: 0xebc254,
      roughness: 0.18,
      metalness: 0.92,
      clearcoat: 0.35,
    }),
  );
  coreSphere.position.set(0, 2.08, 0);
  coreAssembly.add(coreSphere);

  // Top Core Side Drawer holding [MAGNETIC] (pops out in Layer 3)
  const coreMagTray = new THREE.Group();
  coreMagTray.position.set(0, 1.48, 0.96);
  coreMagTray.rotation.x = -0.34;
  coreMagTray.add(new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.6, 0.08), darkBronzeMat));
  host.addSocket(
    coreMagTray,
    { socketId: 'v2-core-mag', word: 'MAGNETIC', unlocked: false },
    0,
    0,
    0.06,
    copperTrimMat,
  );
  coreAssembly.add(coreMagTray);

  // Runtime state
  let layer1Solved = false;
  let iceMeltT = 0;
  let pendulumSwingT = 0;
  let rightDoorOpenT = 0;
  let layer2RewindT = 0;
  let layer2Solved = false;
  let topSplitT = 0;
  let coreRiseT = 0;
  let outerRingHeated = false;
  let heatProgress = 0;
  let pinSnapped = false;
  let pinSnapT = 0;
  let sphereDropT = 0;

  return {
    isActiveGlowingPlate(socketId: string, word: PropertyPlateWord): boolean {
      return (
        (socketId === 'v2-ice' && (layer === 1 ? word === 'MELT' : word === 'SOLID')) ||
        (socketId === 'v2-time' && word === 'REVERSE') ||
        (socketId === 'v2-torch' && word === 'MAGNETIC')
      );
    },

    getNextHint(query: HintQueryHost): HintTarget | null {
      if (completed) return null;

      if (layer === 1) {
        if (layer1Solved) return null;
        return (
          resolveSwapHint(query, 'v2-ice', 'MELT') ??
          (!backLatchOpen ? { type: 'custom', id: 'v2-back-latch' } : null)
        );
      }

      if (layer === 2) {
        if (layer2Solved) return null;
        return (
          resolveSwapHint(query, 'v2-time', 'REVERSE') ??
          (!backLatchOpen ? { type: 'custom', id: 'v2-back-latch' } : null)
        );
      }

      // Layer 3
      if (!outerRingHeated) {
        return (
          resolveSwapHint(query, 'v2-torch', 'MAGNETIC') ??
          (!backLatchOpen ? { type: 'custom', id: 'v2-back-latch' } : null)
        );
      }
      if (!pinSnapped) {
        return (
          resolveSwapHint(query, 'v2-ice', 'SOLID') ??
          (!backLatchOpen ? { type: 'custom', id: 'v2-back-latch' } : null)
        );
      }
      return null;
    },

    onRulesChanged(): void {
      const iceProp = host.getSocketWord('v2-ice');
      const torchProp = host.getSocketWord('v2-torch');
      const timeProp = host.getSocketWord('v2-time');

      // Layer 1: [ICE]+[MELT] while torch is active
      if (!layer1Solved && iceProp === 'MELT') {
        layer1Solved = true;
        audio.playIceMeltHiss();
        host.spawnBurst(new THREE.Vector3(-0.22, 0.56, CUBE_HALF + 0.3), 'frost');
        host.spawnBurst(new THREE.Vector3(0.75, 0.68, CUBE_HALF + 0.3), 'ember');
      }

      // Layer 2: [TIME]+[REVERSE]
      if (layer === 2 && !layer2Solved && timeProp === 'REVERSE') {
        layer2Solved = true;
        audio.playTimeRewind();
        host.spawnBurst(new THREE.Vector3(CUBE_HALF + 0.25, 0.56, 0), 'ember');
      }

      // Layer 3: [TORCH]+[MAGNETIC] heats outer ring, then [ICE]+[SOLID] freezes & snaps inner pin
      if (layer >= 3 && !completed) {
        if (!outerRingHeated && torchProp === 'MAGNETIC') {
          outerRingHeated = true;
          audio.playGearWhir();
          host.spawnBurst(new THREE.Vector3(0, 2.25, 0), 'ember');
        }
        if (outerRingHeated && !pinSnapped && iceProp === 'SOLID') {
          pinSnapped = true;
          host.setScreenShake(0.32);
          audio.playFreezeSnap();
          host.spawnBurst(new THREE.Vector3(0, 2.0, 0), 'frost');
        }
      }
    },

    update(dt: number, elapsed: number): void {
      // Torch flame organic flicker
      const flick = Math.sin(elapsed * 9.5) * 0.14 + Math.cos(elapsed * 16.2) * 0.08;
      torchFlame.scale.set(1 + flick * 0.2, 1 + flick * 0.35, 1 + flick * 0.2);
      torchLight.intensity = 3.7 + flick * 1.4;

      // Back sliding latch animation
      backLatchT = THREE.MathUtils.damp(backLatchT, backLatchOpen ? 1 : 0, 7.5, dt);
      backLatchGroup.position.x = backLatchT * 1.82;

      // Layer 1: Ice melt + pendulum release swing
      if (layer1Solved) {
        iceMeltT = Math.min(1, iceMeltT + dt * 1.35);
        const inv = 1 - iceMeltT;
        iceBlockMesh.visible = inv > 0.04;
        iceBlockMesh.scale.set(1 + iceMeltT * 0.08, Math.max(0.03, inv), 1);
        iceBlockMesh.position.y = 0.56 - iceMeltT * 0.46;

        if (iceMeltT > 0.55) {
          pendulumSwingT += dt * 3.2;
          pendulumPivot.rotation.z = Math.sin(pendulumSwingT) * 0.58;
          clockGear.rotation.z = Math.sin(pendulumSwingT) * 0.7;

          if (layer === 1 && pendulumSwingT > 1.55) {
            layer = 2;
            host.setSocketUnlocked('v2-gear', true);
            host.setSocketUnlocked('v2-time', true);
            host.setLayer(2);
            audio.playCompartmentOpen();
            host.focusCamera(new THREE.Vector3(5.1, 1.4, 2.3), new THREE.Vector3(0, 0.1, 0));
          }
        }
      }

      // Layer 2: Right doors open + Reverse-Time wooden gear reconstruction
      rightDoorOpenT = THREE.MathUtils.damp(rightDoorOpenT, layer >= 2 ? 1 : 0, 4.5, dt);
      rightDoorL.position.x = -0.68 - rightDoorOpenT * 1.38;
      rightDoorR.position.x = 0.68 + rightDoorOpenT * 1.38;
      rightDoorL.visible = rightDoorOpenT < 0.96;
      rightDoorR.visible = rightDoorOpenT < 0.96;

      if (layer2Solved) {
        layer2RewindT = Math.min(1, layer2RewindT + dt * 0.85);
        const ease = layer2RewindT * layer2RewindT * (3 - 2 * layer2RewindT);
        for (const sh of woodShards) {
          sh.mesh.position.lerpVectors(sh.brokenPos, sh.intactPos, ease);
          sh.mesh.position.z += Math.sin(ease * Math.PI) * 0.25;
          sh.mesh.rotation.x = THREE.MathUtils.lerp(sh.brokenRot.x, 0, ease);
          sh.mesh.rotation.y = THREE.MathUtils.lerp(sh.brokenRot.y, 0, ease);
          sh.mesh.rotation.z = THREE.MathUtils.lerp(sh.brokenRot.z, sh.intactRotZ, ease);
        }
        (chronoRing.material as THREE.MeshBasicMaterial).opacity =
          Math.sin(layer2RewindT * Math.PI) * 0.85;
        chronoRing.rotation.z = -elapsed * 4.5;

        if (layer2RewindT >= 1) {
          woodGearCenter.rotation.z += dt * 2.2;
          rCompanionGear.rotation.z -= dt * 2.6;
          sundialHand.rotation.z -= dt * 1.6;
          if (layer === 2) {
            layer = 3;
            coreAssembly.visible = true;
            host.setSocketUnlocked('v2-core-mag', true);
            host.setLayer(3);
            audio.playCompartmentOpen();
            host.focusCamera(new THREE.Vector3(3.4, 4.9, 4.7), new THREE.Vector3(0, 1.45, 0));
          }
        }
      }

      // Layer 3: Top Split & Thermal Core
      if (layer >= 3) {
        topSplitT = THREE.MathUtils.damp(topSplitT, 1, 3.8, dt);
        for (const p of topPetals) {
          p.group.position.x = p.dx * (0.74 + topSplitT * 0.82);
          p.group.position.z = p.dz * (0.74 + topSplitT * 0.82);
          p.group.rotation.z = -p.dx * topSplitT * 0.35;
          p.group.rotation.x = p.dz * topSplitT * 0.35;
        }
        coreRiseT = THREE.MathUtils.damp(coreRiseT, 1, 3.4, dt);
        coreAssembly.position.y = -1.25 + coreRiseT * 1.55;

        // Magnetic flame orbiting Outer Heat Ring
        if (outerRingHeated) {
          heatProgress = Math.min(1, heatProgress + dt * 0.9);
          magFlameOrb.visible = true;
          const orbAng = elapsed * 5.2;
          magFlameOrb.position.set(Math.cos(orbAng) * 0.72, 2.08, Math.sin(orbAng) * 0.72);
          _colorTmp.setHex(0xff6b21);
          outerHeatMat.emissive.lerp(_colorTmp, Math.min(1, dt * 4));
          outerHeatMat.emissiveIntensity = THREE.MathUtils.damp(
            outerHeatMat.emissiveIntensity,
            1.4,
            4,
            dt,
          );
          outerHeatRing.scale.setScalar(1 + heatProgress * 0.22);
          outerHeatRing.rotation.z += dt * 1.5;

          // If player already set ICE+SOLID before heating ring, trigger pin snap now!
          if (heatProgress > 0.7 && !pinSnapped && host.getSocketWord('v2-ice') === 'SOLID') {
            pinSnapped = true;
            host.setScreenShake(0.32);
            audio.playFreezeSnap();
            host.spawnBurst(new THREE.Vector3(0, 2.0, 0), 'frost');
          }
        }

        // Inner Lock Pin freezing & snapping apart -> Sphere drops into Chrono Core
        if (pinSnapped) {
          pinSnapT = Math.min(1, pinSnapT + dt * 2.2);
          _colorTmp.setHex(0x88e8ff);
          pinMat.color.lerp(_colorTmp, Math.min(1, dt * 8));
          pinHalfL.position.x = -0.31 - pinSnapT * 0.85;
          pinHalfR.position.x = 0.31 + pinSnapT * 0.85;
          pinHalfL.rotation.y = pinSnapT * 0.8;
          pinHalfR.rotation.y = -pinSnapT * 0.8;
          pinHalfL.visible = pinSnapT < 0.92;
          pinHalfR.visible = pinSnapT < 0.92;

          if (pinSnapT > 0.35 && !completed) {
            if (sphereDropT === 0) audio.playVaultComplete();
            sphereDropT = Math.min(1, sphereDropT + dt * 1.15);
            const de = sphereDropT * sphereDropT;
            coreSphere.position.y = 2.08 - de * 1.12;
            if (sphereDropT >= 1) {
              completed = true;
              host.spawnBurst(new THREE.Vector3(0, 1.6, 0), 'victory');
              host.focusCamera(new THREE.Vector3(5.6, 4.7, 5.9), new THREE.Vector3(0, 1.0, 0));
              host.markCompleted();
            }
          }
        }
      }

      if (completed) {
        unfoldT = THREE.MathUtils.damp(unfoldT, 1, 2.6, dt);
        const angle = unfoldT * 1.1;
        frontHinge.rotation.x = angle;
        backHinge.rotation.x = -angle;
        rightHinge.rotation.z = -angle;
        leftHinge.rotation.z = angle;
        coreSphere.position.y = 1.02 + Math.sin(elapsed * 3.2) * 0.08;
      }

      const ri = completed
        ? 2.2 + Math.sin(elapsed * 4.5) * 0.4
        : 0.65 + (layer - 1) * 0.45 + Math.sin(elapsed * 3.1) * 0.16;
      for (const m of runeStripMats) m.emissiveIntensity = ri;
    },
  };
}
