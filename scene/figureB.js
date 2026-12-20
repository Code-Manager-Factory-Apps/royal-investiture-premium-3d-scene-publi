import * as THREE from 'three';
import { createLoftGeometry } from './materials.js';

/**
 * Build an elliptical/sculpted horizontal ring of [x, y, z] points.
 * Angle theta=0 points along -X (front), pi/2 along +Z (left), pi along +X (back).
 */
function makeHorizontalRing(cx, y, cz, rx, rz, segs = 28, deformFn = null) {
  const ring = [];
  for (let i = 0; i < segs; i++) {
    const theta = (i / segs) * Math.PI * 2;
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    // theta=0 -> -X (front of Figure B), theta=pi -> +X (back of Figure B)
    let x = cx - c * rx;
    let z = cz + s * rz;
    let yy = y;
    if (deformFn) {
      const d = deformFn(theta, c, s, x, yy, z);
      if (d) {
        x += d[0] || 0;
        yy += d[1] || 0;
        z += d[2] || 0;
      }
    }
    ring.push([x, yy, z]);
  }
  return ring;
}

/**
 * Build a ring oriented perpendicular to a given tangent vector.
 * Uses a stable reference up/right basis to avoid twist.
 */
function makeOrientedRing(center, tangent, refVec, rA, rB, segs = 20, deformFn = null) {
  const t = tangent.clone().normalize();
  const n = new THREE.Vector3().crossVectors(refVec, t).normalize();
  const b = new THREE.Vector3().crossVectors(t, n).normalize();
  const ring = [];
  for (let i = 0; i < segs; i++) {
    const theta = (i / segs) * Math.PI * 2;
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    let radA = rA;
    let radB = rB;
    if (deformFn) {
      const mod = deformFn(theta, c, s);
      if (mod) {
        radA *= mod[0];
        radB *= mod[1];
      }
    }
    const p = center
      .clone()
      .addScaledVector(n, c * radA)
      .addScaledVector(b, s * radB);
    ring.push([p.x, p.y, p.z]);
  }
  return ring;
}

/**
 * Create a closed 3D extruded ribbon/strip from a centerline of [x,y,z] points,
 * width along local Z/binormal, and thickness along local X/normal.
 */
