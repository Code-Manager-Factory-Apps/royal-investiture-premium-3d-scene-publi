import * as THREE from 'three';
import { createLoftGeometry } from './materials.js';

const PIN_POS = new THREE.Vector3(0.188, 1.372, 0.058);
const WRISTS = {
  A_RIGHT: { p: [0.052, 1.356, 0.102], d: [0.811, 0.468, -0.350], r: 0.042, skin: 'skinA' },
  A_LEFT:  { p: [-0.230, 0.960, -0.215], d: [0.377, -0.922, 0.084], r: 0.041, skin: 'skinA' },
  B_LEFT:  { p: [0.345, 0.895, 0.215], d: [-0.106, -0.992, -0.060], r: 0.040, skin: 'skinB' },
  B_RIGHT: { p: [0.345, 0.895, -0.215], d: [-0.106, -0.992, 0.060], r: 0.040, skin: 'skinB' }
};

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function gauss(v, center, width) {
  const d = (v - center) / width;
  return Math.exp(-d * d);
}

function makeMesh(parent, geometry, material, name) {
  const m = new THREE.Mesh(geometry, material);
  m.name = name;
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function makeTube(parent, material, points, radius, name, segs = 20, radial = 8) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p))));
  return makeMesh(parent, new THREE.TubeGeometry(curve, segs, radius, radial, false), material, name);
}

/**
 * Evaluate a continuous, seamless anatomical human head surface from unit-sphere
 * direction (ux, uy, uz) where +X is face-front, +Y is crown, +/-Z is left/right.
 * All facial volumes (forehead, brow ridge, recessed orbits, cheekbones, nose bridge/tip,
 * upper/lower lips, chin, jaw angle, occiput) are sculpted smoothly into one manifold.
 */
