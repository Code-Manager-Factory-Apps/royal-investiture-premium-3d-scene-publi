import * as THREE from 'three';
import { createMaterials } from './scene/materials.js';
import { createViewer } from './scene/viewer.js';
import { buildFigureA } from './scene/figureA.js';
import { buildFigureB } from './scene/figureB.js';
import { buildPortraitsAndHands } from './scene/portraitsAndHands.js';
import { buildPalaceRoom } from './scene/room.js';
import { buildAtmosphere } from './scene/atmosphere.js';

const PRESET_KEYS = ['photo', 'threeQuarter', 'side', 'rear', 'closeup', 'topDown'];

function init() {
  const canvas = document.getElementById('viewport-canvas');
  const loadingOverlay = document.getElementById('loading-overlay');
  const loadingMessage = document.getElementById('loading-message');

  const presetButtons = Array.from(document.querySelectorAll('#preset-bar [data-preset]'));
  const shadingButtons = Array.from(document.querySelectorAll('#shading-bar [data-shading]'));
  const autoRotateBtn = document.getElementById('btn-autorotate');
  const resetBtn = document.getElementById('btn-reset');
  const downloadBtn = document.getElementById('btn-download');
  const downloadLabel = document.getElementById('download-label');
  const toggleCardsBtn = document.getElementById('btn-toggle-cards');
  const infoCards = document.getElementById('info-cards');

  let viewer = null;

  function syncUI(state) {
    if (!state) return;
    if (state.preset) {
      for (const btn of presetButtons) {
        btn.classList.toggle('is-active', btn.dataset.preset === state.preset);
      }
    }
    if (state.shading) {
      for (const btn of shadingButtons) {
        btn.classList.toggle('is-active', btn.dataset.shading === state.shading);
      }
    }
    if (typeof state.autoRotate === 'boolean' && autoRotateBtn) {
      autoRotateBtn.setAttribute('aria-pressed', String(state.autoRotate));
    }
  }

  try {
    const sceneRoot = new THREE.Group();
    sceneRoot.name = 'RoyalInvestitureScene';

    const mats = createMaterials();
    sceneRoot.add(buildPalaceRoom(mats));
    sceneRoot.add(buildAtmosphere(mats));
    sceneRoot.add(buildFigureA(mats));
    sceneRoot.add(buildFigureB(mats));
    sceneRoot.add(buildPortraitsAndHands(mats));

    viewer = createViewer({
      canvas,
      sceneRoot,
      onStateChange: syncUI
    });

    if (typeof viewer.getState === 'function') {
      syncUI(viewer.getState());
    }

    if (loadingOverlay) {
      loadingOverlay.classList.add('is-hidden');
    }
  } catch (err) {
    console.error('Failed to initialize 3D scene:', err);
    if (loadingMessage) {
      loadingMessage.textContent = 'Unable to initialize 3D viewer. Check console for details.';
    }
    return;
  }

  for (const btn of presetButtons) {
    btn.addEventListener('click', () => {
      viewer.setPreset(btn.dataset.preset);
    });
  }

  for (const btn of shadingButtons) {
    btn.addEventListener('click', () => {
      viewer.setShading(btn.dataset.shading);
    });
  }

  if (autoRotateBtn) {
    autoRotateBtn.addEventListener('click', () => {
      const current = viewer.getState ? Boolean(viewer.getState().autoRotate) : autoRotateBtn.getAttribute('aria-pressed') === 'true';
      viewer.setAutoRotate(!current);
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      viewer.resetView();
    });
  }

  if (toggleCardsBtn && infoCards) {
    toggleCardsBtn.addEventListener('click', () => {
      const isOpen = infoCards.classList.toggle('is-open');
      toggleCardsBtn.setAttribute('aria-expanded', String(isOpen));
    });
  }

  if (downloadBtn) {
    downloadBtn.addEventListener('click', async () => {
      downloadBtn.disabled = true;
      if (downloadLabel) downloadLabel.textContent = 'Exporting…';
      try {
        await viewer.exportGLB('royal-investiture-scene.glb');
      } catch (err) {
        console.error('GLB export failed:', err);
      } finally {
        downloadBtn.disabled = false;
        if (downloadLabel) downloadLabel.textContent = 'Download .GLB';
      }
    });
  }

  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const tag = event.target && event.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    const key = event.key.toLowerCase();
    if (key >= '1' && key <= '6') {
      const idx = Number(key) - 1;
      if (PRESET_KEYS[idx]) viewer.setPreset(PRESET_KEYS[idx]);
      return;
    }

    if (key === 'c') viewer.setShading('colour');
    else if (key === 'l') viewer.setShading('clay');
    else if (key === 'w') viewer.setShading('wireframe');
    else if (key === 'r') {
      const current = viewer.getState ? Boolean(viewer.getState().autoRotate) : false;
      viewer.setAutoRotate(!current);
    } else if (key === '0') {
      viewer.resetView();
    }
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
