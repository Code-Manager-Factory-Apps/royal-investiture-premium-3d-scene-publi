import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const CAMERA_PRESETS = {
  photo: {
    label: 'Photo Angle',
    pos: [0, 1.18, 3.65],
    target: [0, 1.00, 0],
    fov: 40,
    minHalfWidth: 0.96,
    maxFov: 56
  },
  threeQuarter: {
    label: '3/4 View',
    pos: [2.25, 1.32, 3.10],
    target: [0, 0.96, 0],
    fov: 40,
    minHalfWidth: 0.96,
    maxFov: 56
  },
  side: {
    label: 'Side View',
    pos: [-2.95, 1.30, 2.05],
    target: [0.02, 0.98, 0],
    fov: 40,
    minHalfWidth: 0.96,
    maxFov: 56
  },
  rear: {
    label: 'Rear View',
    pos: [0, 1.18, -3.22],
    target: [0, 0.96, 0],
    fov: 44,
    minHalfWidth: 0.98,
    maxFov: 58
  },
  closeup: {
    label: 'Close-Up',
    pos: [0.01, 1.54, 1.32],
    target: [0.01, 1.54, 0.02],
    fov: 34,
    minHalfWidth: 0.58,
    maxFov: 50
  },
  topDown: {
    label: 'Top-Down',
    pos: [0, 4.15, 0.85],
    target: [0, 0.65, -0.15],
    fov: 44,
    minHalfWidth: 1.25,
    maxFov: 60
  }
};

const CAMERA_BOUNDS = {
  minX: -4.1,
  maxX: 4.1,
  minY: 0.22,
  maxY: 4.45,
  minZ: -3.3,
  maxZ: 4.1
};

const TARGET_BOUNDS = {
  minX: -3.4,
  maxX: 3.4,
  minY: 0.10,
  maxY: 3.80,
  minZ: -2.8,
  maxZ: 3.4
};

const VALID_SHADINGS = new Set(['colour', 'clay', 'wireframe']);
const PRESET_TRANSITION_MS = 750;

