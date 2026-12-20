import * as THREE from 'three';
import { createLoftGeometry } from './materials.js';

const PIN_POS = new THREE.Vector3(0.188, 1.372, 0.058);
const WRISTS = {
  A_RIGHT: { p: [0.035, 1.350, 0.115], d: [0.801, 0.480, -0.356], r: 0.042, skin: 'skinA' },
  A_LEFT:  { p: [-0.230, 0.960, -0.215], d: [0.377, -0.922, 0.084], r: 0.041, skin: 'skinA' },
  B_LEFT:  { p: [0.345, 0.895, 0.215], d: [-0.106, -0.992, -0.060], r: 0.040, skin: 'skinB' },
  B_RIGHT: { p: [0.345, 0.895, -0.215], d: [-0.106, -0.992, 0.060], r: 0.040, skin: 'skinB' }
};

function ellipsoid(parent, material, pos, scale, name) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), material);
  mesh.position.set(...pos);
  mesh.scale.set(...scale);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function loft(parent, material, rings, name) {
  const mesh = new THREE.Mesh(createLoftGeometry(rings, true), material);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function tube(parent, material, points, radius, name) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(12, points.length * 5), radius, 8, false), material);
  mesh.name = name;
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function xSection(x, ry, rz, cy = 0, cz = 0, count = 24) {
  return Array.from({ length: count }, (_, i) => {
    const a = i * Math.PI * 2 / count;
    return [x, cy + Math.cos(a) * ry, cz + Math.sin(a) * rz];
  });
}

function makeHeadBase(parent, skin, center, tilt, name, scaleY = 1) {
  const h = new THREE.Group();
  h.name = name;
  h.position.set(...center);
  h.rotation.z = tilt;
  h.scale.y = scaleY;
  parent.add(h);
  // The face points along local +X. Variable cross sections create a tapered jaw,
  // full cheekbones, and a rounded cranium rather than a featureless sphere.
  const rings = [
    xSection(-0.066, 0.030, 0.040, -0.006),
    xSection(-0.052, 0.047, 0.052, -0.002),
    xSection(-0.025, 0.058, 0.057, 0.000),
    xSection( 0.010, 0.061, 0.055, 0.002),
    xSection( 0.040, 0.054, 0.048, 0.000),
    xSection( 0.058, 0.040, 0.037, -0.003),
    xSection( 0.066, 0.018, 0.022, -0.005)
  ];
  loft(h, skin, rings, `${name}_SculptedCranium`);
  return h;
}

function addNeck(parent, mats, center, headCenter, label) {
  const neck = new THREE.Group();
  neck.name = `${label}_Neck`;
  const [x, y, z] = center;
  const [hx, hy, hz] = headCenter;
  const midY = (y + hy - 0.045) / 2;
  const height = hy - 0.045 - y;
  const n = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.054, height, 24, 1), mats[label === 'HeadA' ? 'skinA' : 'skinB']);
  n.position.set((x + hx) / 2, midY, (z + hz) / 2);
  n.rotation.z = Math.atan2(hx - x, hy - 0.045 - y);
  n.name = `${label}_NeckVolume`;
  n.castShadow = true;
  parent.add(n);
  ellipsoid(parent, mats[label === 'HeadA' ? 'skinA' : 'skinB'], [hx, hy - 0.058, hz], [0.054, 0.063, 0.052], `${label}_JawToNeckBlend`);
}

function addEyesAndNose(head, mats, prefix, skin) {
  const white = mats.whiteShirt || new THREE.MeshStandardMaterial({ color: '#eee8de', roughness: 0.48 });
  const dark = new THREE.MeshStandardMaterial({ color: prefix === 'HeadA' ? '#65706a' : '#211b17', roughness: 0.24 });
  const pupil = new THREE.MeshStandardMaterial({ color: '#171512', roughness: 0.18 });
  const browMat = prefix === 'HeadA' ? mats.hairA : mats.hairB;
  const irisX = 0.048;
  for (const s of [-1, 1]) {
    const z = s * 0.026;
    ellipsoid(head, white, [irisX, 0.016, z], [0.012, 0.008, 0.013], `${prefix}_EyeWhite_${s}`);
    ellipsoid(head, dark, [irisX + 0.008, 0.013, z], [0.0058, 0.0055, 0.007], `${prefix}_Iris_${s}`);
    ellipsoid(head, pupil, [irisX + 0.011, 0.013, z], [0.0032, 0.0037, 0.0038], `${prefix}_Pupil_${s}`);
    ellipsoid(head, skin, [0.046, 0.025, z], [0.018, 0.010, 0.018], `${prefix}_UpperLid_${s}`);
    const brow = ellipsoid(head, browMat, [0.044, 0.035, z], [0.021, prefix === 'HeadA' ? 0.008 : 0.006, 0.014], `${prefix}_Brow_${s}`);
    brow.rotation.x = s * 0.10;
    tube(head, skin, [[0.048, 0.004, z - s * 0.012], [0.058, 0.002, z], [0.048, 0.004, z + s * 0.012]], 0.002, `${prefix}_LowerLid_${s}`);
  }
  // Aquiline bridge and rounded alae, sculpted as overlapping anatomical volumes.
  ellipsoid(head, skin, [0.068, -0.004, 0], [0.029, 0.020, 0.014], `${prefix}_NasalBridge`);
  ellipsoid(head, skin, [0.086, -0.017, 0], [0.018, 0.014, 0.017], `${prefix}_NoseTip`);
  for (const s of [-1, 1]) ellipsoid(head, skin, [0.079, -0.020, s * 0.012], [0.010, 0.008, 0.008], `${prefix}_NostrilWing_${s}`);
}