function createTailoredPanel(profileRings, mat, name) {
  const geo = createLoftGeometry(profileRings, true);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Build a realistic Oxford dress shoe grounded at y = 0.000.
 * Foot faces -X with slight natural yaw.
 */
function buildOxfordShoe(footX, footZ, yaw, mats, sideTag) {
  const group = new THREE.Group();
  group.name = `FigureB_Shoe_${sideTag}`;
  group.position.set(footX, 0, footZ);
  group.rotation.y = yaw;

  const segs = 24;
  // Shoe sole + heel grounded at y = 0.000
  // Longitudinal slices from heel (+X = +0.088) to toe (-X = -0.172)
  const soleSlices = [
    { x: 0.088, yBot: 0.0, yTop: 0.022, w: 0.026 },
    { x: 0.065, yBot: 0.0, yTop: 0.022, w: 0.038 },
    { x: 0.032, yBot: 0.0, yTop: 0.021, w: 0.036 },
    { x: 0.026, yBot: 0.007, yTop: 0.017, w: 0.033 }, // arch waist
    { x: -0.015, yBot: 0.004, yTop: 0.015, w: 0.036 },
    { x: -0.065, yBot: 0.0, yTop: 0.012, w: 0.047 }, // ball of foot
    { x: -0.115, yBot: 0.001, yTop: 0.012, w: 0.044 },
    { x: -0.152, yBot: 0.003, yTop: 0.012, w: 0.032 },
    { x: -0.170, yBot: 0.006, yTop: 0.013, w: 0.016 },
  ];

  const soleRings = soleSlices.map((sl) => {
    const ring = [];
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const cz = Math.cos(a) * sl.w;
      const sy = Math.sin(a);
      const y = sy >= 0
        ? sl.yTop - (1 - sy) * (sl.yTop - sl.yBot) * 0.35
        : sl.yBot + (1 + sy) * (sl.yTop - sl.yBot) * 0.35;
      ring.push([sl.x, y, cz]);
    }
    return ring;
  });
  const soleMesh = new THREE.Mesh(createLoftGeometry(soleRings, true), mats.leatherBlack);
  soleMesh.name = `ShoeSole_${sideTag}`;
  soleMesh.castShadow = true;
  soleMesh.receiveShadow = true;
  group.add(soleMesh);

  // Upper leather body from heel counter to almond toe
  const upperSlices = [
    { x: 0.086, yBot: 0.018, yTop: 0.090, w: 0.034 },
    { x: 0.055, yBot: 0.018, yTop: 0.094, w: 0.039 },
    { x: 0.015, yBot: 0.014, yTop: 0.092, w: 0.039 }, // ankle collar
    { x: -0.025, yBot: 0.011, yTop: 0.072, w: 0.041 }, // instep
    { x: -0.070, yBot: 0.009, yTop: 0.052, w: 0.047 }, // vamp
    { x: -0.118, yBot: 0.009, yTop: 0.039, w: 0.043 }, // toe cap
    { x: -0.155, yBot: 0.010, yTop: 0.029, w: 0.030 },
    { x: -0.171, yBot: 0.011, yTop: 0.020, w: 0.014 },
  ];

  const upperRings = upperSlices.map((sl) => {
    const ring = [];
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const cz = Math.cos(a) * sl.w;
      const sy = Math.sin(a);
      // Flat bottom sitting on sole, arched top
      const t = (sy + 1) * 0.5;
      const y = sl.yBot + Math.pow(t, 0.85) * (sl.yTop - sl.yBot);
      const zScale = sy > 0.35 ? 0.82 : 1.0;
      ring.push([sl.x, y, cz * zScale]);
    }
    return ring;
  });
  const upperMesh = new THREE.Mesh(createLoftGeometry(upperRings, true), mats.leatherBlack);
  upperMesh.name = `ShoeUpper_${sideTag}`;
  upperMesh.castShadow = true;
  upperMesh.receiveShadow = true;
  group.add(upperMesh);

  // Subtle dark sock/ankle bridge inside trouser hem
  const sockGeo = new THREE.CylinderGeometry(0.037, 0.036, 0.09, 16);
  const sock = new THREE.Mesh(sockGeo, mats.guestDark || mats.leatherBlack);
  sock.position.set(0.025, 0.095, 0);
  sock.name = `ShoeSock_${sideTag}`;
  group.add(sock);

  return group;
}

/**
 * Build a creased tailored trouser leg from ankle to hip.
 */
