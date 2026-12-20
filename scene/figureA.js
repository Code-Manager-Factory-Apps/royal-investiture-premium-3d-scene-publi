import * as THREE from 'three';
import { createLoftGeometry, createTube } from './materials.js';

/* Figure A is authored in the scene's world coordinates, then translated into
 * the shared FigureA_Body frame.  This keeps the published socket coordinates
 * easy to audit and makes every detail agree with portraitsAndHands.js. */
const ROOT_X = -0.36;
const local = ([x, y, z]) => [x - ROOT_X, y, z];
const v = (p) => new THREE.Vector3(...local(p));

export function buildFigureA(mats) {
  const root = new THREE.Group();
  root.name = 'FigureA_Body';
  root.position.x = ROOT_X;
  const navy = mats.navyTunic;
  const velvet = mats.navyVelvet;
  const gold = mats.goldOrnament;
  const braid = mats.goldBraid;
  const beltGold = mats.goldBelt;
  const skin = mats.skinA;
  const trouser = mats.navyTrousers;
  const leather = mats.leatherBlack;

  function mesh(geometry, material, name, parent = root) {
    const o = new THREE.Mesh(geometry, material);
    o.name = name;
    o.castShadow = true;
    o.receiveShadow = true;
    parent.add(o);
    return o;
  }
  function sphere(name, pos, scale, material, parent = root, seg = 24) {
    const o = mesh(new THREE.SphereGeometry(1, seg, Math.max(12, Math.floor(seg * .7))), material, name, parent);
    o.position.copy(v(pos));
    o.scale.set(...scale);
    return o;
  }
  function tube(name, points, radius, material, segs = 32, radial = 8, parent = root) {
    return mesh(createTube(points.map(v), radius, segs, radial), material, name, parent);
  }
  function tapered(name, a, b, rA, rB, material, radial = 18) {
    const start = v(a), end = v(b), delta = end.clone().sub(start);
    const geometry = new THREE.CylinderGeometry(rB, rA, delta.length(), radial, 1, false);
    const o = mesh(geometry, material, name);
    o.position.copy(start.add(end).multiplyScalar(.5));
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
    return o;
  }
  function ringSurface(name, center, rx, rz, tubeRadius, material, count = 40) {
    const pts = [];
    for (let i = 0; i <= count; i++) {
      const a = i / count * Math.PI * 2;
      pts.push([center[0] + rx * Math.cos(a), center[1], center[2] + rz * Math.sin(a)]);
    }
    tube(name, pts, tubeRadius, material, count, 8);
  }
  function disc(name, pos, radius, depth, material, axis = 'x') {
    const o = mesh(new THREE.CylinderGeometry(radius, radius, depth, 24), material, name);
    o.position.copy(v(pos));
    if (axis === 'x') o.rotation.z = Math.PI / 2;
    return o;
  }

  // Trouser legs taper naturally into the shoes; both soles are exactly y=0.
  for (const [label, z, x] of [['Left', -.10, -.38], ['Right', .10, -.34]]) {
    tapered(`${label} trouser leg`, [x, .72, z], [x, .16, z], .088, .074, trouser, 24);
    sphere(`${label} trouser knee`, [x, .68, z], [.084, .125, .074], trouser, root, 22);
    sphere(`${label} trouser break`, [x, .17, z], [.078, .10, .068], trouser, root, 22);
    // Tailored, softly squared Oxford with a distinct sole and raised instep.
    const shoe = mesh(new THREE.BoxGeometry(.255, .068, .104, 3, 2, 3), leather, `${label} polished shoe`);
    shoe.position.copy(v([x + .042, .046, z]));
    shoe.rotation.y = z > 0 ? -.035 : .035;
    const sole = mesh(new THREE.BoxGeometry(.264, .022, .108, 2, 1, 2), leather, `${label} shoe sole`);
    sole.position.copy(v([x + .040, .011, z]));
    sphere(`${label} shoe vamp`, [x + .032, .074, z], [.118, .042, .052], leather, root, 24);
    for (let k = 0; k < 3; k++) {
      tube(`${label} shoe lace ${k + 1}`,
        [[x + .01, .092 + k * .005, z - .018], [x + .052, .096 + k * .005, z], [x + .01, .092 + k * .005, z + .018]],
        .0022, mats.silverMetal, 10, 5);
    }
  }

  // Torso is a continuous sculpted loft: narrow natural waist, rib cage, chest,
  // then sloped shoulder line beneath the portrait's neck socket.
  const torsoBands = [
    [-.355, 1.075, .132, .155], [-.354, 1.105, .145, .160],
    [-.352, 1.18, .142, .145], [-.351, 1.28, .150, .157],
    [-.352, 1.37, .168, .178], [-.354, 1.425, .175, .184],
    [-.354, 1.458, .140, .153], [-.352, 1.474, .090, .105]
  ];
  const torsoRings = torsoBands.map(([cx, y, rx, rz]) => Array.from({ length: 28 }, (_, i) => {
    const a = -i / 28 * Math.PI * 2;
    // +X is the chest/front; front is subtly fuller than the back.
    const front = Math.max(0, Math.cos(a));
    return local([cx + rx * Math.cos(a) + front * .018, y, rz * Math.sin(a)]);
  }));
  mesh(createLoftGeometry(torsoRings), navy, 'Anatomical naval tunic torso');
  sphere('Tunic shoulder mantle left', [-.355, 1.426, -.166], [.115, .055, .105], navy, root, 26);
  sphere('Tunic shoulder mantle right', [-.355, 1.426, .166], [.115, .055, .105], navy, root, 26);

  // Knee-length, subtly bell-shaped frock skirt.  Multiple rings create a
  // softly folded silhouette and a small front opening is detailed below.
  const skirtBands = [
    [-.355, .400, .246, .246], [-.355, .42, .244, .245],
    [-.354, .52, .226, .229], [-.353, .68, .204, .212],
    [-.352, .84, .178, .190], [-.352, 1.00, .153, .167],
    [-.352, 1.040, .147, .160]
  ];
  const skirtRings = skirtBands.map(([cx, y, rx, rz], row) => Array.from({ length: 36 }, (_, i) => {
    const a = -i / 36 * Math.PI * 2;
    const pleat = 1 + .014 * Math.cos(i * Math.PI / 3 + row * .18);
    return local([cx + rx * Math.cos(a) * pleat, y, rz * Math.sin(a) * pleat]);
  }));
  mesh(createLoftGeometry(skirtRings), navy, 'Flared knee-length frock skirt');
  // Front vent: dark inset line between two tailored edges, hugging the front skirt surface.
  const frontSkirtPt = (idx, zOff) => {
    const [cx, y, rx] = skirtBands[idx];
    return [cx + rx * 1.015, y, zOff];
  };
  tube('Front split left welt', [frontSkirtPt(0, -.012), frontSkirtPt(2, -.013), frontSkirtPt(3, -.014), [-.177, .84, -.014]], .0055, velvet, 20, 7);
  tube('Front split right welt', [frontSkirtPt(0, .012), frontSkirtPt(2, .013), frontSkirtPt(3, .014), [-.177, .84, .014]], .0055, velvet, 20, 7);
  // Raised gold piping around the hem and at the rear vent/side seam, seated cleanly on skirt surface.
  const hem = [];
  for (let i = 0; i <= 56; i++) {
    const a = i / 56 * Math.PI * 2;
    hem.push([-.355 + .247 * Math.cos(a), .414, .247 * Math.sin(a)]);
  }
  tube('Continuous gold skirt hem braid', hem, .008, braid, 56, 8);
  for (const zSign of [-1, 1]) {
    const seamAng = zSign * Math.acos(-0.34);
    const ca = Math.cos(seamAng), sa = Math.sin(seamAng);
    const seamPts = [1, 2, 3, 4, 5].map((idx) => {
      const [cx, y, rx, rz] = skirtBands[idx];
      return [cx + (rx + .003) * ca, y, (rz + .003) * sa];
    });
    const stitchPts = [1, 2, 3, 4, 5].map((idx) => {
      const [cx, y, rx, rz] = skirtBands[idx];
      const ang2 = zSign * Math.acos(-0.40);
      return [cx + (rx + .002) * Math.cos(ang2), y, (rz + .002) * Math.sin(ang2)];
    });
    tube(`Rear side gold trim ${zSign}`, seamPts, .0055, gold, 24, 7);
    tube(`Rear side fine stitch ${zSign}`, stitchPts, .0025, beltGold, 24, 5);
  }
  tube('Back skirt center seam', [[-.599, .42, 0], [-.579, .52, 0], [-.550, .68, 0], [-.525, .84, 0], [-.504, 1.00, 0]], .0035, velvet, 24, 6);

  // Wide waist belt with gold face, crimson inset stripes, stitched edges and
  // a sculpted clasp on the visible +X/front plane, tailored snugly around the waist.
  const belt = mesh(new THREE.CylinderGeometry(.155, .155, .088, 48, 1, false), beltGold, 'Broad ceremonial gold waist belt');
  belt.position.copy(v([-.352, 1.055, 0]));
  belt.scale.z = 1.084;
  for (const y of [1.018, 1.092]) ringSurface(`Belt raised gold edge ${y}`, [-.352, y, 0], .157, .170, .0055, gold, 48);
  for (const y of [1.038, 1.072]) ringSurface(`Belt crimson stripe ${y}`, [-.352, y, 0], .159, .172, .0055, mats.redVelvet, 48);
  sphere('Belt clasp backing', [-.191, 1.055, 0], [.016, .036, .041], gold, root, 24);
  sphere('Belt clasp enamel', [-.172, 1.055, 0], [.009, .024, .028], mats.insigniaEnamel, root, 20);
  sphere('Belt clasp center jewel', [-.162, 1.055, 0], [.005, .010, .011], beltGold, root, 16);

  // Stand collar exact shared socket: centre (-.345,1.508,0), inner radius .064.
  const collar = mesh(new THREE.CylinderGeometry(.091, .091, .065, 48, 1, true), velvet, 'High navy velvet stand collar');
  collar.position.copy(v([-.345, 1.508, 0]));
  const collarInnerGold = new THREE.Mesh(new THREE.CylinderGeometry(.064, .064, .067, 48, 1, true), gold);
  collarInnerGold.name = 'Collar inner gold piping';
  collarInnerGold.position.copy(v([-.345, 1.508, 0]));
  collarInnerGold.castShadow = true;
  root.add(collarInnerGold);
  ringSurface('Collar lower gold welt', [-.345, 1.477, 0], .091, .091, .005, gold, 48);
  ringSurface('Collar upper gold welt', [-.345, 1.539, 0], .091, .091, .0045, braid, 48);
  // Front opening follows the profile side (+X) and retains the neck socket.
  tube('Collar front gold edge', [[-.257, 1.48, -.045], [-.251, 1.51, -.034], [-.251, 1.535, -.026]], .004, gold, 12, 6);
  tube('Collar front gold edge other', [[-.257, 1.48, .045], [-.251, 1.51, .034], [-.251, 1.535, .026]], .004, gold, 12, 6);

  // Epaulettes: padded dark bases, bullion fringes and embossed miniature
  // crowns oriented on the +X front so each shoulder reads from every orbit.
  for (const [side, z] of [['left', -.205], ['right', .205]]) {
    sphere(`${side} epaulette navy base`, [-.354, 1.445, z], [.112, .033, .087], velvet, root, 26);
    sphere(`${side} epaulette gold plate`, [-.263, 1.447, z], [.012, .023, .071], gold, root, 24);
    for (let i = -2; i <= 2; i++) {
      const zz = z + i * .027;
      tapered(`${side} epaulette bullion ${i}`, [-.265, 1.438, zz], [-.269, 1.409, zz], .0035, .0022, braid, 8);
    }
    // Crown relief: circlet, three points, and tiny bead finials.
    tube(`${side} crown circlet`, [[-.249, 1.440, z - .036], [-.246, 1.440, z + .036]], .004, beltGold, 12, 6);
    for (let i = -1; i <= 1; i++) {
      const zz = z + i * .026;
      tube(`${side} crown point ${i}`, [[-.246, 1.441, zz - .012], [-.244, 1.458 + (i === 0 ? .008 : 0), zz], [-.246, 1.441, zz + .012]], .0035, gold, 8, 6);
      sphere(`${side} crown bead ${i}`, [-.244, 1.458 + (i === 0 ? .008 : 0), zz], [.004, .004, .004], beltGold, root, 12);
    }
  }

  // Multi-strand aiguillette loops over the right (+Z) shoulder, crossing the
  // chest in the photo-facing +X plane. Three nested cords have twisted ribs.
  const cords = [
    [[-.354, 1.458, .255], [-.278, 1.481, .240], [-.245, 1.441, .210], [-.226, 1.385, .169], [-.212, 1.326, .125], [-.188, 1.263, .088], [-.172, 1.190, .066], [-.172, 1.145, .075], [-.188, 1.143, .095]],
    [[-.367, 1.462, .254], [-.298, 1.493, .238], [-.263, 1.451, .209], [-.244, 1.393, .166], [-.230, 1.333, .122], [-.207, 1.270, .085], [-.194, 1.195, .064], [-.194, 1.150, .075], [-.209, 1.148, .095]],
    [[-.380, 1.462, .250], [-.318, 1.485, .235], [-.281, 1.444, .207], [-.263, 1.389, .164], [-.250, 1.330, .120], [-.230, 1.265, .083], [-.218, 1.192, .063], [-.218, 1.155, .075], [-.232, 1.153, .093]]
  ];
  cords.forEach((pts, i) => {
    tube(`Aiguillette twisted gold strand ${i + 1}`, pts, .0085, braid, 52, 9);
    // Fine intermittent raised twist wraps run along the upper shoulder arc.
    for (let j = 0; j < 9; j++) {
      const t = .08 + j * .075;
      const p = new THREE.CatmullRomCurve3(pts.map(v));
      const q = p.getPoint(t);
      const tangent = p.getTangent(t).normalize();
      const basis = new THREE.Vector3(0, 0, 1).cross(tangent).normalize();
      if (basis.lengthSq() < .1) basis.set(1, 0, 0);
      const offset = basis.multiplyScalar(.0095);
      // q is already in local space, so create the twist tube directly without re-applying local()
      mesh(createTube([q.clone().sub(offset), q.clone().add(offset)], .002, 5, 5), gold, `Aiguillette twist ${i + 1}.${j + 1}`);
    }
  });
  // Cord aiguillettes end in small gold acorn tassels behind the belt line.
  for (let i = 0; i < 3; i++) {
    sphere(`Aiguillette end cap ${i}`, [-.19 - i * .022, 1.144 + i * .004, .097], [.012, .011, .010], gold, root, 16);
    tapered(`Aiguillette tassel stem ${i}`, [-.19 - i * .022, 1.14, .097], [-.20 - i * .022, 1.103, .097], .006, .002, braid, 10);
  }

  // Small winged chest decoration is deliberately above the belt and clear of
  // the hand's pinning point. Front-facing plate sits on the chest's +X side.
  sphere('Naval chest badge central medallion', [-.184, 1.365, .005], [.013, .028, .030], gold, root, 24);
  for (const sign of [-1, 1]) {
    const wing = new THREE.Shape();
    wing.moveTo(0, 0); wing.quadraticCurveTo(.035, .024, .077, .012);
    wing.quadraticCurveTo(.052, -.006, .020, -.010); wing.quadraticCurveTo(.008, -.014, 0, 0);
    const g = new THREE.ExtrudeGeometry(wing, { depth: .006, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: .002, bevelThickness: .002 });
    const o = mesh(g, gold, `Naval badge ${sign < 0 ? 'left' : 'right'} wing`);
    o.position.copy(v([-.178, 1.365, sign * .013]));
    o.rotation.y = sign < 0 ? Math.PI / 2 : -Math.PI / 2;
    // Feather grooves give the swept wings a cast, engraved finish.
    for (let f = 0; f < 3; f++) {
      const z0 = sign * (.020 + f * .014);
      tube(`Badge feather engraving ${sign}.${f}`, [[-.164, 1.366, z0], [-.151, 1.369 + f * .003, z0 + sign * .009]], .0018, beltGold, 6, 4);
    }
  }
  sphere('Naval badge red enamel center', [-.162, 1.365, 0], [.008, .015, .014], mats.insigniaEnamel, root, 18);

  // Sleeves follow the exact arm chain. The right sleeve arrives at the shared
  // socket (0.052,1.356,0.102) so the pinching hand reaches PIN_POS with natural finger length;
  // left arrives at (-.230,.960,-.215).
  const rightShoulder = [-.355, 1.445, .205], rightElbow = [-.175, 1.225, .200], rightWrist = [.052, 1.356, .102];
  const leftShoulder = [-.355, 1.445, -.205], leftElbow = [-.320, 1.180, -.235], leftWrist = [-.230, .960, -.215];
  for (const [side, sh, el, wr, radius] of [['Right', rightShoulder, rightElbow, rightWrist, .045], ['Left', leftShoulder, leftElbow, leftWrist, .043]]) {
    tapered(`${side} upper sleeve`, sh, el, radius * 1.18, radius * 1.04, navy, 22);
    sphere(`${side} elbow tailoring`, el, [radius * 1.06, radius * 1.12, radius * 1.06], navy, root, 20);
    tapered(`${side} forearm sleeve`, el, wr, radius * 1.03, radius * .84, navy, 22);
    // Fine seam piping runs along the outside of each sleeve.
    const outward = side === 'Right' ? .035 : -.035;
    tube(`${side} sleeve outer seam`, [[sh[0] - .012, sh[1] - .015, sh[2] + outward], [el[0] - .008, el[1], el[2] + outward], [wr[0] - .004, wr[1], wr[2] + outward * .7]], .0022, velvet, 22, 5);
    const start = v(wr);
    const dir = side === 'Right' ? new THREE.Vector3(.811, .468, -.350) : new THREE.Vector3(.377, -.922, .084);
    // Velvet cuff and visible white linen cuff are centred on the contract wrist.
    const cuffGroup = new THREE.Group();
    cuffGroup.name = `${side} cuff assembly`;
    cuffGroup.position.copy(start);
    cuffGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    root.add(cuffGroup);
    const velvetCuff = mesh(new THREE.CylinderGeometry(radius * .91, radius * .91, .027, 24), velvet, `${side} navy velvet cuff`, cuffGroup);
    velvetCuff.position.y = -.013;
    const whiteCuff = mesh(new THREE.CylinderGeometry(radius * .82, radius * .82, .024, 24), mats.whiteShirt, `${side} white linen cuff`, cuffGroup);
    whiteCuff.position.y = .008;
    const cuffRim = mesh(new THREE.CylinderGeometry(radius * .87, radius * .87, .004, 24), gold, `${side} cuff gold piping`, cuffGroup);
    cuffRim.position.y = -.025;
    // Narrow cuff buttons are set on the outer side (+Z for right, -Z left).
    const button = mesh(new THREE.SphereGeometry(.005, 12, 8), beltGold, `${side} cuff button`, cuffGroup);
    button.position.set(side === 'Right' ? radius * .82 : -radius * .82, -.003, 0);
  }

  // Interior jacket buttons and twin rows of restrained gold thread seated cleanly
  // along the front chest surface.
  const frontChestX = (y) => {
    const t = Math.max(0, Math.min(1, (y - 1.12) / 0.30));
    return -.190 + t * .028;
  };
  for (let i = 0; i < 5; i++) {
    const y = 1.135 + i * .058;
    sphere(`Tunic front button ${i + 1}`, [frontChestX(y) + .004, y, -.016], [.005, .0075, .0075], beltGold, root, 14);
  }
  tube('Tunic front placket piping', [
    [frontChestX(1.11) + .002, 1.11, -.028],
    [frontChestX(1.24) + .002, 1.24, -.026],
    [frontChestX(1.36) + .002, 1.36, -.022],
    [frontChestX(1.42) + .002, 1.42, -.018]
  ], .0022, gold, 24, 5);
  tube('Tunic front placket fine seam', [
    [frontChestX(1.11), 1.11, -.040],
    [frontChestX(1.24), 1.24, -.038],
    [frontChestX(1.36), 1.36, -.034],
    [frontChestX(1.42), 1.42, -.030]
  ], .0016, velvet, 24, 4);

  // Neck seat is intentionally left open at the exact portrait socket.
  root.userData.sockets = {
    collar: { center: [-.345, 1.508, 0], innerRadius: .064 },
    wristRight: { center: rightWrist, radius: .042, direction: [.811, .468, -.350] },
    wristLeft: { center: leftWrist, radius: .041, direction: [.377, -.922, .084] }
  };
  return root;
}
