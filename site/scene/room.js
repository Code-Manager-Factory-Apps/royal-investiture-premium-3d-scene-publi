import * as THREE from 'three';
import { createLoftGeometry, createTube } from './materials.js';

const ROOM = {
  minX: -4.4,
  maxX: 4.4,
  minY: 0,
  maxY: 4.8,
  minZ: -3.6,
  maxZ: 4.4,
  width: 8.8,
  depth: 8.0,
  height: 4.8
};

function setBoxUVScale(geo, uScale, vScale) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * uScale, uv.getY(i) * vScale);
  }
  uv.needsUpdate = true;
  return geo;
}

function makeBox(w, h, d, mat, x, y, z, opts = {}) {
  const geo = new THREE.BoxGeometry(w, h, d);
  if (opts.uvScale) {
    setBoxUVScale(geo, opts.uvScale[0], opts.uvScale[1]);
  }
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = Boolean(opts.castShadow);
  mesh.receiveShadow = opts.receiveShadow !== undefined ? Boolean(opts.receiveShadow) : true;
  if (opts.name) mesh.name = opts.name;
  return mesh;
}

function buildFloorAndCarpet(root, mats) {
  const floorGroup = new THREE.Group();
  floorGroup.name = 'PalaceFloor';

  // Solid honey-oak parquet floor, top surface at y = -0.005
  const parquet = makeBox(
    ROOM.width + 0.3,
    0.08,
    ROOM.depth + 0.3,
    mats.parquetWood,
    0,
    -0.045,
    0.4,
    { uvScale: [6, 5.5], receiveShadow: true, name: 'ParquetFloor' }
  );
  floorGroup.add(parquet);

  // Subtle inlaid dark-wood perimeter border strip flush with parquet
  const inlayMargin = 0.28;
  const inlayW = ROOM.width - inlayMargin * 2;
  const inlayD = ROOM.depth - inlayMargin * 2;
  const inlayZCenter = (ROOM.minZ + ROOM.maxZ) * 0.5;
  const inlayBars = [
    [inlayW, 0.002, 0.06, 0, -0.0045, ROOM.minZ + inlayMargin],
    [inlayW, 0.002, 0.06, 0, -0.0045, ROOM.maxZ - inlayMargin],
    [0.06, 0.002, inlayD, ROOM.minX + inlayMargin, -0.0045, inlayZCenter],
    [0.06, 0.002, inlayD, ROOM.maxX - inlayMargin, -0.0045, inlayZCenter]
  ];
  for (const [w, h, d, x, y, z] of inlayBars) {
    floorGroup.add(makeBox(w, h, d, mats.darkWood, x, y, z, { receiveShadow: true }));
  }

  // Ceremonial crimson carpet: top surface at y = 0.000, bottom at y = -0.005
  const carpetW = 7.2;
  const carpetD = 7.0;
  const carpetCenterZ = 0.35; // Z[-3.15, 3.85]
  const carpet = makeBox(
    carpetW,
    0.005,
    carpetD,
    mats.carpet,
    0,
    -0.0025,
    carpetCenterZ,
    { uvScale: [5.5, 5.5], receiveShadow: true, name: 'CeremonialCarpet' }
  );
  floorGroup.add(carpet);

  // Outer crimson-velvet & gold-braid carpet border (kept outside figure stance x=±0.36, z=0)
  const addRectBorder = (w, d, zCenter, thickness, height, yTop, mat) => {
    const hw = w * 0.5;
    const hd = d * 0.5;
    const y = yTop - height * 0.5;
    floorGroup.add(makeBox(w, height, thickness, mat, 0, y, zCenter - hd + thickness * 0.5, { receiveShadow: true }));
    floorGroup.add(makeBox(w, height, thickness, mat, 0, y, zCenter + hd - thickness * 0.5, { receiveShadow: true }));
    floorGroup.add(makeBox(thickness, height, d - thickness * 2, mat, -hw + thickness * 0.5, y, zCenter, { receiveShadow: true }));
    floorGroup.add(makeBox(thickness, height, d - thickness * 2, mat, hw - thickness * 0.5, y, zCenter, { receiveShadow: true }));
  };

  addRectBorder(carpetW + 0.02, carpetD + 0.02, carpetCenterZ, 0.14, 0.006, 0.0006, mats.redVelvet);
  addRectBorder(carpetW - 0.24, carpetD - 0.24, carpetCenterZ, 0.045, 0.002, 0.0008, mats.goldBraid);
  addRectBorder(carpetW - 0.62, carpetD - 0.62, carpetCenterZ, 0.03, 0.002, 0.0008, mats.goldOrnament);

  root.add(floorGroup);
}