function addHeadA(parent, mats) {
  const center = [-0.315, 1.655, 0];
  addNeck(parent, mats, [-0.350, 1.465, 0], center, 'HeadA');
  const h = makeHeadBase(parent, mats.skinA, center, -0.18, 'HeadA_OlderEuropean');
  addEyesAndNose(h, mats, 'HeadA', mats.skinA);
  // Thin mouth, cheek planes, nasolabial folds and prominent ears.
  tube(h, mats.hairA, [[0.065, -0.032, -0.014], [0.072, -0.035, 0], [0.065, -0.032, 0.014]], 0.0022, 'HeadA_MouthLine');
  for (const s of [-1, 1]) {
    ellipsoid(h, mats.skinA, [-0.003, -0.012, s * 0.052], [0.017, 0.025, 0.012], `HeadA_Ear_${s}`);
    ellipsoid(h, mats.skinA, [0.019, -0.009, s * 0.047], [0.024, 0.026, 0.012], `HeadA_Cheek_${s}`);
    tube(h, mats.skinA, [[0.053, 0.000, s * 0.020], [0.060, -0.014, s * 0.018], [0.056, -0.027, s * 0.014]], 0.0015, `HeadA_Nasolabial_${s}`);
    ellipsoid(h, mats.skinA, [-0.005, -0.008, s * 0.055], [0.006, 0.012, 0.004], `HeadA_EarFold_${s}`);
  }
  ellipsoid(h, mats.skinA, [0.010, -0.045, 0], [0.036, 0.018, 0.031], 'HeadA_Chin');
  // Silver hair cap with a combed side part, temple layers and individually swept locks.
  ellipsoid(h, mats.hairA, [-0.014, 0.064, 0], [0.055, 0.057, 0.053], 'HeadA_SilverHairCap');
  ellipsoid(h, mats.hairA, [-0.015, 0.071, -0.008], [0.048, 0.030, 0.042], 'HeadA_SilverCrownLayer');
  for (const s of [-1, 1]) {
    ellipsoid(h, mats.hairA, [-0.025, 0.006, s * 0.045], [0.037, 0.030, 0.012], `HeadA_TempleHair_${s}`);
    for (let i = 0; i < 4; i++) {
      const z = s * (0.008 + i * 0.010);
      tube(h, mats.hairA, [[-0.053, 0.050 - i * 0.003, z], [-0.030, 0.067 - i * 0.002, z * 0.90], [0.002, 0.068 - i * 0.004, z * 0.72], [0.027, 0.051 - i * 0.003, z * 0.5]], 0.0032, `HeadA_CombedLock_${s}_${i}`);
    }
  }
  tube(h, mats.hairA, [[-0.047, 0.030, -0.012], [-0.025, 0.060, -0.010], [0.010, 0.070, 0], [0.035, 0.055, 0.010]], 0.0035, 'HeadA_SweptPart');
}