function buildTrouserLeg(footX, footZ, isLeft, mats) {
  const zSign = isLeft ? 1 : -1;
  const segs = 28;
  // Slight natural curve from ankle up to hip
  const levels = [
    { y: 0.045, x: footX + 0.008, z: footZ, rx: 0.092, rz: 0.084 }, // trouser hem
    { y: 0.16, x: footX + 0.010, z: footZ, rx: 0.089, rz: 0.082 },
    { y: 0.32, x: footX + 0.014, z: footZ, rx: 0.096, rz: 0.088 }, // calf
    { y: 0.50, x: footX + 0.004, z: footZ, rx: 0.094, rz: 0.086 }, // knee
    { y: 0.68, x: footX + 0.008, z: footZ * 0.94, rx: 0.106, rz: 0.096 }, // mid-thigh
    { y: 0.84, x: 0.360, z: zSign * 0.094, rx: 0.114, rz: 0.102 }, // upper thigh
    { y: 0.93, x: 0.360, z: zSign * 0.072, rx: 0.116, rz: 0.098 }, // hip join
  ];

  const rings = levels.map((lv) =>
    makeHorizontalRing(lv.x, lv.y, lv.z, lv.rx, lv.rz, segs, (theta, c, s) => {
      // Sharp front trouser crease along -X (c > 0.85)
      let dx = 0;
      if (c > 0.78) {
        dx = -(c - 0.78) * 0.028;
      }
      // Slight calf fullness at back (+X)
      if (lv.y > 0.20 && lv.y < 0.44 && c < -0.4) {
        dx += (-c - 0.4) * 0.012;
      }
      return [dx, 0, 0];
    })
  );

  const mesh = new THREE.Mesh(createLoftGeometry(rings, true), mats.blueSuit);
  mesh.name = `FigureB_Trouser_${isLeft ? 'L' : 'R'}`;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Build a tailored jacket arm and protruding white shirt cuff ending cleanly at WRIST_B_*.
 */
function buildSuitArm(sh, el, wr, isLeft, mats) {
  const zSign = isLeft ? 1 : -1;
  const group = new THREE.Group();
  group.name = `FigureB_Arm_${isLeft ? 'L' : 'R'}`;

  const shVec = new THREE.Vector3(...sh);
  const elVec = new THREE.Vector3(...el);
  const wrVec = new THREE.Vector3(...wr);

  const dirUpper = new THREE.Vector3().subVectors(elVec, shVec).normalize();
  const dirLower = new THREE.Vector3().subVectors(wrVec, elVec).normalize();
  const dirAvg = new THREE.Vector3().addVectors(dirUpper, dirLower).normalize();

  // Reference vector pointing roughly -X (forward) so ring orientation never flips
  const refX = new THREE.Vector3(-1, 0, 0);

  // Jacket sleeve stops 0.018m before wrist along -dirLower so white cuff protrudes
  const sleeveEnd = wrVec.clone().addScaledVector(dirLower, -0.018);

  // Shoulder cap tucks smoothly into torso at x=0.360, y=1.455, z=zSign*0.182
  const shInner = new THREE.Vector3(0.360, 1.455, zSign * 0.178);
  const shMid = shVec.clone().lerp(elVec, 0.25);
  const upperMid = shVec.clone().lerp(elVec, 0.62);
  const elPre = elVec.clone().addScaledVector(dirUpper, -0.035);
  const elPost = elVec.clone().addScaledVector(dirLower, 0.035);
  const foreMid = elVec.clone().lerp(sleeveEnd, 0.52);
  const sleevePre = sleeveEnd.clone().addScaledVector(dirLower, -0.025);

  const segs = 22;
  const sleeveRings = [
    makeOrientedRing(shInner, new THREE.Vector3(0, -0.45, zSign * 0.89), refX, 0.068, 0.064, segs),
    makeOrientedRing(shVec, dirUpper.clone().lerp(new THREE.Vector3(0, -0.5, zSign * 0.86), 0.35), refX, 0.066, 0.062, segs),
    makeOrientedRing(shMid, dirUpper, refX, 0.061, 0.058, segs),
    makeOrientedRing(upperMid, dirUpper, refX, 0.057, 0.054, segs),
    makeOrientedRing(elPre, dirUpper.clone().lerp(dirAvg, 0.5), refX, 0.054, 0.051, segs),
    makeOrientedRing(elVec, dirAvg, refX, 0.053, 0.050, segs),
    makeOrientedRing(elPost, dirAvg.clone().lerp(dirLower, 0.5), refX, 0.051, 0.049, segs),
    makeOrientedRing(foreMid, dirLower, refX, 0.048, 0.046, segs),
    makeOrientedRing(sleevePre, dirLower, refX, 0.045, 0.044, segs),
    makeOrientedRing(sleeveEnd, dirLower, refX, 0.044, 0.043, segs),
  ];

  const sleeveMesh = new THREE.Mesh(createLoftGeometry(sleeveRings, true), mats.blueSuit);
  sleeveMesh.name = `FigureB_Sleeve_${isLeft ? 'L' : 'R'}`;
  sleeveMesh.castShadow = true;
  sleeveMesh.receiveShadow = true;
  group.add(sleeveMesh);

  // 4 cuff buttons along outer-rear edge of sleeve near cuff
  const btnMat = mats.guestDark || mats.leatherBlack;
  const btnGeo = new THREE.CylinderGeometry(0.0055, 0.0055, 0.003, 12);
  for (let i = 0; i < 4; i++) {
    const pos = sleeveEnd
      .clone()
      .addScaledVector(dirLower, -0.020 - i * 0.015)
      .add(new THREE.Vector3(0.022, 0, zSign * 0.038));
    const btn = new THREE.Mesh(btnGeo, btnMat);
    btn.position.copy(pos);
    // Align button flat against outer-rear sleeve surface
    btn.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(0.5, 0, zSign * 0.866).normalize()
    );
    btn.name = `FigureB_CuffBtn_${isLeft ? 'L' : 'R'}_${i}`;
    group.add(btn);
  }

  // Protruding crisp white shirt cuff terminating cleanly at wrVec (r=0.040)
  const cuffStart = wrVec.clone().addScaledVector(dirLower, -0.045);
  const cuffEnd = wrVec.clone().addScaledVector(dirLower, 0.002);
  const cuffRings = [
    makeOrientedRing(cuffStart, dirLower, refX, 0.038, 0.037, segs),
    makeOrientedRing(wrVec.clone().addScaledVector(dirLower, -0.020), dirLower, refX, 0.040, 0.039, segs),
    makeOrientedRing(cuffEnd, dirLower, refX, 0.0395, 0.0385, segs),
  ];
  const cuffMesh = new THREE.Mesh(createLoftGeometry(cuffRings, true), mats.whiteShirt);
  cuffMesh.name = `FigureB_ShirtCuff_${isLeft ? 'L' : 'R'}`;
  cuffMesh.castShadow = true;
  cuffMesh.receiveShadow = true;
  group.add(cuffMesh);

  return group;
}