function buildPilaster(mats, totalH = 4.26) {
  const g = new THREE.Group();
  const baseH = 0.22;
  const capH = 0.26;
  const shaftH = totalH - baseH - capH;

  // Attic marble plinth & torus mouldings
  g.add(makeBox(0.38, 0.12, 0.16, mats.palaceMarble, 0, 0.06, 0.08, { castShadow: true }));
  g.add(makeBox(0.34, 0.06, 0.14, mats.palaceMarble, 0, 0.15, 0.07, { castShadow: true }));
  g.add(makeBox(0.32, 0.04, 0.13, mats.goldOrnament, 0, 0.20, 0.065, { castShadow: true }));

  // Fluted shaft
  const shaftY = baseH + shaftH * 0.5;
  g.add(makeBox(0.28, shaftH, 0.11, mats.palaceWall, 0, shaftY, 0.055, { castShadow: true, uvScale: [0.4, 2.2] }));

  // 4 projecting flutes / fillets on front face
  for (let i = -1.5; i <= 1.5; i += 1) {
    g.add(makeBox(0.024, shaftH - 0.12, 0.018, mats.palaceMarble, i * 0.065, shaftY, 0.114, { castShadow: true }));
  }

  // Corinthian-style gilded capital
  const capBaseY = baseH + shaftH;
  g.add(makeBox(0.31, 0.035, 0.13, mats.goldOrnament, 0, capBaseY + 0.018, 0.065, { castShadow: true }));
  g.add(makeBox(0.33, 0.13, 0.14, mats.goldOrnament, 0, capBaseY + 0.10, 0.07, { castShadow: true }));
  g.add(makeBox(0.40, 0.06, 0.17, mats.goldOrnament, 0, capBaseY + 0.21, 0.085, { castShadow: true }));

  // Volute corner scrolls on capital
  const voluteGeo = new THREE.TorusGeometry(0.038, 0.014, 8, 16);
  for (const sx of [-1, 1]) {
    const vol = new THREE.Mesh(voluteGeo, mats.goldOrnament);
    vol.position.set(sx * 0.165, capBaseY + 0.165, 0.145);
    vol.castShadow = true;
    g.add(vol);
  }

  return g;
}

function buildPanelBay(mats, width, dadoH = 1.06, totalH = 4.26) {
  const g = new THREE.Group();
  const innerW = Math.max(0.4, width - 0.26);

  // Dado recessed panel + gold frame (y = 0.22..0.98)
  const dadoCenterY = 0.60;
  const dadoPanelH = dadoH - 0.34;
  g.add(makeBox(innerW, dadoPanelH, 0.025, mats.palaceWall, 0, dadoCenterY, 0.012, { receiveShadow: true }));
  const addFrame = (fw, fh, cy, zBase, thickness, depth) => {
    g.add(makeBox(fw, thickness, depth, mats.goldOrnament, 0, cy + fh * 0.5, zBase, { castShadow: true }));
    g.add(makeBox(fw, thickness, depth, mats.goldOrnament, 0, cy - fh * 0.5, zBase, { castShadow: true }));
    g.add(makeBox(thickness, fh + thickness, depth, mats.goldOrnament, -fw * 0.5, cy, zBase, { castShadow: true }));
    g.add(makeBox(thickness, fh + thickness, depth, mats.goldOrnament, fw * 0.5, cy, zBase, { castShadow: true }));
  };
  addFrame(innerW, dadoPanelH, dadoCenterY, 0.028, 0.04, 0.024);

  // Upper tall wall panel (y = 1.30..4.02)
  const upperBottom = dadoH + 0.24;
  const upperTop = totalH - 0.24;
  const upperH = upperTop - upperBottom;
  const upperCY = (upperBottom + upperTop) * 0.5;

  g.add(makeBox(innerW, upperH, 0.02, mats.palaceWall, 0, upperCY, 0.01, { receiveShadow: true, uvScale: [1, 1.5] }));
  addFrame(innerW, upperH, upperCY, 0.026, 0.055, 0.028);
  addFrame(innerW - 0.18, upperH - 0.18, upperCY, 0.022, 0.028, 0.018);

  // Corner gold rosette bosses on upper frame
  const bossGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.022, 12);
  bossGeo.rotateX(Math.PI * 0.5);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const boss = new THREE.Mesh(bossGeo, mats.goldOrnament);
      boss.position.set(sx * (innerW * 0.5 - 0.02), upperCY + sy * (upperH * 0.5 - 0.02), 0.042);
      boss.castShadow = true;
      g.add(boss);
    }
  }

  return g;
}