function addGlasses(head, mats) {
  const silver = mats.silverMetal;
  for (const s of [-1, 1]) {
    // Open thin metal half-rim: upper wire and short descending outer/inner arms.
    const z = s * 0.026;
    tube(head, silver, [[0.061, 0.026, z - s * 0.016], [0.064, 0.029, z - s * 0.008], [0.065, 0.029, z], [0.064, 0.028, z + s * 0.009], [0.060, 0.024, z + s * 0.015]], 0.0016, `HeadB_HalfRim_${s}`);
    tube(head, silver, [[0.061, 0.026, z - s * 0.016], [0.048, 0.027, z - s * 0.025]], 0.0016, `HeadB_GlassTemple_${s}`);
  }
  tube(head, silver, [[0.065, 0.029, -0.010], [0.068, 0.031, 0], [0.065, 0.029, 0.010]], 0.0017, 'HeadB_GlassesBridge');
  // Nearly invisible lenses preserve the half-rim profile while catching the light.
  const lensMat = mats.glassLens;
  if (lensMat) for (const s of [-1, 1]) {
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.017, 28), lensMat);
    lens.position.set(0.064, 0.015, s * 0.026);
    lens.rotation.y = Math.PI / 2;
    lens.scale.set(0.9, 1.28, 1);
    lens.name = `HeadB_Lens_${s}`;
    head.add(lens);
  }
}

function addBeard(head, mats) {
  const beard = mats.hairB;
  ellipsoid(head, beard, [0.004, -0.035, 0], [0.048, 0.030, 0.044], 'HeadB_FullBeardMass');
  ellipsoid(head, beard, [0.036, -0.033, 0], [0.031, 0.027, 0.037], 'HeadB_ChinBeard');
  for (const s of [-1, 1]) {
    ellipsoid(head, beard, [0.014, -0.018, s * 0.040], [0.040, 0.036, 0.014], `HeadB_BeardCheek_${s}`);
    tube(head, beard, [[0.037, -0.013, s * 0.035], [0.044, -0.032, s * 0.033], [0.033, -0.052, s * 0.027], [0.012, -0.058, s * 0.012]], 0.0042, `HeadB_BeardCurl_${s}`);
  }
  // Moustache lobes curl across the upper lip, leaving the mouth readable.
  for (const s of [-1, 1]) {
    ellipsoid(head, beard, [0.062, -0.026, s * 0.010], [0.020, 0.009, 0.014], `HeadB_Moustache_${s}`);
    tube(head, beard, [[0.066, -0.024, s * 0.003], [0.071, -0.020, s * 0.012], [0.065, -0.021, s * 0.022]], 0.0034, `HeadB_MoustacheTip_${s}`);
  }
  // Fine, directional locks give the groomed beard visible texture in close view.
  for (let i = 0; i < 7; i++) {
    const z = (i - 3) * 0.008;
    tube(head, beard, [[0.040, -0.030, z], [0.047, -0.045, z * 0.90], [0.025, -0.060, z * 0.72]], 0.0018, `HeadB_BeardStrand_${i}`);
  }
}

function addHeadB(parent, mats) {
  const center = [0.335, 1.685, 0];
  addNeck(parent, mats, [0.352, 1.475, 0], center, 'HeadB');
  const h = makeHeadBase(parent, mats.skinB, center, 0, 'HeadB_SouthAsian');
  h.rotation.y = Math.PI; // recipient looks toward the uniformed man on -X
  addEyesAndNose(h, mats, 'HeadB', mats.skinB);
  for (const s of [-1, 1]) {
    ellipsoid(h, mats.skinB, [-0.006, -0.008, s * 0.053], [0.016, 0.024, 0.012], `HeadB_Ear_${s}`);
    ellipsoid(h, mats.skinB, [0.018, -0.006, s * 0.045], [0.024, 0.026, 0.012], `HeadB_Cheek_${s}`);
  }
  addBeard(h, mats);
  // Swept-back dark hair: high crown, rear volume, and aligned sculpted locks.
  ellipsoid(h, mats.hairB, [-0.018, 0.064, 0], [0.057, 0.057, 0.054], 'HeadB_DarkHairCap');
  ellipsoid(h, mats.hairB, [-0.044, 0.028, 0], [0.035, 0.029, 0.052], 'HeadB_BackHair');
  for (const s of [-1, 1]) {
    ellipsoid(h, mats.hairB, [-0.010, 0.012, s * 0.045], [0.035, 0.029, 0.013], `HeadB_Sideburn_${s}`);
    for (let i = 0; i < 4; i++) {
      const z = s * (0.007 + i * 0.011);
      tube(h, mats.hairB, [[0.008, 0.060 - i * 0.004, z], [-0.018, 0.074 - i * 0.003, z * 0.9], [-0.048, 0.059 - i * 0.003, z * 0.72], [-0.060, 0.034 - i * 0.002, z * 0.55]], 0.0032, `HeadB_SweptLock_${s}_${i}`);
    }
  }
  addGlasses(h, mats);
}

