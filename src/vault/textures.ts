import * as THREE from 'three';
import { PLATE_WORD_LABELS, PlateWord } from './types';

function hash(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function prepTex(
  tex: THREE.CanvasTexture,
  isColor: boolean,
  aniso: number,
  rx = 1,
  ry = 1,
): THREE.CanvasTexture {
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = Math.max(1, aniso);
  tex.needsUpdate = true;
  return tex;
}

export interface VaultTextureSet {
  mahoganyColor: THREE.CanvasTexture;
  mahoganyBump: THREE.CanvasTexture;
  brassColor: THREE.CanvasTexture;
  brassBump: THREE.CanvasTexture;
  graniteColor: THREE.CanvasTexture;
  graniteBump: THREE.CanvasTexture;
  crackedGlassColor: THREE.CanvasTexture;
  crackedGlassBump: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  getPlateTexture: (word: PlateWord, isSubject: boolean, activeGlow?: boolean) => THREE.CanvasTexture;
  dispose: () => void;
}

export function createVaultTextures(maxAnisotropy: number): VaultTextureSet {
  const allTextures: THREE.CanvasTexture[] = [];
  const plateCache = new Map<string, THREE.CanvasTexture>();

  // 1. Rich Antique Mahogany Wood (Color + Bump)
  const wColC = document.createElement('canvas');
  wColC.width = 512;
  wColC.height = 512;
  const wc = wColC.getContext('2d')!;

  const wBmpC = document.createElement('canvas');
  wBmpC.width = 512;
  wBmpC.height = 512;
  const wb = wBmpC.getContext('2d')!;

  const woodBase = wc.createLinearGradient(0, 0, 512, 512);
  woodBase.addColorStop(0, '#3c1b13');
  woodBase.addColorStop(0.5, '#2f140d');
  woodBase.addColorStop(1, '#260f0a');
  wc.fillStyle = woodBase;
  wc.fillRect(0, 0, 512, 512);
  wb.fillStyle = '#808080';
  wb.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 360; i++) {
    const y = hash(i, 1.3) * 512;
    const isDark = hash(i, 4.7) > 0.42;
    const alpha = 0.08 + hash(i, 8.9) * 0.16;
    wc.strokeStyle = isDark
      ? `rgba(18, 5, 3, ${alpha})`
      : `rgba(116, 49, 28, ${alpha * 0.72})`;
    wc.lineWidth = 0.8 + hash(i, 2.2) * 2.2;
    wc.beginPath();
    wc.moveTo(0, y);
    for (let x = 32; x <= 512; x += 32) {
      const wave = Math.sin(x * 0.014 + i * 0.4) * 4.5 + Math.cos(x * 0.03 + i) * 1.5;
      wc.lineTo(x, y + wave);
    }
    wc.stroke();

    wb.strokeStyle = isDark ? 'rgba(52,52,52,0.28)' : 'rgba(185,185,185,0.2)';
    wb.lineWidth = 1.2;
    wb.beginPath();
    wb.moveTo(0, y);
    wb.lineTo(512, y);
    wb.stroke();
  }

  // Subtle carved antique paneling bevel border
  wc.strokeStyle = 'rgba(14, 5, 3, 0.55)';
  wc.lineWidth = 12;
  wc.strokeRect(6, 6, 500, 500);
  wb.strokeStyle = '#181818';
  wb.lineWidth = 12;
  wb.strokeRect(6, 6, 500, 500);

  const mahoganyColor = prepTex(new THREE.CanvasTexture(wColC), true, maxAnisotropy);
  const mahoganyBump = prepTex(new THREE.CanvasTexture(wBmpC), false, maxAnisotropy);
  allTextures.push(mahoganyColor, mahoganyBump);

  // 2. Brushed Antique Brass (Color + Bump)
  const bColC = document.createElement('canvas');
  bColC.width = 512;
  bColC.height = 512;
  const bc = bColC.getContext('2d')!;

  const bBmpC = document.createElement('canvas');
  bBmpC.width = 512;
  bBmpC.height = 512;
  const bb = bBmpC.getContext('2d')!;

  const brassGrad = bc.createLinearGradient(0, 0, 512, 512);
  brassGrad.addColorStop(0, '#d9ad55');
  brassGrad.addColorStop(0.5, '#c2933d');
  brassGrad.addColorStop(1, '#a97b2c');
  bc.fillStyle = brassGrad;
  bc.fillRect(0, 0, 512, 512);

  bb.fillStyle = '#808080';
  bb.fillRect(0, 0, 512, 512);

  // Fine horizontal anisotropic brush strokes
  for (let i = 0; i < 900; i++) {
    const y = hash(i, 3.1) * 512;
    const bright = hash(i, 7.7) > 0.5;
    bc.fillStyle = bright ? 'rgba(255, 232, 170, 0.08)' : 'rgba(65, 42, 12, 0.09)';
    bc.fillRect(0, y, 512, 1.2);
    const v = bright ? 155 : 102;
    bb.fillStyle = `rgba(${v},${v},${v},0.35)`;
    bb.fillRect(0, y, 512, 1);
  }

  // Subtle patina speckles
  for (let i = 0; i < 400; i++) {
    const x = hash(i, 12.1) * 512;
    const y = hash(i, 15.8) * 512;
    const r = 1 + hash(i, 19.3) * 3;
    bc.fillStyle = 'rgba(54, 38, 16, 0.08)';
    bc.fillRect(x, y, r, r);
  }

  const brassColor = prepTex(new THREE.CanvasTexture(bColC), true, maxAnisotropy);
  const brassBump = prepTex(new THREE.CanvasTexture(bBmpC), false, maxAnisotropy);
  allTextures.push(brassColor, brassBump);

  // 3. Dark Studio Granite Pedestal (Color + Bump)
  const gColC = document.createElement('canvas');
  gColC.width = 512;
  gColC.height = 512;
  const gc = gColC.getContext('2d')!;

  const gBmpC = document.createElement('canvas');
  gBmpC.width = 512;
  gBmpC.height = 512;
  const gb = gBmpC.getContext('2d')!;

  gc.fillStyle = '#202329';
  gc.fillRect(0, 0, 512, 512);
  gb.fillStyle = '#808080';
  gb.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 5500; i++) {
    const x = hash(i, 5.2) * 512;
    const y = hash(i, 9.4) * 512;
    const s = 1 + hash(i, 14.1) * 2.6;
    const t = hash(i, 18.7);
    if (t < 0.4) {
      gc.fillStyle = 'rgba(12, 14, 18, 0.45)';
      gb.fillStyle = 'rgba(42, 42, 42, 0.4)';
    } else if (t < 0.8) {
      gc.fillStyle = 'rgba(62, 68, 78, 0.25)';
      gb.fillStyle = 'rgba(175, 175, 175, 0.35)';
    } else {
      gc.fillStyle = 'rgba(118, 128, 140, 0.16)';
      gb.fillStyle = 'rgba(220, 220, 220, 0.3)';
    }
    gc.fillRect(x, y, s, s);
    gb.fillRect(x, y, s, s);
  }

  const graniteColor = prepTex(new THREE.CanvasTexture(gColC), true, maxAnisotropy, 2, 2);
  const graniteBump = prepTex(new THREE.CanvasTexture(gBmpC), false, maxAnisotropy, 2, 2);
  allTextures.push(graniteColor, graniteBump);

  // 4. Cracked Translucent Glass Floor Texture (Color + Bump)
  const cgColC = document.createElement('canvas');
  cgColC.width = 512;
  cgColC.height = 512;
  const cgc = cgColC.getContext('2d')!;

  const cgBmpC = document.createElement('canvas');
  cgBmpC.width = 512;
  cgBmpC.height = 512;
  const cgb = cgBmpC.getContext('2d')!;

  cgc.fillStyle = '#538a9e';
  cgc.fillRect(0, 0, 512, 512);
  cgb.fillStyle = '#808080';
  cgb.fillRect(0, 0, 512, 512);

  // Fractured spiderweb lines radiating from center
  const rays = 11;
  for (let r = 0; r < rays; r++) {
    const baseAngle = (r / rays) * Math.PI * 2 + hash(r, 2.5) * 0.3;
    const pts: Array<[number, number]> = [[256, 256]];
    let dist = 0;
    let ang = baseAngle;
    while (dist < 260) {
      dist += 32 + hash(r * 10 + dist, 7.1) * 34;
      ang += (hash(dist, r) - 0.5) * 0.32;
      pts.push([256 + Math.cos(ang) * dist, 256 + Math.sin(ang) * dist]);
    }

    // Glowing fracture edge
    cgc.strokeStyle = 'rgba(215, 248, 255, 0.9)';
    cgc.lineWidth = 4.5;
    cgc.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? cgc.moveTo(x, y) : cgc.lineTo(x, y)));
    cgc.stroke();

    // Sharp dark hairline core
    cgc.strokeStyle = 'rgba(12, 34, 48, 0.9)';
    cgc.lineWidth = 1.8;
    cgc.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? cgc.moveTo(x, y) : cgc.lineTo(x, y)));
    cgc.stroke();

    cgb.strokeStyle = '#0a0a0a';
    cgb.lineWidth = 5;
    cgb.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? cgb.moveTo(x, y) : cgb.lineTo(x, y)));
    cgb.stroke();
  }

  // Concentric stress rings
  for (const rad of [74, 148, 212]) {
    cgc.strokeStyle = 'rgba(220, 250, 255, 0.55)';
    cgc.lineWidth = 2.5;
    cgc.beginPath();
    cgc.arc(256, 256, rad, 0, Math.PI * 2);
    cgc.stroke();
  }

  const crackedGlassColor = prepTex(new THREE.CanvasTexture(cgColC), true, maxAnisotropy);
  const crackedGlassBump = prepTex(new THREE.CanvasTexture(cgBmpC), false, maxAnisotropy);
  allTextures.push(crackedGlassColor, crackedGlassBump);

  // 5. Soft Radial Contact Shadow
  const shC = document.createElement('canvas');
  shC.width = 256;
  shC.height = 256;
  const shctx = shC.getContext('2d')!;
  const sg = shctx.createRadialGradient(128, 128, 18, 128, 128, 122);
  sg.addColorStop(0, 'rgba(0, 0, 0, 0.82)');
  sg.addColorStop(0.55, 'rgba(0, 0, 0, 0.42)');
  sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
  shctx.fillStyle = sg;
  shctx.fillRect(0, 0, 256, 256);
  const contactShadow = prepTex(new THREE.CanvasTexture(shC), true, maxAnisotropy);
  contactShadow.wrapS = THREE.ClampToEdgeWrapping;
  contactShadow.wrapT = THREE.ClampToEdgeWrapping;
  allTextures.push(contactShadow);

  // 6. Engraved Sliding Brass Plate Texture Generator
  const getPlateTexture = (
    word: PlateWord,
    isSubject: boolean,
    activeGlow = false,
  ): THREE.CanvasTexture => {
    const key = `${word}-${isSubject}-${activeGlow}`;
    const cached = plateCache.get(key);
    if (cached) return cached;

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 220;
    const ctx = canvas.getContext('2d')!;

    // Dark oxidized bronze for fixed Subject plates; luminous brushed brass for swappable Property plates
    const grad = ctx.createLinearGradient(0, 0, 512, 220);
    if (isSubject) {
      grad.addColorStop(0, '#2a221c');
      grad.addColorStop(0.5, '#1e1814');
      grad.addColorStop(1, '#16120f');
    } else {
      grad.addColorStop(0, '#4c381f');
      grad.addColorStop(0.5, '#3b2b17');
      grad.addColorStop(1, '#2b1f10');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 220);

    // Fine horizontal metallic brush lines
    for (let i = 0; i < 240; i++) {
      const y = hash(i, word.charCodeAt(0)) * 220;
      ctx.fillStyle =
        hash(i, 6.2) > 0.5 ? 'rgba(255, 226, 160, 0.055)' : 'rgba(0, 0, 0, 0.12)';
      ctx.fillRect(0, y, 512, 1.5);
    }

    // Accent color per rune/property
    let accent = '#f2c86b';
    if (activeGlow) accent = '#69f0ff';
    else if (word === 'LIQUID') accent = '#62e5ff';
    else if (word === 'MAGNETIC') accent = '#76e8ff';
    else if (word === 'HEAVY') accent = '#f4a259';
    else if (word === 'SOLID') accent = '#f2d084';
    else if (word === 'TRANSPARENT') accent = '#9cc6db';
    else if (word === 'RUSTED') accent = '#d97c52';
    else if (word === 'GLASS') accent = '#82e4f7';
    else if (word === 'SHADOW') accent = '#b7b9e6';
    else if (word === 'STEEL') accent = '#cdd6e0';

    // Outer recessed bevel & brass inlay frame
    ctx.strokeStyle = 'rgba(10, 8, 6, 0.85)';
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, 498, 206);

    ctx.strokeStyle = isSubject ? '#a17c3b' : accent;
    ctx.globalAlpha = isSubject ? 0.65 : 0.9;
    ctx.lineWidth = 4;
    ctx.strokeRect(20, 20, 472, 180);
    ctx.globalAlpha = 1;

    // 4 Corner brass rivets
    const rivets: Array<[number, number]> = [
      [34, 34],
      [478, 34],
      [34, 186],
      [478, 186],
    ];
    for (const [rx, ry] of rivets) {
      ctx.beginPath();
      ctx.arc(rx, ry, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#c89b47';
      ctx.fill();
      ctx.strokeStyle = '#1b140d';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Subtle micro-tag
    const displayWord = PLATE_WORD_LABELS[word];
    ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isSubject ? 'rgba(205, 178, 128, 0.5)' : 'rgba(164, 232, 245, 0.62)';
    ctx.fillText(isSubject ? 'ÖĞE' : 'PLAKA', 256, 52);

    // Chiseled primary inscription
    const fontSize = displayWord.length >= 8 ? 56 : displayWord.length >= 6 ? 62 : 70;
    ctx.font = `700 ${fontSize}px "Cinzel", Georgia, serif`;
    ctx.fillStyle = 'rgba(6, 5, 4, 0.9)';
    ctx.fillText(displayWord, 259, 134);

    if (activeGlow) {
      ctx.shadowColor = '#4de8ff';
      ctx.shadowBlur = 14;
    }
    ctx.fillStyle = accent;
    ctx.fillText(displayWord, 256, 130);
    ctx.shadowBlur = 0;

    const tex = prepTex(new THREE.CanvasTexture(canvas), true, maxAnisotropy);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    plateCache.set(key, tex);
    allTextures.push(tex);
    return tex;
  };

  return {
    mahoganyColor,
    mahoganyBump,
    brassColor,
    brassBump,
    graniteColor,
    graniteBump,
    crackedGlassColor,
    crackedGlassBump,
    contactShadow,
    getPlateTexture,
    dispose: () => {
      for (const t of allTextures) t.dispose();
      plateCache.clear();
    },
  };
}