function buildArchedOpening(mats, width, height, { isDoor = false } = {}) {
  const g = new THREE.Group();
  const radius = width * 0.5;
  const rectH = height - radius;

  // Marble jambs
  const jambW = 0.13;
  g.add(makeBox(jambW, rectH, 0.12, mats.palaceMarble, -radius - jambW * 0.5, rectH * 0.5, 0.06, { castShadow: true }));
  g.add(makeBox(jambW, rectH, 0.12, mats.palaceMarble, radius + jambW * 0.5, rectH * 0.5, 0.06, { castShadow: true }));

  // Semicircular marble architrave + gold inner trim
  const archGeo = new THREE.TorusGeometry(radius + jambW * 0.5, jambW * 0.48, 10, 28, Math.PI);
  const archMesh = new THREE.Mesh(archGeo, mats.palaceMarble);
  archMesh.position.set(0, rectH, 0.06);
  archMesh.castShadow = true;
  g.add(archMesh);

  const goldArchGeo = new THREE.TorusGeometry(radius + 0.015, 0.025, 8, 28, Math.PI);
  const goldArch = new THREE.Mesh(goldArchGeo, mats.goldOrnament);
  goldArch.position.set(0, rectH, 0.09);
  goldArch.castShadow = true;
  g.add(goldArch);

  // Gilded keystone at top of arch
  g.add(makeBox(0.14, 0.22, 0.15, mats.goldOrnament, 0, rectH + radius + jambW * 0.45, 0.075, { castShadow: true }));

  if (isDoor) {
    // Panelled dark-wood double doors + arched fanlight transom
    g.add(makeBox(width + 0.02, 0.08, 0.12, mats.goldOrnament, 0, rectH, 0.055, { castShadow: true }));
    const leafW = width * 0.49;
    for (const sx of [-1, 1]) {
      const lx = sx * (leafW * 0.5 + 0.008);
      g.add(makeBox(leafW, rectH - 0.04, 0.06, mats.darkWood, lx, (rectH - 0.04) * 0.5, 0.03, { castShadow: true, receiveShadow: true }));
      // Gold door panel mouldings
      g.add(makeBox(leafW - 0.14, rectH * 0.42, 0.02, mats.goldOrnament, lx, rectH * 0.65, 0.062));
      g.add(makeBox(leafW - 0.14, rectH * 0.28, 0.02, mats.goldOrnament, lx, rectH * 0.22, 0.062));
      // Brass lever handle
      g.add(makeBox(0.03, 0.14, 0.04, mats.goldOrnament, sx * 0.08, 1.02, 0.075));
    }
    // Arched transom glass backed by cream/gold reveal
    const fanGeo = new THREE.CircleGeometry(radius, 24, 0, Math.PI);
    const fanBack = new THREE.Mesh(fanGeo, mats.palaceMarble);
    fanBack.position.set(0, rectH, 0.015);
    g.add(fanBack);
    const fanGlass = new THREE.Mesh(fanGeo, mats.glassLens);
    fanGlass.position.set(0, rectH, 0.038);
    g.add(fanGlass);
  } else {
    // Grand arched palace window: warm marble/lit backing + glazed panes + gilded mullions
    g.add(makeBox(width, rectH, 0.02, mats.palaceMarble, 0, rectH * 0.5, 0.015, { receiveShadow: true }));
    const fanBackGeo = new THREE.CircleGeometry(radius, 24, 0, Math.PI);
    const fanBack = new THREE.Mesh(fanBackGeo, mats.palaceMarble);
    fanBack.position.set(0, rectH, 0.016);
    g.add(fanBack);

    // Glazing layer
    g.add(makeBox(width, rectH, 0.012, mats.glassLens, 0, rectH * 0.5, 0.04));
    const fanGlass = new THREE.Mesh(fanBackGeo, mats.glassLens);
    fanGlass.position.set(0, rectH, 0.042);
    g.add(fanGlass);

    // Mullions & transoms
    g.add(makeBox(width, 0.05, 0.06, mats.goldOrnament, 0, rectH, 0.045));
    g.add(makeBox(0.045, rectH, 0.05, mats.darkWood, 0, rectH * 0.5, 0.048));
    for (const ty of [0.95, 1.75, 2.55]) {
      if (ty < rectH - 0.15) {
        g.add(makeBox(width, 0.035, 0.045, mats.darkWood, 0, ty, 0.048));
      }
    }
    // Sill
    g.add(makeBox(width + 0.34, 0.08, 0.18, mats.palaceMarble, 0, 0.04, 0.09, { castShadow: true }));
  }

  return g;
}

