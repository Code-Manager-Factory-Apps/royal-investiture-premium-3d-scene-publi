import * as THREE from 'three';

// Sculpted room dressing. All figures are assembled from volumetric primitives,
// with tailored silhouettes, articulated limbs and individually modelled props.
export function buildAtmosphere(mats) {
  const root = new THREE.Group();
  root.name = 'PalaceAtmosphere';

  const gold = mats.goldOrnament, braid = mats.goldBraid, crystal = mats.crystal;
  const darkWood = mats.darkWood, wine = mats.guestWine, dark = mats.guestDark;
  const ivory = mats.sheetMusic, candle = mats.candleGlow;
  const skin = mats.skinA, hair = mats.hairA;

  function mesh(geo, mat, parent, name) {
    const m = new THREE.Mesh(geo, mat); if (name) m.name = name;
    m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
  }
  function sphere(parent, mat, p, s, detail = 18, name) {
    const m = mesh(new THREE.SphereGeometry(1, detail, Math.max(12, detail - 4)), mat, parent, name);
    m.position.set(...p); m.scale.set(...s); return m;
  }
  function cylinder(parent, mat, a, b, r1, r2 = r1, seg = 12, name) {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), d = vb.clone().sub(va);
    const m = mesh(new THREE.CylinderGeometry(r2, r1, d.length(), seg, 1), mat, parent, name);
    m.position.copy(va.add(vb).multiplyScalar(.5));
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return m;
  }
  function link(parent, mat, a, b, radius, name) {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), delta = vb.clone().sub(va);
    const m = mesh(new THREE.CapsuleGeometry(radius, Math.max(.001, delta.length() - 2 * radius), 5, 10), mat, parent, name);
    m.position.copy(va.add(vb).multiplyScalar(.5));
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize()); return m;
  }
  function tube(parent, mat, pts, radius, segs = 20) {
    const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
    return mesh(new THREE.TubeGeometry(curve, segs, radius, 9, false), mat, parent);
  }
  function torus(parent, mat, p, major, minor, rotation = [Math.PI / 2, 0, 0]) {
    const m = mesh(new THREE.TorusGeometry(major, minor, 10, 56), mat, parent);
    m.position.set(...p); m.rotation.set(...rotation); return m;
  }

  function makeChandelier(x, z, bottom, scale, name) {
    const g = new THREE.Group(); g.name = name; g.position.set(x, 0, z); root.add(g);
    const bodyTop = bottom + .18 * scale;
    // Ceiling canopy anchored flush to the ceiling rose at y = 4.78 regardless of scale,
    // with continuous suspension chain and turned central stem descending to the body.
    cylinder(g, gold, [0, 4.78, 0], [0, 4.70, 0], .16 * scale, .11 * scale, 24);
    torus(g, braid, [0, 4.67, 0], .115 * scale, .015 * scale);
    const linkStep = Math.max(.075, .105 * scale);
    for (let y = 4.64; y > bodyTop; y -= linkStep) {
      torus(g, gold, [0, y, 0], .027 * scale, .009 * scale);
    }
    cylinder(g, gold, [0, 4.70, 0], [0, bodyTop, 0], .042 * scale, .048 * scale, 20);

    // Chandelier tiers and crystal finial scale cleanly around the bottom anchor.
    const body = new THREE.Group();
    body.position.set(0, bottom, 0);
    body.scale.setScalar(scale);
    g.add(body);
    const tiers = [
      { y: .18, r: .69, arms: 8 },
      { y: .56, r: .47, arms: 6 },
      { y: .88, r: .28, arms: 4 },
    ];
    tiers.forEach((t, tier) => {
      torus(body, gold, [0, t.y, 0], t.r, .033);
      torus(body, braid, [0, t.y - .035, 0], t.r * .93, .011);
      for (let i = 0; i < t.arms; i++) {
        const ang = Math.PI * 2 * i / t.arms + (tier % 2) * .19;
        const x1 = Math.cos(ang) * .075, z1 = Math.sin(ang) * .075;
        const x2 = Math.cos(ang) * t.r * .52, z2 = Math.sin(ang) * t.r * .52;
        const x3 = Math.cos(ang) * t.r, z3 = Math.sin(ang) * t.r;
        tube(body, gold, [[x1, t.y - .12, z1], [x2, t.y - .02, z2], [x3, t.y + .025, z3]], .025, 16);
        // scrolling leaf curl and a fine hanging crystal drop
        const side = ang + Math.PI / 2;
        const curl = [x2 + Math.cos(side) * .12, t.y + .02, z2 + Math.sin(side) * .12];
        tube(body, braid, [[x2, t.y, z2], curl,
          [curl[0] + Math.cos(ang) * .09, t.y + .12, curl[2] + Math.sin(ang) * .09],
          [x3 - Math.cos(ang) * .08, t.y + .09, z3 - Math.sin(ang) * .08]], .012, 18);
        cylinder(body, gold, [x3, t.y + .02, z3], [x3, t.y + .17, z3], .034, .024, 10);
        cylinder(body, ivory, [x3, t.y + .13, z3], [x3, t.y + .34, z3], .026, .021, 10);
        const bulb = sphere(body, candle, [x3, t.y + .37, z3], [.057, .082, .057], 16, 'Warm candle flame');
        bulb.material = candle;
        const light = new THREE.PointLight(0xffbf65, tier === 0 ? 1.25 : .78, 2.1, 2);
        light.position.set(x3, t.y + .39, z3); body.add(light);
        const drop = mesh(new THREE.OctahedronGeometry(.075, 1), crystal, body, 'Cut crystal pendant');
        drop.position.set(x3, t.y - .20, z3); drop.scale.set(.6, 1.8, .6);
        torus(body, gold, [x3, t.y - .09, z3], .034, .009);
      }
    });
    // lower finial and clustered pear-cut crystals
    sphere(body, gold, [0, .12, 0], [.12, .10, .12], 20);
    cylinder(body, gold, [0, .12, 0], [0, -.04, 0], .045, .012, 12);
    const drop = mesh(new THREE.OctahedronGeometry(.11, 2), crystal, body, 'Central crystal pear');
    drop.position.set(0, -.15, 0); drop.scale.y = 1.7;
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      const d = mesh(new THREE.OctahedronGeometry(.052, 1), crystal, body);
      d.position.set(Math.cos(a) * .18, .02, Math.sin(a) * .18); d.scale.y = 1.5;
    }
    return g;
  }
  makeChandelier(-2.25, -2.10, 2.25, 1, 'Grand left-rear three-tier chandelier');
  makeChandelier(2.1, 1.5, 3.3, .72, 'Secondary right chandelier');

  function makeChair(x, z, yaw, name) {
    const chair = new THREE.Group(); chair.name = name; chair.position.set(x, 0, z); chair.rotation.y = yaw; root.add(chair);
    const seat = mesh(new THREE.BoxGeometry(.47, .075, .43), wine, chair, 'Upholstered seat');
    seat.position.set(0, .48, 0);
    // carved cabriole legs with gold feet and knee collars
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const xx = sx * .18, zz = sz * .15;
      tube(chair, gold, [[xx * .78, .45, zz * .78], [xx * 1.08, .31, zz * 1.05], [xx * 1.15, .16, zz * 1.1], [xx * 1.08, .035, zz * 1.1]], .027, 14);
      sphere(chair, braid, [xx * 1.08, .075, zz * 1.1], [.042, .055, .042], 12);
      torus(chair, gold, [xx, .34, zz], .035, .009, [0, 0, 0]);
    }
    // back posts and shaped upholstered back panel, facing toward +X local
    for (const sz of [-1, 1]) {
      const zz = sz * .17;
      tube(chair, gold, [[-.13, .50, zz], [-.17, .72, zz], [-.18, 1.10, zz], [-.14, 1.19, zz]], .027, 14);
      sphere(chair, gold, [-.14, 1.20, zz], [.045, .065, .045], 14);
    }
    const back = mesh(new THREE.BoxGeometry(.065, .58, .34), wine, chair, 'Tufted chair back');
    back.position.set(-.16, .84, 0);
    const crest = mesh(new THREE.SphereGeometry(.19, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), gold, chair, 'Carved chair crest');
    crest.position.set(-.16, 1.10, 0); crest.scale.set(.55, .4, 1.05); crest.rotation.z = Math.PI;
    for (const zz of [-.08, 0, .08]) sphere(chair, braid, [-.203, .86, zz], [.012, .012, .012], 8);
    return chair;
  }

  function seatedMusician(x, z, yaw, kind, index) {
    const g = new THREE.Group(); g.name = `Seated orchestra musician ${index}`; g.position.set(x, 0, z); g.rotation.y = yaw; root.add(g);
    const chair = makeChair(0, 0, 0, `Gilded musician chair ${index}`); chair.position.set(-.04, 0, -.03); g.add(chair);
    // compact evening jacket torso, shoulders, waist and seated hips
    const jacketMat = index === 2 ? mats.navyTunic : mats.guestDark;
    const torso = sphere(g, jacketMat, [0, .82, 0], [.24, .33, .18], 20); torso.rotation.z = -.06;
    sphere(g, jacketMat, [.02, .59, 0], [.25, .16, .20], 18);
    sphere(g, mats.whiteShirt, [.20, .94, 0], [.045, .13, .073], 16);
    // collar points, lapel edges, buttons
    for (const s of [-1, 1]) {
      const lapel = mesh(new THREE.ConeGeometry(.055, .17, 4), jacketMat, g);
      lapel.position.set(.19, .91, s * .06); lapel.rotation.z = Math.PI / 2; lapel.rotation.x = s * .32;
      sphere(g, gold, [-.01, .81, s * .174], [.018, .018, .012], 8);
    }
    // head and combed hair
    cylinder(g, skin, [-.005, 1.04, 0], [.005, 1.15, 0], .07, .065, 14);
    sphere(g, skin, [.025, 1.25, 0], [.13, .16, .12], 22);
    sphere(g, hair, [-.005, 1.34, 0], [.13, .095, .125], 18);
    sphere(g, skin, [.14, 1.22, 0], [.045, .035, .045], 12); // nose in playing direction
    for (const s of [-1, 1]) sphere(g, darkWood, [.105, 1.285, s * .085], [.018, .012, .012], 10);
    // crossed seated legs: thigh lies forward, calf descends, polished shoes touch carpet
    for (const s of [-1, 1]) {
      const zz = s * .105;
      link(g, jacketMat, [-.04, .60, zz], [.27, .53, zz * .88], .095, 'Seated trouser thigh');
      link(g, dark, [.27, .53, zz * .88], [.29, .15, zz * .92], .065, 'Seated trouser calf');
      sphere(g, mats.leatherBlack, [.38, .075, zz * .92], [.17, .065, .075], 16, 'Polished shoe');
      sphere(g, gold, [.30, .30, zz * .92], [.071, .018, .071], 12);
    }
    if (kind === 'cello') {
      // instrument upright between knees, curved bouts and carved neck
      const body = sphere(g, darkWood, [.37, .56, -.03], [.16, .33, .11], 24, 'Carved cello body'); body.rotation.z = -.08;
      sphere(g, darkWood, [.37, .56, -.03], [.11, .26, .113], 20);
      // waist pinches and contrasting purfling on both visible cheeks
      for (const s of [-1, 1]) {
        tube(g, gold, [[.40, .80, -.03 + s * .08], [.45, .70, -.03 + s * .10], [.44, .57, -.03 + s * .10], [.46, .38, -.03 + s * .07]], .006, 16);
        sphere(g, dark, [.50, .64, -.03 + s * .04], [.045, .08, .012], 12);
      }
      cylinder(g, darkWood, [.38, .80, -.03], [.40, 1.08, -.03], .035, .025, 12);
      sphere(g, darkWood, [.40, 1.10, -.03], [.045, .09, .038], 14);
      cylinder(g, gold, [.35, .29, -.03], [.35, .025, -.03], .009, .008, 8);
      // bridge and four taut strings
      cylinder(g, braid, [.49, .62, -.125], [.49, .62, .065], .012, .012, 8);
      for (let i = 0; i < 4; i++) tube(g, mats.silverMetal, [[.50 + i * .004, .91, -.075 + i * .038], [.51 + i * .004, .58, -.075 + i * .038], [.49 + i * .004, .32, -.075 + i * .038]], .0025, 16);
      // bow, gripped by right hand
      tube(g, darkWood, [[.43, .46, .23], [.49, .68, .22], [.54, .91, .21]], .012, 14);
      tube(g, mats.whiteShirt, [[.44, .47, .24], [.50, .68, .23], [.55, .90, .22]], .003, 14);
      link(g, skin, [.23, .91, .19], [.40, .70, .20], .045, 'Cellist bow arm');
      sphere(g, skin, [.40, .70, .20], [.05, .045, .045], 12);
      link(g, skin, [-.06, .94, -.17], [.28, .98, -.08], .045, 'Cellist fingerboard arm');
      sphere(g, skin, [.28, .98, -.08], [.05, .05, .045], 12);
      for (let i = 0; i < 4; i++) link(g, skin, [.29, .99, -.11 + i * .018], [.37, 1.0, -.11 + i * .018], .009, 'Cello fingering finger');
    } else {
      // violin resting against shoulder; arched bouts, bridge, strings and scroll
      const v = sphere(g, darkWood, [.27, 1.03, .04], [.18, .24, .075], 24, 'Sculpted violin body'); v.rotation.z = -.36;
      sphere(g, darkWood, [.30, 1.03, .04], [.125, .17, .078], 20);
      for (const s of [-1, 1]) {
        tube(g, gold, [[.30, 1.25, .10 + s * .04], [.38, 1.13, .10 + s * .045], [.35, 1.02, .10 + s * .05], [.39, .84, .10 + s * .04]], .005, 14);
        sphere(g, dark, [.37, 1.06, .11 + s * .012], [.045, .07, .012], 10);
      }
      cylinder(g, darkWood, [.29, 1.20, .04], [.48, 1.43, .04], .027, .018, 12);
      sphere(g, darkWood, [.49, 1.45, .04], [.04, .055, .035], 12);
      cylinder(g, braid, [.39, 1.06, -.035], [.39, 1.06, .115], .009, .009, 8);
      for (let i = 0; i < 4; i++) tube(g, mats.silverMetal, [[.29, 1.24, -.025 + i * .04], [.33, 1.03, -.025 + i * .04], [.40, .83, -.025 + i * .04]], .002, 14);
      // bow crosses the strings at an oblique angle
      tube(g, darkWood, [[.09, .88, .22], [.30, 1.06, .23], [.48, 1.25, .21]], .011, 14);
      tube(g, mats.whiteShirt, [[.08, .87, .235], [.30, 1.05, .245], [.49, 1.24, .225]], .0025, 14);
      link(g, skin, [-.08, .92, .16], [.13, 1.05, .12], .044, 'Violinist bow arm');
      sphere(g, skin, [.13, 1.05, .12], [.045, .045, .045], 12);
      link(g, skin, [.04, .91, -.17], [.43, 1.34, .01], .043, 'Violinist neck arm');
      sphere(g, skin, [.43, 1.34, .01], [.05, .045, .045], 12);
      for (let i = 0; i < 4; i++) link(g, skin, [.44, 1.34, -.01 + i * .014], [.49, 1.38, -.01 + i * .014], .008, 'Violin fingering finger');
    }
    return g;
  }
  seatedMusician(-2.93, -2.20, Math.PI / 2, 'violin', 1);
  seatedMusician(-2.39, -2.36, Math.PI / 2, 'violin', 2);
  seatedMusician(-1.88, -2.13, Math.PI / 2, 'cello', 3);

  // Angled folding music stand with three-legged cast base, adjustable stem and open score.
  const stand = new THREE.Group(); stand.name = 'Angled white open sheet-music stand';
  stand.position.set(-2.15, 0, -1.75); stand.rotation.y = Math.PI / 2; root.add(stand);
  cylinder(stand, darkWood, [0, .06, 0], [0, .88, 0], .026, .021, 12, 'Stand stem');
  torus(stand, gold, [0, .73, 0], .035, .008, [0, 0, 0]);
  cylinder(stand, gold, [0, .83, -.10], [0, .83, .10], .024, .024, 12);
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3;
    tube(stand, darkWood, [[0, .10, 0], [Math.cos(a) * .20, .045, Math.sin(a) * .20], [Math.cos(a) * .25, .035, Math.sin(a) * .25]], .019, 12);
    sphere(stand, gold, [Math.cos(a) * .25, .035, Math.sin(a) * .25], [.03, .02, .03], 10);
  }
  const board = mesh(new THREE.BoxGeometry(.58, .39, .045), ivory, stand, 'White score board');
  board.position.set(0, 1.00, 0); board.rotation.x = -.20;
  // two open pages, subtly separated by a central fold, both facing the audience
  for (const s of [-1, 1]) {
    const page = mesh(new THREE.PlaneGeometry(.275, .34), ivory, stand, `Open score page ${s}`);
    page.position.set(s * .14, 1.005, .029); page.rotation.x = -.20;
    page.material = ivory; page.material.side = THREE.DoubleSide;
    for (let row = 0; row < 3; row++) {
      for (let l = 0; l < 5; l++) {
        const line = mesh(new THREE.BoxGeometry(.225, .0018, .001), darkWood, stand);
        line.position.set(s * .14, .91 + row * .075 + l * .006, .054);
      }
      for (let n = 0; n < 3; n++) {
        const note = sphere(stand, darkWood, [s * .14 - .07 + n * .07, .93 + row * .075 + (n % 2) * .018, .056], [.009, .006, .002], 8);
        note.rotation.z = -.25;
        cylinder(stand, darkWood, [note.position.x + .007, note.position.y, .057], [note.position.x + .007, note.position.y + .025, .057], .002, .002, 6);
      }
    }
  }
  cylinder(stand, gold, [-.27, .80, .05], [.27, .80, .05], .014, .014, 10);

  function guest(x, z, outfit, name, scale = 1) {
    const g = new THREE.Group(); g.name = name; g.position.set(x, 0, z); g.scale.setScalar(scale); root.add(g);
    // Long formal garment, shaped shoulders, flared hem and visible draped folds.
    const robe = mesh(new THREE.CylinderGeometry(.20, .34, 1.13, 24, 5, false), outfit, g, 'Floor-length formal robe');
    robe.position.y = .565; robe.scale.z = .78;
    sphere(g, outfit, [0, 1.11, 0], [.22, .21, .17], 20, 'Robe shoulders');
    // tailored vertical folds catch warm room light and show full 3D silhouette
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI * 2 / 12;
      tube(g, outfit, [[Math.cos(a) * .19, 1.04, Math.sin(a) * .145],
        [Math.cos(a) * .22, .72, Math.sin(a) * .17],
        [Math.cos(a) * .32, .08, Math.sin(a) * .25]], .012, 12);
    }
    cylinder(g, skin, [0, 1.15, 0], [0, 1.32, 0], .065, .06, 14);
    sphere(g, skin, [0, 1.43, 0], [.12, .15, .115], 20, 'Dignified guest face');
    sphere(g, mats.hairB, [-.015, 1.52, -.005], [.12, .075, .12], 18, 'Guest coiffure');
    sphere(g, skin, [.115, 1.42, 0], [.034, .027, .035], 10);
    for (const s of [-1, 1]) sphere(g, dark, [.09, 1.46, s * .073], [.014, .01, .01], 8);
    for (const s of [-1, 1]) {
      link(g, outfit, [s * .18, 1.06, 0], [s * .27, .69, .03], .052, 'Guest sleeve');
      sphere(g, skin, [s * .27, .67, .03], [.04, .06, .04], 12, 'Guest hand');
    }
    if (outfit === wine) {
      // dense hand-set sequins and a beaded sash give the gown a wine shimmer
      for (let y = .17; y < 1.0; y += .105) for (let i = 0; i < 14; i++) {
        const a = i * Math.PI * 2 / 14 + (Math.floor(y * 10) % 2) * .12;
        const radius = .22 + (1 - y) * .09;
        sphere(g, i % 3 ? gold : mats.goldBraid, [Math.cos(a) * radius, y, Math.sin(a) * radius * .78], [.012, .014, .009], 8, 'Gold gown sequin');
      }
      tube(g, gold, [[-.12, 1.11, .10], [0, .86, .17], [.12, .64, .18]], .018, 14);
      sphere(g, gold, [0, 1.08, .16], [.035, .045, .016], 12, 'Gown brooch');
    } else {
      // dark ceremonial robe with a broad, restrained gold-edged stole
      tube(g, gold, [[-.08, 1.22, .13], [-.12, .90, .18], [-.10, .15, .25]], .017, 20);
      tube(g, gold, [[.08, 1.22, .13], [.12, .90, .18], [.10, .15, .25]], .017, 20);
      for (let y = .25; y < 1.08; y += .13) sphere(g, gold, [0, y, .19], [.012, .018, .009], 8, 'Robe clasp');
    }
    // feet extend just beneath hem and sit on carpet
    for (const s of [-1, 1]) sphere(g, mats.leatherBlack, [s * .09, .055, .08], [.13, .05, .20], 14, 'Guest formal shoe');
    return g;
  }
  guest(1.94, -2.42, wine, 'Wine-sequinned evening gown guest', .98);
  guest(2.48, -2.30, dark, 'Dark formal robes guest', .96);

  // Rear ceremonial attendant in a high-collared dark uniform, standing at ease.
  const attendant = new THREE.Group(); attendant.name = 'Rear uniformed ceremonial attendant';
  attendant.position.set(-.35, 0, -2.35); root.add(attendant);
  const uniform = mats.navyTunic;
  const coat = mesh(new THREE.CylinderGeometry(.19, .24, .91, 24, 5), uniform, attendant, 'Attendant long uniform coat');
  coat.position.set(0, .73, 0);
  sphere(attendant, uniform, [0, 1.19, 0], [.22, .18, .17], 20, 'Uniform shoulders');
  sphere(attendant, dark, [0, .20, 0], [.19, .20, .16], 18, 'Uniform trousers');
  for (const s of [-1, 1]) {
    link(attendant, dark, [s * .09, .20, 0], [s * .10, .06, .015], .06, 'Attendant trouser leg');
    sphere(attendant, mats.leatherBlack, [s * .10, .035, .07], [.13, .04, .20], 14, 'Attendant shoe');
    link(attendant, uniform, [s * .18, 1.08, 0], [s * .22, .68, .02], .065, 'Attendant sleeve');
    sphere(attendant, skin, [s * .22, .62, .02], [.04, .07, .04], 12, 'Attendant hand');
    tube(attendant, gold, [[s * .17, 1.12, 0], [s * .20, 1.04, .025], [s * .17, .95, .04]], .013, 12);
    for (let y = .62; y < 1.0; y += .09) sphere(attendant, gold, [s * .195, y, .055], [.012, .012, .012], 8);
  }
  cylinder(attendant, gold, [-.12, 1.20, 0], [.12, 1.20, 0], .013, .013, 10);
  cylinder(attendant, mats.whiteShirt, [0, 1.17, 0], [0, 1.31, 0], .06, .055, 14);
  sphere(attendant, skin, [0, 1.44, 0], [.12, .15, .115], 20, 'Attendant face');
  sphere(attendant, hair, [0, 1.54, -.005], [.12, .065, .12], 18, 'Attendant neat hair');
  sphere(attendant, skin, [.115, 1.43, 0], [.03, .025, .03], 10);
  // peaked cap with gold piping and badge
  cylinder(attendant, dark, [0, 1.57, 0], [0, 1.64, 0], .105, .09, 20);
  const brim = mesh(new THREE.BoxGeometry(.25, .025, .16), dark, attendant, 'Attendant cap visor');
  brim.position.set(.075, 1.59, 0);
  torus(attendant, gold, [0, 1.64, 0], .087, .009, [0, 0, 0]);
  sphere(attendant, gold, [.097, 1.61, 0], [.018, .026, .022], 10, 'Cap badge');

  return root;
}