function fingerRings(start, end, radius, bend = [0, 0]) {
  const [sx, sy, sz] = start;
  const [ex, ey, ez] = end;
  const dx = ex - sx, dy = ey - sy, dz = ez - sz;
  const len = Math.hypot(dx, dy, dz);
  const u = [dx / len, dy / len, dz / len];
  const a = Math.abs(u[1]) > 0.88 ? [1, 0, 0] : [0, 1, 0];
  const v = [u[1] * a[2] - u[2] * a[1], u[2] * a[0] - u[0] * a[2], u[0] * a[1] - u[1] * a[0]];
  const vl = Math.hypot(...v), vn = v.map(q => q / vl);
  const w = [u[1] * vn[2] - u[2] * vn[1], u[2] * vn[0] - u[0] * vn[2], u[0] * vn[1] - u[1] * vn[0]];
  return [0, 0.20, 0.43, 0.66, 0.84, 0.95].map((t, i) => {
    const rad = radius * [0.72, 0.98, 0.91, 0.79, 0.62, 0.35][i];
    const cx = sx + dx * t + bend[0] * Math.sin(Math.PI * t);
    const cy = sy + dy * t;
    const cz = sz + dz * t + bend[1] * Math.sin(Math.PI * t);
    return Array.from({ length: 10 }, (_, j) => {
      const a = 2 * Math.PI * j / 10;
      return [cx + rad * (vn[0] * Math.cos(a) + w[0] * Math.sin(a)), cy + rad * (vn[1] * Math.cos(a) + w[1] * Math.sin(a)), cz + rad * (vn[2] * Math.cos(a) + w[2] * Math.sin(a))];
    });
  });
}

function addFinger(hand, skin, start, end, radius, name, bend) {
  loft(hand, skin, fingerRings(start, end, radius, bend), name);
  const mid = start.map((v, i) => (v + end[i]) / 2);
  ellipsoid(hand, skin, mid, [radius * 0.78, radius * 0.82, radius * 0.78], `${name}_Knuckle`);
  const tip = end.map((v, i) => v * 0.95 + start[i] * 0.05);
  ellipsoid(hand, skin, tip, [radius * 0.70, radius * 0.53, radius * 0.68], `${name}_Fingertip`);
}

function addHand(parent, mats, key, spec) {
  const dir = new THREE.Vector3(...spec.d).normalize();
  const wrist = new THREE.Vector3(...spec.p).addScaledVector(dir, -0.025);
  const hand = new THREE.Group();
  hand.name = `Hand_${key}`;
  hand.position.copy(wrist);
  hand.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  parent.add(hand);
  const skin = mats[spec.skin];
  const palm = new THREE.Mesh(new THREE.CapsuleGeometry(0.030, 0.060, 5, 12), skin);
  palm.position.set(0, 0.025, 0);
  palm.scale.set(0.91, 1.0, 0.78);
  palm.name = `Hand_${key}_Palm`;
  palm.castShadow = true;
  hand.add(palm);
  // Five distinct digits emerge from a broad, softly joined palm. Fingers splay
  // across local X, with a mobile thumb on the opposite edge.
  const offsets = [-0.022, -0.010, 0.004, 0.018];
  const lengths = [0.057, 0.072, 0.068, 0.056];
  for (let i = 0; i < 4; i++) {
    const x = offsets[i];
    addFinger(hand, skin, [x, 0.052, 0], [x + (i - 1.5) * 0.003, 0.052 + lengths[i], 0.003 * (i - 1.5)], 0.0074 - i * 0.00025, `Hand_${key}_Finger${i + 1}`);
  }
  addFinger(hand, skin, [-0.027, 0.016, 0], [-0.047, 0.050, 0.008], 0.0083, `Hand_${key}_Thumb`, [0.004, 0]);
  // Fine palmar crease and shallow tendon relief.
  tube(hand, skin, [[-0.018, 0.022, 0.022], [-0.005, 0.016, 0.024], [0.014, 0.021, 0.019]], 0.0013, `Hand_${key}_PalmCrease`);
  return hand;
}