function createHeadEvaluator(profile) {
  const {
    rx = 0.095,
    ry = 0.114,
    rz = 0.075,
    noseProj = 0.025,
    noseHump = 0.0,
    jawFullness = 1.0,
    browStrength = 1.0,
    ageFolds = 0.0,
    chinProj = 0.010
  } = profile;

  return function evalHead(ux, uy, uz) {
    const absZ = Math.abs(uz);

    // 1. Cranium & jaw base silhouette
    let x = ux * rx;
    let y = uy * ry;
    let z = uz * rz;

    // Slight cranial fullness at parietal/upper back and gentle taper below occiput
    const upperCranium = smoothstep(-0.05, 0.55, uy);
    z *= 1 + 0.04 * upperCranium * (1 - smoothstep(0.65, 1.0, uy));
    if (ux < 0) {
      // Occipital bulge at mid-back, tucking smoothly into nape below
      const occiput = gauss(uy, 0.12, 0.42) * Math.min(1, -ux * 1.4);
      x -= 0.008 * occiput;
      const napeTuck = smoothstep(-0.20, -0.78, uy) * smoothstep(0.0, -0.45, ux);
      x += 0.022 * napeTuck;
      z *= 1 - 0.18 * napeTuck;
    }

    // Taper lower face cleanly toward jawline & chin
    const lowerT = smoothstep(0.05, -0.95, uy);
    const jawTaper = 1 - (0.31 / jawFullness) * Math.pow(lowerT, 1.25);
    z *= jawTaper;

    // Masculine gonial jaw corner around sides of lower face
    const jawAngle = gauss(uy, -0.50, 0.20) * gauss(ux, -0.05, 0.34) * smoothstep(0.35, 0.78, absZ);
    z += Math.sign(uz) * 0.0075 * jawFullness * jawAngle;

    // Flat-ish anatomical forehead plane (prevents balloon brow)
    const forehead = smoothstep(0.30, 0.85, ux) * gauss(uy, 0.48, 0.24) * gauss(absZ, 0, 0.55);
    x -= 0.0055 * forehead;

    // Front face anatomical sculpting (only where ux > 0)
    const frontMask = smoothstep(0.05, 0.55, ux);
    if (frontMask > 0.0001) {
      // Supraorbital brow ridge
      const brow = gauss(uy, 0.25, 0.085) * gauss(absZ, 0.20, 0.34);
      x += 0.0072 * browStrength * brow * frontMask;

      // Recessed orbital eye sockets
      const orbit = gauss(uy, 0.095, 0.092) * (gauss(uz, 0.35, 0.165) + gauss(uz, -0.35, 0.165));
      x -= 0.0155 * orbit * frontMask;

      // Upper eyelid cushion framing top of orbit
      const upperLid = gauss(uy, 0.155, 0.045) * (gauss(uz, 0.35, 0.145) + gauss(uz, -0.35, 0.145));
      x += 0.0038 * upperLid * frontMask;

      // Cheekbones (zygomatic arch)
      const cheek = gauss(uy, -0.07, 0.13) * (gauss(uz, 0.56, 0.20) + gauss(uz, -0.56, 0.20));
      x += 0.0075 * cheek * frontMask;
      z += Math.sign(uz) * 0.0055 * cheek * frontMask;

      // Subtle hollow below cheekbones
      const buccal = gauss(uy, -0.34, 0.15) * (gauss(uz, 0.50, 0.19) + gauss(uz, -0.50, 0.19));
      x -= 0.0045 * buccal * frontMask;

      // Seamless sculpted nose (nasion -> dorsal bridge -> crisp tip -> alar wings)
      const nasion = gauss(uy, 0.15, 0.055) * gauss(absZ, 0, 0.12);
      x -= 0.0045 * nasion * frontMask;

      // Nose bridge rises from uy=0.14 down to tip at uy=-0.16, then tucks sharply beneath
      const noseRamp = smoothstep(0.16, -0.14, uy) * (1 - smoothstep(-0.16, -0.245, uy));
      const bridgeProfile = Math.pow(clamp((0.16 - uy) / 0.32, 0, 1), 0.78);
      const hump = noseHump * gauss(uy, 0.02, 0.08);
      const noseWidth = 0.095 + 0.035 * bridgeProfile;
      const bridgeMask = noseRamp * gauss(absZ, 0, noseWidth);
      x += (noseProj * bridgeProfile + hump) * bridgeMask * frontMask;
      // Subtle downward slope of nose tip
      y -= 0.004 * gauss(uy, -0.17, 0.05) * gauss(absZ, 0, 0.10) * frontMask;

      // Nostril wings (alae)
      const alae = gauss(uy, -0.185, 0.045) * (gauss(uz, 0.145, 0.068) + gauss(uz, -0.145, 0.068));
      x += 0.0095 * alae * frontMask;
      z += Math.sign(uz) * 0.0038 * alae * frontMask;

      // Philtrum & sculpted lips
      const philtrum = gauss(uy, -0.285, 0.045) * gauss(absZ, 0, 0.075);
      x -= 0.0025 * philtrum * frontMask;

      const upperLip = gauss(uy, -0.365, 0.042) * gauss(absZ, 0, 0.22);
      x += 0.0085 * upperLip * frontMask;

      const mouthPart = gauss(uy, -0.430, 0.024) * gauss(absZ, 0, 0.23);
      x -= 0.0055 * mouthPart * frontMask;

      const lowerLip = gauss(uy, -0.488, 0.044) * gauss(absZ, 0, 0.19);
      x += 0.0078 * lowerLip * frontMask;

      const mentolabial = gauss(uy, -0.595, 0.055) * gauss(absZ, 0, 0.22);
      x -= 0.0050 * mentolabial * frontMask;

      // Chin prominence
      const chin = gauss(uy, -0.75, 0.115) * gauss(absZ, 0, 0.26);
      x += chinProj * chin * frontMask;
      y -= 0.003 * chin * frontMask;

      // Subtle nasolabial folds for older portrait
      if (ageFolds > 0) {
        const foldZ = 0.15 + clamp((-0.18 - uy) / 0.34, 0, 1) * 0.14;
        const foldBand = smoothstep(-0.14, -0.22, uy) * (1 - smoothstep(-0.46, -0.56, uy));
        const fold = foldBand * gauss(absZ, foldZ, 0.038);
        x -= 0.0026 * ageFolds * fold * frontMask;
      }
    }

    // Cleanly tuck underside of chin/skull into neck base
    const submental = smoothstep(-0.76, -0.98, uy);
    y += 0.006 * submental;

    return [x, y, z];
  };
}

function buildSculptedHeadGeometry(evalHead, widthSegs = 72, heightSegs = 54) {
  const geo = new THREE.SphereGeometry(1, widthSegs, heightSegs);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i);
    const uy = pos.getY(i);
    const uz = pos.getZ(i);
    const [x, y, z] = evalHead(ux, uy, uz);
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Build a skull- or jaw-conforming sculpted volume (hair or beard) directly on top of
 * evalHead(ux, uy, uz) so it hugs the portrait seamlessly with zero floating cap gap.
 * Triangles with zero thickness are pruned so Wireframe & Clay stay crisp and clean.
 */
function buildConformingOverlayGeometry(evalHead, thicknessFn, widthSegs = 64, heightSegs = 46) {
  const baseGeo = new THREE.SphereGeometry(1, widthSegs, heightSegs);
  const basePos = baseGeo.attributes.position;
  const baseUv = baseGeo.attributes.uv;
  const baseIdx = baseGeo.index;

  const count = basePos.count;
  const displaced = new Float32Array(count * 3);
  const thickArr = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const ux = basePos.getX(i);
    const uy = basePos.getY(i);
    const uz = basePos.getZ(i);
    const [hx, hy, hz] = evalHead(ux, uy, uz);
    const t = thicknessFn(ux, uy, uz);
    thickArr[i] = t;
    // Outward push along normalized direction; zero-thickness border tucks 1.5mm inside skull
    const push = t > 0.0005 ? t : -0.0018;
    const len = Math.hypot(ux, uy, uz) || 1;
    displaced[i * 3]     = hx + (ux / len) * push;
    displaced[i * 3 + 1] = hy + (uy / len) * push;
    displaced[i * 3 + 2] = hz + (uz / len) * push;
  }

  // Keep only triangles where at least one vertex has visible overlay thickness
  const keptIdx = [];
  for (let i = 0; i < baseIdx.count; i += 3) {
    const a = baseIdx.getX(i);
    const b = baseIdx.getX(i + 1);
    const c = baseIdx.getX(i + 2);
    if (thickArr[a] > 0.0006 || thickArr[b] > 0.0006 || thickArr[c] > 0.0006) {
      keptIdx.push(a, b, c);
    }
  }

  const outGeo = new THREE.BufferGeometry();
  outGeo.setAttribute('position', new THREE.BufferAttribute(displaced, 3));
  outGeo.setAttribute('uv', baseUv.clone());
  outGeo.setIndex(keptIdx);
  outGeo.computeVertexNormals();
  baseGeo.dispose();
  return outGeo;
}

