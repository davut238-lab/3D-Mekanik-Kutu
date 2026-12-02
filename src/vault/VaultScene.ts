import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { VaultAudio } from './audio';
import { createVaultTextures, VaultTextureSet } from './textures';
import {
  CubeFace,
  PlateSocketState,
  PlateWord,
  PropertyPlateWord,
  SocketId,
  SubjectPlateWord,
  VaultHudSnapshot,
  VaultLayer,
} from './types';

const CUBE_HALF = 1.55;
const _pointer = new THREE.Vector2();
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _quatTmp = new THREE.Quaternion();
const _colorTmp = new THREE.Color();

interface GearSpec {
  teeth: number;
  outerR: number;
  innerR: number;
  holeR: number;
  thickness: number;
}

function createGearGeometry(spec: GearSpec): THREE.ExtrudeGeometry {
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
    bevelThickness: 0.015,
    bevelSize: 0.014,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

interface SocketVisual {
  socketId: SocketId;
  mountGroup: THREE.Group; // parent attached to cube wall / core
  plateGroup: THREE.Group; // animated lifted plate
  faceMesh: THREE.Mesh;
  frameGlow: THREE.Mesh;
  hitbox: THREE.Mesh;
  swapPulse: number; // 0..1 bounce animation when swapped
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
  scale0: number;
}

export class KineticVaultScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private textures: VaultTextureSet;
  private audio = new VaultAudio();
  private isSoftwareGl: boolean;
  private onHudChange: (snap: VaultHudSnapshot) => void;

  // Root groups
  private vaultRoot = new THREE.Group();
  private particlesGroup = new THREE.Group();

  // Hinged wall pivots for the grand mechanical unfolding
  private frontHinge!: THREE.Group;
  private rightHinge!: THREE.Group;
  private leftHinge!: THREE.Group;
  private backHinge!: THREE.Group;

  // Layer 1 visuals
  private domeGroup!: THREE.Group;
  private domeMesh!: THREE.Mesh;
  private domeWaterPool!: THREE.Mesh;
  private domeMeltT = 0; // 0 = solid glass, 1 = melted
  private layer1DropT = 0; // 0..1 sphere rolling down chute onto scale
  private layer1Solved = false;
  private topSphere!: THREE.Mesh;
  private topSphereRing!: THREE.Mesh;

  // Layer 2 visuals
  private leftDoorTop!: THREE.Group;
  private leftDoorBottom!: THREE.Group;
  private leftDoorOpenT = 0;
  private backPanelGroup!: THREE.Group;
  private backPanelHitbox!: THREE.Mesh;
  private backPanelHighlight!: THREE.Mesh;
  private backPanelOpen = false;
  private backPanelOpenT = 0;
  private gears: Array<{ mesh: THREE.Mesh; ratio: number }> = [];
  private gearMat!: THREE.MeshStandardMaterial;
  private magnetArcMesh!: THREE.Mesh;
  private shadowBridgeMesh!: THREE.Mesh;
  private shadowBridgeRim!: THREE.Mesh;
  private shadowSolidT = 0;
  private layer2Sphere!: THREE.Mesh;
  private layer2CrossT = 0; // 0..1 sphere crossing shadow bridge
  private layer2Solved = false;

  // Layer 3 visuals
  private topPetals: Array<{ group: THREE.Group; dirX: number; dirZ: number }> = [];
  private topSplitT = 0;
  private coreAssembly!: THREE.Group;
  private coreRiseT = 0;
  private coreLockRings: THREE.Mesh[] = [];
  private coreLight!: THREE.PointLight;
  private crackedFloorMesh!: THREE.Mesh;
  private steelBlockGroup!: THREE.Group;
  private steelSmashed = false;
  private steelDropT = 0;
  private coreSphereGroup!: THREE.Group;
  private coreSphereMesh!: THREE.Mesh;
  private coreMagneticHalo!: THREE.Mesh;
  private coreSphereRiseT = 0;
  private vaultCompleted = false;
  private unfoldT = 0;

  // Rune strips along vertical edges
  private runeStripMats: THREE.MeshStandardMaterial[] = [];

  // Interactive rule sockets
  private sockets = new Map<SocketId, PlateSocketState>();
  private socketVisuals = new Map<SocketId, SocketVisual>();
  private selectedSocketId: SocketId | null = null;
  private hoveredHit: { type: 'socket'; id: SocketId } | { type: 'back-panel' } | null = null;

  // Progression & Camera Transition
  private layer: VaultLayer = 1;
  private camGoalPos: THREE.Vector3 | null = null;
  private camGoalTarget: THREE.Vector3 | null = null;
  private screenShake = 0;

  // Raycasting & Particles
  private raycaster = new THREE.Raycaster();
  private pointerDownPos = new THREE.Vector2();
  private lastHoverMs = 0;
  private particles: Particle[] = [];
  private shardGeo = new THREE.OctahedronGeometry(0.08, 0);
  private dropGeo = new THREE.SphereGeometry(0.048, 10, 8);

  // Lifecycle
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;

  private onResizeBound: () => void;
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerUpBound: (e: PointerEvent) => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;

  constructor(container: HTMLElement, onHudChange: (snap: VaultHudSnapshot) => void) {
    this.container = container;
    this.onHudChange = onHudChange;

    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.renderer.setSize(w, h);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c0e12);
    this.scene.fog = new THREE.FogExp2(0x0c0e12, 0.042);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 60);
    this.camera.position.set(4.5, 3.3, 5.1);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 0.3, 0);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.065;
    this.controls.enablePan = false;
    this.controls.minDistance = 4.4;
    this.controls.maxDistance = 12.5;
    this.controls.minPolarAngle = 0.18;
    this.controls.maxPolarAngle = Math.PI * 0.72;
    this.controls.addEventListener('start', () => {
      this.camGoalPos = null;
      this.camGoalTarget = null;
    });
    this.controls.update();

    this.textures = createVaultTextures(this.renderer.capabilities.getMaxAnisotropy());

    this.buildStudioLighting();
    this.buildStudioPedestal();
    this.scene.add(this.vaultRoot);
    this.scene.add(this.particlesGroup);

    this.initVaultState();
    this.buildMechanicalCube();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.onResizeBound = this.handleResize.bind(this);
    this.onPointerDownBound = this.handlePointerDown.bind(this);
    this.onPointerUpBound = this.handlePointerUp.bind(this);
    this.onPointerMoveBound = this.handlePointerMove.bind(this);
    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
      this.stopLoop();
    };
    this.onContextRestoredBound = () => this.startLoop();

    window.addEventListener('resize', this.onResizeBound);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDownBound);
    this.renderer.domElement.addEventListener('pointerup', this.onPointerUpBound);
    this.renderer.domElement.addEventListener('pointermove', this.onPointerMoveBound);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.emitHud();
    this.startLoop();
  }

  private buildStudioLighting(): void {
    // Cool ambient studio fill + warm bottom bounce
    const hemi = new THREE.HemisphereLight(0x8aa8cc, 0x2c1b12, 0.75);
    this.scene.add(hemi);

    // Dramatic moody overhead Spotlight
    const spot = new THREE.SpotLight(0xffe6c4, 48, 26, Math.PI / 4.2, 0.52, 1.6);
    spot.position.set(1.8, 9.2, 2.2);
    spot.target.position.set(0, 0, 0);
    spot.castShadow = !this.isSoftwareGl;
    spot.shadow.mapSize.width = 2048;
    spot.shadow.mapSize.height = 2048;
    spot.shadow.camera.near = 3;
    spot.shadow.camera.far = 18;
    spot.shadow.bias = -0.0004;
    spot.shadow.normalBias = 0.02;
    this.scene.add(spot, spot.target);

    // Warm antique rim light (back-right)
    const warmRim = new THREE.DirectionalLight(0xffb566, 1.35);
    warmRim.position.set(5.5, 4.0, -5.5);
    this.scene.add(warmRim);

    // Cool subtle cyan-steel accent light (left-front fill so all 360° faces read crisply)
    const coolFill = new THREE.DirectionalLight(0x7cc8e8, 0.85);
    coolFill.position.set(-6.0, 2.4, 3.5);
    this.scene.add(coolFill);

    // Subtle back-left fill so Back Face wooden panel and plates stay crisp when rotated 180°
    const backFill = new THREE.DirectionalLight(0xd9b896, 0.75);
    backFill.position.set(-4.0, 2.8, -6.0);
    this.scene.add(backFill);
  }

  private buildStudioPedestal(): void {
    const pedestal = new THREE.Group();

    const graniteMat = new THREE.MeshStandardMaterial({
      map: this.textures.graniteColor,
      bumpMap: this.textures.graniteBump,
      bumpScale: 0.03,
      roughness: 0.82,
      metalness: 0.1,
    });
    const brassRingMat = new THREE.MeshStandardMaterial({
      map: this.textures.brassColor,
      bumpMap: this.textures.brassBump,
      bumpScale: 0.015,
      roughness: 0.24,
      metalness: 0.92,
    });

    // Upper sculpted pedestal deck right under the cube
    const topPlinth = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.68, 0.42, 8), graniteMat);
    topPlinth.position.y = -CUBE_HALF - 0.21;
    topPlinth.receiveShadow = true;
    pedestal.add(topPlinth);

    // Recessed brass inlay ring on pedestal deck
    const collar = new THREE.Mesh(new THREE.TorusGeometry(2.18, 0.045, 12, 48), brassRingMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = -CUBE_HALF - 0.005;
    pedestal.add(collar);

    // Lower studio column base
    const column = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.6, 2.8, 8), graniteMat);
    column.position.y = -CUBE_HALF - 1.8;
    column.receiveShadow = true;
    pedestal.add(column);

    // Dark studio ground floor
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(18, 48),
      new THREE.MeshStandardMaterial({ color: 0x0b0d11, roughness: 0.94, metalness: 0.05 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -CUBE_HALF - 3.18;
    floor.receiveShadow = true;
    pedestal.add(floor);

    // Grounded contact shadow directly beneath the cube
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 4.2),
      new THREE.MeshBasicMaterial({
        map: this.textures.contactShadow,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -CUBE_HALF + 0.01;
    pedestal.add(shadowPlane);

    this.scene.add(pedestal);
  }

  private initVaultState(): void {
    this.layer = 1;
    this.selectedSocketId = null;
    this.hoveredHit = null;

    this.domeMeltT = 0;
    this.layer1DropT = 0;
    this.layer1Solved = false;

    this.leftDoorOpenT = 0;
    this.backPanelOpen = false;
    this.backPanelOpenT = 0;
    this.shadowSolidT = 0;
    this.layer2CrossT = 0;
    this.layer2Solved = false;

    this.topSplitT = 0;
    this.coreRiseT = 0;
    this.steelSmashed = false;
    this.steelDropT = 0;
    this.coreSphereRiseT = 0;
    this.vaultCompleted = false;
    this.unfoldT = 0;

    this.sockets.clear();
    const initial: PlateSocketState[] = [
      {
        socketId: 'front-glass-prop',
        face: 'front',
        subject: 'GLASS',
        word: 'SOLID',
        unlocked: true,
      },
      {
        socketId: 'front-sphere-prop',
        face: 'front',
        subject: 'SPHERE',
        word: 'HEAVY',
        unlocked: true,
      },
      {
        socketId: 'right-spare',
        face: 'right',
        word: 'LIQUID',
        unlocked: true,
      },
      {
        socketId: 'left-shadow-prop',
        face: 'left',
        subject: 'SHADOW',
        word: 'TRANSPARENT',
        unlocked: false,
      },
      {
        socketId: 'left-gear-prop',
        face: 'left',
        subject: 'GEAR',
        word: 'RUSTED',
        unlocked: false,
      },
      {
        socketId: 'back-spare-1',
        face: 'back',
        word: 'SOLID',
        unlocked: false,
      },
      {
        socketId: 'back-spare-2',
        face: 'back',
        word: 'MAGNETIC',
        unlocked: false,
      },
      {
        socketId: 'top-steel-prop',
        face: 'top',
        subject: 'STEEL',
        word: 'SOLID',
        unlocked: false,
      },
    ];
    for (const s of initial) this.sockets.set(s.socketId, s);
  }

  private buildMechanicalCube(): void {
    this.disposeGroup(this.vaultRoot);
    this.socketVisuals.clear();
    this.gears = [];
    this.topPetals = [];
    this.coreLockRings = [];
    this.runeStripMats = [];

    const mahoganyMat = new THREE.MeshStandardMaterial({
      map: this.textures.mahoganyColor,
      bumpMap: this.textures.mahoganyBump,
      bumpScale: 0.028,
      roughness: 0.56,
      metalness: 0.06,
    });

    const brassMat = new THREE.MeshStandardMaterial({
      map: this.textures.brassColor,
      bumpMap: this.textures.brassBump,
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

    // 1. Inner Core Chassis & Glowing Cyan Vertical Corner Rune Columns
    const floorPlate = new THREE.Mesh(
      new THREE.BoxGeometry(CUBE_HALF * 1.96, 0.16, CUBE_HALF * 1.96),
      darkBrassMat,
    );
    floorPlate.position.y = -CUBE_HALF + 0.08;
    floorPlate.receiveShadow = true;
    this.vaultRoot.add(floorPlate);

    const innerPillarGeo = new THREE.BoxGeometry(0.22, CUBE_HALF * 1.95, 0.22);
    const runeGeo = new THREE.BoxGeometry(0.055, CUBE_HALF * 1.65, 0.055);
    const cornerSigns: Array<[number, number]> = [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ];
    for (const [sx, sz] of cornerSigns) {
      const col = new THREE.Mesh(innerPillarGeo, brassMat);
      col.position.set(sx * (CUBE_HALF - 0.06), 0, sz * (CUBE_HALF - 0.06));
      col.castShadow = true;
      this.vaultRoot.add(col);

      const runeMat = new THREE.MeshStandardMaterial({
        color: 0x4ce8ff,
        emissive: 0x1fc4e8,
        emissiveIntensity: 0.7,
        roughness: 0.2,
      });
      this.runeStripMats.push(runeMat);
      const rune = new THREE.Mesh(runeGeo, runeMat);
      rune.position.set(sx * (CUBE_HALF + 0.03), 0, sz * (CUBE_HALF + 0.03));
      this.vaultRoot.add(rune);
    }

    // =========================================================================
    // 2. FRONT FACE (+Z) — Layer 1 [GLASS]+[SOLID] & [SPHERE]+[HEAVY]
    // =========================================================================
    this.frontHinge = new THREE.Group();
    this.frontHinge.position.set(0, -CUBE_HALF, CUBE_HALF);
    this.vaultRoot.add(this.frontHinge);

    const frontFace = new THREE.Group();
    frontFace.position.set(0, CUBE_HALF, 0);
    this.frontHinge.add(frontFace);

    this.addCarvedWallSlab(frontFace, mahoganyMat, brassMat);

    // Rule Row 1: [GLASS] + [SOLID]
    this.addSubjectPlate(frontFace, 'GLASS', -0.62, 0.48, 0.09);
    this.addBrassPlus(frontFace, 0.0, 0.48, 0.09, brassMat);
    this.addSwappableSocket(frontFace, 'front-glass-prop', 0.62, 0.48, 0.09, brassMat);

    // Rule Row 2: [SPHERE] + [HEAVY]
    this.addSubjectPlate(frontFace, 'SPHERE', -0.62, -0.34, 0.09);
    this.addBrassPlus(frontFace, 0.0, -0.34, 0.09, brassMat);
    this.addSwappableSocket(frontFace, 'front-sphere-prop', 0.62, -0.34, 0.09, brassMat);

    // Ornamental antique brass filigree bar at bottom of Front Face
    const frontAccent = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.06, 0.08), brassMat);
    frontAccent.position.set(0, -1.04, 0.07);
    frontFace.add(frontAccent);

    // =========================================================================
    // 3. RIGHT FACE (+X) — Layer 1 Spare [LIQUID] + Visible Brass Chute
    // =========================================================================
    this.rightHinge = new THREE.Group();
    this.rightHinge.position.set(CUBE_HALF, -CUBE_HALF, 0);
    this.vaultRoot.add(this.rightHinge);

    const rightFace = new THREE.Group();
    rightFace.position.set(0, CUBE_HALF, 0);
    rightFace.rotation.y = Math.PI / 2;
    this.rightHinge.add(rightFace);

    this.addCarvedWallSlab(rightFace, mahoganyMat, brassMat);

    // Decorative Brass Chute Pipe along upper-right face showing sphere path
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

    // Recessed Spare Socket holding [LIQUID]
    this.addSwappableSocket(rightFace, 'right-spare', 0, -0.68, 0.09, brassMat);

    // =========================================================================
    // 4. LEFT FACE (-X) — Layer 2 Hidden Gear Drawer & Shadow Bridge
    // =========================================================================
    this.leftHinge = new THREE.Group();
    this.leftHinge.position.set(-CUBE_HALF, -CUBE_HALF, 0);
    this.vaultRoot.add(this.leftHinge);

    const leftFace = new THREE.Group();
    leftFace.position.set(0, CUBE_HALF, 0);
    leftFace.rotation.y = -Math.PI / 2;
    this.leftHinge.add(leftFace);

    // Outer perimeter mahogany bezel (open recessed chamber in the center!)
    const bezelTop = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.32, 0.16), mahoganyMat);
    bezelTop.position.set(0, 1.34, 0);
    const bezelBot = new THREE.Mesh(new THREE.BoxGeometry(2.96, 1.24, 0.16), mahoganyMat);
    bezelBot.position.set(0, -0.88, 0);
    const bezelL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.96, 0.16), mahoganyMat);
    bezelL.position.set(-1.35, 0, 0);
    const bezelR = bezelL.clone();
    bezelR.position.x = 1.35;
    leftFace.add(bezelTop, bezelBot, bezelL, bezelR);

    // Recessed dark mechanical chamber backing
    const chamberBack = new THREE.Mesh(new THREE.BoxGeometry(2.48, 1.56, 0.08), innerChassisMat);
    chamberBack.position.set(0, 0.44, -0.42);
    leftFace.add(chamberBack);

    const chamberFloor = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.08, 0.56), darkBrassMat);
    chamberFloor.position.set(0, -0.24, -0.16);
    leftFace.add(chamberFloor);

    // Interlocking 3-Gear Brass Train (starts rusted, turns magnetic & spins!)
    this.gearMat = new THREE.MeshStandardMaterial({
      color: 0x7d452c, // oxidized rust initially
      roughness: 0.88,
      metalness: 0.35,
    });

    const g1 = new THREE.Mesh(
      createGearGeometry({ teeth: 12, outerR: 0.34, innerR: 0.25, holeR: 0.08, thickness: 0.1 }),
      this.gearMat,
    );
    g1.position.set(-0.52, 0.62, -0.24);
    const g2 = new THREE.Mesh(
      createGearGeometry({ teeth: 9, outerR: 0.26, innerR: 0.18, holeR: 0.06, thickness: 0.1 }),
      this.gearMat,
    );
    g2.position.set(0.02, 0.72, -0.24);
    const g3 = new THREE.Mesh(
      createGearGeometry({ teeth: 11, outerR: 0.31, innerR: 0.22, holeR: 0.07, thickness: 0.1 }),
      this.gearMat,
    );
    g3.position.set(0.54, 0.62, -0.24);
    leftFace.add(g1, g2, g3);
    this.gears.push(
      { mesh: g1, ratio: 1.0 },
      { mesh: g2, ratio: -1.35 },
      { mesh: g3, ratio: 1.05 },
    );

    // Overhead Brass Electromagnet hovering above the gears
    const magnetBar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 0.18), brassMat);
    magnetBar.position.set(0, 1.12, -0.2);
    const magnetPoleL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.22, 14), brassMat);
    magnetPoleL.position.set(-0.32, 0.98, -0.2);
    const magnetPoleR = magnetPoleL.clone();
    magnetPoleR.position.x = 0.32;
    leftFace.add(magnetBar, magnetPoleL, magnetPoleR);

    // Cyan magnetic energy arc (visible when GEAR + MAGNETIC)
    this.magnetArcMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.26, 0.04),
      new THREE.MeshBasicMaterial({
        color: 0x5eeeff,
        transparent: true,
        opacity: 0,
      }),
    );
    this.magnetArcMesh.position.set(0, 0.85, -0.18);
    leftFace.add(this.magnetArcMesh);

    // Shadow Bridge Gap: Left & Right Brass Ledges + Shadow Bridge Beam
    const ledgeL = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.36), brassMat);
    ledgeL.position.set(-0.92, 0.02, -0.15);
    const ledgeR = ledgeL.clone();
    ledgeR.position.x = 0.92;
    leftFace.add(ledgeL, ledgeR);

    this.shadowBridgeMesh = new THREE.Mesh(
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
    this.shadowBridgeMesh.position.set(0, 0.02, -0.15);
    leftFace.add(this.shadowBridgeMesh);

    this.shadowBridgeRim = new THREE.Mesh(
      new THREE.BoxGeometry(1.32, 0.025, 0.34),
      new THREE.MeshBasicMaterial({
        color: 0x62ecff,
        transparent: true,
        opacity: 0.08,
      }),
    );
    this.shadowBridgeRim.position.set(0, 0.07, -0.15);
    leftFace.add(this.shadowBridgeRim);

    // Brass Sphere waiting on Left Ledge during Layer 2
    this.layer2Sphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 24, 20),
      new THREE.MeshPhysicalMaterial({
        color: 0xeac055,
        roughness: 0.18,
        metalness: 0.92,
        clearcoat: 0.35,
      }),
    );
    this.layer2Sphere.position.set(-0.92, 0.26, -0.15);
    this.layer2Sphere.visible = false;
    leftFace.add(this.layer2Sphere);

    // Layer 2 Embedded Rule Plates on the lower Left Face
    this.addSubjectPlate(leftFace, 'SHADOW', -0.62, -0.56, 0.09);
    this.addBrassPlus(leftFace, 0.0, -0.56, 0.09, brassMat);
    this.addSwappableSocket(leftFace, 'left-shadow-prop', 0.62, -0.56, 0.09, brassMat);

    this.addSubjectPlate(leftFace, 'GEAR', -0.62, -1.1, 0.09);
    this.addBrassPlus(leftFace, 0.0, -1.1, 0.09, brassMat);
    this.addSwappableSocket(leftFace, 'left-gear-prop', 0.62, -1.1, 0.09, brassMat);

    // Dual Sliding Brass & Mahogany Shutter Doors sealing Left Face during Layer 1
    this.leftDoorTop = new THREE.Group();
    const doorL = new THREE.Mesh(new THREE.BoxGeometry(1.36, 2.74, 0.12), mahoganyMat);
    doorL.position.set(-0.68, 0.02, 0.16);
    const doorLTrim = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.74, 0.15), brassMat);
    doorLTrim.position.set(-0.02, 0.02, 0.16);
    this.leftDoorTop.add(doorL, doorLTrim);
    leftFace.add(this.leftDoorTop);

    this.leftDoorBottom = new THREE.Group();
    const doorR = new THREE.Mesh(new THREE.BoxGeometry(1.36, 2.74, 0.12), mahoganyMat);
    doorR.position.set(0.68, 0.02, 0.16);
    const doorRTrim = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.74, 0.15), brassMat);
    doorRTrim.position.set(0.02, 0.02, 0.16);
    this.leftDoorBottom.add(doorR, doorRTrim);
    leftFace.add(this.leftDoorBottom);

    // =========================================================================
    // 5. BACK FACE (-Z) — Interactive Sliding Wooden Panel hiding [SOLID] & [MAGNETIC]
    // =========================================================================
    this.backHinge = new THREE.Group();
    this.backHinge.position.set(0, -CUBE_HALF, -CUBE_HALF);
    this.vaultRoot.add(this.backHinge);

    const backFace = new THREE.Group();
    backFace.position.set(0, CUBE_HALF, 0);
    backFace.rotation.y = Math.PI;
    this.backHinge.add(backFace);

    this.addCarvedWallSlab(backFace, mahoganyMat, brassMat);

    // Recessed secret compartment holding [SOLID] and [MAGNETIC]
    const secretBack = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.56, 0.06), innerChassisMat);
    secretBack.position.set(0, 0.02, 0.06);
    backFace.add(secretBack);

    this.addSwappableSocket(backFace, 'back-spare-1', 0, 0.42, 0.1, brassMat);
    this.addSwappableSocket(backFace, 'back-spare-2', 0, -0.38, 0.1, brassMat);

    // Sliding Mahogany Door Panel + Tactile Brass Finger Handle
    this.backPanelGroup = new THREE.Group();
    this.backPanelGroup.position.set(0, 0.02, 0.19);

    const slideWood = new THREE.Mesh(new THREE.BoxGeometry(1.96, 1.66, 0.1), mahoganyMat);
    slideWood.castShadow = true;
    const slideBorder = new THREE.Mesh(new THREE.BoxGeometry(2.02, 1.72, 0.06), brassMat);
    slideBorder.position.z = -0.02;

    // Tactile brass handle pull + engraved arrow notches
    const handleBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.64, 0.14), brassMat);
    handleBar.position.set(-0.68, 0, 0.08);
    const handleRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.028, 10, 24), brassMat);
    handleRing.position.set(-0.68, 0, 0.15);

    // Hover highlight frame on sliding panel
    this.backPanelHighlight = new THREE.Mesh(
      new THREE.BoxGeometry(2.08, 1.78, 0.05),
      new THREE.MeshBasicMaterial({
        color: 0xffd26e,
        transparent: true,
        opacity: 0,
      }),
    );
    this.backPanelHighlight.position.z = 0.01;

    this.backPanelHitbox = new THREE.Mesh(
      new THREE.BoxGeometry(2.06, 1.76, 0.3),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    this.backPanelHitbox.userData = { interactType: 'back-panel' };

    this.backPanelGroup.add(
      slideWood,
      slideBorder,
      handleBar,
      handleRing,
      this.backPanelHighlight,
      this.backPanelHitbox,
    );
    backFace.add(this.backPanelGroup);

    // Brass dovetail guide rails above and below the sliding panel
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.09, 0.14), brassMat);
    railTop.position.set(0, 0.9, 0.14);
    const railBot = railTop.clone();
    railBot.position.y = -0.86;
    backFace.add(railTop, railBot);

    // =========================================================================
    // 6. TOP MECHANICAL SPLIT PETALS + LAYER 1 GLASS DOME + LAYER 3 CORE VAULT
    // =========================================================================
    const petalDirs: Array<[number, number]> = [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ];
    for (const [dx, dz] of petalDirs) {
      const pGroup = new THREE.Group();
      pGroup.position.set(dx * 0.74, CUBE_HALF - 0.06, dz * 0.74);

      const pWood = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.16, 1.44), mahoganyMat);
      pWood.castShadow = true;
      pWood.receiveShadow = true;
      const pTrim = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.06, 1.48), brassMat);
      pTrim.position.y = -0.06;
      pGroup.add(pWood, pTrim);

      this.vaultRoot.add(pGroup);
      this.topPetals.push({ group: pGroup, dirX: dx, dirZ: dz });
    }

    // Layer 1 Glass Dome + Trapped Brass Sphere on top of the cube
    this.domeGroup = new THREE.Group();
    this.domeGroup.position.set(0, CUBE_HALF + 0.02, 0);
    this.vaultRoot.add(this.domeGroup);

    const domeRim = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.055, 14, 36), brassMat);
    domeRim.rotation.x = Math.PI / 2;
    domeRim.position.y = 0.04;
    this.domeGroup.add(domeRim);

    const domeMat = new THREE.MeshPhysicalMaterial({
      color: 0x8beeff,
      emissive: 0x0b3e4f,
      emissiveIntensity: 0.25,
      roughness: 0.08,
      metalness: 0.04,
      transparent: true,
      opacity: 0.42,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      depthWrite: false,
    });
    this.domeMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.7, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2),
      domeMat,
    );
    this.domeMesh.position.y = 0.03;
    this.domeMesh.renderOrder = 5;
    this.domeGroup.add(this.domeMesh);

    this.domeWaterPool = new THREE.Mesh(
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
    this.domeWaterPool.position.y = 0.02;
    this.domeGroup.add(this.domeWaterPool);

    // Hero Brass Sphere starting inside the Top Glass Dome
    this.topSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 32, 24),
      new THREE.MeshPhysicalMaterial({
        color: 0xebc254,
        roughness: 0.18,
        metalness: 0.92,
        clearcoat: 0.35,
        envMapIntensity: 1.45,
      }),
    );
    this.topSphere.position.set(0, 0.3, 0);
    this.topSphere.castShadow = true;
    this.domeGroup.add(this.topSphere);

    this.topSphereRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.285, 0.015, 8, 28),
      darkBrassMat,
    );
    this.topSphere.add(this.topSphereRing);

    // =========================================================================
    // 7. LAYER 3 INNER CORE VAULT (Rises when top petals split open!)
    // =========================================================================
    this.coreAssembly = new THREE.Group();
    this.coreAssembly.position.set(0, -1.2, 0); // starts hidden inside cube, rises to +0.25
    this.coreAssembly.visible = false;
    this.vaultRoot.add(this.coreAssembly);

    // 4 Telescopic Brass Support Pillars
    for (const [sx, sz] of cornerSigns) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.2, 12), brassMat);
      strut.position.set(sx * 0.76, 1.55, sz * 0.76);
      this.coreAssembly.add(strut);
    }

    // Core Base Platform
    const coreBase = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.16, 1.72), darkBrassMat);
    coreBase.position.y = 0.56;
    this.coreAssembly.add(coreBase);

    // Glowing Core Lock (Apex Receptacle at y = 2.62)
    const lockCrown = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.05, 12, 32), brassMat);
    lockCrown.rotation.x = Math.PI / 2;
    lockCrown.position.y = 2.62;
    this.coreAssembly.add(lockCrown);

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
    this.coreAssembly.add(r1, r2, r3);
    this.coreLockRings.push(r1, r2, r3);

    this.coreLight = new THREE.PointLight(0x4ce8ff, 3.2, 6.5, 1.6);
    this.coreLight.position.set(0, 2.55, 0);
    this.coreAssembly.add(this.coreLight);

    // Cracked Translucent Glass Floor blocking the vertical shaft (y = 1.68)
    this.crackedFloorMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.44, 0.09, 1.44),
      new THREE.MeshPhysicalMaterial({
        map: this.textures.crackedGlassColor,
        bumpMap: this.textures.crackedGlassBump,
        bumpScale: 0.05,
        color: 0xa9eeff,
        roughness: 0.14,
        metalness: 0.05,
        transparent: true,
        opacity: 0.62,
        clearcoat: 1.0,
      }),
    );
    this.crackedFloorMesh.position.y = 1.68;
    this.coreAssembly.add(this.crackedFloorMesh);

    // Massive Dark Steel Block resting on top of the Cracked Glass Floor
    this.steelBlockGroup = new THREE.Group();
    this.steelBlockGroup.position.set(0, 2.08, 0);

    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x4b535e,
      bumpMap: this.textures.brassBump,
      bumpScale: 0.025,
      roughness: 0.38,
      metalness: 0.88,
    });
    const steelCore = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.66, 0.76), steelMat);
    steelCore.castShadow = true;
    const steelBand = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.14, 0.82), darkBrassMat);
    this.steelBlockGroup.add(steelCore, steelBand);
    this.coreAssembly.add(this.steelBlockGroup);

    // Waiting Brass Sphere inside the Core Shaft (directly beneath cracked glass floor)
    this.coreSphereGroup = new THREE.Group();
    this.coreSphereGroup.position.set(0, 1.02, 0);

    this.coreSphereMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.27, 32, 24),
      new THREE.MeshPhysicalMaterial({
        color: 0xebc254,
        roughness: 0.18,
        metalness: 0.92,
        clearcoat: 0.35,
      }),
    );
    this.coreSphereMesh.castShadow = true;

    this.coreMagneticHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.36, 0.02, 10, 32),
      new THREE.MeshBasicMaterial({
        color: 0x62f0ff,
        transparent: true,
        opacity: 0,
      }),
    );
    this.coreMagneticHalo.rotation.x = Math.PI / 2;

    this.coreSphereGroup.add(this.coreSphereMesh, this.coreMagneticHalo);
    this.coreAssembly.add(this.coreSphereGroup);

    // Layer 3 Rule Pair mounted cleanly on the front rim of the raised Core Vault
    const topRuleBar = new THREE.Group();
    topRuleBar.position.set(0, 1.48, 0.92);
    topRuleBar.rotation.x = -0.35; // tilted slightly upward for crisp readability
    const barBack = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.62, 0.08), darkBrassMat);
    topRuleBar.add(barBack);
    this.addSubjectPlate(topRuleBar, 'STEEL', -0.56, 0, 0.06);
    this.addBrassPlus(topRuleBar, 0, 0, 0.06, brassMat);
    this.addSwappableSocket(topRuleBar, 'top-steel-prop', 0.56, 0, 0.06, brassMat);
    this.coreAssembly.add(topRuleBar);
  }

  private addCarvedWallSlab(
    parent: THREE.Group,
    mahoganyMat: THREE.Material,
    brassMat: THREE.Material,
  ): void {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(2.96, 2.96, 0.12), mahoganyMat);
    slab.castShadow = true;
    slab.receiveShadow = true;
    parent.add(slab);

    // Inset brass molding border
    const borderH = new THREE.BoxGeometry(2.74, 0.07, 0.15);
    const bTop = new THREE.Mesh(borderH, brassMat);
    bTop.position.y = 1.36;
    const bBot = bTop.clone();
    bBot.position.y = -1.36;
    const borderV = new THREE.BoxGeometry(0.07, 2.74, 0.15);
    const bL = new THREE.Mesh(borderV, brassMat);
    bL.position.x = -1.36;
    const bR = bL.clone();
    bR.position.x = 1.36;
    parent.add(bTop, bBot, bL, bR);
  }

  private addSubjectPlate(
    parent: THREE.Group,
    word: SubjectPlateWord,
    x: number,
    y: number,
    z: number,
  ): void {
    const tex = this.textures.getPlateTexture(word, true, false);
    const sideMat = new THREE.MeshStandardMaterial({
      color: 0x3b2c1a,
      roughness: 0.4,
      metalness: 0.85,
    });
    const frontMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.36,
      metalness: 0.72,
    });
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.4, 0.07), [
      sideMat,
      sideMat,
      sideMat,
      sideMat,
      frontMat,
      sideMat,
    ]);
    plate.position.set(x, y, z);
    plate.castShadow = true;
    parent.add(plate);
  }

  private addBrassPlus(
    parent: THREE.Group,
    x: number,
    y: number,
    z: number,
    brassMat: THREE.Material,
  ): void {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.045, 0.05), brassMat);
    h.position.set(x, y, z);
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.18, 0.05), brassMat);
    v.position.set(x, y, z);
    parent.add(h, v);
  }

  private addSwappableSocket(
    parent: THREE.Group,
    socketId: SocketId,
    x: number,
    y: number,
    z: number,
    brassMat: THREE.Material,
  ): void {
    const state = this.sockets.get(socketId)!;
    const mountGroup = new THREE.Group();
    mountGroup.position.set(x, y, z);

    // Recessed brass socket bezel
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.48, 0.04), brassMat);
    bezel.position.z = -0.02;
    mountGroup.add(bezel);

    const plateGroup = new THREE.Group();
    const sideMat = new THREE.MeshStandardMaterial({
      color: 0x9b7430,
      roughness: 0.28,
      metalness: 0.9,
    });
    const frontMat = new THREE.MeshStandardMaterial({
      map: this.textures.getPlateTexture(state.word, false, false),
      roughness: 0.3,
      metalness: 0.78,
    });

    const faceMesh = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.4, 0.08), [
      sideMat,
      sideMat,
      sideMat,
      sideMat,
      frontMat,
      sideMat,
    ]);
    faceMesh.castShadow = true;
    plateGroup.add(faceMesh);

    const frameGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.98, 0.46, 0.04),
      new THREE.MeshBasicMaterial({
        color: 0x62f0ff,
        transparent: true,
        opacity: 0,
      }),
    );
    frameGlow.position.z = -0.015;
    plateGroup.add(frameGlow);

    const hitbox = new THREE.Mesh(
      new THREE.BoxGeometry(1.04, 0.54, 0.28),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hitbox.userData = { interactType: 'socket', socketId };
    plateGroup.add(hitbox);

    mountGroup.add(plateGroup);
    parent.add(mountGroup);

    this.socketVisuals.set(socketId, {
      socketId,
      mountGroup,
      plateGroup,
      faceMesh,
      frameGlow,
      hitbox,
      swapPulse: 0,
    });
  }

  private refreshPlateFace(socketId: SocketId): void {
    const state = this.sockets.get(socketId);
    const vis = this.socketVisuals.get(socketId);
    if (!state || !vis) return;

    const isGlowingRule =
      (socketId === 'front-glass-prop' && state.word === 'LIQUID') ||
      (socketId === 'left-shadow-prop' && state.word === 'SOLID') ||
      (socketId === 'left-gear-prop' && state.word === 'MAGNETIC') ||
      (socketId === 'top-steel-prop' && state.word === 'HEAVY') ||
      (socketId === 'front-sphere-prop' && state.word === 'MAGNETIC');

    const mats = vis.faceMesh.material as THREE.MeshStandardMaterial[];
    mats[4].map = this.textures.getPlateTexture(state.word, false, isGlowingRule);
    mats[4].emissive.setHex(isGlowingRule ? 0x165260 : 0x000000);
    mats[4].emissiveIntensity = isGlowingRule ? 0.55 : 0;
    mats[4].needsUpdate = true;
  }

  private evaluateVaultRules(): void {
    // Refresh glowing active state on all sockets
    this.sockets.forEach((_, id) => this.refreshPlateFace(id));

    const glassProp = this.sockets.get('front-glass-prop')!.word;
    const sphereProp = this.sockets.get('front-sphere-prop')!.word;
    const shadowProp = this.sockets.get('left-shadow-prop')!.word;
    const gearProp = this.sockets.get('left-gear-prop')!.word;
    const steelProp = this.sockets.get('top-steel-prop')!.word;

    // LAYER 1 TRIGGER: [GLASS] + [LIQUID]
    if (!this.layer1Solved && glassProp === 'LIQUID') {
      this.layer1Solved = true;
      this.audio.playGlassMelt();
      this.spawnBurst(new THREE.Vector3(0, CUBE_HALF + 0.35, 0), 'water');
    }

    // LAYER 2 SUB-TRIGGERS (only active once Layer 2 unlocked)
    if (this.layer >= 2 && !this.layer2Solved) {
      if (shadowProp === 'SOLID' && this.shadowSolidT < 0.1) {
        this.audio.playShadowSolidify();
      }
      if (gearProp === 'MAGNETIC') {
        this.audio.playGearWhir();
      }
    }

    // LAYER 3 SUB-TRIGGERS (only active once Layer 3 unlocked)
    if (this.layer >= 3 && !this.vaultCompleted) {
      if (!this.steelSmashed && steelProp === 'HEAVY') {
        this.steelSmashed = true;
        this.screenShake = 0.38;
        this.audio.playGlassShatter();
        this.crackedFloorMesh.visible = false;
        this.spawnBurst(new THREE.Vector3(0, 1.9, 0), 'glass');
      }
      if (this.steelSmashed && sphereProp === 'MAGNETIC' && this.coreSphereRiseT === 0) {
        this.audio.playVaultComplete();
      }
    }
  }

  public resetVault(): void {
    this.audio.playSelect();
    this.initVaultState();
    this.buildMechanicalCube();
    this.focusCamera(new THREE.Vector3(4.5, 3.3, 5.1), new THREE.Vector3(0, 0.3, 0));
    this.emitHud();
  }

  public toggleMute(): void {
    this.audio.muted = !this.audio.muted;
    this.emitHud();
  }

  private focusCamera(pos: THREE.Vector3, target: THREE.Vector3): void {
    this.camGoalPos = pos.clone();
    this.camGoalTarget = target.clone();
  }

  private handleSocketClick(socketId: SocketId): void {
    if (this.vaultCompleted) return;
    const state = this.sockets.get(socketId);
    if (!state || !state.unlocked) return;

    if (!this.selectedSocketId) {
      this.selectedSocketId = socketId;
      this.audio.playSelect();
      this.emitHud();
      return;
    }

    if (this.selectedSocketId === socketId) {
      this.selectedSocketId = null;
      this.audio.playSelect();
      this.emitHud();
      return;
    }

    // Swap property words between the two brass plates!
    const a = this.sockets.get(this.selectedSocketId)!;
    const b = state;
    const tmp = a.word;
    a.word = b.word;
    b.word = tmp;

    const visA = this.socketVisuals.get(a.socketId);
    const visB = this.socketVisuals.get(b.socketId);
    if (visA) visA.swapPulse = 1;
    if (visB) visB.swapPulse = 1;

    this.selectedSocketId = null;
    this.audio.playPlateSwap();
    this.evaluateVaultRules();
    this.emitHud();
  }

  private handleBackPanelClick(): void {
    if (this.vaultCompleted) return;
    this.backPanelOpen = !this.backPanelOpen;
    this.audio.playWoodSlide();
    this.sockets.get('back-spare-1')!.unlocked = this.backPanelOpen;
    this.sockets.get('back-spare-2')!.unlocked = this.backPanelOpen;
    if (!this.backPanelOpen && (this.selectedSocketId === 'back-spare-1' || this.selectedSocketId === 'back-spare-2')) {
      this.selectedSocketId = null;
    }
    this.emitHud();
  }

  private spawnBurst(origin: THREE.Vector3, kind: 'water' | 'glass' | 'victory'): void {
    const count = kind === 'victory' ? 88 : kind === 'glass' ? 46 : 38;
    for (let i = 0; i < count; i++) {
      const color =
        kind === 'victory'
          ? i % 2 === 0
            ? 0x69f2ff
            : 0xf4c45c
          : kind === 'glass'
            ? i % 3 === 0
              ? 0xdcf9ff
              : 0x62d6f0
            : 0x45d3f5;

      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: kind === 'victory' ? color : kind === 'glass' ? 0x1b6d85 : 0x0e4f68,
        emissiveIntensity: kind === 'victory' ? 1.1 : 0.45,
        roughness: 0.14,
        metalness: kind === 'victory' ? 0.7 : 0.1,
        transparent: true,
        opacity: 0.95,
      });

      const mesh = new THREE.Mesh(kind === 'water' ? this.dropGeo : this.shardGeo, mat);
      const s0 =
        kind === 'victory'
          ? 0.6 + Math.random() * 1.1
          : kind === 'glass'
            ? 0.7 + Math.random() * 1.25
            : 0.65 + Math.random() * 0.85;
      mesh.scale.setScalar(s0);
      mesh.position.set(
        origin.x + (Math.random() - 0.5) * 0.6,
        origin.y + (Math.random() - 0.5) * 0.25,
        origin.z + (Math.random() - 0.5) * 0.6,
      );

      const ang = Math.random() * Math.PI * 2;
      const spd =
        kind === 'victory'
          ? 1.6 + Math.random() * 3.4
          : kind === 'glass'
            ? 1.4 + Math.random() * 2.8
            : 0.8 + Math.random() * 1.5;
      const up =
        kind === 'victory'
          ? 2.6 + Math.random() * 3.8
          : kind === 'glass'
            ? 1.8 + Math.random() * 2.4
            : 0.9 + Math.random() * 1.5;

      this.particlesGroup.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(Math.cos(ang) * spd, up, Math.sin(ang) * spd),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 10,
        ),
        life: 0,
        maxLife: kind === 'victory' ? 1.8 + Math.random() * 0.9 : 0.95 + Math.random() * 0.55,
        gravity: kind === 'water' ? 6.2 : 7.8,
        scale0: s0,
      });
    }
  }

  private getInteractables(): THREE.Object3D[] {
    const list: THREE.Object3D[] = [this.backPanelHitbox];
    this.socketVisuals.forEach((vis, id) => {
      const st = this.sockets.get(id);
      if (st?.unlocked) list.push(vis.hitbox);
    });
    return list;
  }

  private raycastInteractable(
    clientX: number,
    clientY: number,
  ): { type: 'socket'; id: SocketId } | { type: 'back-panel' } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(_pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.getInteractables(), false);
    if (hits.length === 0) return null;

    // Only accept hits whose local +Z normal faces the camera (never click through the cube)
    for (const hit of hits) {
      hit.object.getWorldQuaternion(_quatTmp);
      _vA.set(0, 0, 1).applyQuaternion(_quatTmp);
      _vB.subVectors(this.camera.position, hit.point).normalize();
      if (_vA.dot(_vB) < 0.15) continue;

      const data = hit.object.userData;
      if (data.interactType === 'back-panel') {
        return { type: 'back-panel' };
      }
      if (data.interactType === 'socket' && data.socketId) {
        return { type: 'socket', id: data.socketId as SocketId };
      }
    }
    return null;
  }

  private handlePointerDown(e: PointerEvent): void {
    this.pointerDownPos.set(e.clientX, e.clientY);
  }

  private handlePointerUp(e: PointerEvent): void {
    const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (dist > 7) return;
    const hit = this.raycastInteractable(e.clientX, e.clientY);
    if (!hit) return;
    if (hit.type === 'back-panel') {
      this.handleBackPanelClick();
    } else if (hit.type === 'socket') {
      this.handleSocketClick(hit.id);
    }
  }

  private handlePointerMove(e: PointerEvent): void {
    const now = performance.now();
    if (now - this.lastHoverMs < 40) return;
    this.lastHoverMs = now;

    this.hoveredHit = this.raycastInteractable(e.clientX, e.clientY);
    this.renderer.domElement.style.cursor = this.hoveredHit ? 'pointer' : 'grab';
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private emitHud(): void {
    const selected = this.selectedSocketId ? this.sockets.get(this.selectedSocketId) : null;
    this.onHudChange({
      layer: this.layer,
      completed: this.vaultCompleted,
      selectedSocketId: this.selectedSocketId,
      selectedWord: selected ? selected.word : null,
      muted: this.audio.muted,
      backPanelOpen: this.backPanelOpen,
    });
  }

  private updateScene(dt: number, elapsed: number): void {
    // 1. Layer 1 Animation: Glass Dome melt & Brass Sphere dropping into chute
    if (this.layer1Solved) {
      this.domeMeltT = Math.min(1, this.domeMeltT + dt * 1.65);
      const inv = 1 - this.domeMeltT;
      this.domeMesh.visible = inv > 0.04;
      this.domeMesh.scale.set(1 + this.domeMeltT * 0.14, Math.max(0.03, inv), 1 + this.domeMeltT * 0.14);

      const poolMat = this.domeWaterPool.material as THREE.MeshPhysicalMaterial;
      poolMat.opacity = Math.sin(this.domeMeltT * Math.PI) * 0.72;
      this.domeWaterPool.scale.setScalar(0.6 + this.domeMeltT * 0.55);

      if (this.domeMeltT > 0.45 && this.layer1DropT < 1) {
        this.layer1DropT = Math.min(1, this.layer1DropT + dt * 0.95);
        const t = this.layer1DropT;
        if (t < 0.5) {
          // Roll right toward chute entry
          const p = t / 0.5;
          this.topSphere.position.set(p * 1.48, 0.3, 0);
          this.topSphere.rotation.z = -p * 4.5;
        } else {
          // Drop down the Right Face glass sight-chute
          const p = (t - 0.5) / 0.5;
          this.topSphere.position.set(1.66, 0.3 - p * 1.9, 0);
        }

        if (this.layer1DropT >= 1 && this.layer === 1) {
          this.topSphere.visible = false;
          this.layer = 2;
          this.layer2Sphere.visible = true;
          this.sockets.get('left-shadow-prop')!.unlocked = true;
          this.sockets.get('left-gear-prop')!.unlocked = true;
          this.audio.playCompartmentOpen();
          this.focusCamera(new THREE.Vector3(-5.1, 1.5, 2.5), new THREE.Vector3(0, 0.05, 0));
          this.emitHud();
        }
      }
    }

    // 2. Layer 2 Left Shutter Doors sliding open
    const targetLeftDoor = this.layer >= 2 ? 1 : 0;
    this.leftDoorOpenT = THREE.MathUtils.damp(this.leftDoorOpenT, targetLeftDoor, 4.5, dt);
    this.leftDoorTop.position.x = -this.leftDoorOpenT * 1.38;
    this.leftDoorBottom.position.x = this.leftDoorOpenT * 1.38;
    const doorsVisible = this.leftDoorOpenT < 0.97;
    this.leftDoorTop.visible = doorsVisible;
    this.leftDoorBottom.visible = doorsVisible;

    // 3. Back Face Interactive Sliding Mahogany Panel
    const targetBackOpen = this.backPanelOpen ? 1 : 0;
    this.backPanelOpenT = THREE.MathUtils.damp(this.backPanelOpenT, targetBackOpen, 7.5, dt);
    this.backPanelGroup.position.x = this.backPanelOpenT * 1.92;
    const bpHlMat = this.backPanelHighlight.material as THREE.MeshBasicMaterial;
    const isHoveringBack = this.hoveredHit?.type === 'back-panel';
    bpHlMat.opacity = THREE.MathUtils.damp(bpHlMat.opacity, isHoveringBack ? 0.58 : 0, 12, dt);

    // 4. Layer 2 Shadow Bridge Solidification + Magnetized Spinning Gears
    const shadowSolid = this.layer >= 2 && this.sockets.get('left-shadow-prop')!.word === 'SOLID';
    const gearMagnetic = this.layer >= 2 && this.sockets.get('left-gear-prop')!.word === 'MAGNETIC';

    this.shadowSolidT = THREE.MathUtils.damp(this.shadowSolidT, shadowSolid ? 1 : 0, 5.5, dt);
    const sbMat = this.shadowBridgeMesh.material as THREE.MeshStandardMaterial;
    sbMat.opacity = 0.24 + this.shadowSolidT * 0.74;
    sbMat.emissiveIntensity = 0.15 + this.shadowSolidT * 0.95;
    (this.shadowBridgeRim.material as THREE.MeshBasicMaterial).opacity =
      0.08 + this.shadowSolidT * 0.72;

    // Gear rust -> magnetized bright steel-brass transition + rotation
    _colorTmp.setHex(gearMagnetic ? 0xb4d6e8 : 0x7d452c);
    this.gearMat.color.lerp(_colorTmp, Math.min(1, dt * 4));
    this.gearMat.roughness = THREE.MathUtils.damp(this.gearMat.roughness, gearMagnetic ? 0.24 : 0.88, 5, dt);
    this.gearMat.metalness = THREE.MathUtils.damp(this.gearMat.metalness, gearMagnetic ? 0.92 : 0.35, 5, dt);
    this.gearMat.emissive.setHex(gearMagnetic ? 0x124c60 : 0x000000);

    const arcMat = this.magnetArcMesh.material as THREE.MeshBasicMaterial;
    arcMat.opacity = gearMagnetic ? 0.35 + Math.sin(elapsed * 28) * 0.22 : 0;

    if (gearMagnetic || this.vaultCompleted) {
      const spinSpeed = this.vaultCompleted ? 3.2 : 2.3;
      for (const g of this.gears) {
        g.mesh.rotation.z += dt * spinSpeed * g.ratio;
      }
    }

    // Sphere rolling across Shadow Bridge once BOTH rules are satisfied
    if (this.layer === 2 && !this.layer2Solved && shadowSolid && gearMagnetic) {
      this.layer2CrossT = Math.min(1, this.layer2CrossT + dt * 0.65);
      const ease = this.layer2CrossT * this.layer2CrossT * (3 - 2 * this.layer2CrossT);
      this.layer2Sphere.position.x = -0.92 + ease * 1.84;
      this.layer2Sphere.rotation.z = -ease * 6.5;

      if (this.layer2CrossT >= 1) {
        this.layer2Solved = true;
        this.layer2Sphere.visible = false;
        this.layer = 3;
        this.coreAssembly.visible = true;
        this.domeGroup.visible = false;
        this.sockets.get('top-steel-prop')!.unlocked = true;
        this.audio.playCompartmentOpen();
        this.focusCamera(new THREE.Vector3(3.5, 4.9, 4.6), new THREE.Vector3(0, 1.45, 0));
        this.emitHud();
      }
    }

    // 5. Layer 3 Mechanical Top Split & Inner Core Vault Ascent
    if (this.layer >= 3) {
      this.topSplitT = THREE.MathUtils.damp(this.topSplitT, 1, 3.8, dt);
      for (const p of this.topPetals) {
        p.group.position.x = p.dirX * (0.74 + this.topSplitT * 0.82);
        p.group.position.z = p.dirZ * (0.74 + this.topSplitT * 0.82);
        p.group.rotation.z = -p.dirX * this.topSplitT * 0.35;
        p.group.rotation.x = p.dirZ * this.topSplitT * 0.35;
      }

      this.coreRiseT = THREE.MathUtils.damp(this.coreRiseT, 1, 3.4, dt);
      this.coreAssembly.position.y = -1.2 + this.coreRiseT * 1.55;

      // Rotate glowing Core Lock concentric rings
      const ringSpeed = this.vaultCompleted ? 2.6 : 0.9;
      if (this.coreLockRings.length === 3) {
        this.coreLockRings[0].rotation.x = elapsed * ringSpeed;
        this.coreLockRings[0].rotation.y = elapsed * ringSpeed * 0.7;
        this.coreLockRings[1].rotation.y = -elapsed * ringSpeed * 1.2;
        this.coreLockRings[1].rotation.z = elapsed * ringSpeed * 0.5;
        this.coreLockRings[2].rotation.x = Math.PI / 2 + Math.sin(elapsed * 1.8) * 0.25;
      }
      this.coreLight.intensity = (this.vaultCompleted ? 5.2 : 3.1) + Math.sin(elapsed * 3.8) * 0.5;

      // Steel block smashing downward out of the shaft
      if (this.steelSmashed) {
        this.steelDropT = Math.min(1, this.steelDropT + dt * 2.2);
        const dropEase = this.steelDropT * this.steelDropT;
        this.steelBlockGroup.position.y = 2.08 - dropEase * 2.6;
        this.steelBlockGroup.position.z = -dropEase * 0.55;
        this.steelBlockGroup.rotation.x = -dropEase * 0.65;
        this.steelBlockGroup.visible = this.steelDropT < 0.92;
      }

      // Sphere magnetic levitation into the Core Lock!
      const sphereMagnetic = this.sockets.get('front-sphere-prop')!.word === 'MAGNETIC';
      const haloMat = this.coreMagneticHalo.material as THREE.MeshBasicMaterial;
      haloMat.opacity = THREE.MathUtils.damp(haloMat.opacity, sphereMagnetic ? 0.8 : 0, 8, dt);
      this.coreMagneticHalo.rotation.z = elapsed * 3.5;

      if (sphereMagnetic && !this.steelSmashed) {
        // Eagerly floats right underneath the cracked glass floor showing it wants to rise!
        this.coreSphereGroup.position.y = THREE.MathUtils.damp(
          this.coreSphereGroup.position.y,
          1.34 + Math.sin(elapsed * 7) * 0.03,
          8,
          dt,
        );
      } else if (sphereMagnetic && this.steelSmashed && !this.vaultCompleted) {
        this.coreSphereRiseT = Math.min(1, this.coreSphereRiseT + dt * 0.82);
        const riseEase = this.coreSphereRiseT * this.coreSphereRiseT * (3 - 2 * this.coreSphereRiseT);
        this.coreSphereGroup.position.y = 1.02 + riseEase * 1.6;
        this.coreSphereMesh.rotation.y += dt * 4.5;

        if (this.coreSphereRiseT >= 1) {
          this.vaultCompleted = true;
          this.selectedSocketId = null;
          this.spawnBurst(new THREE.Vector3(0, 2.95, 0), 'victory');
          this.focusCamera(new THREE.Vector3(5.6, 4.7, 5.9), new THREE.Vector3(0, 1.0, 0));
          this.emitHud();
        }
      }
    }

    // 6. Grand Finale Mechanical Unfolding Animation!
    if (this.vaultCompleted) {
      this.unfoldT = THREE.MathUtils.damp(this.unfoldT, 1, 2.6, dt);
      const angle = this.unfoldT * 1.12; // ~64 degrees mechanical lotus bloom
      this.frontHinge.rotation.x = angle;
      this.backHinge.rotation.x = -angle;
      this.rightHinge.rotation.z = -angle;
      this.leftHinge.rotation.z = angle;

      // Gentle victorious floating hover of the locked sphere
      this.coreSphereGroup.position.y = 2.62 + Math.sin(elapsed * 3.4) * 0.06;
    }

    // 7. Progressive Cyan Rune Column Glow
    const runeIntensity =
      this.vaultCompleted
        ? 2.2 + Math.sin(elapsed * 4.5) * 0.4
        : 0.45 + (this.layer - 1) * 0.5 + Math.sin(elapsed * 2.5) * 0.14;
    for (const m of this.runeStripMats) {
      m.emissiveIntensity = runeIntensity;
    }

    // 8. Interactive Brass Plate Hover, Selection Lift & Swap Pulse
    this.socketVisuals.forEach((vis, id) => {
      const isSelected = this.selectedSocketId === id;
      const isHovered = this.hoveredHit?.type === 'socket' && this.hoveredHit.id === id;
      const isCandidate = Boolean(
        this.selectedSocketId &&
          this.selectedSocketId !== id &&
          this.sockets.get(id)?.unlocked,
      );

      if (vis.swapPulse > 0) {
        vis.swapPulse = Math.max(0, vis.swapPulse - dt * 3.6);
      }

      const targetZ =
        (isSelected ? 0.13 : isHovered ? 0.055 : 0) + Math.sin(vis.swapPulse * Math.PI) * 0.16;
      vis.plateGroup.position.z = THREE.MathUtils.damp(vis.plateGroup.position.z, targetZ, 15, dt);

      const gMat = vis.frameGlow.material as THREE.MeshBasicMaterial;
      if (isSelected) {
        gMat.color.setHex(0xffd269);
        gMat.opacity = THREE.MathUtils.damp(gMat.opacity, 0.9, 14, dt);
      } else if (isCandidate) {
        gMat.color.setHex(0x62f0ff);
        gMat.opacity = THREE.MathUtils.damp(gMat.opacity, isHovered ? 0.85 : 0.35, 12, dt);
      } else if (isHovered) {
        gMat.color.setHex(0xf4cf7e);
        gMat.opacity = THREE.MathUtils.damp(gMat.opacity, 0.55, 14, dt);
      } else {
        gMat.opacity = THREE.MathUtils.damp(gMat.opacity, 0, 12, dt);
      }
    });

    // 9. Update Particle Bursts
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particlesGroup.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += p.rotVel.x * dt;
      p.mesh.rotation.y += p.rotVel.y * dt;
      p.mesh.rotation.z += p.rotVel.z * dt;
      const frac = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(p.scale0 * frac);
      (p.mesh.material as THREE.MeshStandardMaterial).opacity = frac;
    }

    // 10. Smooth Camera Focus Transitions & Impact Shake
    if (this.camGoalPos && this.camGoalTarget) {
      const k = 3.2;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.camGoalPos.x, k, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.camGoalPos.y, k, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.camGoalPos.z, k, dt);

      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, this.camGoalTarget.x, k, dt);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, this.camGoalTarget.y, k, dt);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, this.camGoalTarget.z, k, dt);

      if (
        this.camera.position.distanceTo(this.camGoalPos) < 0.06 &&
        this.controls.target.distanceTo(this.camGoalTarget) < 0.04
      ) {
        this.camGoalPos = null;
        this.camGoalTarget = null;
      }
    }

    if (this.screenShake > 0.001) {
      this.screenShake = Math.max(0, this.screenShake - dt * 1.4);
      const m = this.screenShake * 0.16;
      _vB.set((Math.random() - 0.5) * m, (Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
      this.controls.target.add(_vB);
    }

    this.controls.update();
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop(): void {
    this.clock.start();
    const tick = () => {
      if (this.disposed) return;
      const dt = Math.min(0.05, this.clock.getDelta());
      this.updateScene(dt, this.clock.elapsedTime);
      this.renderer.render(this.scene, this.camera);
      if (this.isSoftwareGl) this.afterDraw(tick);
      else this.frameId = requestAnimationFrame(tick);
    };
    tick();
  }

  private stopLoop(): void {
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
  }

  private disposeGroup(group: THREE.Group): void {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      child.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          if (m.geometry !== this.shardGeo && m.geometry !== this.dropGeo) {
            m.geometry?.dispose();
          }
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          for (const mat of mats) mat?.dispose();
        }
      });
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.stopLoop();
    window.removeEventListener('resize', this.onResizeBound);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDownBound);
    this.renderer.domElement.removeEventListener('pointerup', this.onPointerUpBound);
    this.renderer.domElement.removeEventListener('pointermove', this.onPointerMoveBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.disposeGroup(this.vaultRoot);
    this.disposeGroup(this.particlesGroup);
    this.shardGeo.dispose();
    this.dropGeo.dispose();
    this.textures.dispose();
    this.controls.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
