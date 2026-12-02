import * as THREE from 'three';
import { PLATE_WORD_TR, PlateTheme, PlateWord } from './types';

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
  bronzeColor: THREE.CanvasTexture;
  bronzeBump: THREE.CanvasTexture;
  iceColor: THREE.CanvasTexture;
  iceBump: THREE.CanvasTexture;
  obsidianColor: THREE.CanvasTexture;
  obsidianBump: THREE.CanvasTexture;
  graniteColor: THREE.CanvasTexture;
  graniteBump: THREE.CanvasTexture;
  crackedGlassColor: THREE.CanvasTexture;
  crackedGlassBump: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  shimmerBand: THREE.CanvasTexture;
  getPlateTexture: (
    word: PlateWord,
    isSubject: boolean,
    theme: PlateTheme,
    activeGlow?: boolean,
  ) => THREE.CanvasTexture;
  dispose: () => void;
}

export function createVaultTextures(maxAnisotropy: number): VaultTextureSet {
  const allTextures: THREE.CanvasTexture[] = [];
  const plateCache = new Map<string, THREE.CanvasTexture>();

  // 1. Dark Mahogany Wood (Vault 1)
  const wColC = document.createElement('canvas');
  wColC.width = 512;
  wColC.height = 512;
  const wc = wColC.getContext('2d')!;
  const wBmpC = document.createElement('canvas');
  wBmpC.width = 512;
  wBmpC.height = 512;
  const wb = wBmpC.getContext('2d')!;

  const woodBase = wc.createLinearGradient(0, 0, 512, 512);
  woodBase.addColorStop(0, '#3e1c14');
  woodBase.addColorStop(0.5, '#2f140d');
  woodBase.addColorStop(1, '#240e09');
  wc.fillStyle = woodBase;
  wc.fillRect(0, 0, 512, 512);
  wb.fillStyle = '#808080';
  wb.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 340; i++) {
    const y = hash(i, 1.3) * 512;
    const dark = hash(i, 4.7) > 0.42;
    const alpha = 0.08 + hash(i, 8.9) * 0.16;
    wc.strokeStyle = dark ? `rgba(18, 5, 3, ${alpha})` : `rgba(116, 49, 28, ${alpha * 0.72})`;
    wc.lineWidth = 0.9 + hash(i, 2.2) * 2.1;
    wc.beginPath();
    wc.moveTo(0, y);
    for (let x = 32; x <= 512; x += 32) {
      wc.lineTo(x, y + Math.sin(x * 0.014 + i * 0.4) * 4.2);
    }
    wc.stroke();
    wb.strokeStyle = dark ? 'rgba(52,52,52,0.28)' : 'rgba(185,185,185,0.2)';
    wb.beginPath();
    wb.moveTo(0, y);
    wb.lineTo(512, y);
    wb.stroke();
  }
  wc.strokeStyle = 'rgba(14, 5, 3, 0.55)';
  wc.lineWidth = 12;
  wc.strokeRect(6, 6, 500, 500);

  const mahoganyColor = prepTex(new THREE.CanvasTexture(wColC), true, maxAnisotropy);
  const mahoganyBump = prepTex(new THREE.CanvasTexture(wBmpC), false, maxAnisotropy);
  allTextures.push(mahoganyColor, mahoganyBump);

  // 2. Brushed Antique Brass (Vault 1)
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

  for (let i = 0; i < 820; i++) {
    const y = hash(i, 3.1) * 512;
    const bright = hash(i, 7.7) > 0.5;
    bc.fillStyle = bright ? 'rgba(255, 232, 170, 0.08)' : 'rgba(65, 42, 12, 0.09)';
    bc.fillRect(0, y, 512, 1.2);
    const v = bright ? 155 : 102;
    bb.fillStyle = `rgba(${v},${v},${v},0.35)`;
    bb.fillRect(0, y, 512, 1);
  }

  const brassColor = prepTex(new THREE.CanvasTexture(bColC), true, maxAnisotropy);
  const brassBump = prepTex(new THREE.CanvasTexture(bBmpC), false, maxAnisotropy);
  allTextures.push(brassColor, brassBump);

  // 3. Oxidized Verdigris Bronze (Vault 2: Chrono Frost)
  const brColC = document.createElement('canvas');
  brColC.width = 512;
  brColC.height = 512;
  const brc = brColC.getContext('2d')!;
  const brBmpC = document.createElement('canvas');
  brBmpC.width = 512;
  brBmpC.height = 512;
  const brb = brBmpC.getContext('2d')!;

  const brGrad = brc.createLinearGradient(0, 0, 512, 512);
  brGrad.addColorStop(0, '#4d5d56');
  brGrad.addColorStop(0.5, '#3b4a45');
  brGrad.addColorStop(1, '#313734');
  brc.fillStyle = brGrad;
  brc.fillRect(0, 0, 512, 512);
  brb.fillStyle = '#808080';
  brb.fillRect(0, 0, 512, 512);

  // Patina mottling & copper undertones
  for (let i = 0; i < 1400; i++) {
    const x = hash(i, 2.1) * 512;
    const y = hash(i, 6.7) * 512;
    const r = 2 + hash(i, 9.3) * 14;
    const t = hash(i, 13.4);
    if (t < 0.42) {
      brc.fillStyle = 'rgba(78, 136, 124, 0.11)'; // verdigris teal oxidation
      brb.fillStyle = 'rgba(175,175,175,0.16)';
    } else if (t < 0.78) {
      brc.fillStyle = 'rgba(116, 78, 48, 0.14)'; // aged copper-bronze
      brb.fillStyle = 'rgba(105,105,105,0.18)';
    } else {
      brc.fillStyle = 'rgba(22, 28, 28, 0.18)';
      brb.fillStyle = 'rgba(55,55,55,0.22)';
    }
    brc.fillRect(x, y, r, r * 0.7);
    brb.fillRect(x, y, r, r * 0.7);
  }
  brc.strokeStyle = 'rgba(18, 26, 26, 0.65)';
  brc.lineWidth = 10;
  brc.strokeRect(5, 5, 502, 502);

  const bronzeColor = prepTex(new THREE.CanvasTexture(brColC), true, maxAnisotropy);
  const bronzeBump = prepTex(new THREE.CanvasTexture(brBmpC), false, maxAnisotropy);
  allTextures.push(bronzeColor, bronzeBump);

  // 4. Frosted Glacial Ice (Vault 2)
  const iColC = document.createElement('canvas');
  iColC.width = 512;
  iColC.height = 512;
  const ic = iColC.getContext('2d')!;
  const iBmpC = document.createElement('canvas');
  iBmpC.width = 512;
  iBmpC.height = 512;
  const ib = iBmpC.getContext('2d')!;

  const iceGrad = ic.createLinearGradient(0, 0, 512, 512);
  iceGrad.addColorStop(0, '#b5f0ff');
  iceGrad.addColorStop(0.5, '#7cd5f2');
  iceGrad.addColorStop(1, '#58b4db');
  ic.fillStyle = iceGrad;
  ic.fillRect(0, 0, 512, 512);
  ib.fillStyle = '#808080';
  ib.fillRect(0, 0, 512, 512);

  // Crystalline frost veins
  for (let i = 0; i < 110; i++) {
    const x1 = hash(i, 1.9) * 512;
    const y1 = hash(i, 5.4) * 512;
    const ang = hash(i, 8.8) * Math.PI * 2;
    const len = 30 + hash(i, 12.2) * 110;
    ic.strokeStyle = 'rgba(235, 252, 255, 0.32)';
    ic.lineWidth = 1 + hash(i, 3.7) * 2.4;
    ic.beginPath();
    ic.moveTo(x1, y1);
    ic.lineTo(x1 + Math.cos(ang) * len, y1 + Math.sin(ang) * len);
    ic.stroke();

    ib.strokeStyle = 'rgba(220,220,220,0.4)';
    ib.lineWidth = 2;
    ib.beginPath();
    ib.moveTo(x1, y1);
    ib.lineTo(x1 + Math.cos(ang) * len, y1 + Math.sin(ang) * len);
    ib.stroke();
  }

  const iceColor = prepTex(new THREE.CanvasTexture(iColC), true, maxAnisotropy);
  const iceBump = prepTex(new THREE.CanvasTexture(iBmpC), false, maxAnisotropy);
  allTextures.push(iceColor, iceBump);

  // 5. Volcanic Obsidian Stone (Vault 3: Obsidian Prism)
  const oColC = document.createElement('canvas');
  oColC.width = 512;
  oColC.height = 512;
  const oc = oColC.getContext('2d')!;
  const oBmpC = document.createElement('canvas');
  oBmpC.width = 512;
  oBmpC.height = 512;
  const ob = oBmpC.getContext('2d')!;

  const obsGrad = oc.createLinearGradient(0, 0, 512, 512);
  obsGrad.addColorStop(0, '#1e1928');
  obsGrad.addColorStop(0.5, '#14111c');
  obsGrad.addColorStop(1, '#0e0b14');
  oc.fillStyle = obsGrad;
  oc.fillRect(0, 0, 512, 512);
  ob.fillStyle = '#808080';
  ob.fillRect(0, 0, 512, 512);

  // Conchoidal volcanic glass ridges & violet mineral flecks
  for (let i = 0; i < 160; i++) {
    const cx = hash(i, 3.4) * 512;
    const cy = hash(i, 7.8) * 512;
    const rad = 24 + hash(i, 11.2) * 90;
    oc.strokeStyle =
      hash(i, 16.5) > 0.72 ? 'rgba(168, 92, 246, 0.14)' : 'rgba(92, 86, 120, 0.12)';
    oc.lineWidth = 1.5;
    oc.beginPath();
    oc.arc(cx, cy, rad, hash(i, 2.2) * Math.PI, hash(i, 2.2) * Math.PI + 1.3);
    oc.stroke();

    ob.strokeStyle = 'rgba(195,195,195,0.22)';
    ob.beginPath();
    ob.arc(cx, cy, rad, hash(i, 2.2) * Math.PI, hash(i, 2.2) * Math.PI + 1.3);
    ob.stroke();
  }
  oc.strokeStyle = 'rgba(180, 108, 255, 0.25)';
  oc.lineWidth = 4;
  oc.strokeRect(12, 12, 488, 488);

  const obsidianColor = prepTex(new THREE.CanvasTexture(oColC), true, maxAnisotropy);
  const obsidianBump = prepTex(new THREE.CanvasTexture(oBmpC), false, maxAnisotropy);
  allTextures.push(obsidianColor, obsidianBump);

  // 6. Dark Studio Granite Pedestal
  const gColC = document.createElement('canvas');
  gColC.width = 512;
  gColC.height = 512;
  const gc = gColC.getContext('2d')!;
  const gBmpC = document.createElement('canvas');
  gBmpC.width = 512;
  gBmpC.height = 512;
  const gb = gBmpC.getContext('2d')!;

  gc.fillStyle = '#1f2228';
  gc.fillRect(0, 0, 512, 512);
  gb.fillStyle = '#808080';
  gb.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4800; i++) {
    const x = hash(i, 5.2) * 512;
    const y = hash(i, 9.4) * 512;
    const s = 1 + hash(i, 14.1) * 2.6;
    const t = hash(i, 18.7);
    gc.fillStyle =
      t < 0.4
        ? 'rgba(12,14,18,0.45)'
        : t < 0.8
          ? 'rgba(62,68,78,0.24)'
          : 'rgba(118,128,140,0.16)';
    gb.fillStyle =
      t < 0.4
        ? 'rgba(42,42,42,0.4)'
        : t < 0.8
          ? 'rgba(175,175,175,0.35)'
          : 'rgba(220,220,220,0.3)';
    gc.fillRect(x, y, s, s);
    gb.fillRect(x, y, s, s);
  }
  const graniteColor = prepTex(new THREE.CanvasTexture(gColC), true, maxAnisotropy, 2, 2);
  const graniteBump = prepTex(new THREE.CanvasTexture(gBmpC), false, maxAnisotropy, 2, 2);
  allTextures.push(graniteColor, graniteBump);

  // 7. Cracked Translucent Glass Floor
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

  for (let r = 0; r < 11; r++) {
    const baseAngle = (r / 11) * Math.PI * 2 + hash(r, 2.5) * 0.3;
    const pts: Array<[number, number]> = [[256, 256]];
    let dist = 0;
    let ang = baseAngle;
    while (dist < 260) {
      dist += 32 + hash(r * 10 + dist, 7.1) * 34;
      ang += (hash(dist, r) - 0.5) * 0.32;
      pts.push([256 + Math.cos(ang) * dist, 256 + Math.sin(ang) * dist]);
    }
    cgc.strokeStyle = 'rgba(215, 248, 255, 0.9)';
    cgc.lineWidth = 4.5;
    cgc.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? cgc.moveTo(x, y) : cgc.lineTo(x, y)));
    cgc.stroke();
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

  const crackedGlassColor = prepTex(new THREE.CanvasTexture(cgColC), true, maxAnisotropy);
  const crackedGlassBump = prepTex(new THREE.CanvasTexture(cgBmpC), false, maxAnisotropy);
  allTextures.push(crackedGlassColor, crackedGlassBump);

  // 8. Radial Contact Shadow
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

  // 8b. Diagonal Specular Shimmer Glint Texture (hover & tap metallic sweep)
  const smC = document.createElement('canvas');
  smC.width = 256;
  smC.height = 128;
  const smctx = smC.getContext('2d')!;
  const smGrad = smctx.createLinearGradient(28, 0, 228, 128);
  smGrad.addColorStop(0.0, 'rgba(255, 238, 190, 0)');
  smGrad.addColorStop(0.32, 'rgba(255, 238, 190, 0.14)');
  smGrad.addColorStop(0.5, 'rgba(255, 250, 232, 0.88)');
  smGrad.addColorStop(0.68, 'rgba(255, 228, 165, 0.14)');
  smGrad.addColorStop(1.0, 'rgba(255, 238, 190, 0)');
  smctx.fillStyle = smGrad;
  smctx.fillRect(0, 0, 256, 128);
  // Subtle vertical edge feathering so top/bottom fade gracefully
  smctx.globalCompositeOperation = 'destination-in';
  const vMask = smctx.createLinearGradient(0, 0, 0, 128);
  vMask.addColorStop(0, 'rgba(0,0,0,0)');
  vMask.addColorStop(0.14, 'rgba(0,0,0,1)');
  vMask.addColorStop(0.86, 'rgba(0,0,0,1)');
  vMask.addColorStop(1, 'rgba(0,0,0,0)');
  smctx.fillStyle = vMask;
  smctx.fillRect(0, 0, 256, 128);
  const shimmerBand = prepTex(new THREE.CanvasTexture(smC), true, maxAnisotropy);
  shimmerBand.wrapS = THREE.ClampToEdgeWrapping;
  shimmerBand.wrapT = THREE.ClampToEdgeWrapping;
  allTextures.push(shimmerBand);

  // 9. Engraved Physical Rule Plate Texture (Themed per Vault!)
  const getPlateTexture = (
    word: PlateWord,
    isSubject: boolean,
    theme: PlateTheme,
    activeGlow = false,
  ): THREE.CanvasTexture => {
    const key = `${word}-${isSubject}-${theme}-${activeGlow}`;
    const cached = plateCache.get(key);
    if (cached) return cached;

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 220;
    const ctx = canvas.getContext('2d')!;

    const grad = ctx.createLinearGradient(0, 0, 512, 220);
    if (theme === 'brass') {
      if (isSubject) {
        grad.addColorStop(0, '#2a221c');
        grad.addColorStop(1, '#16120f');
      } else {
        grad.addColorStop(0, '#4e391f');
        grad.addColorStop(1, '#2b1f10');
      }
    } else if (theme === 'frost') {
      if (isSubject) {
        grad.addColorStop(0, '#1c282b');
        grad.addColorStop(1, '#11191c');
      } else {
        grad.addColorStop(0, '#364546');
        grad.addColorStop(1, '#202b2d');
      }
    } else {
      if (isSubject) {
        grad.addColorStop(0, '#1c1526');
        grad.addColorStop(1, '#0f0b17');
      } else {
        grad.addColorStop(0, '#302242');
        grad.addColorStop(1, '#1b1229');
      }
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 220);

    for (let i = 0; i < 200; i++) {
      const y = hash(i, word.charCodeAt(0)) * 220;
      ctx.fillStyle =
        hash(i, 6.2) > 0.5 ? 'rgba(255, 236, 195, 0.05)' : 'rgba(0, 0, 0, 0.14)';
      ctx.fillRect(0, y, 512, 1.5);
    }

    let accent =
      theme === 'brass' ? '#f2c86b' : theme === 'frost' ? '#ff9f52' : '#d58cff';
    if (activeGlow) {
      accent = theme === 'brass' ? '#69f0ff' : theme === 'frost' ? '#ff9b42' : '#e07cff';
    } else if (word === 'LIQUID' || word === 'ICE' || word === 'TRANSPARENT') {
      accent = '#7ae6ff';
    } else if (word === 'MAGNETIC' || word === 'ROTATABLE' || word === 'LIGHT') {
      accent = '#88eeff';
    } else if (word === 'MELT' || word === 'TORCH' || word === 'HEAVY') {
      accent = '#ffa454';
    } else if (word === 'REVERSE' || word === 'TIME') {
      accent = '#ffe078';
    } else if (word === 'BEAM' || word === 'ENERGY') {
      accent = '#d878ff';
    } else if (word === 'RUSTED' || word === 'BROKEN') {
      accent = '#dc7c52';
    }

    ctx.strokeStyle = 'rgba(8, 7, 8, 0.85)';
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, 498, 206);

    ctx.strokeStyle = isSubject ? 'rgba(185, 160, 125, 0.65)' : accent;
    ctx.globalAlpha = isSubject ? 0.65 : 0.92;
    ctx.lineWidth = 4;
    ctx.strokeRect(20, 20, 472, 180);
    ctx.globalAlpha = 1;

    // 4 Corner rivets
    const rivetCol =
      theme === 'brass' ? '#c89b47' : theme === 'frost' ? '#7ea398' : '#a993c7';
    for (const [rx, ry] of [
      [34, 34],
      [478, 34],
      [34, 186],
      [478, 186],
    ]) {
      ctx.beginPath();
      ctx.arc(rx, ry, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = rivetCol;
      ctx.fill();
      ctx.strokeStyle = '#120f0d';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isSubject ? 'rgba(205, 195, 180, 0.5)' : 'rgba(210, 232, 245, 0.65)';
    ctx.fillText(isSubject ? 'ÖĞE' : 'DEĞİŞTİR', 256, 52);

    const displayWord = PLATE_WORD_TR[word];
    const fontSize = displayWord.length >= 10 ? 48 : displayWord.length >= 8 ? 55 : 68;
    ctx.font = `700 ${fontSize}px "Cinzel", Georgia, serif`;
    ctx.fillStyle = 'rgba(5, 4, 6, 0.9)';
    ctx.fillText(displayWord, 259, 134);

    if (activeGlow) {
      ctx.shadowColor = accent;
      ctx.shadowBlur = 16;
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
    bronzeColor,
    bronzeBump,
    iceColor,
    iceBump,
    obsidianColor,
    obsidianBump,
    graniteColor,
    graniteBump,
    crackedGlassColor,
    crackedGlassBump,
    contactShadow,
    shimmerBand,
    getPlateTexture,
    dispose: () => {
      for (const t of allTextures) t.dispose();
      plateCache.clear();
    },
  };
}