/**
 * Smooth anatomical neck loft from inside the collar socket up into the skull base.
 * Ascending Y with clockwise-from-top angle (-a) gives outward-facing normals.
 */
function addAnatomicalNeck(parent, skin, collarBase, headBase, label) {
  const [cx0, cy0, cz0] = collarBase;
  const [cx1, cy1, cz1] = headBase;
  const levels = [
    { t: 0.00, rx: 0.056, rz: 0.057 },
    { t: 0.22, rx: 0.052, rz: 0.053 },
    { t: 0.48, rx: 0.049, rz: 0.049 },
    { t: 0.74, rx: 0.050, rz: 0.049 },
    { t: 1.00, rx: 0.056, rz: 0.052 }
  ];
  const segs = 28;
  const rings = levels.map(({ t, rx, rz }) => {
    const cx = cx0 + (cx1 - cx0) * t;
    const cy = cy0 + (cy1 - cy0) * t;
    const cz = cz0 + (cz1 - cz0) * t;
    return Array.from({ length: segs }, (_, i) => {
      const a = -(i / segs) * Math.PI * 2;
      return [cx + rx * Math.cos(a), cy, cz + rz * Math.sin(a)];
    });
  });
  makeMesh(parent, createLoftGeometry(rings, true), skin, `${label}_AnatomicalNeck`);
}

/**
 * Sculpted anatomical ear (outer helix, inner shell, and earlobe) seated smoothly on skull side.
 */
function addSculptedEar(head, skin, side, prefix) {
  const ear = new THREE.Group();
  ear.name = `${prefix}_Ear_${side > 0 ? 'L' : 'R'}`;
  ear.position.set(-0.017, -0.008, side * 0.068);
  ear.rotation.y = side * -0.26;
  ear.rotation.x = side * 0.08;
  head.add(ear);

  // Back auricle concha shell
  const shellGeo = new THREE.SphereGeometry(1, 20, 14);
  shellGeo.scale(0.014, 0.025, 0.0055);
  const shell = makeMesh(ear, shellGeo, skin, `${prefix}_EarShell_${side > 0 ? 'L' : 'R'}`);
  shell.position.set(0, 0.002, side * 0.002);

  // Curved C-shaped outer helix rim
  makeTube(ear, skin, [
    [0.008, 0.014, side * 0.002],
    [0.005, 0.026, side * 0.006],
    [-0.009, 0.024, side * 0.008],
    [-0.014, 0.005, side * 0.008],
    [-0.009, -0.017, side * 0.006],
    [0.001, -0.025, side * 0.004],
    [0.007, -0.016, side * 0.002]
  ], 0.0042, `${prefix}_EarHelix_${side > 0 ? 'L' : 'R'}`, 24, 8);

  // Inner antihelix ridge
  makeTube(ear, skin, [
    [-0.003, 0.015, side * 0.005],
    [-0.007, 0.002, side * 0.006],
    [-0.003, -0.012, side * 0.005]
  ], 0.0028, `${prefix}_EarAntihelix_${side > 0 ? 'L' : 'R'}`, 14, 6);
}

/**
 * Recessed realistic eyeballs + subtle conforming eyebrows.
 */