function buildRoyalCartouche(mats) {
  const g = new THREE.Group();
  g.name = 'RoyalCartouche';
  // Centered at (0, 2.05, -3.55) per contract
  g.position.set(0, 2.05, -3.55);

  // Backplate plinth in gold
  const backGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.03, 32);
  backGeo.rotateX(Math.PI * 0.5);
  backGeo.scale(0.84, 1.18, 1);
  const backMesh = new THREE.Mesh(backGeo, mats.goldOrnament);
  backMesh.position.z = 0.01;
  backMesh.castShadow = true;
  g.add(backMesh);

  // Inner convex heraldic shield (crimson velvet + gold border + central royal star/crest)
  const shieldGeo = new THREE.SphereGeometry(0.32, 28, 20);
  shieldGeo.scale(0.82, 1.15, 0.22);
  const shieldMesh = new THREE.Mesh(shieldGeo, mats.redVelvet);
  shieldMesh.position.z = 0.035;
  shieldMesh.castShadow = true;
  g.add(shieldMesh);

  // Inner gold oval moulding ring
  const innerRingGeo = new THREE.TorusGeometry(0.33, 0.026, 12, 36);
  innerRingGeo.scale(0.82, 1.15, 1);
  const innerRing = new THREE.Mesh(innerRingGeo, mats.goldOrnament);
  innerRing.position.z = 0.045;
  innerRing.castShadow = true;
  g.add(innerRing);

  // Outer baroque scrolled frame
  const outerRingGeo = new THREE.TorusGeometry(0.44, 0.034, 12, 40);
  outerRingGeo.scale(0.85, 1.18, 1);
  const outerRing = new THREE.Mesh(outerRingGeo, mats.goldOrnament);
  outerRing.position.z = 0.035;
  outerRing.castShadow = true;
  g.add(outerRing);

  // Central sculpted gold emblem inside the shield
  const crestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 1), mats.goldOrnament);
  crestCore.scale.set(0.85, 1.15, 0.4);
  crestCore.position.z = 0.088;
  crestCore.castShadow = true;
  g.add(crestCore);

  // Symmetrical baroque C-scrolls & acanthus flourishes left/right
  for (const sx of [-1, 1]) {
    const upperScroll = new THREE.Mesh(
      createTube([
        [sx * 0.28, 0.42, 0.04],
        [sx * 0.46, 0.38, 0.07],
        [sx * 0.54, 0.18, 0.06],
        [sx * 0.42, 0.04, 0.05]
      ], 0.028, 24, 10),
      mats.goldOrnament
    );
    upperScroll.castShadow = true;
    g.add(upperScroll);

    const lowerScroll = new THREE.Mesh(
      createTube([
        [sx * 0.42, -0.04, 0.05],
        [sx * 0.52, -0.22, 0.06],
        [sx * 0.40, -0.44, 0.07],
        [sx * 0.18, -0.52, 0.04]
      ], 0.026, 24, 10),
      mats.goldOrnament
    );
    lowerScroll.castShadow = true;
    g.add(lowerScroll);

    // Side rosette curls
    const curl = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.02, 10, 20), mats.goldOrnament);
    curl.position.set(sx * 0.49, 0.0, 0.06);
    curl.castShadow = true;
    g.add(curl);
  }

  // Royal crown finial atop cartouche (y = +0.52..+0.74 local -> y ≈ 2.57..2.79 world)
  const crownGroup = new THREE.Group();
  crownGroup.position.set(0, 0.58, 0.055);
  const crownBand = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.075, 20), mats.goldOrnament);
  crownBand.castShadow = true;
  crownGroup.add(crownBand);

  const crownVelvet = new THREE.Mesh(new THREE.SphereGeometry(0.135, 16, 12), mats.redVelvet);
  crownVelvet.scale.set(1, 0.8, 0.7);
  crownVelvet.position.y = 0.05;
  crownGroup.add(crownVelvet);

  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2;
    const arch = new THREE.Mesh(
      createTube([
        [Math.cos(ang) * 0.14, 0.03, Math.sin(ang) * 0.10],
        [Math.cos(ang) * 0.10, 0.16, Math.sin(ang) * 0.07],
        [0, 0.19, 0]
      ], 0.015, 14, 8),
      mats.goldOrnament
    );
    arch.castShadow = true;
    crownGroup.add(arch);
  }
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), mats.goldOrnament);
  orb.position.y = 0.215;
  crownGroup.add(orb);
  crownGroup.add(makeBox(0.016, 0.065, 0.016, mats.goldOrnament, 0, 0.26, 0));
  crownGroup.add(makeBox(0.048, 0.016, 0.016, mats.goldOrnament, 0, 0.268, 0));
  g.add(crownGroup);

  // Lower pendant festoon & finial drop
  const pendant = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 14), mats.goldOrnament);
  pendant.rotation.x = Math.PI;
  pendant.position.set(0, -0.60, 0.045);
  pendant.castShadow = true;
  g.add(pendant);

  return g;
}