function clampVector3(vec, bounds) {
  vec.x = THREE.MathUtils.clamp(vec.x, bounds.minX, bounds.maxX);
  vec.y = THREE.MathUtils.clamp(vec.y, bounds.minY, bounds.maxY);
  vec.z = THREE.MathUtils.clamp(vec.z, bounds.minZ, bounds.maxZ);
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function resolvePresetForAspect(preset, aspect) {
  const safeAspect = Math.max(0.3, aspect || 1);
  const pos = new THREE.Vector3(...preset.pos);
  const target = new THREE.Vector3(...preset.target);
  let fov = preset.fov;

  if (preset.minHalfWidth) {
    const offset = pos.clone().sub(target);
    const baseDist = offset.length();
    const dir = baseDist > 1e-5 ? offset.clone().divideScalar(baseDist) : new THREE.Vector3(0, 0, 1);

    const halfWidthAtBase = baseDist * Math.tan(THREE.MathUtils.degToRad(fov * 0.5)) * safeAspect;
    if (halfWidthAtBase < preset.minHalfWidth) {
      const maxFov = preset.maxFov || Math.min(60, fov + 18);
      const neededFovBase = THREE.MathUtils.radToDeg(
        2 * Math.atan(preset.minHalfWidth / (baseDist * safeAspect))
      );

      if (neededFovBase <= maxFov) {
        fov = neededFovBase;
      } else {
        fov = maxFov;
        const tanHalfMax = Math.tan(THREE.MathUtils.degToRad(fov * 0.5));
        const desiredDist = preset.minHalfWidth / (tanHalfMax * safeAspect);
        const candidate = target.clone().addScaledVector(dir, desiredDist);
        clampVector3(candidate, CAMERA_BOUNDS);
        const actualDist = candidate.distanceTo(target);
        const actualHalfW = actualDist * tanHalfMax * safeAspect;
        if (actualHalfW < preset.minHalfWidth && actualDist > 0.2) {
          const fallbackFov = THREE.MathUtils.radToDeg(
            2 * Math.atan(preset.minHalfWidth / (actualDist * safeAspect))
          );
          fov = Math.min(64, fallbackFov);
        }
        pos.copy(candidate);
      }
    }
  }

  clampVector3(pos, CAMERA_BOUNDS);
  clampVector3(target, TARGET_BOUNDS);
  return { pos, target, fov };
}

function createPalaceLighting(scene) {
  const lightRig = new THREE.Group();
  lightRig.name = 'PalaceLightRig';

  // Warm palace ceiling bounce & terracotta/parquet floor bounce
  const hemiLight = new THREE.HemisphereLight(0xfff1da, 0x5c3c28, 0.58);
  hemiLight.position.set(0, 4.6, 0);
  lightRig.add(hemiLight);

  // Soft warm-white key light from upper front-left (casts soft shadows)
  const keyLight = new THREE.DirectionalLight(0xfff4e2, 1.65);
  keyLight.position.set(-1.65, 3.65, 2.85);
  keyLight.target.position.set(0, 1.15, 0);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.left = -3.2;
  keyLight.shadow.camera.right = 3.2;
  keyLight.shadow.camera.top = 3.2;
  keyLight.shadow.camera.bottom = -2.2;
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 10.5;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.015;
  keyLight.shadow.radius = 2.5;
  lightRig.add(keyLight);
  lightRig.add(keyLight.target);

  // Soft cool-neutral fill from front-right to reveal blue suit weave & lapel
  const fillLight = new THREE.DirectionalLight(0xdce8ff, 0.62);
  fillLight.position.set(2.65, 2.40, 2.25);
  fillLight.target.position.set(0, 1.15, 0);
  lightRig.add(fillLight);
  lightRig.add(fillLight.target);

  // Left-rear chandelier warm golden glow (-2.25, 2.25..4.8, -2.10)
  const leftChandelierLight = new THREE.PointLight(0xffc978, 4.2, 9.5, 1.6);
  leftChandelierLight.position.set(-2.25, 2.95, -2.10);
  lightRig.add(leftChandelierLight);

  // Right-front chandelier warm glow (2.1, 3.3..4.8, 1.5)
  const rightChandelierLight = new THREE.PointLight(0xffd28e, 3.2, 9.0, 1.6);
  rightChandelierLight.position.set(2.10, 3.45, 1.50);
  lightRig.add(rightChandelierLight);

  // Warm palace rim light from rear-high to separate heads & shoulders from backdrop
  const rimLight = new THREE.DirectionalLight(0xffe0ad, 0.95);
  rimLight.position.set(0.15, 3.15, -2.45);
  rimLight.target.position.set(0, 1.25, 0);
  lightRig.add(rimLight);
  lightRig.add(rimLight.target);

  // Subtle hero accent on the investiture hand, insignia & both faces
  const heroAccent = new THREE.PointLight(0xfff0d6, 0.85, 3.4, 2.0);
  heroAccent.position.set(0.10, 1.72, 1.10);
  lightRig.add(heroAccent);

  scene.add(lightRig);
  return lightRig;
}

/**
 * Create the interactive 3D palace viewer.
 * @param {Object} options
 * @param {HTMLCanvasElement} options.canvas
 * @param {THREE.Object3D} options.sceneRoot
 * @param {Function} [options.onStateChange]
 */
export function createViewer({ canvas, sceneRoot, onStateChange } = {}) {
  if (!canvas) {
    throw new Error('createViewer requires a valid canvas element.');
  }

  const rootGroup = sceneRoot || new THREE.Group();

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x161210);

  // PMREM RoomEnvironment for realistic metallic gold braid, glasses & insignia reflections
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileEquirectangularShader();
  const envRenderTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRenderTarget.texture;
  if ('environmentIntensity' in scene) {
    scene.environmentIntensity = 0.55;
  }

  createPalaceLighting(scene);
  scene.add(rootGroup);

  // Configure shadow participation & cache original materials for non-destructive shading switches
  const originalMaterials = new Map();
  rootGroup.traverse((obj) => {
    if (obj.isMesh) {
      obj.receiveShadow = true;
      if (!obj.userData?.noCastShadow) {
        obj.castShadow = true;
      }
      originalMaterials.set(obj, obj.material);
    }
  });

  const clayFrontMat = new THREE.MeshStandardMaterial({
    color: 0xd8cfc4,
    roughness: 0.72,
    metalness: 0.04,
    side: THREE.FrontSide
  });
  const clayDoubleMat = new THREE.MeshStandardMaterial({
    color: 0xd8cfc4,
    roughness: 0.72,
    metalness: 0.04,
    side: THREE.DoubleSide
  });
  const wireframeMat = new THREE.MeshBasicMaterial({
    color: 0xd8be8a,
    wireframe: true
  });

  const initialPreset = CAMERA_PRESETS.photo;
  const camera = new THREE.PerspectiveCamera(initialPreset.fov, 1, 0.08, 40);
  camera.position.set(...initialPreset.pos);

  const controls = new OrbitControls(camera, canvas);
  controls.target.set(...initialPreset.target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.enablePan = true;
  controls.panSpeed = 0.75;
  controls.rotateSpeed = 0.8;
  controls.zoomSpeed = 0.9;
  controls.minDistance = 0.45;
  controls.maxDistance = 6.8;
  controls.minPolarAngle = 0.08;
  // Allow looking upward below the target while CAMERA_BOUNDS.minY preserves floor clearance
  controls.maxPolarAngle = Math.PI * 0.72;
  controls.autoRotate = false;
  controls.autoRotateSpeed = 0.65;
  controls.update();

  let activePreset = 'photo';
  let activeShading = 'colour';
  let transition = null;
  let userHasOrbited = false;
  let isExporting = false;
  let disposed = false;
  let rafId = 0;

  function notifyState() {
    if (typeof onStateChange === 'function') {
      onStateChange(getState());
    }
  }

  // Cancel smooth preset easing if the visitor grabs the controls
  const handleControlStart = () => {
    userHasOrbited = true;
    if (transition) {
      transition = null;
      notifyState();
    }
  };
  controls.addEventListener('start', handleControlStart);

  function applyShadingToMesh(mesh, mode) {
    if (!originalMaterials.has(mesh)) {
      originalMaterials.set(mesh, mesh.material);
    }
    const orig = originalMaterials.get(mesh);

    if (mode === 'colour') {
      mesh.material = orig;
      return;
    }

    if (mode === 'wireframe') {
      if (Array.isArray(orig)) {
        mesh.material = orig.map(() => wireframeMat);
      } else {
        mesh.material = wireframeMat;
      }
      return;
    }

    if (mode === 'clay') {
      const pickClay = (mat) => (mat && mat.side === THREE.DoubleSide ? clayDoubleMat : clayFrontMat);
      if (Array.isArray(orig)) {
        mesh.material = orig.map(pickClay);
      } else {
        mesh.material = pickClay(orig);
      }
    }
  }

  function applyShadingMode(mode) {
    rootGroup.traverse((obj) => {
      if (obj.isMesh) {
        applyShadingToMesh(obj, mode);
      }
    });
  }

  function setPreset(id) {
    const preset = CAMERA_PRESETS[id];
    if (!preset) {
      return;
    }
    activePreset = id;
    userHasOrbited = false;
    const resolved = resolvePresetForAspect(preset, camera.aspect);
    transition = {
      startTime: performance.now(),
      duration: PRESET_TRANSITION_MS,
      startPos: camera.position.clone(),
      endPos: resolved.pos,
      startTarget: controls.target.clone(),
      endTarget: resolved.target,
      startFov: camera.fov,
      endFov: resolved.fov
    };
    notifyState();
  }

  function setShading(mode) {
    if (!VALID_SHADINGS.has(mode)) {
      return;
    }
    const changed = mode !== activeShading;
    activeShading = mode;
    applyShadingMode(mode);
    if (changed) {
      notifyState();
    }
  }

  function setAutoRotate(enabled) {
    const next = Boolean(enabled);
    if (controls.autoRotate === next) {
      return;
    }
    controls.autoRotate = next;
    notifyState();
  }

  function resetView() {
    setPreset('photo');
  }

  function orbitBy(deltaAzimuth = 0, deltaPolar = 0) {
    transition = null;
    userHasOrbited = true;
    const offset = camera.position.clone().sub(controls.target);
    const spherical = new THREE.Spherical().setFromVector3(offset);
    spherical.theta += deltaAzimuth;
    spherical.phi = THREE.MathUtils.clamp(
      spherical.phi + deltaPolar,
      controls.minPolarAngle,
      controls.maxPolarAngle
    );
    offset.setFromSpherical(spherical);
    camera.position.copy(controls.target).add(offset);
    clampVector3(camera.position, CAMERA_BOUNDS);
    controls.update();
  }

  function zoomBy(scaleFactor = 1) {
    if (!(scaleFactor > 0)) return;
    transition = null;
    userHasOrbited = true;
    const offset = camera.position.clone().sub(controls.target);
    const nextDist = THREE.MathUtils.clamp(
      offset.length() * scaleFactor,
      controls.minDistance,
      controls.maxDistance
    );
    offset.setLength(nextDist);
    camera.position.copy(controls.target).add(offset);
    clampVector3(camera.position, CAMERA_BOUNDS);
    controls.update();
  }

  function syncOriginalMaterialsForExport(srcObj, dstObj) {
    if (srcObj.isMesh && dstObj.isMesh) {
      const orig = originalMaterials.get(srcObj);
      if (orig) {
        dstObj.material = orig;
      }
    }
    const count = Math.min(srcObj.children.length, dstObj.children.length);
    for (let i = 0; i < count; i++) {
      syncOriginalMaterialsForExport(srcObj.children[i], dstObj.children[i]);
    }
  }

  function exportGLB(filename = 'royal-investiture-scene.glb') {
    if (isExporting) {
      return Promise.reject(new Error('An export is already in progress.'));
    }
    isExporting = true;

    // Export from a lightweight scene clone with original PBR materials restored so the
    // live viewport shading never flickers or desynchronizes if shading changes mid-export.
    const exportRoot = rootGroup.clone(true);
    syncOriginalMaterialsForExport(rootGroup, exportRoot);

    const exporter = new GLTFExporter();
    return new Promise((resolve, reject) => {
      exporter.parse(
        exportRoot,
        (result) => {
          isExporting = false;
          if (!(result instanceof ArrayBuffer)) {
            reject(new Error('Expected binary GLB ArrayBuffer from GLTFExporter.'));
            return;
          }
          const blob = new Blob([result], { type: 'model/gltf-binary' });
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.style.display = 'none';
          link.href = url;
          link.download = filename;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          setTimeout(() => URL.revokeObjectURL(url), 1500);
          resolve({ filename, sizeBytes: result.byteLength, blob });
        },
        (err) => {
          isExporting = false;
          reject(err);
        },
        {
          binary: true,
          onlyVisible: true
        }
      );
    });
  }

  function getState() {
    return {
      preset: activePreset,
      shading: activeShading,
      autoRotate: controls.autoRotate,
      isTransitioning: Boolean(transition),
      cameraPosition: camera.position.toArray(),
      cameraTarget: controls.target.toArray(),
      fov: camera.fov
    };
  }

  function getSceneStats() {
    let meshCount = 0;
    let groupCount = 0;
    let triangleCount = 0;
    let vertexCount = 0;
    const materials = new Set();
    const textures = new Set();

    const collectMaterial = (mat) => {
      if (!mat) return;
      materials.add(mat);
      for (const value of Object.values(mat)) {
        if (value && value.isTexture) {
          textures.add(value);
        }
      }
    };

    rootGroup.traverse((obj) => {
      if (obj.isGroup) {
        groupCount += 1;
      }
      if (obj.isMesh) {
        meshCount += 1;
        const geom = obj.geometry;
        if (geom) {
          const posAttr = geom.getAttribute('position');
          if (posAttr) {
            vertexCount += posAttr.count;
          }
          if (geom.index) {
            triangleCount += Math.floor(geom.index.count / 3);
          } else if (posAttr) {
            triangleCount += Math.floor(posAttr.count / 3);
          }
        }
        if (Array.isArray(obj.material)) {
          obj.material.forEach(collectMaterial);
        } else {
          collectMaterial(obj.material);
        }
      }
    });

    const box = new THREE.Box3().setFromObject(rootGroup);
    return {
      meshCount,
      groupCount,
      triangleCount,
      vertexCount,
      materialCount: materials.size,
      textureCount: textures.size,
      bounds: {
        min: box.isEmpty() ? [0, 0, 0] : box.min.toArray(),
        max: box.isEmpty() ? [0, 0, 0] : box.max.toArray()
      }
    };
  }

  function resize() {
    if (disposed) return;
    const host = canvas.parentElement || canvas;
    const width = Math.max(1, host.clientWidth || canvas.clientWidth || window.innerWidth);
    const height = Math.max(1, host.clientHeight || canvas.clientHeight || window.innerHeight);

    camera.aspect = width / height;
    if (!userHasOrbited && CAMERA_PRESETS[activePreset]) {
      const resolved = resolvePresetForAspect(CAMERA_PRESETS[activePreset], camera.aspect);
      if (transition) {
        transition.endPos.copy(resolved.pos);
        transition.endTarget.copy(resolved.target);
        transition.endFov = resolved.fov;
      } else {
        camera.position.copy(resolved.pos);
        controls.target.copy(resolved.target);
        camera.fov = resolved.fov;
        controls.update();
      }
    }
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
  }

  let resizeObserver = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => resize());
    resizeObserver.observe(canvas.parentElement || canvas);
  }
  window.addEventListener('resize', resize);
  resize();

  function animate(now) {
    if (disposed) return;
    rafId = requestAnimationFrame(animate);

    if (transition) {
      const rawT = Math.min(1, (now - transition.startTime) / transition.duration);
      const eased = easeInOutCubic(rawT);

      camera.position.lerpVectors(transition.startPos, transition.endPos, eased);
      controls.target.lerpVectors(transition.startTarget, transition.endTarget, eased);
      camera.fov = THREE.MathUtils.lerp(transition.startFov, transition.endFov, eased);
      camera.updateProjectionMatrix();

      if (rawT >= 1) {
        transition = null;
        notifyState();
      }
    }

    controls.update();
    clampVector3(controls.target, TARGET_BOUNDS);
    clampVector3(camera.position, CAMERA_BOUNDS);
    renderer.render(scene, camera);
  }

  rafId = requestAnimationFrame(animate);

  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(rafId);

    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
    window.removeEventListener('resize', resize);
    controls.removeEventListener('start', handleControlStart);
    controls.dispose();

    clayFrontMat.dispose();
    clayDoubleMat.dispose();
    wireframeMat.dispose();
    envRenderTarget.dispose();
    pmremGenerator.dispose();
    renderer.dispose();

    if (window.__ROYAL_VIEWER__ === api) {
      delete window.__ROYAL_VIEWER__;
    }
  }

  const api = {
    setPreset,
    setShading,
    setAutoRotate,
    resetView,
    orbitBy,
    zoomBy,
    exportGLB,
    getState,
    getSceneStats,
    dispose
  };

  window.__ROYAL_VIEWER__ = api;
  notifyState();

  return api;
}