function addEyesAndBrows(head, mats, prefix, irisColor, browMat, evalHead) {
  const scleraMat = new THREE.MeshStandardMaterial({ color: '#ece7de', roughness: 0.22, metalness: 0.0 });
  const irisMat = new THREE.MeshStandardMaterial({ color: irisColor, roughness: 0.16, metalness: 0.05 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: '#100e0d', roughness: 0.10, metalness: 0.05 });

  for (const s of [-1, 1]) {
    const ez = s * 0.027;
    const eyeGroup = new THREE.Group();
    eyeGroup.name = `${prefix}_Eye_${s > 0 ? 'L' : 'R'}`;
    eyeGroup.position.set(0.072, 0.011, ez);
    head.add(eyeGroup);

    // Eyeball seated neatly inside the recessed orbital socket
    makeMesh(eyeGroup, new THREE.SphereGeometry(0.0112, 20, 14), scleraMat, `${prefix}_Sclera_${s}`);
    const iris = makeMesh(eyeGroup, new THREE.SphereGeometry(0.0062, 16, 12), irisMat, `${prefix}_Iris_${s}`);
    iris.position.set(0.0078, 0, 0);
    iris.scale.set(0.55, 1, 1);
    const pupil = makeMesh(eyeGroup, new THREE.SphereGeometry(0.0032, 14, 10), pupilMat, `${prefix}_Pupil_${s}`);
    pupil.position.set(0.0102, 0, 0);
    pupil.scale.set(0.45, 1, 1);

    // Conforming sculpted eyebrow arched cleanly along the supraorbital brow ridge
    const browPts = [];
    for (let k = 0; k <= 6; k++) {
      const t = k / 6;
      const uz = s * (0.14 + t * 0.34);
      const uy = 0.245 + Math.sin(t * Math.PI) * 0.036 - t * 0.018;
      const ux = Math.sqrt(Math.max(0.01, 1 - uy * uy - uz * uz));
      const [bx, by, bz] = evalHead(ux, uy, uz);
      browPts.push([bx + 0.0022, by, bz]);
    }
    makeTube(head, browMat, browPts, prefix === 'HeadA' ? 0.0032 : 0.0036, `${prefix}_Brow_${s > 0 ? 'L' : 'R'}`, 16, 6);
  }
}

function addHeadA(parent, mats) {
  const center = [-0.308, 1.662, 0];
  addAnatomicalNeck(parent, mats.skinA, [-0.345, 1.485, 0], [-0.320, 1.608, 0], 'HeadA');

  const h = new THREE.Group();
  h.name = 'HeadA_OlderEuropean';
  h.position.set(...center);
  h.rotation.z = -0.15; // attentive forward incline looking warmly toward the badge & recipient
  parent.add(h);

  const evalHeadA = createHeadEvaluator({
    rx: 0.095,
    ry: 0.114,
    rz: 0.075,
    noseProj: 0.027,
    noseHump: 0.0035,
    jawFullness: 0.96,
    browStrength: 1.15,
    ageFolds: 1.0,
    chinProj: 0.010
  });

  makeMesh(h, buildSculptedHeadGeometry(evalHeadA), mats.skinA, 'HeadA_SculptedHead');
  addEyesAndBrows(h, mats, 'HeadA', '#5d6e73', mats.hairA, evalHeadA);
  addSculptedEar(h, mats.skinA, 1, 'HeadA');
  addSculptedEar(h, mats.skinA, -1, 'HeadA');

  // Conforming combed silver-grey hair hugging cranium, temples & nape with natural hairline
  const hairThicknessA = (ux, uy, uz) => {
    const absZ = Math.abs(uz);
    // Natural older European hairline: gentle temple recession, sweeps down around ears to nape
    const templeRecess = gauss(absZ, 0.44, 0.22) * smoothstep(0.10, 0.65, ux) * 0.16;
    const frontEdge = 0.46 + templeRecess;
    const frontMask = smoothstep(frontEdge - 0.06, frontEdge + 0.12, uy + (0.28 - ux) * 0.55);
    // Side & nape lower boundary
    const sideBackLow = -0.28 - 0.32 * smoothstep(0.10, -0.55, ux);
    const lowerMask = smoothstep(sideBackLow - 0.08, sideBackLow + 0.10, uy);
    // Keep clear of ears
    const earClear = 1 - gauss(ux, -0.18, 0.19) * gauss(uy, -0.08, 0.22) * smoothstep(0.68, 0.92, absZ);
    const mask = clamp(frontMask * lowerMask * earClear, 0, 1);
    if (mask <= 0.001) return 0;

    // Gentle side-part volume & combed-back strand ridges
    const partGroove = 1 - 0.32 * gauss(uz, -0.28, 0.075) * smoothstep(0.25, 0.85, uy);
    const sideSweep = Math.sin((uz * 26 + uy * 10 - ux * 6)) * 0.0016;
    const crownVolume = 0.0085 + 0.0055 * smoothstep(0.15, 0.85, uy) + 0.003 * gauss(absZ, 0.68, 0.28);
    return Math.max(0, (crownVolume * partGroove + sideSweep) * mask);
  };
  makeMesh(h, buildConformingOverlayGeometry(evalHeadA, hairThicknessA), mats.hairA, 'HeadA_ConformingSilverHair');
}

