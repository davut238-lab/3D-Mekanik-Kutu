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

export function buildVault1Brass(host: VaultBuildHost): VaultChapterController {
  const { root, textures, audio } = host;

  const mahoganyMat = new THREE.MeshStandardMaterial({
    map: textures.mahoganyColor,
    bumpMap: textures.mahoganyBump,
    bumpScale: 0.028,
    roughness: 0.56,
    metalness: 0.06,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    map: textures.brassColor,
    bumpMap: textures.brassBump,
    bumpScale: 0.018,
    roughness: 0.24,
    metalness: 0.92,
  });

  const darkBrassMat = new THREE.MeshStandardMaterial({
    color: 0x3b2c1a,
    roughness: 0.42,
    metalness: 0.82,
  });

  const innerChassisMat = new THREE.MeshStandardMaterial({
    color: 0x161412,
    roughness: 0.78,
    metalness: 0.35,
  });

  let layer: VaultLayer = 1;
  let completed = false;
  let unfoldT = 0;

  // Inner floor & corner columns with cyan runes
  const floorPlate = new THREE.Mesh(
    new THREE.BoxGeometry(CUBE_HALF * 1.96, 0.16, CUBE_HALF * 1.96),
    darkBrassMat,
  );
  floorPlate.position.y = -CUBE_HALF + 0.08;
  floorPlate.receiveShadow = true;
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
      brassMat,
    );
    col.position.set(sx * (CUBE_HALF - 0.06), 0, sz * (CUBE_HALF - 0.06));
    col.castShadow = true;
    root.add(col);

    const runeMat = new THREE.MeshStandardMaterial({
      color: 0x4ce8ff,
      emissive: 0x1fc4e8,
      emissiveIntensity: 0.7,
      roughness: 0.2,
    });
    runeStripMats.push(runeMat);
    const rune = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, CUBE_HALF * 1.65, 0.055),
      runeMat,
    );
    rune.position.set(sx * (CUBE_HALF + 0.03), 0, sz * (CUBE_HALF + 0.03));
    root.add(rune);
  }

  // FRONT FACE (+Z)
  const frontHinge = new THREE.Group();
  frontHinge.position.set(0, -CUBE_HALF, CUBE_HALF);
  root.add(frontHinge);
  const frontFace = new THREE.Group();
  frontFace.position.set(0, CUBE_HALF, 0);
  frontHinge.add(frontFace);
  host.addCarvedWallSlab(frontFace, mahoganyMat, brassMat);

  host.addSubjectPlate(frontFace, 'GLASS', -0.62, 0.48, 0.09);
  host.addPlus(frontFace, 0, 0.48, 0.09, brassMat);
  host.addSocket(
    frontFace,
    { socketId: 'v1-glass', subject: 'GLASS', word: 'SOLID', unlocked: true },
    0.62,
    0.48,
    0.09,
    brassMat,
  );

  host.addSubjectPlate(frontFace, 'SPHERE', -0.62, -0.34, 0.09);
  host.addPlus(frontFace, 0, -0.34, 0.09, brassMat);
  host.addSocket(
    frontFace,
    { socketId: 'v1-sphere', subject: 'SPHERE', word: 'HEAVY', unlocked: true },
    0.62,
    -0.34,
    0.09,
    brassMat,
  );

  // RIGHT FACE (+X)
  const rightHinge = new THREE.Group();
  rightHinge.position.set(CUBE_HALF, -CUBE_HALF, 0);
  root.add(rightHinge);
  const rightFace = new THREE.Group();
  rightFace.position.set(0, CUBE_HALF, 0);
  rightFace.rotation.y = Math.PI / 2;
  rightHinge.add(rightFace);
  host.addCarvedWallSlab(rightFace, mahoganyMat, brassMat);

  const chutePipe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.19, 0.19, 1.35, 20),
    new THREE.MeshPhysicalMaterial({
      color: 0x9ce3f0,
      roughness: 0.12,
      transparent: true,
      opacity: 0.34,
      clearcoat: 1.0,
      depthWrite: false,
    }),
  );
  chutePipe.position.set(0, 0.56, 0.12);
  rightFace.add(chutePipe);
  for (const cy of [1.18, 0.56, -0.06]) {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.032, 10, 24), brassMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, cy, 0.12);
    rightFace.add(collar);
  }
  host.addSocket(
    rightFace,
    { socketId: 'v1-right-spare', word: 'LIQUID', unlocked: true },
    0,
    -0.68,
    0.09,
    brassMat,
  );

  // LEFT FACE (-X) — Gear Drawer & Shadow Bridge
  const leftHinge = new THREE.Group();
  leftHinge.position.set(-CUBE_HALF, -CUBE_HALF, 0);
  root.add(leftHinge);
  const leftFace = new THREE.Group();
  leftFace.position.set(0, CUBE_HALF, 0);
  leftFace.rotation.y = -Math.PI / 2;
  leftHinge.add(leftFace);

  const bezelTop = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.32, 0.16), mahoganyMat);
  bezelTop.position.set(0, 1.34, 0);
  const bezelBot = new THREE.Mesh(new THREE.BoxGeometry(2.96, 1.24, 0.16), mahoganyMat);
  bezelBot.position.set(0, -0.88, 0);
  const bezelL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.96, 0.16), mahoganyMat);
  bezelL.position.set(-1.35, 0, 0);
  const bezelR = bezelL.clone();
  bezelR.position.x = 1.35;
  leftFace.add(bezelTop, bezelBot, bezelL, bezelR);

  const chamberBack = new THREE.Mesh(new THREE.BoxGeometry(2.48, 1.56, 0.08), innerChassisMat);
  chamberBack.position.set(0, 0.44, -0.42);
  const chamberFloor = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.08, 0.56), darkBrassMat);
  chamberFloor.position.set(0, -0.24, -0.16);
  leftFace.add(chamberBack, chamberFloor);

  const gearMat = new THREE.MeshStandardMaterial({
    color: 0x7d452c,
    roughness: 0.88,
    metalness: 0.35,
  });
  const g1 = new THREE.Mesh(
    createGearGeometry({ teeth: 12, outerR: 0.34, innerR: 0.25, holeR: 0.08, thickness: 0.1 }),
    gearMat,
  );
  g1.position.set(-0.52, 0.62, -0.24);
  const g2 = new THREE.Mesh(
    createGearGeometry({ teeth: 9, outerR: 0.26, innerR: 0.18, holeR: 0.06, thickness: 0.1 }),
    gearMat,
  );
  g2.position.set(0.02, 0.72, -0.24);
  const g3 = new THREE.Mesh(
    createGearGeometry({ teeth: 11, outerR: 0.31, innerR: 0.22, holeR: 0.07, thickness: 0.1 }),
    gearMat,
  );
  g3.position.set(0.54, 0.62, -0.24);
  leftFace.add(g1, g2, g3);
  const gears = [
    { mesh: g1, ratio: 1.0 },
    { mesh: g2, ratio: -1.35 },
    { mesh: g3, ratio: 1.05 },
  ];

  const magnetBar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 0.18), brassMat);
  magnetBar.position.set(0, 1.12, -0.2);
  const magnetPoleL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.22, 14), brassMat);
  magnetPoleL.position.set(-0.32, 0.98, -0.2);
  const magnetPoleR = magnetPoleL.clone();
  magnetPoleR.position.x = 0.32;
  leftFace.add(magnetBar, magnetPoleL, magnetPoleR);

  const magnetArcMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.84, 0.26, 0.04),
    new THREE.MeshBasicMaterial({ color: 0x5eeeff, transparent: true, opacity: 0 }),
  );
  magnetArcMesh.position.set(0, 0.85, -0.18);
  leftFace.add(magnetArcMesh);

  const ledgeL = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.36), brassMat);
  ledgeL.position.set(-0.92, 0.02, -0.15);
  const ledgeR = ledgeL.clone();
  ledgeR.position.x = 0.92;
  leftFace.add(ledgeL, ledgeR);

  const shadowBridgeMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 0.09, 0.3),
    new THREE.MeshStandardMaterial({
      color: 0x161b26,
      emissive: 0x0c3448,
      emissiveIntensity: 0.2,
      roughness: 0.45,
      metalness: 0.35,
      transparent: true,
      opacity: 0.26,
    }),
  );
  shadowBridgeMesh.position.set(0, 0.02, -0.15);
  const shadowBridgeRim = new THREE.Mesh(
    new THREE.BoxGeometry(1.32, 0.025, 0.34),
    new THREE.MeshBasicMaterial({ color: 0x62ecff, transparent: true, opacity: 0.08 }),
  );
  shadowBridgeRim.position.set(0, 0.07, -0.15);
  leftFace.add(shadowBridgeMesh, shadowBridgeRim);

  const layer2Sphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 24, 20),
    new THREE.MeshPhysicalMaterial({
      color: 0xeac055,
      roughness: 0.18,
      metalness: 0.92,
      clearcoat: 0.35,
    }),
  );
  layer2Sphere.position.set(-0.92, 0.26, -0.15);
  layer2Sphere.visible = false;
  leftFace.add(layer2Sphere);

  host.addSubjectPlate(leftFace, 'SHADOW', -0.62, -0.56, 0.09);
  host.addPlus(leftFace, 0, -0.56, 0.09, brassMat);
  host.addSocket(
    leftFace,
    { socketId: 'v1-shadow', subject: 'SHADOW', word: 'TRANSPARENT', unlocked: false },
    0.62,
    -0.56,
    0.09,
    brassMat,
  );

  host.addSubjectPlate(leftFace, 'GEAR', -0.62, -1.1, 0.09);
  host.addPlus(leftFace, 0, -1.1, 0.09, brassMat);
  host.addSocket(
    leftFace,
    { socketId: 'v1-gear', subject: 'GEAR', word: 'RUSTED', unlocked: false },
    0.62,
    -1.1,
    0.09,
    brassMat,
  );

  const leftDoorL = new THREE.Group();
  const doorL = new THREE.Mesh(new THREE.BoxGeometry(1.36, 2.74, 0.12), mahoganyMat);
  doorL.position.set(-0.68, 0.02, 0.16);
  const doorLTrim = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.74, 0.15), brassMat);
  doorLTrim.position.set(-0.02, 0.02, 0.16);
  leftDoorL.add(doorL, doorLTrim);

  const leftDoorR = new THREE.Group();
  const doorR = new THREE.Mesh(new THREE.BoxGeometry(1.36, 2.74, 0.12), mahoganyMat);
  doorR.position.set(0.68, 0.02, 0.16);
  const doorRTrim = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.74, 0.15), brassMat);
  doorRTrim.position.set(0.02, 0.02, 0.16);
  leftDoorR.add(doorR, doorRTrim);
  leftFace.add(leftDoorL, leftDoorR);

  // BACK FACE (-Z) — Hidden Sliding Mahogany Panel
  const backHinge = new THREE.Group();
  backHinge.position.set(0, -CUBE_HALF, -CUBE_HALF);
  root.add(backHinge);
  const backFace = new THREE.Group();
  backFace.position.set(0, CUBE_HALF, 0);
  backFace.rotation.y = Math.PI;
  backHinge.add(backFace);
  host.addCarvedWallSlab(backFace, mahoganyMat, brassMat);

  const secretBack = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.56, 0.06), innerChassisMat);
  secretBack.position.set(0, 0.02, 0.06);
  backFace.add(secretBack);

  host.addSocket(
    backFace,
    { socketId: 'v1-back-1', word: 'SOLID', unlocked: false },
    0,
    0.42,
    0.1,
    brassMat,
  );
  host.addSocket(
    backFace,
    { socketId: 'v1-back-2', word: 'MAGNETIC', unlocked: false },
    0,
    -0.38,
    0.1,
    brassMat,
  );

  let backPanelOpen = false;
  let backPanelOpenT = 0;
  const backPanelGroup = new THREE.Group();
  backPanelGroup.position.set(0, 0.02, 0.19);
  const slideWood = new THREE.Mesh(new THREE.BoxGeometry(1.96, 1.66, 0.1), mahoganyMat);
  const slideBorder = new THREE.Mesh(new THREE.BoxGeometry(2.02, 1.72, 0.06), brassMat);
  slideBorder.position.z = -0.02;
  const handleBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.64, 0.14), brassMat);
  handleBar.position.set(-0.68, 0, 0.08);
  const handleRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.028, 10, 24), brassMat);
  handleRing.position.set(-0.68, 0, 0.15);

  const backPanelHighlight = new THREE.Mesh(
    new THREE.BoxGeometry(2.08, 1.78, 0.05),
    new THREE.MeshBasicMaterial({ color: 0xffd26e, transparent: true, opacity: 0 }),
  );
  backPanelHighlight.position.z = 0.01;
  const backPanelHitbox = new THREE.Mesh(
    new THREE.BoxGeometry(2.06, 1.76, 0.3),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  backPanelGroup.add(
    slideWood,
    slideBorder,
    handleBar,
    handleRing,
    backPanelHighlight,
    backPanelHitbox,
  );
  backFace.add(backPanelGroup);

  const railTop = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.09, 0.14), brassMat);
  railTop.position.set(0, 0.9, 0.14);
  const railBot = railTop.clone();
  railBot.position.y = -0.86;
  backFace.add(railTop, railBot);

  host.registerCustomInteractable({
    id: 'v1-back-panel',
    hitbox: backPanelHitbox,
    highlightMesh: backPanelHighlight,
    shimmerMount: {
      parent: backPanelGroup,
      width: 1.94,
      height: 1.62,
      zOffset: 0.06,
    },
    isSecretLatch: true,
    isClosedLatch: () => !backPanelOpen,
    isEnabled: () => !completed,
    onClick: () => {
      backPanelOpen = !backPanelOpen;
      audio.playWoodSlide();
      host.setSocketUnlocked('v1-back-1', backPanelOpen);
      host.setSocketUnlocked('v1-back-2', backPanelOpen);
    },
  });

  // TOP PETALS + GLASS DOME + LAYER 3 CORE
  const topPetals: Array<{ group: THREE.Group; dx: number; dz: number }> = [];
  for (const [dx, dz] of cornerSigns) {
    const pGroup = new THREE.Group();
    pGroup.position.set(dx * 0.74, CUBE_HALF - 0.06, dz * 0.74);
    const pWood = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.16, 1.44), mahoganyMat);
    pWood.castShadow = true;
    pWood.receiveShadow = true;
    const pTrim = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.06, 1.48), brassMat);
    pTrim.position.y = -0.06;
    pGroup.add(pWood, pTrim);
    root.add(pGroup);
    topPetals.push({ group: pGroup, dx, dz });
  }

  const domeGroup = new THREE.Group();
  domeGroup.position.set(0, CUBE_HALF + 0.02, 0);
  root.add(domeGroup);

  const domeRim = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.055, 14, 36), brassMat);
  domeRim.rotation.x = Math.PI / 2;
  domeRim.position.y = 0.04;
  domeGroup.add(domeRim);

  const domeMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.7, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshPhysicalMaterial({
      color: 0x8beeff,
      emissive: 0x0b3e4f,
      emissiveIntensity: 0.25,
      roughness: 0.08,
      transparent: true,
      opacity: 0.42,
      clearcoat: 1.0,
      depthWrite: false,
    }),
  );
  domeMesh.position.y = 0.03;
  domeMesh.renderOrder = 5;
  domeGroup.add(domeMesh);

  const domeWaterPool = new THREE.Mesh(
    new THREE.CylinderGeometry(0.74, 0.76, 0.03, 32),
    new THREE.MeshPhysicalMaterial({
      color: 0x3bc8eb,
      roughness: 0.08,
      transparent: true,
      opacity: 0,
      clearcoat: 1.0,
      depthWrite: false,
    }),
  );
  domeWaterPool.position.y = 0.02;
  domeGroup.add(domeWaterPool);

  const topSphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 32, 24),
    new THREE.MeshPhysicalMaterial({
      color: 0xebc254,
      roughness: 0.18,
      metalness: 0.92,
      clearcoat: 0.35,
      envMapIntensity: 1.45,
    }),
  );
  topSphere.position.set(0, 0.3, 0);
  topSphere.castShadow = true;
  const topSphereBand = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.015, 8, 28), darkBrassMat);
  topSphere.add(topSphereBand);
  domeGroup.add(topSphere);

  // Layer 3 Core Assembly
  const coreAssembly = new THREE.Group();
  coreAssembly.position.set(0, -1.2, 0);
  coreAssembly.visible = false;
  root.add(coreAssembly);

  for (const [sx, sz] of cornerSigns) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.2, 12), brassMat);
    strut.position.set(sx * 0.76, 1.55, sz * 0.76);
    coreAssembly.add(strut);
  }
  const coreBase = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.16, 1.72), darkBrassMat);
  coreBase.position.y = 0.56;
  coreAssembly.add(coreBase);

  const lockCrown = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.05, 12, 32), brassMat);
  lockCrown.rotation.x = Math.PI / 2;
  lockCrown.position.y = 2.62;
  coreAssembly.add(lockCrown);

  const runeRingMat = new THREE.MeshStandardMaterial({
    color: 0x70f4ff,
    emissive: 0x24d8ff,
    emissiveIntensity: 1.7,
    roughness: 0.18,
  });
  const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.022, 10, 36), runeRingMat);
  r1.position.y = 2.62;
  const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.018, 10, 32), runeRingMat);
  r2.position.y = 2.62;
  const r3 = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.015, 10, 36), brassMat);
  r3.position.y = 2.62;
  coreAssembly.add(r1, r2, r3);
  const coreLockRings = [r1, r2, r3];

  const coreLight = new THREE.PointLight(0x4ce8ff, 3.2, 6.5, 1.6);
  coreLight.position.set(0, 2.55, 0);
  coreAssembly.add(coreLight);

  const crackedFloorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.44, 0.09, 1.44),
    new THREE.MeshPhysicalMaterial({
      map: textures.crackedGlassColor,
      bumpMap: textures.crackedGlassBump,
      bumpScale: 0.05,
      color: 0xa9eeff,
      roughness: 0.14,
      transparent: true,
      opacity: 0.62,
      clearcoat: 1.0,
    }),
  );
  crackedFloorMesh.position.y = 1.68;
  coreAssembly.add(crackedFloorMesh);

  const steelBlockGroup = new THREE.Group();
  steelBlockGroup.position.set(0, 2.08, 0);
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x4b535e,
    bumpMap: textures.brassBump,
    bumpScale: 0.025,
    roughness: 0.38,
    metalness: 0.88,
  });
  steelBlockGroup.add(
    new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.66, 0.76), steelMat),
    new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.14, 0.82), darkBrassMat),
  );
  coreAssembly.add(steelBlockGroup);

  const coreSphereGroup = new THREE.Group();
  coreSphereGroup.position.set(0, 1.02, 0);
  const coreSphereMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.27, 32, 24),
    new THREE.MeshPhysicalMaterial({
      color: 0xebc254,
      roughness: 0.18,
      metalness: 0.92,
      clearcoat: 0.35,
    }),
  );
  const coreMagneticHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.36, 0.02, 10, 32),
    new THREE.MeshBasicMaterial({ color: 0x62f0ff, transparent: true, opacity: 0 }),
  );
  coreMagneticHalo.rotation.x = Math.PI / 2;
  coreSphereGroup.add(coreSphereMesh, coreMagneticHalo);
  coreAssembly.add(coreSphereGroup);

  const topRuleBar = new THREE.Group();
  topRuleBar.position.set(0, 1.48, 0.92);
  topRuleBar.rotation.x = -0.35;
  topRuleBar.add(new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.62, 0.08), darkBrassMat));
  host.addSubjectPlate(topRuleBar, 'STEEL', -0.56, 0, 0.06);
  host.addPlus(topRuleBar, 0, 0, 0.06, brassMat);
  host.addSocket(
    topRuleBar,
    { socketId: 'v1-steel', subject: 'STEEL', word: 'SOLID', unlocked: false },
    0.56,
    0,
    0.06,
    brassMat,
  );
  coreAssembly.add(topRuleBar);

  // Runtime state vars
  let layer1Solved = false;
  let domeMeltT = 0;
  let layer1DropT = 0;
  let leftDoorOpenT = 0;
  let shadowSolidT = 0;
  let layer2CrossT = 0;
  let layer2Solved = false;
  let topSplitT = 0;
  let coreRiseT = 0;
  let steelSmashed = false;
  let steelDropT = 0;
  let coreSphereRiseT = 0;

  return {
    isActiveGlowingPlate(socketId: string, word: PropertyPlateWord): boolean {
      return (
        (socketId === 'v1-glass' && word === 'LIQUID') ||
        (socketId === 'v1-shadow' && word === 'SOLID') ||
        (socketId === 'v1-gear' && word === 'MAGNETIC') ||
        (socketId === 'v1-steel' && word === 'HEAVY') ||
        (socketId === 'v1-sphere' && word === 'MAGNETIC')
      );
    },

    getNextHint(query: HintQueryHost): HintTarget | null {
      if (completed) return null;

      if (layer === 1) {
        if (layer1Solved) return null;
        return (
          resolveSwapHint(query, 'v1-glass', 'LIQUID') ??
          (!backPanelOpen ? { type: 'custom', id: 'v1-back-panel' } : null)
        );
      }

      if (layer === 2) {
        if (layer2Solved) return null;
        if (query.getSocketWord('v1-shadow') !== 'SOLID') {
          return (
            resolveSwapHint(query, 'v1-shadow', 'SOLID') ??
            (!backPanelOpen ? { type: 'custom', id: 'v1-back-panel' } : null)
          );
        }
        if (query.getSocketWord('v1-gear') !== 'MAGNETIC') {
          return (
            resolveSwapHint(query, 'v1-gear', 'MAGNETIC') ??
            (!backPanelOpen ? { type: 'custom', id: 'v1-back-panel' } : null)
          );
        }
        return null;
      }

      // Layer 3
      if (!steelSmashed) {
        return (
          resolveSwapHint(query, 'v1-steel', 'HEAVY') ??
          (!backPanelOpen ? { type: 'custom', id: 'v1-back-panel' } : null)
        );
      }
      if (query.getSocketWord('v1-sphere') !== 'MAGNETIC') {
        return (
          resolveSwapHint(query, 'v1-sphere', 'MAGNETIC') ??
          (!backPanelOpen ? { type: 'custom', id: 'v1-back-panel' } : null)
        );
      }
      return null;
    },

    onRulesChanged(): void {
      const glassProp = host.getSocketWord('v1-glass');
      const sphereProp = host.getSocketWord('v1-sphere');
      const shadowProp = host.getSocketWord('v1-shadow');
      const gearProp = host.getSocketWord('v1-gear');
      const steelProp = host.getSocketWord('v1-steel');

      if (!layer1Solved && glassProp === 'LIQUID') {
        layer1Solved = true;
        audio.playGlassMelt();
        host.spawnBurst(new THREE.Vector3(0, CUBE_HALF + 0.35, 0), 'water');
      }

      if (layer >= 2 && !layer2Solved) {
        if (shadowProp === 'SOLID' && shadowSolidT < 0.1) audio.playShadowSolidify();
        if (gearProp === 'MAGNETIC') audio.playGearWhir();
      }

      if (layer >= 3 && !completed) {
        if (!steelSmashed && steelProp === 'HEAVY') {
          steelSmashed = true;
          host.setScreenShake(0.36);
          audio.playGlassShatter();
          crackedFloorMesh.visible = false;
          host.spawnBurst(new THREE.Vector3(0, 1.9, 0), 'glass');
        }
        if (steelSmashed && sphereProp === 'MAGNETIC' && coreSphereRiseT === 0) {
          audio.playVaultComplete();
        }
      }
    },

    update(dt: number, elapsed: number): void {
      if (layer1Solved) {
        domeMeltT = Math.min(1, domeMeltT + dt * 1.65);
        const inv = 1 - domeMeltT;
        domeMesh.visible = inv > 0.04;
        domeMesh.scale.set(1 + domeMeltT * 0.14, Math.max(0.03, inv), 1 + domeMeltT * 0.14);
        (domeWaterPool.material as THREE.MeshPhysicalMaterial).opacity =
          Math.sin(domeMeltT * Math.PI) * 0.72;
        domeWaterPool.scale.setScalar(0.6 + domeMeltT * 0.55);

        if (domeMeltT > 0.45 && layer1DropT < 1) {
          layer1DropT = Math.min(1, layer1DropT + dt * 0.95);
          if (layer1DropT < 0.5) {
            const p = layer1DropT / 0.5;
            topSphere.position.set(p * 1.48, 0.3, 0);
            topSphere.rotation.z = -p * 4.5;
          } else {
            const p = (layer1DropT - 0.5) / 0.5;
            topSphere.position.set(1.66, 0.3 - p * 1.9, 0);
          }

          if (layer1DropT >= 1 && layer === 1) {
            topSphere.visible = false;
            layer = 2;
            layer2Sphere.visible = true;
            host.setSocketUnlocked('v1-shadow', true);
            host.setSocketUnlocked('v1-gear', true);
            host.setLayer(2);
            audio.playCompartmentOpen();
            host.focusCamera(new THREE.Vector3(-5.1, 1.5, 2.5), new THREE.Vector3(0, 0.05, 0));
          }
        }
      }

      // Layer 2 shutters & back wood panel
      leftDoorOpenT = THREE.MathUtils.damp(leftDoorOpenT, layer >= 2 ? 1 : 0, 4.5, dt);
      leftDoorL.position.x = -leftDoorOpenT * 1.38;
      leftDoorR.position.x = leftDoorOpenT * 1.38;
      leftDoorL.visible = leftDoorOpenT < 0.97;
      leftDoorR.visible = leftDoorOpenT < 0.97;

      backPanelOpenT = THREE.MathUtils.damp(backPanelOpenT, backPanelOpen ? 1 : 0, 7.5, dt);
      backPanelGroup.position.x = backPanelOpenT * 1.92;

      const shadowSolid = layer >= 2 && host.getSocketWord('v1-shadow') === 'SOLID';
      const gearMag = layer >= 2 && host.getSocketWord('v1-gear') === 'MAGNETIC';

      shadowSolidT = THREE.MathUtils.damp(shadowSolidT, shadowSolid ? 1 : 0, 5.5, dt);
      const sbMat = shadowBridgeMesh.material as THREE.MeshStandardMaterial;
      sbMat.opacity = 0.24 + shadowSolidT * 0.74;
      sbMat.emissiveIntensity = 0.15 + shadowSolidT * 0.95;
      (shadowBridgeRim.material as THREE.MeshBasicMaterial).opacity = 0.08 + shadowSolidT * 0.72;

      _colorTmp.setHex(gearMag ? 0xb4d6e8 : 0x7d452c);
      gearMat.color.lerp(_colorTmp, Math.min(1, dt * 4));
      gearMat.roughness = THREE.MathUtils.damp(gearMat.roughness, gearMag ? 0.24 : 0.88, 5, dt);
      gearMat.metalness = THREE.MathUtils.damp(gearMat.metalness, gearMag ? 0.92 : 0.35, 5, dt);
      gearMat.emissive.setHex(gearMag ? 0x124c60 : 0x000000);
      (magnetArcMesh.material as THREE.MeshBasicMaterial).opacity = gearMag
        ? 0.35 + Math.sin(elapsed * 28) * 0.22
        : 0;

      if (gearMag || completed) {
        const sp = completed ? 3.2 : 2.3;
        for (const g of gears) g.mesh.rotation.z += dt * sp * g.ratio;
      }

      if (layer === 2 && !layer2Solved && shadowSolid && gearMag) {
        layer2CrossT = Math.min(1, layer2CrossT + dt * 0.65);
        const ease = layer2CrossT * layer2CrossT * (3 - 2 * layer2CrossT);
        layer2Sphere.position.x = -0.92 + ease * 1.84;
        layer2Sphere.rotation.z = -ease * 6.5;
        if (layer2CrossT >= 1) {
          layer2Solved = true;
          layer2Sphere.visible = false;
          layer = 3;
          coreAssembly.visible = true;
          domeGroup.visible = false;
          host.setSocketUnlocked('v1-steel', true);
          host.setLayer(3);
          audio.playCompartmentOpen();
          host.focusCamera(new THREE.Vector3(3.5, 4.9, 4.6), new THREE.Vector3(0, 1.45, 0));
        }
      }

      if (layer >= 3) {
        topSplitT = THREE.MathUtils.damp(topSplitT, 1, 3.8, dt);
        for (const p of topPetals) {
          p.group.position.x = p.dx * (0.74 + topSplitT * 0.82);
          p.group.position.z = p.dz * (0.74 + topSplitT * 0.82);
          p.group.rotation.z = -p.dx * topSplitT * 0.35;
          p.group.rotation.x = p.dz * topSplitT * 0.35;
        }
        coreRiseT = THREE.MathUtils.damp(coreRiseT, 1, 3.4, dt);
        coreAssembly.position.y = -1.2 + coreRiseT * 1.55;

        const rs = completed ? 2.6 : 0.9;
        coreLockRings[0].rotation.x = elapsed * rs;
        coreLockRings[0].rotation.y = elapsed * rs * 0.7;
        coreLockRings[1].rotation.y = -elapsed * rs * 1.2;
        coreLockRings[1].rotation.z = elapsed * rs * 0.5;
        coreLockRings[2].rotation.x = Math.PI / 2 + Math.sin(elapsed * 1.8) * 0.25;
        coreLight.intensity = (completed ? 5.2 : 3.1) + Math.sin(elapsed * 3.8) * 0.5;

        if (steelSmashed) {
          steelDropT = Math.min(1, steelDropT + dt * 2.2);
          const de = steelDropT * steelDropT;
          steelBlockGroup.position.y = 2.08 - de * 2.6;
          steelBlockGroup.position.z = -de * 0.55;
          steelBlockGroup.rotation.x = -de * 0.65;
          steelBlockGroup.visible = steelDropT < 0.92;
        }

        const sphereMag = host.getSocketWord('v1-sphere') === 'MAGNETIC';
        const hm = coreMagneticHalo.material as THREE.MeshBasicMaterial;
        hm.opacity = THREE.MathUtils.damp(hm.opacity, sphereMag ? 0.8 : 0, 8, dt);
        coreMagneticHalo.rotation.z = elapsed * 3.5;

        if (sphereMag && !steelSmashed) {
          coreSphereGroup.position.y = THREE.MathUtils.damp(
            coreSphereGroup.position.y,
            1.34 + Math.sin(elapsed * 7) * 0.03,
            8,
            dt,
          );
        } else if (sphereMag && steelSmashed && !completed) {
          coreSphereRiseT = Math.min(1, coreSphereRiseT + dt * 0.82);
          const re = coreSphereRiseT * coreSphereRiseT * (3 - 2 * coreSphereRiseT);
          coreSphereGroup.position.y = 1.02 + re * 1.6;
          coreSphereMesh.rotation.y += dt * 4.5;
          if (coreSphereRiseT >= 1) {
            completed = true;
            host.spawnBurst(new THREE.Vector3(0, 2.95, 0), 'victory');
            host.focusCamera(new THREE.Vector3(5.6, 4.7, 5.9), new THREE.Vector3(0, 1.0, 0));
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
        coreSphereGroup.position.y = 2.62 + Math.sin(elapsed * 3.4) * 0.06;
      }

      const ri = completed
        ? 2.2 + Math.sin(elapsed * 4.5) * 0.4
        : 0.45 + (layer - 1) * 0.5 + Math.sin(elapsed * 2.5) * 0.14;
      for (const m of runeStripMats) m.emissiveIntensity = ri;
    },
  };
}
