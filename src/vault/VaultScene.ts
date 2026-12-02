import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { VaultAudio } from './audio';
import {
  BurstKind,
  CUBE_HALF,
  CustomInteractable,
  VaultBuildHost,
  VaultChapterController,
} from './builders/shared';
import { buildVault1Brass } from './builders/vault1Brass';
import { buildVault2Frost } from './builders/vault2Frost';
import { buildVault3Obsidian } from './builders/vault3Obsidian';
import { loadMasterSave, recordVaultCompletion, writeMasterSave } from './save';
import { createVaultTextures, VaultTextureSet } from './textures';
import {
  MasterSaveData,
  PlateSocketState,
  PlateTheme,
  PropertyPlateWord,
  SubjectPlateWord,
  VAULT_CATALOG,
  VaultHudSnapshot,
  VaultId,
  VaultLayer,
} from './types';

const _pointer = new THREE.Vector2();
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _quatTmp = new THREE.Quaternion();

interface SocketVisual {
  socketId: string;
  plateGroup: THREE.Group;
  faceMesh: THREE.Mesh;
  frameGlow: THREE.Mesh;
  hitbox: THREE.Mesh;
  swapPulse: number;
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

  // Dynamic studio lights adjusted per Vault chapter theme
  private spotLight!: THREE.SpotLight;
  private warmRim!: THREE.DirectionalLight;
  private coolFill!: THREE.DirectionalLight;
  private pedestalCollarMat!: THREE.MeshStandardMaterial;

  // Persistent save & chapter state
  private save: MasterSaveData;
  private vaultId: VaultId = 1;
  private theme: PlateTheme = 'brass';
  private layer: VaultLayer = 1;
  private completed = false;
  private chapterController: VaultChapterController | null = null;

  // Scene groups
  private vaultRoot = new THREE.Group();
  private particlesGroup = new THREE.Group();

  // Interactive elements for current Vault
  private sockets = new Map<string, PlateSocketState>();
  private socketVisuals = new Map<string, SocketVisual>();
  private customInteractables = new Map<string, CustomInteractable>();
  private selectedSocketId: string | null = null;
  private hoveredHit: { type: 'socket'; id: string } | { type: 'custom'; id: string } | null = null;

  // Camera transitions & impact shake
  private camGoalPos: THREE.Vector3 | null = null;
  private camGoalTarget: THREE.Vector3 | null = null;
  private screenShake = 0;

  // Touch & mouse drag-vs-tap discrimination
  private raycaster = new THREE.Raycaster();
  private activePointers = new Set<number>();
  private pointerDownPos = new THREE.Vector2();
  private pointerDownTime = 0;
  private tapCandidatePointerId: number | null = null;
  private lastHoverMs = 0;

  // Particles
  private particles: Particle[] = [];
  private shardGeo = new THREE.OctahedronGeometry(0.08, 0);
  private dropGeo = new THREE.SphereGeometry(0.048, 10, 8);

  // Render loop
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;

  private onResizeBound: () => void;
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerUpBound: (e: PointerEvent) => void;
  private onPointerCancelBound: (e: PointerEvent) => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;

  constructor(container: HTMLElement, onHudChange: (snap: VaultHudSnapshot) => void) {
    this.container = container;
    this.onHudChange = onHudChange;

    this.save = loadMasterSave();
    this.audio.muted = this.save.muted;
    this.vaultId = this.save.currentVault;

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
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c0e12);
    this.scene.fog = new THREE.FogExp2(0x0c0e12, 0.04);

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