function addGlasses(head, mats) {
  const silver = mats.silverMetal;
  const lensMat = mats.glassLens ? mats.glassLens.clone() : new THREE.MeshPhysicalMaterial({
    color: '#d8e4ec', roughness: 0.08, metalness: 0.05, transparent: true, opacity: 0.28, side: THREE.DoubleSide
  });
  lensMat.side = THREE.DoubleSide;
  lensMat.opacity = 0.26;

  // Delicate half-rim titanium bridge resting cleanly on nasal bridge
  makeTube(head, silver, [
    [0.095, 0.017, -0.011],
    [0.098, 0.019, 0.000],
    [0.095, 0.017,  0.011]
  ], 0.0012, 'HeadB_GlassesBridge', 10, 6);

  for (const s of [-1, 1]) {
    const zc = s * 0.029;
    // Sleek upper half-rim brow wire framing each lens
    makeTube(head, silver, [
      [0.095, 0.017, s * 0.011],
      [0.096, 0.021, zc],
      [0.092, 0.020, s * 0.048],
      [0.085, 0.018, s * 0.056]
    ], 0.0013, `HeadB_HalfRim_${s > 0 ? 'L' : 'R'}`, 16, 6);

    // Slender straight temple arm running all the way back over the ear helix!
    makeTube(head, silver, [
      [0.085, 0.018, s * 0.056],
      [0.045, 0.017, s * 0.068],
      [0.005, 0.017, s * 0.075],
      [-0.014, 0.014, s * 0.075],
      [-0.024, 0.003, s * 0.072],
      [-0.028, -0.010, s * 0.069]
    ], 0.0013, `HeadB_TempleArm_${s > 0 ? 'L' : 'R'}`, 22, 6);

    // Rounded rectangular half-rim glass lens
    const lensShape = new THREE.Shape();
    const lw = 0.0175, lh = 0.0105;
    lensShape.moveTo(-lw, lh);
    lensShape.lineTo(lw, lh);
    lensShape.quadraticCurveTo(lw, -lh, 0, -lh * 1.05);
    lensShape.quadraticCurveTo(-lw, -lh, -lw, lh);
    const lens = new THREE.Mesh(new THREE.ShapeGeometry(lensShape, 14), lensMat);
    lens.position.set(0.093, 0.010, zc);
    lens.rotation.y = Math.PI / 2 - s * 0.14;
    lens.name = `HeadB_Lens_${s > 0 ? 'L' : 'R'}`;
    head.add(lens);
  }
}

function addHeadB(parent, mats) {
  const center = [0.336, 1.688, 0];
  addAnatomicalNeck(parent, mats.skinB, [0.348, 1.495, 0], [0.338, 1.630, 0], 'HeadB');

  const h = new THREE.Group();
  h.name = 'HeadB_SouthAsian';
  h.position.set(...center);
  h.rotation.y = Math.PI; // recipient faces -X toward the uniformed presenter
  h.rotation.z = -0.02;
  parent.add(h);

  const evalHeadB = createHeadEvaluator({
    rx: 0.095,
    ry: 0.115,
    rz: 0.076,
    noseProj: 0.023,
    noseHump: 0.0005,
    jawFullness: 1.05,
    browStrength: 1.05,
    ageFolds: 0.0,
    chinProj: 0.011
  });

  makeMesh(h, buildSculptedHeadGeometry(evalHeadB), mats.skinB, 'HeadB_SculptedHead');
  addEyesAndBrows(h, mats, 'HeadB', '#241a13', mats.hairB, evalHeadB);
  addSculptedEar(h, mats.skinB, 1, 'HeadB');
  addSculptedEar(h, mats.skinB, -1, 'HeadB');

  // Conforming thick swept-back dark hair (soft front quiff, swept crown, crisp sideburns, tapered nape)
  const hairThicknessB = (ux, uy, uz) => {
    const absZ = Math.abs(uz);
    // Natural full hairline across upper forehead + crisp sideburns descending in front of ears
    const frontEdge = 0.40 + gauss(absZ, 0.46, 0.18) * 0.06;
    const mainHair = smoothstep(frontEdge - 0.06, frontEdge + 0.09, uy + (0.20 - ux) * 0.62);
    const sideBackLow = -0.18 - 0.36 * smoothstep(0.12, -0.52, ux);
    const lowerMask = smoothstep(sideBackLow - 0.07, sideBackLow + 0.09, uy);
    const earClear = 1 - gauss(ux, -0.15, 0.18) * gauss(uy, -0.08, 0.22) * smoothstep(0.68, 0.90, absZ);

    // Sideburn strip connecting temple hair smoothly down to cheek beard
    const sideburn = smoothstep(0.60, 0.78, absZ)
      * smoothstep(-0.08, 0.06, ux) * (1 - smoothstep(0.24, 0.36, ux))
      * smoothstep(-0.34, -0.20, uy) * (1 - smoothstep(0.18, 0.30, uy));

    const mask = clamp(Math.max(mainHair * lowerMask * earClear, sideburn * 0.72), 0, 1);
    if (mask <= 0.001) return 0;

    // Fuller swept-back quiff volume at top-front & crown, tapering neatly at sides/nape
    const quiff = 0.011 * gauss(ux, 0.22, 0.42) * smoothstep(0.35, 0.88, uy);
    const backSweep = 0.009 * smoothstep(0.10, -0.65, ux) * smoothstep(-0.30, 0.65, uy);
    const wave = Math.sin(uz * 28 - ux * 8 + uy * 12) * 0.0018;
    const baseThick = 0.0085 + quiff + backSweep;
    return Math.max(0, (baseThick + wave) * mask);
  };
  makeMesh(h, buildConformingOverlayGeometry(evalHeadB, hairThicknessB), mats.hairB, 'HeadB_ConformingDarkHair');

  // Conforming full groomed beard & moustache hugging exact jaw, chin, cheeks & upper lip
  const beardThicknessB = (ux, uy, uz) => {
    const absZ = Math.abs(uz);
    // Cheek line descends cleanly from sideburns toward mouth corners
    const cheekLine = -0.04 - 0.24 * smoothstep(0.15, 0.72, ux);
    const jawArea = smoothstep(cheekLine + 0.06, cheekLine - 0.07, uy)
      * smoothstep(-0.26, 0.05, ux)
      * smoothstep(-0.98, -0.82, uy);

    // Groomed moustache over upper lip
    const moustache = smoothstep(0.42, 0.68, ux)
      * smoothstep(-0.22, -0.28, uy) * (1 - smoothstep(-0.37, -0.42, uy))
      * (1 - smoothstep(0.24, 0.38, absZ));

    // Clean mouth cutout so lips remain natural & readable
    const mouthHole = smoothstep(0.55, 0.75, ux)
      * gauss(uy, -0.445, 0.055) * (1 - smoothstep(0.16, 0.26, absZ));

    const mask = clamp(Math.max(jawArea, moustache) * (1 - mouthHole * 0.92), 0, 1);
    if (mask <= 0.001) return 0;

    // Fuller sculpted beard along jawline and chin (matches reference.jpg!)
    const chinFull = 0.0085 * smoothstep(-0.42, -0.78, uy) * smoothstep(0.05, 0.65, ux);
    const grain = Math.sin(uz * 52 + uy * 10) * 0.0012;
    return Math.max(0, (0.0068 + chinFull + grain) * mask);
  };
  makeMesh(h, buildConformingOverlayGeometry(evalHeadB, beardThicknessB), mats.hairB, 'HeadB_ConformingBeard');

  addGlasses(h, mats);
}