/**
 * Build Figure B: full-length recipient in tailored blue three-piece suit
 * at x=+0.36, z=0 facing -X.
 */
export function buildFigureB(mats) {
  const root = new THREE.Group();
  root.name = 'FigureB_Body';

  // 1. Grounded Oxford shoes at y = 0.000
  root.add(buildOxfordShoe(0.35, 0.105, 0.07, mats, 'L'));
  root.add(buildOxfordShoe(0.37, -0.105, -0.07, mats, 'R'));

  // 2. Creased blue trousers
  root.add(buildTrouserLeg(0.35, 0.105, true, mats));
  root.add(buildTrouserLeg(0.37, -0.105, false, mats));

  // Pelvis / trouser seat bridge (y=0.78..0.98)
  const pelvisLevels = [
    { y: 0.78, x: 0.360, rx: 0.118, rz: 0.165 },
    { y: 0.85, x: 0.360, rx: 0.125, rz: 0.182 },
    { y: 0.94, x: 0.358, rx: 0.122, rz: 0.178 },
  ];
  const pelvisRings = pelvisLevels.map((lv) =>
    makeHorizontalRing(lv.x, lv.y, 0, lv.rx, lv.rz, 28)
  );
  const pelvisMesh = new THREE.Mesh(createLoftGeometry(pelvisRings, true), mats.blueSuit);
  pelvisMesh.name = 'FigureB_Pelvis';
  pelvisMesh.castShadow = true;
  pelvisMesh.receiveShadow = true;
  root.add(pelvisMesh);

  // 3. Tailored blue suit jacket torso (hem y=0.77 up to shoulder/neck y=1.495)
  // Front surface (-X) is shaped so that at y=1.372, z=+0.058, the chest + lapel
  // surface aligns cleanly at x = +0.195 behind PIN_POS=(0.188, 1.372, 0.058).
  const jacketLevels = [
    { y: 0.770, x: 0.360, rx: 0.146, rz: 0.198, vOpen: 0.052 }, // exact jacket hem y=0.77
    { y: 0.880, x: 0.358, rx: 0.144, rz: 0.194, vOpen: 0.032 },
    { y: 0.990, x: 0.355, rx: 0.138, rz: 0.184, vOpen: 0.012 }, // lower button
    { y: 1.095, x: 0.352, rx: 0.134, rz: 0.176, vOpen: 0.004 }, // tailored waist suppression
    { y: 1.180, x: 0.350, rx: 0.138, rz: 0.184, vOpen: 0.016 }, // top button / V start
    { y: 1.280, x: 0.348, rx: 0.144, rz: 0.196, vOpen: 0.044 }, // mid chest
    { y: 1.372, x: 0.348, rx: 0.146, rz: 0.205, vOpen: 0.068 }, // upper chest (PIN_POS height)
    { y: 1.445, x: 0.352, rx: 0.132, rz: 0.210, vOpen: 0.080 }, // shoulder slope
    { y: 1.495, x: 0.352, rx: 0.095, rz: 0.120, vOpen: 0.068 }, // collar base
  ];

  const jSegs = 36;
  const jacketRings = jacketLevels.map((lv) =>
    makeHorizontalRing(lv.x, lv.y, 0, lv.rx, lv.rz, jSegs, (theta, c, s) => {
      let dx = 0;
      const absZ = Math.abs(s * lv.rz);
      // Carve V-opening on the front (-X) above waist and slight cutaway below bottom button
      if (c > 0.35 && absZ < lv.vOpen) {
        const depth = (1 - absZ / lv.vOpen) * 0.030;
        dx += depth;
      }
      // Subtle rear vent pleat indentation at back (+X) below y=0.96
      if (c < -0.85 && lv.y < 0.96 && absZ < 0.025) {
        dx -= 0.010 * (1 - absZ / 0.025);
      }
      // Broaden shoulder cap smoothly around y=1.445
      if (lv.y > 1.38 && lv.y < 1.48 && Math.abs(s) > 0.7) {
        dx += 0.004;
      }
      return [dx, 0, 0];
    })
  );

  const jacketMesh = new THREE.Mesh(createLoftGeometry(jacketRings, true), mats.blueSuit);
  jacketMesh.name = 'FigureB_JacketTorso';
  jacketMesh.castShadow = true;
  jacketMesh.receiveShadow = true;
  root.add(jacketMesh);

  // 4. Notched Lapels (Left +Z and Right -Z)
  // Left lapel outer surface at (y=1.372, z=0.058) MUST be x = +0.195!
  // Let's check chest surface at y=1.372, z=0.058:
  // s = 0.058 / 0.205 = 0.283, c = sqrt(1 - 0.283^2) = 0.959 -> x_chest = 0.348 - 0.959 * 0.146 = 0.208.
  // With V-opening carve at z=0.058 (vOpen=0.068): depth = (1 - 0.058/0.068)*0.030 = 0.0044 -> x_chest = 0.212.
  // So a sculpted 3D lapel whose front face sits at x = +0.195 at (y=1.372, z=0.058)
  // and back face embeds cleanly into x = 0.218 gives a crisp 23mm-deep rolled lapel!
  for (const side of [1, -1]) {
    const lapelProfile = [
      // y, xFront, xBack, zInner, zOuter
      { y: 1.155, xf: 0.214, xb: 0.228, zi: 0.008, zo: 0.028 },
      { y: 1.225, xf: 0.205, xb: 0.224, zi: 0.024, zo: 0.058 },
      { y: 1.295, xf: 0.199, xb: 0.220, zi: 0.038, zo: 0.084 },
      { y: 1.372, xf: 0.195, xb: 0.218, zi: 0.048, zo: 0.106 }, // exact x=+0.195 at z=0.058!
      { y: 1.402, xf: 0.200, xb: 0.222, zi: 0.056, zo: 0.114 }, // lapel peak before notch
      { y: 1.412, xf: 0.210, xb: 0.228, zi: 0.062, zo: 0.086 }, // notch cut-in
      { y: 1.432, xf: 0.216, xb: 0.236, zi: 0.065, zo: 0.095 }, // upper collar-lapel join
      { y: 1.485, xf: 0.244, xb: 0.264, zi: 0.066, zo: 0.088 }, // meets jacket collar
    ];

    const lapelRings = lapelProfile.map((p) => {
      const ring = [
        [p.xf, p.y, side * p.zi],
        [p.xf + 0.003, p.y, side * p.zo],
        [p.xb, p.y, side * (p.zo + 0.004)],
        [p.xb, p.y, side * Math.max(0.004, p.zi - 0.004)],
      ];
      return side < 0 ? ring.reverse() : ring;
    });
    root.add(createTailoredPanel(lapelRings, mats.blueSuit, `FigureB_Lapel_${side > 0 ? 'L' : 'R'}`));
  }

  // Jacket rolled collar around back and sides of neck (y=1.48..1.535)
  const jCollarRings = [
    makeHorizontalRing(0.352, 1.482, 0, 0.092, 0.094, 24, (theta, c, s) => (c > 0.65 ? [0.025, 0, 0] : null)),
    makeHorizontalRing(0.352, 1.508, 0, 0.086, 0.088, 24, (theta, c, s) => (c > 0.65 ? [0.028, 0, 0] : null)),
    makeHorizontalRing(0.352, 1.530, 0, 0.078, 0.080, 24, (theta, c, s) => (c > 0.65 ? [0.030, 0, 0] : null)),
  ];
  const jCollarMesh = new THREE.Mesh(createLoftGeometry(jCollarRings, true), mats.blueSuit);
  jCollarMesh.name = 'FigureB_JacketCollar';
  jCollarMesh.castShadow = true;
  root.add(jCollarMesh);

  // 2 front jacket buttons
  const darkBtnMat = mats.guestDark || mats.leatherBlack;
  const frontBtnGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.005, 16);
  frontBtnGeo.rotateZ(Math.PI / 2);
  for (const [idx, by] of [[0, 1.145], [1, 1.015]]) {
    const btn = new THREE.Mesh(frontBtnGeo, darkBtnMat);
    btn.position.set(0.214, by, 0.0);
    btn.name = `FigureB_FrontButton_${idx}`;
    root.add(btn);
  }

  // Hip flap pockets (L & R) + left chest welt pocket
  for (const side of [1, -1]) {
    const flapRings = [
      [[0.252, 0.962, side * 0.148], [0.276, 0.962, side * 0.148], [0.338, 0.958, side * 0.184], [0.312, 0.958, side * 0.186]],
      [[0.246, 0.922, side * 0.152], [0.270, 0.922, side * 0.152], [0.334, 0.918, side * 0.188], [0.308, 0.918, side * 0.190]],
    ].map((ring) => (side < 0 ? ring.reverse() : ring));
    root.add(createTailoredPanel(flapRings, mats.blueSuit, `FigureB_HipFlap_${side > 0 ? 'L' : 'R'}`));
  }
  // Left chest welt pocket (+Z side)
  const weltRings = [
    [[0.212, 1.298, 0.088], [0.228, 1.298, 0.088], [0.252, 1.305, 0.146], [0.236, 1.305, 0.146]],
    [[0.210, 1.284, 0.088], [0.226, 1.284, 0.088], [0.250, 1.291, 0.146], [0.234, 1.291, 0.146]],
  ];
  root.add(createTailoredPanel(weltRings, mats.blueSuit, 'FigureB_ChestWelt'));

  // 5. Matching Blue Waistcoat (visible in jacket V-opening)
  const vestLevels = [
    { y: 1.135, x: 0.222, w: 0.032 },
    { y: 1.220, x: 0.216, w: 0.048 },
    { y: 1.295, x: 0.218, w: 0.056 },
    { y: 1.375, x: 0.228, w: 0.064 },
  ];
  const vestRings = vestLevels.map((lv) => {
    const vCut = lv.y > 1.26 ? (lv.y - 1.26) * 0.22 : 0;
    return [
      [lv.x + vCut * 0.35, lv.y, -lv.w],
      [lv.x, lv.y, 0],
      [lv.x + vCut * 0.35, lv.y, lv.w],
      [lv.x + 0.032, lv.y, lv.w],
      [lv.x + 0.032, lv.y, -lv.w],
    ];
  });
  root.add(createTailoredPanel(vestRings, mats.blueSuit, 'FigureB_Waistcoat'));

  // Small waistcoat buttons
  const vestBtnGeo = new THREE.CylinderGeometry(0.0065, 0.0065, 0.004, 12);
  vestBtnGeo.rotateZ(Math.PI / 2);
  for (const [idx, vy] of [[0, 1.185], [1, 1.242]]) {
    const vb = new THREE.Mesh(vestBtnGeo, darkBtnMat);
    vb.position.set(0.216, vy, 0);
    vb.name = `FigureB_VestBtn_${idx}`;
    root.add(vb);
  }

  // 6. Crisp Pale Shirt Front & Shirt Collar
  // Shirt front placket visible above waistcoat V (y=1.25..1.50)
  const shirtFrontRings = [
    [[0.226, 1.25, -0.046], [0.222, 1.25, 0], [0.226, 1.25, 0.046], [0.265, 1.25, 0.046], [0.265, 1.25, -0.046]],
    [[0.232, 1.37, -0.056], [0.226, 1.37, 0], [0.232, 1.37, 0.056], [0.275, 1.37, 0.056], [0.275, 1.37, -0.056]],
    [[0.268, 1.495, -0.056], [0.262, 1.495, 0], [0.268, 1.495, 0.056], [0.310, 1.495, 0.056], [0.310, 1.495, -0.056]],
  ];
  root.add(createTailoredPanel(shirtFrontRings, mats.whiteShirt, 'FigureB_ShirtFront'));

  // Exact Shirt Collar per contract: y=1.495..1.545 ctr(0.348,1.520,0) innerR=0.062
  const collarSegs = 28;
  const collarRings = [
    makeHorizontalRing(0.348, 1.495, 0, 0.071, 0.071, collarSegs, (theta, c, s) => {
      // Crisp collar points dipping slightly at front (-X)
      return c > 0.72 ? [-0.008, -0.006, 0] : null;
    }),
    makeHorizontalRing(0.348, 1.520, 0, 0.069, 0.069, collarSegs),
    makeHorizontalRing(0.348, 1.545, 0, 0.065, 0.065, collarSegs),
    // Inner wall down to innerR=0.062 so collar has real thickness around neck
    makeHorizontalRing(0.348, 1.545, 0, 0.062, 0.062, collarSegs),
    makeHorizontalRing(0.348, 1.495, 0, 0.062, 0.062, collarSegs),
  ];
  const shirtCollarMesh = new THREE.Mesh(createLoftGeometry(collarRings, false), mats.whiteShirt);
  shirtCollarMesh.name = 'FigureB_ShirtCollar';
  shirtCollarMesh.castShadow = true;
  root.add(shirtCollarMesh);

  // 7. Knotted Diagonal-Striped Silk Tie (mats.tieSilk)
  const tieKnotGeo = new THREE.CylinderGeometry(0.017, 0.012, 0.032, 12);
  tieKnotGeo.scale(0.85, 1.0, 1.25);
  const tieKnot = new THREE.Mesh(tieKnotGeo, mats.tieSilk);
  tieKnot.position.set(0.264, 1.482, 0);
  tieKnot.rotation.z = 0.22;
  tieKnot.name = 'FigureB_TieKnot';
  tieKnot.castShadow = true;
  root.add(tieKnot);

  // Tie blade contoured up the chest (ascending Y ensures outward-facing normals)
  const tieBladeRings = [
    [[0.215, 1.245, -0.020], [0.213, 1.245, 0.020], [0.227, 1.245, 0.020], [0.227, 1.245, -0.020]],
    [[0.218, 1.330, -0.024], [0.216, 1.330, 0.024], [0.230, 1.330, 0.024], [0.230, 1.330, -0.024]],
    [[0.232, 1.410, -0.019], [0.230, 1.410, 0.019], [0.244, 1.410, 0.019], [0.244, 1.410, -0.019]],
    [[0.254, 1.470, -0.011], [0.252, 1.470, 0.011], [0.266, 1.470, 0.011], [0.266, 1.470, -0.011]],
  ];
  root.add(createTailoredPanel(tieBladeRings, mats.tieSilk, 'FigureB_TieBlade'));

  // 8. Relaxed Natural Arms & Protruding White Cuffs
  // Left arm (+Z): sh(0.360,1.470,0.215)->el(0.375,1.175,0.232)->WRIST_B_LEFT(0.345,0.895,0.215)
  root.add(buildSuitArm([0.360, 1.470, 0.215], [0.375, 1.175, 0.232], [0.345, 0.895, 0.215], true, mats));
  // Right arm (-Z): mirror z
  root.add(buildSuitArm([0.360, 1.470, -0.215], [0.375, 1.175, -0.232], [0.345, 0.895, -0.215], false, mats));

  return root;
}