    this.loadVault(this.vaultId, false);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.onResizeBound = this.handleResize.bind(this);
    this.onPointerDownBound = this.handlePointerDown.bind(this);
    this.onPointerUpBound = this.handlePointerUp.bind(this);
    this.onPointerCancelBound = this.handlePointerCancel.bind(this);
    this.onPointerMoveBound = this.handlePointerMove.bind(this);
    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
      this.stopLoop();
    };
    this.onContextRestoredBound = () => this.startLoop();

    window.addEventListener('resize', this.onResizeBound);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDownBound);
    this.renderer.domElement.addEventListener('pointerup', this.onPointerUpBound);
    this.renderer.domElement.addEventListener('pointercancel', this.onPointerCancelBound);
    this.renderer.domElement.addEventListener('pointermove', this.onPointerMoveBound);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.startLoop();
  }

  private buildStudioLighting(): void {
    const hemi = new THREE.HemisphereLight(0x8faac8, 0x2c1b12, 0.76);
    this.scene.add(hemi);

    this.spotLight = new THREE.SpotLight(0xffe6c4, 48, 26, Math.PI / 4.2, 0.52, 1.6);
    this.spotLight.position.set(1.8, 9.2, 2.2);
    this.spotLight.target.position.set(0, 0, 0);
    this.spotLight.castShadow = !this.isSoftwareGl;
    this.spotLight.shadow.mapSize.width = 2048;
    this.spotLight.shadow.mapSize.height = 2048;
    this.spotLight.shadow.camera.near = 3;
    this.spotLight.shadow.camera.far = 18;
    this.spotLight.shadow.bias = -0.0004;
    this.spotLight.shadow.normalBias = 0.02;
    this.scene.add(this.spotLight, this.spotLight.target);

    this.warmRim = new THREE.DirectionalLight(0xffb566, 1.35);
    this.warmRim.position.set(5.5, 4.0, -5.5);
    this.scene.add(this.warmRim);

    this.coolFill = new THREE.DirectionalLight(0x7cc8e8, 0.85);
    this.coolFill.position.set(-6.0, 2.4, 3.5);
    this.scene.add(this.coolFill);

    const backFill = new THREE.DirectionalLight(0xd9c2a8, 0.75);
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
    this.pedestalCollarMat = new THREE.MeshStandardMaterial({
      map: this.textures.brassColor,
      bumpMap: this.textures.brassBump,
      bumpScale: 0.015,
      roughness: 0.24,
      metalness: 0.92,
    });

    const topPlinth = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.68, 0.42, 8), graniteMat);
    topPlinth.position.y = -CUBE_HALF - 0.21;
    topPlinth.receiveShadow = true;
    pedestal.add(topPlinth);

    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(2.18, 0.045, 12, 48),
      this.pedestalCollarMat,
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.y = -CUBE_HALF - 0.005;
    pedestal.add(collar);

    const column = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.6, 2.8, 8), graniteMat);
    column.position.y = -CUBE_HALF - 1.8;
    column.receiveShadow = true;
    pedestal.add(column);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(18, 48),
      new THREE.MeshStandardMaterial({ color: 0x0b0d11, roughness: 0.94, metalness: 0.05 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -CUBE_HALF - 3.18;
    floor.receiveShadow = true;
    pedestal.add(floor);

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

  private applyThemeAtmosphere(id: VaultId): void {
    if (id === 1) {
      this.theme = 'brass';
      this.scene.background = new THREE.Color(0x0c0e12);
      this.scene.fog = new THREE.FogExp2(0x0c0e12, 0.04);
      this.spotLight.color.setHex(0xffe6c4);
      this.warmRim.color.setHex(0xffb566);
      this.coolFill.color.setHex(0x7cc8e8);
      this.pedestalCollarMat.color.setHex(0xd4a44e);
    } else if (id === 2) {
      this.theme = 'frost';
      this.scene.background = new THREE.Color(0x080d15);
      this.scene.fog = new THREE.FogExp2(0x080d15, 0.042);
      this.spotLight.color.setHex(0xdcf3ff);
      this.warmRim.color.setHex(0xff8433);
      this.coolFill.color.setHex(0x66cfff);
      this.pedestalCollarMat.color.setHex(0x9a7a5c);
    } else {
      this.theme = 'obsidian';
      this.scene.background = new THREE.Color(0x0b0812);
      this.scene.fog = new THREE.FogExp2(0x0b0812, 0.042);
      this.spotLight.color.setHex(0xebe0ff);
      this.warmRim.color.setHex(0xc45cff);
      this.coolFill.color.setHex(0x9ea8d8);
      this.pedestalCollarMat.color.setHex(0xb8b4cc);
    }
  }

  public loadVault(id: VaultId, playClick = true): void {
    if (!this.save.unlockedVaults.includes(id)) return;
    if (playClick) this.audio.playSelect();

    this.vaultId = id;
    this.save = { ...this.save, currentVault: id };
    writeMasterSave(this.save);

    this.layer = 1;
    this.completed = false;
    this.selectedSocketId = null;
    this.hoveredHit = null;
    this.sockets.clear();
    this.socketVisuals.clear();
    this.customInteractables.clear();
    this.disposeGroup(this.vaultRoot);

    this.applyThemeAtmosphere(id);

    const host: VaultBuildHost = {
      root: this.vaultRoot,
      textures: this.textures,
      audio: this.audio,
      theme: this.theme,
      addSocket: this.addSocket.bind(this),
      addSubjectPlate: this.addSubjectPlate.bind(this),
      addPlus: this.addPlus.bind(this),
      addCarvedWallSlab: this.addCarvedWallSlab.bind(this),
      registerCustomInteractable: (item) => {
        item.hitbox.userData = { interactType: 'custom', customId: item.id };
        this.customInteractables.set(item.id, item);
      },
      getSocketWord: (socketId) => this.sockets.get(socketId)?.word,
      setSocketUnlocked: (socketId, unlocked) => {
        const st = this.sockets.get(socketId);
        if (!st) return;
        st.unlocked = unlocked;
        if (!unlocked && this.selectedSocketId === socketId) {
          this.selectedSocketId = null;
          this.emitHud();
        }
      },
      spawnBurst: this.spawnBurst.bind(this),
      focusCamera: this.focusCamera.bind(this),
      setScreenShake: (amt) => {
        this.screenShake = Math.max(this.screenShake, amt);
      },
      setLayer: (nextLayer) => {
        this.layer = nextLayer;
        this.emitHud();
      },
      markCompleted: () => {
        this.completed = true;
        this.selectedSocketId = null;
        this.save = recordVaultCompletion(this.save, this.vaultId);
        this.emitHud();
      },
    };

    if (id === 1) {
      this.chapterController = buildVault1Brass(host);
      this.focusCamera(new THREE.Vector3(4.5, 3.3, 5.1), new THREE.Vector3(0, 0.3, 0));
    } else if (id === 2) {
      this.chapterController = buildVault2Frost(host);
      this.focusCamera(new THREE.Vector3(3.4, 2.3, 5.4), new THREE.Vector3(0, 0.15, 0));
    } else {
      this.chapterController = buildVault3Obsidian(host);
      this.focusCamera(new THREE.Vector3(3.7, 4.3, 4.9), new THREE.Vector3(0, 0.55, 0));
    }

    this.emitHud();
  }

  public resetCurrentVault(): void {
    this.loadVault(this.vaultId, true);
  }

  public unlockAllVaults(): void {
    this.audio.playSelect();
    this.save = {
      ...this.save,
      unlockedVaults: [1, 2, 3],
    };
    writeMasterSave(this.save);
    this.emitHud();
  }

  public toggleMute(): void {
    this.audio.muted = !this.audio.muted;
    this.save = { ...this.save, muted: this.audio.muted };
    writeMasterSave(this.save);
    this.emitHud();
  }

  private addCarvedWallSlab(
    parent: THREE.Group,
    panelMat: THREE.Material,
    trimMat: THREE.Material,
  ): void {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(2.96, 2.96, 0.12), panelMat);
    slab.castShadow = true;
    slab.receiveShadow = true;
    parent.add(slab);

    const borderH = new THREE.BoxGeometry(2.74, 0.07, 0.15);
    const bTop = new THREE.Mesh(borderH, trimMat);
    bTop.position.y = 1.36;
    const bBot = bTop.clone();
    bBot.position.y = -1.36;
    const borderV = new THREE.BoxGeometry(0.07, 2.74, 0.15);
    const bL = new THREE.Mesh(borderV, trimMat);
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
    const tex = this.textures.getPlateTexture(word, true, this.theme, false);
    const sideColor =
      this.theme === 'brass' ? 0x3b2c1a : this.theme === 'frost' ? 0x263436 : 0x251b33;
    const sideMat = new THREE.MeshStandardMaterial({
      color: sideColor,
      roughness: 0.4,
      metalness: 0.82,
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

  private addPlus(
    parent: THREE.Group,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
  ): void {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.045, 0.05), mat);
    h.position.set(x, y, z);
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.18, 0.05), mat);
    v.position.set(x, y, z);
    parent.add(h, v);
  }

  private addSocket(
    parent: THREE.Group,
    def: PlateSocketState,
    x: number,
    y: number,
    z: number,
    bezelMat: THREE.Material,
  ): void {
    this.sockets.set(def.socketId, { ...def });

    const mountGroup = new THREE.Group();
    mountGroup.position.set(x, y, z);

    const bezel = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.48, 0.04), bezelMat);
    bezel.position.z = -0.02;
    mountGroup.add(bezel);

    const plateGroup = new THREE.Group();
    const sideColor =
      this.theme === 'brass' ? 0x9b7430 : this.theme === 'frost' ? 0x627a75 : 0x5d4580;
    const sideMat = new THREE.MeshStandardMaterial({
      color: sideColor,
      roughness: 0.28,
      metalness: 0.88,
    });
    const frontMat = new THREE.MeshStandardMaterial({
      map: this.textures.getPlateTexture(def.word, false, this.theme, false),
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
      new THREE.BoxGeometry(1.06, 0.56, 0.3),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hitbox.userData = { interactType: 'socket', socketId: def.socketId };
    plateGroup.add(hitbox);

    mountGroup.add(plateGroup);
    parent.add(mountGroup);

    this.socketVisuals.set(def.socketId, {
      socketId: def.socketId,
      plateGroup,
      faceMesh,
      frameGlow,
      hitbox,
      swapPulse: 0,
    });
  }

  private refreshAllPlateFaces(): void {
    this.sockets.forEach((st, id) => {
      const vis = this.socketVisuals.get(id);
      if (!vis) return;
      const isGlowing = this.chapterController?.isActiveGlowingPlate(id, st.word) ?? false;
      const mats = vis.faceMesh.material as THREE.MeshStandardMaterial[];
      mats[4].map = this.textures.getPlateTexture(st.word, false, this.theme, isGlowing);
      const glowHex =
        this.theme === 'brass' ? 0x165260 : this.theme === 'frost' ? 0x5c2b0e : 0x4b156b;
      mats[4].emissive.setHex(isGlowing ? glowHex : 0x000000);
      mats[4].emissiveIntensity = isGlowing ? 0.6 : 0;
      mats[4].needsUpdate = true;
    });
  }

  private handleSocketClick(socketId: string): void {
    if (this.completed) return;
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
    this.chapterController?.onRulesChanged();
    this.refreshAllPlateFaces();
    this.emitHud();
  }

  private focusCamera(pos: THREE.Vector3, target: THREE.Vector3): void {
    this.camGoalPos = pos.clone();
    this.camGoalTarget = target.clone();
  }

  private spawnBurst(origin: THREE.Vector3, kind: BurstKind): void {
    const count = kind === 'victory' ? 88 : 42;
    for (let i = 0; i < count; i++) {
      let color = 0x69f2ff;
      if (kind === 'victory') {
        if (this.theme === 'frost') color = i % 2 === 0 ? 0xff9d42 : 0x8ae8ff;
        else if (this.theme === 'obsidian') color = i % 2 === 0 ? 0xd975ff : 0xf4c45c;
        else color = i % 2 === 0 ? 0x69f2ff : 0xf4c45c;
      } else if (kind === 'ember') color = i % 2 === 0 ? 0xff9433 : 0xffd26b;
      else if (kind === 'frost') color = i % 2 === 0 ? 0xa3eeff : 0xe3faff;
      else if (kind === 'violet') color = i % 2 === 0 ? 0xd975ff : 0xf0ccff;
      else if (kind === 'glass') color = i % 3 === 0 ? 0xdcf9ff : 0x62d6f0;
      else color = 0x45d3f5;

      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: kind === 'victory' || kind === 'violet' || kind === 'ember' ? 0.95 : 0.4,
        roughness: 0.16,
        metalness: kind === 'victory' ? 0.65 : 0.12,
        transparent: true,
        opacity: 0.95,
      });

      const mesh = new THREE.Mesh(
        kind === 'water' || kind === 'ember' ? this.dropGeo : this.shardGeo,
        mat,
      );
      const s0 = kind === 'victory' ? 0.6 + Math.random() * 1.1 : 0.6 + Math.random() * 0.95;
      mesh.scale.setScalar(s0);
      mesh.position.set(
        origin.x + (Math.random() - 0.5) * 0.55,
        origin.y + (Math.random() - 0.5) * 0.25,
        origin.z + (Math.random() - 0.5) * 0.55,
      );

      const ang = Math.random() * Math.PI * 2;
      const spd = kind === 'victory' ? 1.6 + Math.random() * 3.4 : 1.0 + Math.random() * 2.2;
      const up = kind === 'victory' ? 2.6 + Math.random() * 3.8 : 1.3 + Math.random() * 2.2;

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
        maxLife: kind === 'victory' ? 1.8 + Math.random() * 0.9 : 0.9 + Math.random() * 0.5,
        gravity: kind === 'ember' ? 2.2 : 7.4,
        scale0: s0,
      });
    }
  }

  private getInteractables(): THREE.Object3D[] {
    const list: THREE.Object3D[] = [];
    this.customInteractables.forEach((item) => {
      if (item.isEnabled()) list.push(item.hitbox);
    });
    this.socketVisuals.forEach((vis, id) => {
      if (this.sockets.get(id)?.unlocked) list.push(vis.hitbox);
    });
    return list;
  }

  private raycastInteractable(
    clientX: number,
    clientY: number,
  ): { type: 'socket'; id: string } | { type: 'custom'; id: string } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(_pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.getInteractables(), false);
    if (hits.length === 0) return null;

    for (const hit of hits) {
      const data = hit.object.userData;
      if (data.interactType === 'custom' && data.customId) {
        const item = this.customInteractables.get(data.customId as string);
        if (!item || !item.isEnabled()) continue;
        if (!item.skipFrontNormalCheck) {
          hit.object.getWorldQuaternion(_quatTmp);
          _vA.set(0, 0, 1).applyQuaternion(_quatTmp);
          _vB.subVectors(this.camera.position, hit.point).normalize();
          if (_vA.dot(_vB) < 0.15) continue;
        }
        return { type: 'custom', id: item.id };
      }

      if (data.interactType === 'socket' && data.socketId) {
        hit.object.getWorldQuaternion(_quatTmp);
        _vA.set(0, 0, 1).applyQuaternion(_quatTmp);
        _vB.subVectors(this.camera.position, hit.point).normalize();
        if (_vA.dot(_vB) < 0.15) continue;
        return { type: 'socket', id: data.socketId as string };
      }
    }
    return null;
  }

  private handlePointerDown(e: PointerEvent): void {
    this.activePointers.add(e.pointerId);
    if (this.activePointers.size === 1) {
      this.tapCandidatePointerId = e.pointerId;
      this.pointerDownPos.set(e.clientX, e.clientY);
      this.pointerDownTime = performance.now();
    } else {
      // Multi-touch pinch/zoom cancels tap gesture cleanly
      this.tapCandidatePointerId = null;
    }
  }

  private handlePointerCancel(e: PointerEvent): void {
    this.activePointers.delete(e.pointerId);
    if (this.tapCandidatePointerId === e.pointerId) {
      this.tapCandidatePointerId = null;
    }
  }

  private handlePointerUp(e: PointerEvent): void {
    this.activePointers.delete(e.pointerId);
    if (this.tapCandidatePointerId !== e.pointerId) return;
    this.tapCandidatePointerId = null;

    const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    const elapsedMs = performance.now() - this.pointerDownTime;
    // Strict drag vs. tap discrimination for effortless touch & mouse play
    if (dist > 10 || elapsedMs > 450) return;

    const hit = this.raycastInteractable(e.clientX, e.clientY);
    if (!hit) return;
    if (hit.type === 'custom') {
      this.customInteractables.get(hit.id)?.onClick();
    } else if (hit.type === 'socket') {
      this.handleSocketClick(hit.id);
    }
  }

  private handlePointerMove(e: PointerEvent): void {
    if (e.pointerType === 'touch') return;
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
    const meta = VAULT_CATALOG.find((v) => v.id === this.vaultId)!;
    const selected = this.selectedSocketId ? this.sockets.get(this.selectedSocketId) : null;
    this.onHudChange({
      vaultId: this.vaultId,
      vaultName: meta.name,
      layer: this.layer,
      completed: this.completed,
      selectedWord: selected ? selected.word : null,
      muted: this.audio.muted,
      unlockedVaults: [...this.save.unlockedVaults],
      completedVaults: [...this.save.completedVaults],
    });
  }

  private updateScene(dt: number, elapsed: number): void {
    this.chapterController?.update(dt, elapsed);

    // Custom interactable hover highlights (sliding latches, rotating 3D mirror)
    this.customInteractables.forEach((item) => {
      if (!item.highlightMesh) return;
      const isHovered = this.hoveredHit?.type === 'custom' && this.hoveredHit.id === item.id;
      const mat = item.highlightMesh.material as THREE.MeshBasicMaterial;
      const targetOpacity = item.isEnabled()
        ? isHovered
          ? 0.68
          : item.id === 'v3-top-mirror'
            ? 0.25 + Math.sin(elapsed * 5) * 0.12
            : 0
        : 0;
      mat.opacity = THREE.MathUtils.damp(mat.opacity, targetOpacity, 12, dt);
    });

    // Swappable brass/obsidian plate hover, selection lift & swap bounce
    const candidateGlowHex =
      this.theme === 'brass' ? 0x62f0ff : this.theme === 'frost' ? 0xff9b42 : 0xdc7aff;
    this.socketVisuals.forEach((vis, id) => {
      const isSelected = this.selectedSocketId === id;
      const isHovered = this.hoveredHit?.type === 'socket' && this.hoveredHit.id === id;
      const isCandidate = Boolean(
        this.selectedSocketId &&
          this.selectedSocketId !== id &&
          this.sockets.get(id)?.unlocked,
      );

      if (vis.swapPulse > 0) vis.swapPulse = Math.max(0, vis.swapPulse - dt * 3.6);

      const targetZ =
        (isSelected ? 0.13 : isHovered ? 0.055 : 0) + Math.sin(vis.swapPulse * Math.PI) * 0.16;
      vis.plateGroup.position.z = THREE.MathUtils.damp(vis.plateGroup.position.z, targetZ, 15, dt);

      const gMat = vis.frameGlow.material as THREE.MeshBasicMaterial;
      if (isSelected) {
        gMat.color.setHex(0xffd269);
        gMat.opacity = THREE.MathUtils.damp(gMat.opacity, 0.9, 14, dt);
      } else if (isCandidate) {
        gMat.color.setHex(candidateGlowHex);
        gMat.opacity = THREE.MathUtils.damp(gMat.opacity, isHovered ? 0.85 : 0.35, 12, dt);
      } else if (isHovered) {
        gMat.color.setHex(0xf4cf7e);
        gMat.opacity = THREE.MathUtils.damp(gMat.opacity, 0.55, 14, dt);
      } else {
        gMat.opacity = THREE.MathUtils.damp(gMat.opacity, 0, 12, dt);
      }
    });

    // Particle burst updates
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

    // Smooth camera focus transitions
    if (this.camGoalPos && this.camGoalTarget) {
      const k = 3.3;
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
    this.renderer.domElement.removeEventListener('pointercancel', this.onPointerCancelBound);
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