/**
 * Build a smooth multi-joint articulated finger loft along a 3D joint chain
 * (e.g. [MCP, PIP, DIP, tip]). Outward-facing normals verified via right-handed basis.
 */
function addArticulatedFinger(parent, skin, joints, baseRadius, name) {
  const pts = joints.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p)));
  const curve = new THREE.CatmullRomCurve3(pts);
  const samples = 10;
  const radSegs = 12;
  const rings = [];

  for (let s = 0; s <= samples; s++) {
    const t = s / samples;
    const center = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    const ref = Math.abs(tangent.z) > 0.88 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
    // Right-handed frame (vn, w, tangent): vn x w = tangent -> (b - a) x tangent = +vn (outward!)
    const vn = new THREE.Vector3().crossVectors(ref, tangent).normalize();
    const w = new THREE.Vector3().crossVectors(tangent, vn).normalize();

    // Subtle anatomical taper + slight knuckle swelling at t=0.38 and t=0.72 + rounded fingertip
    let scale = 1.0 - 0.34 * t;
    scale += 0.06 * gauss(t, 0.38, 0.09) + 0.04 * gauss(t, 0.72, 0.08);
    if (t > 0.88) {
      scale *= Math.sqrt(Math.max(0.04, 1 - Math.pow((t - 0.88) / 0.13, 2)));
    }
    const rA = baseRadius * scale;
    const rB = baseRadius * scale * 0.90;

    const ring = [];
    for (let j = 0; j < radSegs; j++) {
      const a = (j / radSegs) * Math.PI * 2;
      const p = center.clone().addScaledVector(vn, Math.cos(a) * rA).addScaledVector(w, Math.sin(a) * rB);
      ring.push([p.x, p.y, p.z]);
    }
    rings.push(ring);
  }
  makeMesh(parent, createLoftGeometry(rings, true), skin, name);
}

/**
 * Sculpted anatomical palm loft (wrist -> mid-palm -> knuckle arch).
 * Local frame: +Y = finger direction, +X = radial (thumb/index edge), +Z = palmar, -Z = dorsal.
 */