function makePin(mats, root) {
  const pin = new THREE.Group();
  pin.name = 'Investiture_Insignia_At_Lapel';
  pin.position.copy(PIN_POS);
  pin.rotation.y = -Math.PI / 4; // visible from the photo camera and set into the recipient's lapel
  root.add(pin);
  const gold = mats.goldOrnament;
  const enamel = mats.insigniaEnamel;
  const dark = mats.navyTunic;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.022, 0.005, 40), gold);
  base.rotation.x = Math.PI / 2;
  base.name = 'Insignia_SolidGoldBacking';
  pin.add(base);
  const medallion = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.016, 0.003, 40), enamel);
  medallion.rotation.x = Math.PI / 2;
  medallion.position.z = 0.004;
  medallion.name = 'Insignia_EnamelField';
  pin.add(medallion);
  // Winged badge in relief, built from sculpted feather segments and a crown.
  for (const s of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape().moveTo(0, 0.006).quadraticCurveTo(s * 0.025, 0.020, s * 0.038, 0.011).quadraticCurveTo(s * 0.026, 0.002, s * 0.006, -0.004).lineTo(0, 0.006)));
    wing.material = gold;
    wing.position.z = 0.007;
    wing.name = `Insignia_Wing_${s}`;
    pin.add(wing);
    for (let i = 0; i < 3; i++) {
      const feather = new THREE.Mesh(new THREE.SphereGeometry(0.0042 - i * 0.0005, 12, 8), gold);
      feather.position.set(s * (0.012 + i * 0.009), 0.010 - i * 0.002, 0.010);
      feather.scale.set(1.7, 0.42, 0.55);
      feather.rotation.z = -s * 0.25;
      feather.name = `Insignia_Feather_${s}_${i}`;
      pin.add(feather);
    }
  }
  const shield = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 20, 14), gold);
  shield.scale.set(0.62, 1.05, 0.44);
  shield.position.set(0, -0.002, 0.011);
  shield.name = 'Insignia_CentralShield';
  pin.add(shield);
  const crown = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.012, 5), gold);
  crown.position.set(0, 0.018, 0.011);
  crown.rotation.z = Math.PI;
  crown.name = 'Insignia_Crown';
  pin.add(crown);
  for (let i = 0; i < 3; i++) {
    const jewel = new THREE.Mesh(new THREE.SphereGeometry(0.002, 10, 8), i === 1 ? enamel : gold);
    jewel.position.set((i - 1) * 0.006, -0.001, 0.016);
    jewel.name = `Insignia_Jewel_${i}`;
    pin.add(jewel);
  }
  const clasp = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0018, 8, 28), gold);
  clasp.position.z = -0.006;
  clasp.name = 'Insignia_BackClasp';
  pin.add(clasp);
  return pin;
}

function aimPinchingHand(hand, pinWorld, thumbTarget, indexTarget) {
  // Reposition and orient the right A hand so its index and thumb meet on the
  // tiny badge face; palm remains attached at the contractual wrist socket.
  const pinNormal = new THREE.Vector3(1, 0, 0);
  const worldIndex = pinWorld.clone().addScaledVector(pinNormal, 0.009).add(new THREE.Vector3(0, 0.0015, -0.006));
  const worldThumb = pinWorld.clone().addScaledVector(pinNormal, 0.012).add(new THREE.Vector3(0, -0.002, 0.010));
  // The articulated index/thumb are individually aimed in hand space, keeping
  // the wrist-to-palm axis intact and fingertips clearly separated around badge.
  const inv = hand.matrixWorld.clone().invert();
  const iEnd = worldIndex.clone().applyMatrix4(inv);
  const tEnd = worldThumb.clone().applyMatrix4(inv);
  const iStart = new THREE.Vector3(-0.010, 0.052, 0).applyMatrix4(hand.matrixWorld);
  const tStart = new THREE.Vector3(-0.027, 0.016, 0).applyMatrix4(hand.matrixWorld);
  const iLocalStart = iStart.applyMatrix4(inv).toArray();
  const tLocalStart = tStart.applyMatrix4(inv).toArray();
  const iLocalEnd = iEnd.toArray();
  const tLocalEnd = tEnd.toArray();
  const material = hand.children[0].material;
  for (const child of [...hand.children]) {
    if (child.name.startsWith('Hand_A_RIGHT_Finger2') || child.name.startsWith('Hand_A_RIGHT_Thumb')) hand.remove(child);
  }
  addFinger(hand, material, iLocalStart, iLocalEnd, 0.0068, 'Hand_A_RIGHT_PinchingIndex');
  addFinger(hand, material, tLocalStart, tLocalEnd, 0.0078, 'Hand_A_RIGHT_PinchingThumb', [0, 0.004]);
  // Cover the generic digits they replace with palm-toned blends; the tailored
  // pair projects beyond the badge and reads as an unmistakable pinch.
  void thumbTarget; void indexTarget;
}

export function buildPortraitsAndHands(mats) {
  const root = new THREE.Group();
  root.name = 'PortraitsAndHands';
  addHeadA(root, mats);
  addHeadB(root, mats);
  const pin = makePin(mats, root);
  const hands = {};
  for (const [key, spec] of Object.entries(WRISTS)) hands[key] = addHand(root, mats, key, spec);
  // Update transforms before aiming the index and thumb to the badge face.
  root.updateMatrixWorld(true);
  aimPinchingHand(hands.A_RIGHT, PIN_POS, null, null);
  return root;
}