function buildVelvetCurtains(mats) {
  const g = new THREE.Group();
  g.name = 'CrimsonVelvetCurtains';

  // Contract: pleated red velvet curtains X[1.25..4.35] Z[-3.52..-1.35]
  // 1) Rear alcove pleated curtain: X[1.25..4.32], Z around -3.42, Y[0.004..4.32]
  const yLevels = 12;
  const xCount = 60;
  const rearRings = [];
  for (let j = 0; j < yLevels; j++) {
    const t = j / (yLevels - 1);
    const y = 0.004 + t * 4.31;
    const ring = [];
    // Front pleated surface (facing +Z)
    for (let i = 0; i < xCount; i++) {
      const u = i / (xCount - 1);
      const x = 1.26 + u * 3.04;
      const pleat = Math.sin(u * Math.PI * 22) * 0.075 + Math.sin(u * Math.PI * 11 + 0.7) * 0.025;
      const pool = (1 - t) * (1 - t) * 0.04;
      const z = -3.40 + pleat * (0.65 + 0.35 * (1 - t)) + pool;
      ring.push([x, y, z]);
    }
    // Back return surface (closing the curtain volume cleanly)
    for (let i = xCount - 1; i >= 0; i--) {
      const u = i / (xCount - 1);
      const x = 1.26 + u * 3.04;
      ring.push([x, y, -3.52]);
    }
    rearRings.push(ring);
  }
  const rearCurtain = new THREE.Mesh(createLoftGeometry(rearRings, true), mats.redVelvet);
  rearCurtain.castShadow = true;
  rearCurtain.receiveShadow = true;
  g.add(rearCurtain);

  // 2) Right-wall return pleated curtain: Z[-3.45..-1.35], X around 4.24, Y[0.004..4.32]
  const zCount = 44;
  const sideRings = [];
  for (let j = 0; j < yLevels; j++) {
    const t = j / (yLevels - 1);
    const y = 0.004 + t * 4.31;
    const ring = [];
    for (let i = 0; i < zCount; i++) {
      const u = i / (zCount - 1);
      const z = -3.45 + u * 2.10;
      const pleat = Math.sin(u * Math.PI * 16) * 0.07 + Math.sin(u * Math.PI * 8 + 0.5) * 0.022;
      const pool = (1 - t) * (1 - t) * 0.035;
      const x = 4.22 - pleat * (0.65 + 0.35 * (1 - t)) - pool;
      ring.push([x, y, z]);
    }
    for (let i = zCount - 1; i >= 0; i--) {
      const u = i / (zCount - 1);
      const z = -3.45 + u * 2.10;
      ring.push([4.35, y, z]);
    }
    sideRings.push(ring);
  }
  const sideCurtain = new THREE.Mesh(createLoftGeometry(sideRings, true), mats.redVelvet);
  sideCurtain.castShadow = true;
  sideCurtain.receiveShadow = true;
  g.add(sideCurtain);

  // 3) Gilded tie-back ropes & tassels at the two outer edges of the curtain alcove
  const addTieBack = (cx, cz, rotY) => {
    const tb = new THREE.Group();
    tb.position.set(cx, 1.48, cz);
    tb.rotation.y = rotY;
    const cord = new THREE.Mesh(
      createTube([
        [-0.14, 0.12, -0.10],
        [-0.08, 0.0, 0.14],
        [0.08, -0.02, 0.14],
        [0.14, 0.12, -0.10]
      ], 0.018, 20, 8),
      mats.goldBraid
    );
    cord.castShadow = true;
    tb.add(cord);
    const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.14, 12), mats.goldOrnament);
    tassel.position.set(0.06, -0.11, 0.12);
    tassel.castShadow = true;
    tb.add(tassel);
    g.add(tb);
  };
  addTieBack(1.36, -3.38, 0);
  addTieBack(4.20, -1.44, -Math.PI * 0.5);

  // 4) Gilded pelmet / valance box at top of curtain alcove (y = 4.26..4.44)
  g.add(makeBox(3.12, 0.18, 0.24, mats.redVelvet, 2.80, 4.35, -3.40, { castShadow: true }));
  g.add(makeBox(3.14, 0.05, 0.26, mats.goldOrnament, 2.80, 4.44, -3.40, { castShadow: true }));
  g.add(makeBox(3.14, 0.03, 0.26, mats.goldBraid, 2.80, 4.26, -3.40, { castShadow: true }));

  g.add(makeBox(0.24, 0.18, 2.22, mats.redVelvet, 4.23, 4.35, -2.42, { castShadow: true }));
  g.add(makeBox(0.26, 0.05, 2.24, mats.goldOrnament, 4.23, 4.44, -2.42, { castShadow: true }));
  g.add(makeBox(0.26, 0.03, 2.24, mats.goldBraid, 4.23, 4.26, -2.42, { castShadow: true }));

  return g;
}