function buildSculptedPalm(parent, skin, name) {
  const levels = [
    { y: -0.008, rx: 0.028, rz: 0.017, zOff: 0.000 }, // wrist base inside cuff
    { y:  0.012, rx: 0.033, rz: 0.016, zOff: 0.001 }, // carpal heel
    { y:  0.042, rx: 0.039, rz: 0.015, zOff: 0.001 }, // mid-palm
    { y:  0.068, rx: 0.040, rz: 0.013, zOff: 0.000 }, // knuckle bridge
    { y:  0.078, rx: 0.036, rz: 0.010, zOff: 0.000 }  // distal knuckle crest
  ];
  const segs = 20;
  const rings = levels.map((lv) =>
    Array.from({ length: segs }, (_, i) => {
      const a = -(i / segs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      // Slight palmar concavity on +Z side, gentle dorsal arch on -Z side
      const palmCup = sa > 0 ? -0.0025 * Math.sin(a) * (1 - ca * ca) : 0;
      return [ca * lv.rx, lv.y, lv.zOff + sa * lv.rz + palmCup];
    })
  );
  makeMesh(parent, createLoftGeometry(rings, true), skin, `${name}_Palm`);

  // Soft thenar muscle pad at thumb base (+X, +Z palmar side)
  const thenar = new THREE.SphereGeometry(1, 16, 12);
  thenar.scale(0.016, 0.025, 0.014);
  const tm = makeMesh(parent, thenar, skin, `${name}_ThenarPad`);
  tm.position.set(0.023, 0.034, 0.009);
}

/**
 * Build Figure A's hero right pinching hand gripping the insignia at PIN_POS.
 * Anatomical dimensions: wrist-to-pinch = 13.8 cm; palm = 7.6 cm;
 * curved index finger = 6.8 cm; thumb (MCP-to-tip) = 6.3 cm.
 */
function addPinchingHandA(parent, mats, spec) {
  const skin = mats[spec.skin];
  const wrist = new THREE.Vector3(...spec.p);
  // Target point on front face of the badge (just clear of Figure B's lapel at x=0.195)
  const pinchCenter = PIN_POS.clone().add(new THREE.Vector3(-0.004, 0.000, 0.002));

  // Local right-handed basis (X=radial/up, Y=toward pinch, Z=palm interior, -Z=dorsal camera-facing)
  const yAxis = pinchCenter.clone().sub(wrist).normalize();
  const worldUp = new THREE.Vector3(0, 1, 0);
  const xAxis = worldUp.clone().addScaledVector(yAxis, -worldUp.dot(yAxis)).normalize();
  const zAxis = new THREE.Vector3().crossVectors(xAxis, yAxis).normalize();

  const hand = new THREE.Group();
  hand.name = 'Hand_A_RIGHT';
  hand.position.copy(wrist);
  hand.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis));
  parent.add(hand);

  buildSculptedPalm(hand, skin, 'Hand_A_RIGHT');

  const reach = wrist.distanceTo(pinchCenter); // ~0.138 m
  // Index finger (~6.8 cm): curves gracefully from upper knuckle to top-front edge of badge
  addArticulatedFinger(hand, skin, [
    [0.026, 0.075, -0.001],
    [0.023, 0.104,  0.002],
    [0.014, 0.125,  0.004],
    [0.006, reach - 0.001, 0.002]
  ], 0.0080, 'Hand_A_RIGHT_PinchingIndex');

  // Thumb (~6.3 cm from MCP): sweeps cleanly up from thenar pad to lower-front edge of badge
  addArticulatedFinger(hand, skin, [
    [0.025, 0.032, 0.012],
    [0.026, 0.072, 0.018],
    [0.014, 0.104, 0.015],
    [-0.004, reach - 0.006, 0.005]
  ], 0.0092, 'Hand_A_RIGHT_PinchingThumb');

  // Middle, ring & pinky fingers curled gracefully inward under the pinch (as in reference.jpg)
  addArticulatedFinger(hand, skin, [
    [ 0.008, 0.076, -0.002],
    [ 0.006, 0.106,  0.007],
    [-0.002, 0.119,  0.024],
    [-0.007, 0.107,  0.036]
  ], 0.0078, 'Hand_A_RIGHT_Middle');

  addArticulatedFinger(hand, skin, [
    [-0.011, 0.074, -0.002],
    [-0.013, 0.100,  0.009],
    [-0.019, 0.110,  0.026],
    [-0.023, 0.098,  0.037]
  ], 0.0073, 'Hand_A_RIGHT_Ring');

  addArticulatedFinger(hand, skin, [
    [-0.028, 0.069,  0.000],
    [-0.030, 0.090,  0.010],
    [-0.034, 0.098,  0.024],
    [-0.036, 0.088,  0.033]
  ], 0.0064, 'Hand_A_RIGHT_Pinky');

  return hand;
}

/**
 * Natural relaxed hanging hand for A_LEFT, B_LEFT, and B_RIGHT.
 */
