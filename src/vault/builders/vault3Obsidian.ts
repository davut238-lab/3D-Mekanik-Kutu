import * as THREE from 'three';
import {
  CUBE_HALF,
  HintQueryHost,
  HintTarget,
  resolveSwapHint,
  VaultBuildHost,
  VaultChapterController,
} from './shared';
import { PropertyPlateWord, VaultLayer } from '../types';

export function buildVault3Obsidian(host: VaultBuildHost): VaultChapterController {
  const { root, textures, audio } = host;

  const obsidianMat = new THREE.MeshStandardMaterial({
    map: textures.obsidianColor,
    bumpMap: textures.obsidianBump,
    bumpScale: 0.032,
    roughness: 0.34,
    metalness: 0.25,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd8dce8,
    roughness: 0.08,
    metalness: 0.96,
  });

  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1a1524,
    roughness: 0.42,
    metalness: 0.78,
  });

  const laserCoreMat = new THREE.MeshBasicMaterial({
    color: 0xf4ccff,
  });

  const laserGlowMat = new THREE.MeshBasicMaterial({
    color: 0xc24dff,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });

  let layer: VaultLayer = 1;
  let completed = false;
  let unfoldT = 0;

  // Inner floor + 4 glowing neon-violet vertical rune strips
  const floorPlate = new THREE.Mesh(
    new THREE.BoxGeometry(CUBE_HALF * 1.96, 0.16, CUBE_HALF * 1.96),
    darkMetalMat,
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
      darkMetalMat,
    );
    col.position.set(sx * (CUBE_HALF - 0.06), 0, sz * (CUBE_HALF - 0.06));
    col.castShadow = true;
    root.add(col);

    const runeMat = new THREE.MeshStandardMaterial({
      color: 0xd06bff,
      emissive: 0xa92bff,
      emissiveIntensity: 0.95,
      roughness: 0.18,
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
  // TOP FACE (+Y) — Layer 1: Refraction Chamber (Laser, Clickable 3D Mirror, Sensor)
  // =========================================================================
  const topPetals: Array<{ group: THREE.Group; dx: number; dz: number }> = [];
  for (const [dx, dz] of cornerSigns) {
    const pGroup = new THREE.Group();
    pGroup.position.set(dx * 0.74, CUBE_HALF - 0.06, dz * 0.74);
    const pSlab = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.16, 1.44), obsidianMat);
    const pTrim = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.05, 1.48), chromeMat);
    pTrim.position.y = -0.06;
    pGroup.add(pSlab, pTrim);
    root.add(pGroup);
    topPetals.push({ group: pGroup, dx, dz });
  }

  const refractionDeck = new THREE.Group();
  refractionDeck.position.set(0, CUBE_HALF + 0.04, 0);
  root.add(refractionDeck);

  // Laser Emitter Turret at back-left (-0.95, 0, -0.55) shooting +X toward center mirror (0, 0, -0.55)
  const emitterBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.34, 12), darkMetalMat);
  emitterBase.position.set(-1.02, 0.17, -0.42);
  const emitterLens = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 14, 12),
    new THREE.MeshBasicMaterial({ color: 0xe299ff }),
  );
  emitterLens.position.set(-0.84, 0.24, -0.42);
  refractionDeck.add(emitterBase, emitterLens);

  // Primary Laser Beam (Emitter -> Center Mirror)
  const makeBeam = (length: number): THREE.Group => {
    const g = new THREE.Group();
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, length, 10), laserCoreMat);
    core.rotation.z = Math.PI / 2;
    const glow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.065, length, 12),
      laserGlowMat.clone(),
    );
    glow.rotation.z = Math.PI / 2;
    g.add(core, glow);
    return g;
  };

  const incomingBeam = makeBeam(0.95);
  incomingBeam.position.set(-0.42, 0.24, -0.42);
  refractionDeck.add(incomingBeam);

  // Dead-end obsidian pillar at (+1.05, 0, -0.42)
  const deadEndPillar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.44, 0.34), obsidianMat);
  deadEndPillar.position.set(1.06, 0.22, -0.42);
  refractionDeck.add(deadEndPillar);

  // Crystal Prism Sensor at (0.04, 0.26, +0.62) — target when mirror rotates to deflect +Z!
  const sensorGroup = new THREE.Group();
  sensorGroup.position.set(0.04, 0.24, 0.62);
  const sensorMat = new THREE.MeshPhysicalMaterial({
    color: 0x7b54a8,
    emissive: 0x3b1266,
    emissiveIntensity: 0.45,
    roughness: 0.1,
    metalness: 0.1,
    clearcoat: 1.0,
  });
  const sensorCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), sensorMat);
  const sensorPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.18, 8), chromeMat);
  sensorPedestal.position.y = -0.18;
  sensorGroup.add(sensorCrystal, sensorPedestal);
  refractionDeck.add(sensorGroup);

  // Clickable 3D Pivoting Mirror at (0.04, 0.24, -0.42)
  const mirrorGroup = new THREE.Group();
  mirrorGroup.position.set(0.04, 0.24, -0.42);

  const mirrorHousing = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.56), darkMetalMat);
  const mirrorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.38, 0.48), chromeMat);
  const mirrorRimHl = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.52, 0.62),
    new THREE.MeshBasicMaterial({ color: 0xe396ff, transparent: true, opacity: 0 }),
  );
  const mirrorHitbox = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.65, 0.65),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  mirrorGroup.add(mirrorHousing, mirrorGlass, mirrorRimHl, mirrorHitbox);
  // Starts angled flat (parallel to +X beam so laser shoots past into dead-end pillar!)
  mirrorGroup.rotation.y = Math.PI / 2;
  refractionDeck.add(mirrorGroup);

  // Locking clamps holding the mirror fixed until [MIRROR]+[ROTATABLE]
  const clampL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.18), chromeMat);
  clampL.position.set(-0.22, 0.08, -0.42);
  const clampR = clampL.clone();
  clampR.position.x = 0.3;
  refractionDeck.add(clampL, clampR);

  // Reflected beam: initially points +X to dead-end pillar, pivots +Z into Crystal Sensor when aligned!
  const reflectedBeamPivot = new THREE.Group();
  reflectedBeamPivot.position.set(0.04, 0.24, -0.42);
  const reflectedBeam = makeBeam(1.04);
  reflectedBeam.position.set(0.52, 0, 0);
  reflectedBeamPivot.add(reflectedBeam);
  refractionDeck.add(reflectedBeamPivot);

  let mirrorAligned = false;
  let mirrorRotT = 0;

  host.registerCustomInteractable({
    id: 'v3-top-mirror',
    hitbox: mirrorHitbox,
    highlightMesh: mirrorRimHl,
    skipFrontNormalCheck: true,
    isEnabled: () =>
      layer === 1 && !mirrorAligned && host.getSocketWord('v3-mirror') === 'ROTATABLE',
    onClick: () => {
      if (host.getSocketWord('v3-mirror') !== 'ROTATABLE' || mirrorAligned) return;
      mirrorAligned = true;
      audio.playMirrorClick();
      audio.playLaserHum();
      host.spawnBurst(new THREE.Vector3(0.04, CUBE_HALF + 0.3, 0.62), 'violet');
    },
  });

  // Top-Front Bevel Plate Pair: [MIRROR] + [FIXED]
  const topMirrorBar = new THREE.Group();
  topMirrorBar.position.set(0, CUBE_HALF + 0.1, 1.38);
  topMirrorBar.rotation.x = -0.58;
  topMirrorBar.add(new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.54, 0.08), darkMetalMat));
  host.addSubjectPlate(topMirrorBar, 'MIRROR', -0.56, 0, 0.06);
  host.addPlus(topMirrorBar, 0, 0, 0.06, chromeMat);
  host.addSocket(
    topMirrorBar,
    { socketId: 'v3-mirror', subject: 'MIRROR', word: 'FIXED', unlocked: true },
    0.56,
    0,
    0.06,
    chromeMat,
  );
  root.add(topMirrorBar);

  // =========================================================================
  // RIGHT FACE (+X) — Layer 1 Spare: [ROTATABLE]
  // =========================================================================
  const rightHinge = new THREE.Group();
  rightHinge.position.set(CUBE_HALF, -CUBE_HALF, 0);
  root.add(rightHinge);
  const rightFace = new THREE.Group();
  rightFace.position.set(0, CUBE_HALF, 0);
  rightFace.rotation.y = Math.PI / 2;
  rightHinge.add(rightFace);
  host.addCarvedWallSlab(rightFace, obsidianMat, chromeMat);

  // Geometric prism inlay ornament
  const rPrism = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.45, 0),
    new THREE.MeshStandardMaterial({
      color: 0x3b2459,
      emissive: 0x5c18a8,
      emissiveIntensity: 0.55,
      roughness: 0.16,
      metalness: 0.5,
    }),
  );
  rPrism.position.set(0, 0.52, 0.16);
  rightFace.add(rPrism);

  host.addSocket(
    rightFace,
    { socketId: 'v3-right-rot', word: 'ROTATABLE', unlocked: true },
    0,
    -0.56,
    0.09,
    chromeMat,
  );

  // =========================================================================
  // FRONT FACE (+Z) — Layer 2: Deep Chasm + Horizontal Solid-Light Bridge
  // =========================================================================
  const frontHinge = new THREE.Group();
  frontHinge.position.set(0, -CUBE_HALF, CUBE_HALF);
  root.add(frontHinge);
  const frontFace = new THREE.Group();
  frontFace.position.set(0, CUBE_HALF, 0);
  frontHinge.add(frontFace);

  const fTop = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.72, 0.16), obsidianMat);
  fTop.position.set(0, 1.14, 0);
  const fBot = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.88, 0.16), obsidianMat);
  fBot.position.set(0, -1.06, 0);
  const fL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.96, 0.16), obsidianMat);
  fL.position.set(-1.35, 0, 0);
  const fR = fL.clone();
  fR.position.x = 1.35;
  frontFace.add(fTop, fBot, fL, fR);

  // Upper Front Rim Rule: [BEAM] + [ENERGY] (accessible in Layer 1, 2, & 3!)
  host.addSubjectPlate(frontFace, 'BEAM', -0.62, 1.08, 0.1);
  host.addPlus(frontFace, 0, 1.08, 0.1, chromeMat);
  host.addSocket(
    frontFace,
    { socketId: 'v3-beam', subject: 'BEAM', word: 'ENERGY', unlocked: true },
    0.62,
    1.08,
    0.1,
    chromeMat,
  );

  // Lower Front Rim Rule: [SPHERE] + [HEAVY] (unlocked when Layer 2 opens)
  host.addSubjectPlate(frontFace, 'SPHERE', -0.62, -1.04, 0.1);
  host.addPlus(frontFace, 0, -1.04, 0.1, chromeMat);
  host.addSocket(
    frontFace,
    { socketId: 'v3-sphere', subject: 'SPHERE', word: 'HEAVY', unlocked: false },
    0.62,
    -1.04,
    0.1,
    chromeMat,
  );

  // Deep Chasm Backing & Ledges inside Front Chamber
  const chasmBack = new THREE.Mesh(
    new THREE.BoxGeometry(2.48, 1.5, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x09070f, roughness: 0.9 }),
  );
  chasmBack.position.set(0, 0.08, -0.45);
  frontFace.add(chasmBack);

  const fLedgeL = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.38), darkMetalMat);
  fLedgeL.position.set(-0.92, -0.18, -0.15);
  const fLedgeR = fLedgeL.clone();
  fLedgeR.position.x = 0.92;
  frontFace.add(fLedgeL, fLedgeR);

  // Horizontal Laser Beam / Solid Hard-Light Bridge spanning chasm
  const lightBridgeMat = new THREE.MeshPhysicalMaterial({
    color: 0xd978ff,
    emissive: 0xb62bff,
    emissiveIntensity: 1.4,
    roughness: 0.12,
    metalness: 0.15,
    transparent: true,
    opacity: 0.45,
    clearcoat: 1.0,
  });
  const lightBridgeMesh = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.05, 0.06), lightBridgeMat);
  lightBridgeMesh.position.set(0, -0.15, -0.15);
  frontFace.add(lightBridgeMesh);

  // Brass Sphere on Left Chasm Ledge
  const layer2Sphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 24, 20),
    new THREE.MeshPhysicalMaterial({
      color: 0xebc254,
      roughness: 0.18,
      metalness: 0.92,
      clearcoat: 0.35,
    }),
  );
  layer2Sphere.position.set(-0.92, 0.07, -0.15);
  frontFace.add(layer2Sphere);

  // Front Shutter Doors concealing chasm during Layer 1
  const frontDoorL = new THREE.Mesh(new THREE.BoxGeometry(1.36, 1.48, 0.12), obsidianMat);
  frontDoorL.position.set(-0.68, 0.06, 0.15);
  const frontDoorR = new THREE.Mesh(new THREE.BoxGeometry(1.36, 1.48, 0.12), obsidianMat);
  frontDoorR.position.set(0.68, 0.06, 0.15);
  frontFace.add(frontDoorL, frontDoorR);

  // =========================================================================
  // LEFT FACE (-X) — Interactive Sliding Obsidian Compartment ([SOLID] & [LIGHT])
  // =========================================================================
  const leftHinge = new THREE.Group();
  leftHinge.position.set(-CUBE_HALF, -CUBE_HALF, 0);
  root.add(leftHinge);
  const leftFace = new THREE.Group();
  leftFace.position.set(0, CUBE_HALF, 0);
  leftFace.rotation.y = -Math.PI / 2;
  leftHinge.add(leftFace);
  host.addCarvedWallSlab(leftFace, obsidianMat, chromeMat);

  const leftBay = new THREE.Mesh(
    new THREE.BoxGeometry(1.88, 1.56, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x0d0914, roughness: 0.85 }),
  );
  leftBay.position.set(0, 0.02, 0.06);
  leftFace.add(leftBay);

  host.addSocket(
    leftFace,
    { socketId: 'v3-left-solid', word: 'SOLID', unlocked: false },
    0,
    0.42,
    0.1,
    chromeMat,
  );
  host.addSocket(
    leftFace,
    { socketId: 'v3-left-light', word: 'LIGHT', unlocked: false },
    0,
    -0.38,
    0.1,
    chromeMat,
  );

  let leftPanelOpen = false;
  let leftPanelT = 0;
  const leftPanelGroup = new THREE.Group();
  leftPanelGroup.position.set(0, 0.02, 0.2);
  const lSlideDoor = new THREE.Mesh(new THREE.BoxGeometry(1.94, 1.66, 0.1), obsidianMat);
  const lSlideRim = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.72, 0.06), chromeMat);
  lSlideRim.position.z = -0.02;
  const lHandle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.66, 0.14), chromeMat);
  lHandle.position.set(-0.68, 0, 0.08);
  const lPanelHl = new THREE.Mesh(
    new THREE.BoxGeometry(2.06, 1.78, 0.05),
    new THREE.MeshBasicMaterial({ color: 0xd980ff, transparent: true, opacity: 0 }),
  );
  lPanelHl.position.z = 0.01;
  const lPanelHit = new THREE.Mesh(
    new THREE.BoxGeometry(2.06, 1.78, 0.3),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  leftPanelGroup.add(lSlideDoor, lSlideRim, lHandle, lPanelHl, lPanelHit);
  leftFace.add(leftPanelGroup);

  host.registerCustomInteractable({
    id: 'v3-left-panel',
    hitbox: lPanelHit,
    highlightMesh: lPanelHl,
    shimmerMount: {
      parent: leftPanelGroup,
      width: 1.92,
      height: 1.62,
      zOffset: 0.06,
    },
    isSecretLatch: true,
    isClosedLatch: () => !leftPanelOpen,
    isEnabled: () => !completed,
    onClick: () => {
      leftPanelOpen = !leftPanelOpen;
      audio.playWoodSlide();
      host.setSocketUnlocked('v3-left-solid', leftPanelOpen);
      host.setSocketUnlocked('v3-left-light', leftPanelOpen);
    },
  });

  // =========================================================================
  // BACK FACE (-Z) — Obsidian Prism Wall + Spare [TRANSPARENT] (Layer 3)
  // =========================================================================
  const backHinge = new THREE.Group();
  backHinge.position.set(0, -CUBE_HALF, -CUBE_HALF);
  root.add(backHinge);
  const backFace = new THREE.Group();
  backFace.position.set(0, CUBE_HALF, 0);
  backFace.rotation.y = Math.PI;
  backHinge.add(backFace);
  host.addCarvedWallSlab(backFace, obsidianMat, chromeMat);

  const bRuneDiamond = new THREE.Mesh(
    new THREE.TorusGeometry(0.58, 0.035, 8, 4),
    new THREE.MeshStandardMaterial({
      color: 0xd47dff,
      emissive: 0x9b2bff,
      emissiveIntensity: 0.9,
    }),
  );
  bRuneDiamond.position.set(0, 0.5, 0.12);
  backFace.add(bRuneDiamond);

  host.addSocket(
    backFace,
    { socketId: 'v3-back-trans', word: 'TRANSPARENT', unlocked: true },
    0,
    -0.55,
    0.09,
    chromeMat,
  );

  // =========================================================================
  // LAYER 3: RISING PRISM CORE (Obsidian Shield + Dual Lasers + Photon Lift)
  // =========================================================================
  const coreAssembly = new THREE.Group();
  coreAssembly.position.set(0, -1.35, 0);
  coreAssembly.visible = false;
  root.add(coreAssembly);

  for (const [sx, sz] of cornerSigns) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.3, 10), chromeMat);
    strut.position.set(sx * 0.78, 1.55, sz * 0.78);
    coreAssembly.add(strut);
  }

  // Floating Prism Core Lock Crystal at Apex (y = 2.66)
  const prismCoreMesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.38, 0),
    new THREE.MeshPhysicalMaterial({
      color: 0xdf9cff,
      emissive: 0xb833ff,
      emissiveIntensity: 1.4,
      roughness: 0.08,
      metalness: 0.1,
      clearcoat: 1.0,
    }),
  );
  prismCoreMesh.position.y = 2.66;
  coreAssembly.add(prismCoreMesh);

  const prismRing1 = new THREE.Mesh(
    new THREE.TorusGeometry(0.58, 0.02, 10, 36),
    new THREE.MeshBasicMaterial({ color: 0xe199ff }),
  );
  prismRing1.position.y = 2.66;
  const prismRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.018, 10, 36), chromeMat);
  prismRing2.position.y = 2.66;
  coreAssembly.add(prismRing1, prismRing2);

  const coreLight = new THREE.PointLight(0xc24dff, 4.2, 7.5, 1.5);
  coreLight.position.set(0, 2.55, 0);
  coreAssembly.add(coreLight);

  // Dual Converging Horizontal Violet Lasers aimed at the Prism Core
  const dualBeamL = makeBeam(0.74);
  dualBeamL.position.set(-0.42, 2.66, 0);
  const dualBeamR = makeBeam(0.74);
  dualBeamR.position.set(0.42, 2.66, 0);
  coreAssembly.add(dualBeamL, dualBeamR);

  // Vertical Photon Lift Beam beneath the Prism Core
  const verticalBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.16, 1.65, 16),
    new THREE.MeshBasicMaterial({
      color: 0xd06bff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  verticalBeam.position.y = 1.82;
  coreAssembly.add(verticalBeam);

  // Dark Polished Obsidian Shield blocking the Prism Core until [OBSIDIAN]+[TRANSPARENT]
  const obsidianShieldMat = new THREE.MeshPhysicalMaterial({
    map: textures.obsidianColor,
    color: 0x261d36,
    roughness: 0.15,
    metalness: 0.45,
    transparent: true,
    opacity: 0.96,
    clearcoat: 1.0,
    depthWrite: true,
  });
  const obsidianShield = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.56, 0.84, 8),
    obsidianShieldMat,
  );
  obsidianShield.position.y = 2.38;
  coreAssembly.add(obsidianShield);

  // Waiting Brass Sphere inside the vertical photon lift shaft
  const coreSphereGroup = new THREE.Group();
  coreSphereGroup.position.set(0, 1.08, 0);
  const coreSphereMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.27, 32, 24),
    new THREE.MeshPhysicalMaterial({
      color: 0xebc254,
      roughness: 0.18,
      metalness: 0.92,
      clearcoat: 0.35,
    }),
  );
  const photonHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.38, 0.02, 10, 32),
    new THREE.MeshBasicMaterial({ color: 0xeb9cff, transparent: true, opacity: 0 }),
  );
  photonHalo.rotation.x = Math.PI / 2;
  coreSphereGroup.add(coreSphereMesh, photonHalo);
  coreAssembly.add(coreSphereGroup);

  // Layer 3 Core Rule Bar: [OBSIDIAN] + [SOLID]
  const coreRuleBar = new THREE.Group();
  coreRuleBar.position.set(0, 1.48, 0.94);
  coreRuleBar.rotation.x = -0.35;
  coreRuleBar.add(new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.6, 0.08), darkMetalMat));
  host.addSubjectPlate(coreRuleBar, 'OBSIDIAN', -0.56, 0, 0.06);
  host.addPlus(coreRuleBar, 0, 0, 0.06, chromeMat);
  host.addSocket(
    coreRuleBar,
    { socketId: 'v3-obsidian', subject: 'OBSIDIAN', word: 'SOLID', unlocked: false },
    0.56,
    0,
    0.06,
    chromeMat,
  );
  coreAssembly.add(coreRuleBar);

  // Runtime states
  let clampOpenT = 0;
  let frontDoorOpenT = 0;
  let bridgeSolidT = 0;
  let layer2CrossT = 0;
  let layer2Solved = false;
  let topSplitT = 0;
  let coreRiseT = 0;
  let shieldTransparentT = 0;
  let sphereLiftT = 0;

  return {
    isActiveGlowingPlate(socketId: string, word: PropertyPlateWord): boolean {
      return (
        (socketId === 'v3-mirror' && word === 'ROTATABLE') ||
        (socketId === 'v3-beam' && word === 'SOLID') ||
        (socketId === 'v3-obsidian' && word === 'TRANSPARENT') ||
        (socketId === 'v3-sphere' && word === 'LIGHT')
      );
    },

    getNextHint(query: HintQueryHost): HintTarget | null {
      if (completed) return null;

      if (layer === 1) {
        if (mirrorAligned) return null;
        if (query.getSocketWord('v3-mirror') !== 'ROTATABLE') {
          return (
            resolveSwapHint(query, 'v3-mirror', 'ROTATABLE') ??
            (!leftPanelOpen ? { type: 'custom', id: 'v3-left-panel' } : null)
          );
        }
        return {
          type: 'custom',
          id: 'v3-top-mirror',
          cameraPos: new THREE.Vector3(2.9, 4.9, 3.8),
          cameraTarget: new THREE.Vector3(0, 1.55, 0),
        };
      }

      if (layer === 2) {
        if (layer2Solved) return null;
        return (
          resolveSwapHint(query, 'v3-beam', 'SOLID') ??
          (!leftPanelOpen ? { type: 'custom', id: 'v3-left-panel' } : null)
        );
      }

      // Layer 3
      if (query.getSocketWord('v3-obsidian') !== 'TRANSPARENT') {
        return (
          resolveSwapHint(query, 'v3-obsidian', 'TRANSPARENT') ??
          (!leftPanelOpen ? { type: 'custom', id: 'v3-left-panel' } : null)
        );
      }
      if (query.getSocketWord('v3-sphere') !== 'LIGHT') {
        return (
          resolveSwapHint(query, 'v3-sphere', 'LIGHT') ??
          (!leftPanelOpen ? { type: 'custom', id: 'v3-left-panel' } : null)
        );
      }
      return null;
    },

    onRulesChanged(): void {
      const mirrorProp = host.getSocketWord('v3-mirror');
      const beamProp = host.getSocketWord('v3-beam');
      const obsProp = host.getSocketWord('v3-obsidian');
      const sphereProp = host.getSocketWord('v3-sphere');

      if (layer === 1 && mirrorProp === 'ROTATABLE') {
        audio.playMirrorClick();
      }
      if (layer === 2 && !layer2Solved && beamProp === 'SOLID') {
        audio.playLaserHum();
        host.spawnBurst(new THREE.Vector3(0, -0.05, CUBE_HALF + 0.2), 'violet');
      }
      if (layer >= 3 && !completed) {
        if (obsProp === 'TRANSPARENT') {
          audio.playLaserHum();
          host.spawnBurst(new THREE.Vector3(0, 2.38, 0), 'violet');
        }
        if (obsProp === 'TRANSPARENT' && sphereProp === 'LIGHT' && sphereLiftT === 0) {
          audio.playVaultComplete();
        }
      }
    },

    update(dt: number, elapsed: number): void {
      rPrism.rotation.y = elapsed * 0.7;
      bRuneDiamond.rotation.z = elapsed * 0.4;

      // Left sliding obsidian compartment
      leftPanelT = THREE.MathUtils.damp(leftPanelT, leftPanelOpen ? 1 : 0, 7.5, dt);
      leftPanelGroup.position.x = leftPanelT * 1.92;

      // Layer 1: Mirror clamps retract when ROTATABLE + Mirror rotates into Sensor
      const mirrorRotatable = host.getSocketWord('v3-mirror') === 'ROTATABLE';
      clampOpenT = THREE.MathUtils.damp(clampOpenT, mirrorRotatable ? 1 : 0, 7, dt);
      clampL.position.x = -0.22 - clampOpenT * 0.24;
      clampR.position.x = 0.3 + clampOpenT * 0.24;

      if (mirrorAligned) {
        mirrorRotT = Math.min(1, mirrorRotT + dt * 2.4);
        const ease = mirrorRotT * mirrorRotT * (3 - 2 * mirrorRotT);
        // Mirror rotates from flat (PI/2) to 45 deg (PI/4) so beam reflects +X -> +Z!
        mirrorGroup.rotation.y = THREE.MathUtils.lerp(Math.PI / 2, -Math.PI / 4, ease);
        reflectedBeamPivot.rotation.y = THREE.MathUtils.lerp(0, -Math.PI / 2, ease);

        sensorMat.emissiveIntensity = 0.45 + ease * 2.2;
        sensorCrystal.rotation.y += dt * (0.8 + ease * 3.5);

        if (mirrorRotT >= 1 && layer === 1) {
          layer = 2;
          host.setSocketUnlocked('v3-sphere', true);
          host.setLayer(2);
          audio.playCompartmentOpen();
          host.focusCamera(new THREE.Vector3(0.4, 1.35, 5.4), new THREE.Vector3(0, -0.05, 0));
        }
      } else {
        sensorCrystal.rotation.y += dt * 0.6;
      }

      // Layer 2: Front shutters open + Horizontal Laser turns into Solid Light Bridge
      frontDoorOpenT = THREE.MathUtils.damp(frontDoorOpenT, layer >= 2 ? 1 : 0, 4.5, dt);
      frontDoorL.position.x = -0.68 - frontDoorOpenT * 1.38;
      frontDoorR.position.x = 0.68 + frontDoorOpenT * 1.38;
      frontDoorL.visible = frontDoorOpenT < 0.96;
      frontDoorR.visible = frontDoorOpenT < 0.96;

      const beamSolid = layer >= 2 && host.getSocketWord('v3-beam') === 'SOLID';
      bridgeSolidT = THREE.MathUtils.damp(bridgeSolidT, beamSolid ? 1 : 0, 5.5, dt);
      lightBridgeMesh.scale.set(1, 1 + bridgeSolidT * 1.2, 1 + bridgeSolidT * 4.5);
      lightBridgeMat.opacity = 0.42 + bridgeSolidT * 0.54;
      lightBridgeMat.emissiveIntensity = 1.2 + bridgeSolidT * 0.8 + Math.sin(elapsed * 8) * 0.15;

      if (layer === 2 && !layer2Solved && beamSolid && bridgeSolidT > 0.65) {
        layer2CrossT = Math.min(1, layer2CrossT + dt * 0.65);
        const ease = layer2CrossT * layer2CrossT * (3 - 2 * layer2CrossT);
        layer2Sphere.position.x = -0.92 + ease * 1.84;
        layer2Sphere.rotation.z = -ease * 6.5;

        if (layer2CrossT >= 1) {
          layer2Solved = true;
          layer2Sphere.visible = false;
          refractionDeck.visible = false;
          topMirrorBar.visible = false;
          host.setSocketUnlocked('v3-mirror', false);
          layer = 3;
          coreAssembly.visible = true;
          host.setSocketUnlocked('v3-obsidian', true);
          host.setLayer(3);
          audio.playCompartmentOpen();
          host.focusCamera(new THREE.Vector3(3.6, 5.0, 4.7), new THREE.Vector3(0, 1.5, 0));
        }
      }

      // Layer 3: Top Split & Rising Prism Core
      if (layer >= 3) {
        topSplitT = THREE.MathUtils.damp(topSplitT, 1, 3.8, dt);
        for (const p of topPetals) {
          p.group.position.x = p.dx * (0.74 + topSplitT * 0.82);
          p.group.position.z = p.dz * (0.74 + topSplitT * 0.82);
          p.group.rotation.z = -p.dx * topSplitT * 0.35;
          p.group.rotation.x = p.dz * topSplitT * 0.35;
        }
        coreRiseT = THREE.MathUtils.damp(coreRiseT, 1, 3.4, dt);
        coreAssembly.position.y = -1.35 + coreRiseT * 1.6;

        prismCoreMesh.rotation.y = elapsed * (completed ? 2.6 : 1.1);
        prismRing1.rotation.x = elapsed * 1.4;
        prismRing1.rotation.y = elapsed * 0.9;
        prismRing2.rotation.y = -elapsed * 1.1;

        const obsTransparent = host.getSocketWord('v3-obsidian') === 'TRANSPARENT';
        shieldTransparentT = THREE.MathUtils.damp(
          shieldTransparentT,
          obsTransparent ? 1 : 0,
          5.2,
          dt,
        );
        obsidianShieldMat.opacity = 0.96 - shieldTransparentT * 0.82;
        obsidianShieldMat.depthWrite = shieldTransparentT < 0.4;
        dualBeamL.scale.x = 0.45 + shieldTransparentT * 0.6;
        dualBeamR.scale.x = 0.45 + shieldTransparentT * 0.6;

        const sphereLight = host.getSocketWord('v3-sphere') === 'LIGHT';
        (verticalBeam.material as THREE.MeshBasicMaterial).opacity =
          obsTransparent ? 0.25 + (sphereLight ? 0.35 : 0) + Math.sin(elapsed * 10) * 0.06 : 0;
        (photonHalo.material as THREE.MeshBasicMaterial).opacity = THREE.MathUtils.damp(
          (photonHalo.material as THREE.MeshBasicMaterial).opacity,
          sphereLight ? 0.85 : 0,
          8,
          dt,
        );
        photonHalo.rotation.z = elapsed * 3.8;

        if (obsTransparent && sphereLight && !completed) {
          sphereLiftT = Math.min(1, sphereLiftT + dt * 0.78);
          const ease = sphereLiftT * sphereLiftT * (3 - 2 * sphereLiftT);
          coreSphereGroup.position.y = 1.08 + ease * 1.58;
          coreSphereMesh.rotation.y += dt * 5;
          if (sphereLiftT >= 1) {
            completed = true;
            host.spawnBurst(new THREE.Vector3(0, 2.95, 0), 'victory');
            host.focusCamera(new THREE.Vector3(5.6, 4.8, 5.9), new THREE.Vector3(0, 1.05, 0));
            host.markCompleted();
          }
        }
      }

      if (completed) {
        unfoldT = THREE.MathUtils.damp(unfoldT, 1, 2.6, dt);
        const angle = unfoldT * 1.12;
        frontHinge.rotation.x = angle;
        backHinge.rotation.x = -angle;
        rightHinge.rotation.z = -angle;
        leftHinge.rotation.z = angle;
        coreSphereGroup.position.y = 2.66 + Math.sin(elapsed * 3.4) * 0.06;
      }

      const ri = completed
        ? 2.4 + Math.sin(elapsed * 5) * 0.4
        : 0.75 + (layer - 1) * 0.45 + Math.sin(elapsed * 3) * 0.18;
      for (const m of runeStripMats) m.emissiveIntensity = ri;
    },
  };
}