function buildWallShellAndMouldings(root, mats) {
  const wallsGroup = new THREE.Group();
  wallsGroup.name = 'PalaceWalls';

  // Solid enclosing outer walls (0.16m thick, interior faces exactly at X=±4.4, Z=-3.6, Z=+4.4)
  const wallT = 0.16;
  wallsGroup.add(makeBox(ROOM.width + wallT * 2, ROOM.height + 0.2, wallT, mats.palaceWall, 0, ROOM.height * 0.5, ROOM.minZ - wallT * 0.5, { uvScale: [4, 2.2], name: 'RearWall' }));
  wallsGroup.add(makeBox(ROOM.width + wallT * 2, ROOM.height + 0.2, wallT, mats.palaceWall, 0, ROOM.height * 0.5, ROOM.maxZ + wallT * 0.5, { uvScale: [4, 2.2], name: 'FrontWall' }));
  wallsGroup.add(makeBox(wallT, ROOM.height + 0.2, ROOM.depth + wallT * 2, mats.palaceWall, ROOM.minX - wallT * 0.5, ROOM.height * 0.5, 0.4, { uvScale: [4, 2.2], name: 'LeftWall' }));
  wallsGroup.add(makeBox(wallT, ROOM.height + 0.2, ROOM.depth + wallT * 2, mats.palaceWall, ROOM.maxX + wallT * 0.5, ROOM.height * 0.5, 0.4, { uvScale: [4, 2.2], name: 'RightWall' }));

  // Continuous skirting (y = 0..0.20) and dado rail (y = 1.04..1.14) around all 4 walls
  const addPerimeterTrim = (h, d, y, mat) => {
    wallsGroup.add(makeBox(ROOM.width, h, d, mat, 0, y, ROOM.minZ + d * 0.5, { castShadow: true }));
    wallsGroup.add(makeBox(ROOM.width, h, d, mat, 0, y, ROOM.maxZ - d * 0.5, { castShadow: true }));
    wallsGroup.add(makeBox(d, h, ROOM.depth, mat, ROOM.minX + d * 0.5, y, 0.4, { castShadow: true }));
    wallsGroup.add(makeBox(d, h, ROOM.depth, mat, ROOM.maxX - d * 0.5, y, 0.4, { castShadow: true }));
  };
  addPerimeterTrim(0.18, 0.08, 0.09, mats.palaceMarble);
  addPerimeterTrim(0.03, 0.09, 0.195, mats.goldOrnament);
  addPerimeterTrim(0.08, 0.09, 1.08, mats.palaceMarble);
  addPerimeterTrim(0.03, 0.10, 1.13, mats.goldOrnament);

  // Helper to place elements along a wall in wall-local coords (x right, y up, z into room)
  const placeOnWall = (obj, x, y, z, rotY) => {
    obj.position.set(x, y, z);
    obj.rotation.y = rotY;
    wallsGroup.add(obj);
  };

  // --- REAR WALL (Z = -3.6, facing +Z, rotY = 0) ---
  for (const px of [-4.22, -2.55, -1.25, 1.25, 4.22]) {
    placeOnWall(buildPilaster(mats), px, 0, ROOM.minZ, 0);
  }
  placeOnWall(buildPanelBay(mats, 2.24), 0, 0, ROOM.minZ, 0);
  placeOnWall(buildPanelBay(mats, 1.08), -1.90, 0, ROOM.minZ, 0);
  placeOnWall(buildArchedOpening(mats, 1.15, 3.25, { isDoor: true }), -3.38, 0, ROOM.minZ, 0);
  // Royal cartouche on rear wall at (0, 2.05, -3.55)
  wallsGroup.add(buildRoyalCartouche(mats));

  // --- LEFT WALL (X = -4.4, facing +X, rotY = +Math.PI/2) ---
  for (const pz of [-3.42, -1.75, 0.40, 2.55, 4.22]) {
    placeOnWall(buildPilaster(mats), ROOM.minX, 0, pz, Math.PI * 0.5);
  }
  placeOnWall(buildPanelBay(mats, 1.42), ROOM.minX, 0, -2.58, Math.PI * 0.5);
  placeOnWall(buildArchedOpening(mats, 1.45, 3.45, { isDoor: false }), ROOM.minX, 0.55, -0.68, Math.PI * 0.5);
  placeOnWall(buildArchedOpening(mats, 1.45, 3.45, { isDoor: false }), ROOM.minX, 0.55, 1.48, Math.PI * 0.5);
  placeOnWall(buildPanelBay(mats, 1.42), ROOM.minX, 0, 3.38, Math.PI * 0.5);

  // --- RIGHT WALL (X = +4.4, facing -X, rotY = -Math.PI/2) ---
  for (const pz of [-1.25, 0.95, 2.95, 4.22]) {
    placeOnWall(buildPilaster(mats), ROOM.maxX, 0, pz, -Math.PI * 0.5);
  }
  placeOnWall(buildArchedOpening(mats, 1.35, 3.35, { isDoor: true }), ROOM.maxX, 0, -0.15, -Math.PI * 0.5);
  placeOnWall(buildPanelBay(mats, 1.72), ROOM.maxX, 0, 1.95, -Math.PI * 0.5);
  placeOnWall(buildPanelBay(mats, 1.05), ROOM.maxX, 0, 3.58, -Math.PI * 0.5);

  // --- FRONT WALL (Z = +4.4, facing -Z, rotY = Math.PI) ---
  for (const px of [-4.22, -1.45, 1.45, 4.22]) {
    placeOnWall(buildPilaster(mats), px, 0, ROOM.maxZ, Math.PI);
  }
  placeOnWall(buildArchedOpening(mats, 1.55, 3.45, { isDoor: true }), 0, 0, ROOM.maxZ, Math.PI);
  placeOnWall(buildArchedOpening(mats, 1.42, 3.40, { isDoor: false }), -2.84, 0.55, ROOM.maxZ, Math.PI);
  placeOnWall(buildArchedOpening(mats, 1.42, 3.40, { isDoor: false }), 2.84, 0.55, ROOM.maxZ, Math.PI);

  root.add(wallsGroup);
}