function addRelaxedHand(parent, mats, key, spec) {
  const skin = mats[spec.skin];
  const dir = new THREE.Vector3(...spec.d).normalize();
  const wrist = new THREE.Vector3(...spec.p);

  // Orient +Y along forearm/hand direction, +X forward (thumb edge), +Z inward toward thigh
  const forwardHint = key.startsWith('A_') ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(-1, 0, 0);
  const xAxis = forwardHint.clone().addScaledVector(dir, -forwardHint.dot(dir)).normalize();
  const inwardSign = -Math.sign(spec.p[2]) || 1;
  const zAxis = new THREE.Vector3().crossVectors(xAxis, dir).normalize();
  // Ensure +Z palm faces inward toward the figure's body
  const toBody = new THREE.Vector3(0, 0, inwardSign);
  if (zAxis.dot(toBody) < 0) {
    zAxis.negate();
    xAxis.negate();
  }

  const hand = new THREE.Group();
  hand.name = `Hand_${key}`;
  hand.position.copy(wrist);
  hand.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, dir, zAxis));
  parent.add(hand);

  buildSculptedPalm(hand, skin, `Hand_${key}`);

  // Gently curled natural relaxed fingers (anatomical 5.4 - 7.2 cm lengths)
  const fingerSpecs = [
    { name: 'Index',  x:  0.026, len: 0.068, r: 0.0076, curl: 0.012 },
    { name: 'Middle', x:  0.009, len: 0.074, r: 0.0078, curl: 0.015 },
    { name: 'Ring',   x: -0.009, len: 0.069, r: 0.0073, curl: 0.017 },
    { name: 'Pinky',  x: -0.026, len: 0.056, r: 0.0064, curl: 0.018 }
  ];
  for (const f of fingerSpecs) {
    addArticulatedFinger(hand, skin, [
      [f.x, 0.074, 0.000],
      [f.x, 0.074 + f.len * 0.45, f.curl * 0.35],
      [f.x, 0.074 + f.len * 0.80, f.curl * 0.85],
      [f.x, 0.074 + f.len,        f.curl * 1.35]
    ], f.r, `Hand_${key}_${f.name}`);
  }
  // Natural resting thumb
  addArticulatedFinger(hand, skin, [
    [0.025, 0.028, 0.009],
    [0.036, 0.060, 0.014],
    [0.038, 0.088, 0.018],
    [0.031, 0.108, 0.020]
  ], 0.0086, `Hand_${key}_Thumb`);

  return hand;
}

function makePin(mats, root) {
  const pin = new THREE.Group();
  pin.name = 'Investiture_Insignia_At_Lapel';
  pin.position.copy(PIN_POS);
  // Orient insignia face outward off Figure B's lapel (-X) and angled slightly toward Photo camera (+Z)
  pin.rotation.y = -Math.PI * 0.42;
  root.add(pin);

  const gold = mats.goldOrnament;
  const enamel = mats.insigniaEnamel;

  const base = makeMesh(pin, new THREE.CylinderGeometry(0.018, 0.020, 0.0045, 36), gold, 'Insignia_SolidGoldBacking');
  base.rotation.x = Math.PI / 2;

  const medallion = makeMesh(pin, new THREE.CylinderGeometry(0.0135, 0.0145, 0.003, 36), enamel, 'Insignia_EnamelField');
  medallion.rotation.x = Math.PI / 2;
  medallion.position.z = 0.0035;

  // Solid 3D extruded winged relief (visible cleanly from all orbit angles)
  for (const s of [-1, 1]) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.005);
    shape.quadraticCurveTo(s * 0.022, 0.018, s * 0.034, 0.010);
    shape.quadraticCurveTo(s * 0.023, 0.001, s * 0.005, -0.004);
    shape.closePath();
    const wingGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.003,
      bevelEnabled: true,
      bevelThickness: 0.001,
      bevelSize: 0.001,
      bevelSegments: 2
    });
    const wing = makeMesh(pin, wingGeo, gold, `Insignia_Wing_${s > 0 ? 'L' : 'R'}`);
    wing.position.z = 0.0045;

    for (let i = 0; i < 3; i++) {
      const feather = makeMesh(pin, new THREE.SphereGeometry(0.0036 - i * 0.0004, 12, 8), gold, `Insignia_Feather_${s}_${i}`);
      feather.position.set(s * (0.011 + i * 0.008), 0.009 - i * 0.0018, 0.0085);
      feather.scale.set(1.6, 0.42, 0.5);
      feather.rotation.z = -s * 0.25;
    }
  }

  const shield = makeMesh(pin, new THREE.SphereGeometry(0.0075, 18, 12), gold, 'Insignia_CentralShield');
  shield.scale.set(0.62, 1.05, 0.42);
  shield.position.set(0, -0.001, 0.0095);

  const crown = makeMesh(pin, new THREE.ConeGeometry(0.007, 0.010, 6), gold, 'Insignia_Crown');
  crown.position.set(0, 0.016, 0.0095);
  crown.rotation.z = Math.PI;

  const clasp = makeMesh(pin, new THREE.TorusGeometry(0.011, 0.0016, 8, 24), gold, 'Insignia_BackClasp');
  clasp.position.z = -0.004;

  return pin;
}

export function buildPortraitsAndHands(mats) {
  const root = new THREE.Group();
  root.name = 'PortraitsAndHands';
  addHeadA(root, mats);
  addHeadB(root, mats);
  makePin(mats, root);
  addPinchingHandA(root, mats, WRISTS.A_RIGHT);
  addRelaxedHand(root, mats, 'A_LEFT', WRISTS.A_LEFT);
  addRelaxedHand(root, mats, 'B_LEFT', WRISTS.B_LEFT);
  addRelaxedHand(root, mats, 'B_RIGHT', WRISTS.B_RIGHT);
  return root;
}