function buildCofferedCeiling(root, mats) {
  const ceilGroup = new THREE.Group();
  ceilGroup.name = 'PalaceCeiling';

  // Solid upper ceiling slab (y = 4.80..4.98)
  ceilGroup.add(makeBox(ROOM.width + 0.32, 0.18, ROOM.depth + 0.32, mats.palaceWall, 0, 4.89, 0.4, { uvScale: [4, 4] }));

  // Perimeter entablature frieze & stepped cornice (y = 4.26..4.80)
  const addCorniceBand = (h, d, y, mat) => {
    ceilGroup.add(makeBox(ROOM.width, h, d, mat, 0, y, ROOM.minZ + d * 0.5, { castShadow: true }));
    ceilGroup.add(makeBox(ROOM.width, h, d, mat, 0, y, ROOM.maxZ - d * 0.5, { castShadow: true }));
    ceilGroup.add(makeBox(d, h, ROOM.depth, mat, ROOM.minX + d * 0.5, y, 0.4, { castShadow: true }));
    ceilGroup.add(makeBox(d, h, ROOM.depth, mat, ROOM.maxX - d * 0.5, y, 0.4, { castShadow: true }));
  };
  addCorniceBand(0.06, 0.14, 4.29, mats.goldOrnament);
  addCorniceBand(0.28, 0.10, 4.46, mats.palaceWall);
  addCorniceBand(0.07, 0.18, 4.63, mats.goldOrnament);
  addCorniceBand(0.14, 0.26, 4.73, mats.palaceMarble);

  // Coffered ceiling beam grid (3x3 bays)
  const xBeams = [-4.3, -1.45, 1.45, 4.3];
  const zBeams = [-3.5, -0.85, 1.80, 4.3];
  for (const bx of xBeams) {
    ceilGroup.add(makeBox(0.22, 0.16, ROOM.depth, mats.palaceMarble, bx, 4.72, 0.4, { castShadow: true }));
    ceilGroup.add(makeBox(0.26, 0.03, ROOM.depth, mats.goldOrnament, bx, 4.64, 0.4));
  }
  for (const bz of zBeams) {
    ceilGroup.add(makeBox(ROOM.width, 0.16, 0.22, mats.palaceMarble, 0, 4.72, bz, { castShadow: true }));
    ceilGroup.add(makeBox(ROOM.width, 0.03, 0.26, mats.goldOrnament, 0, 4.64, bz));
  }

  // Central gilded rosettes inside coffers + chandelier ceiling medallions at (-2.25,-2.10) & (2.10,1.50)
  const cofferCentersX = [-2.875, 0, 2.875];
  const cofferCentersZ = [-2.175, 0.475, 3.05];
  const rosetteGeo = new THREE.CylinderGeometry(0.24, 0.28, 0.03, 18);
  for (const cx of cofferCentersX) {
    for (const cz of cofferCentersZ) {
      const ros = new THREE.Mesh(rosetteGeo, mats.goldOrnament);
      ros.position.set(cx, 4.785, cz);
      ceilGroup.add(ros);
    }
  }

  // Dedicated chandelier ceiling roses matching atmosphere.js positions
  for (const [rx, rz] of [[-2.25, -2.10], [2.10, 1.50]]) {
    const med = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.045, 24), mats.goldOrnament);
    med.position.set(rx, 4.78, rz);
    ceilGroup.add(med);
  }

  root.add(ceilGroup);
}

export function buildPalaceRoom(mats) {
  const room = new THREE.Group();
  room.name = 'PalaceRoom';

  buildFloorAndCarpet(room, mats);
  buildWallShellAndMouldings(room, mats);
  room.add(buildVelvetCurtains(mats));
  buildCofferedCeiling(room, mats);

  return room;
}
