import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

export function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export interface StudioLightingRig {
  isSoftwareGl: boolean;
  maxAnisotropy: number;
  dispose: () => void;
}

export function applyStudioLighting(
  scene: THREE.Scene,
  renderer: unknown
): StudioLightingRig {
  const isSoftwareGl = detectSoftwareGl();
  let envRT: THREE.WebGLRenderTarget | null = null;
  let maxAnisotropy = 4;

  const glRenderer = renderer as THREE.WebGLRenderer | undefined;
  if (glRenderer && typeof glRenderer.compile === 'function' && 'capabilities' in glRenderer) {
    glRenderer.outputColorSpace = THREE.SRGBColorSpace;
    glRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    glRenderer.toneMappingExposure = 1.08;
    if (glRenderer.shadowMap) {
      glRenderer.shadowMap.enabled = !isSoftwareGl;
      glRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    maxAnisotropy = Math.min(glRenderer.capabilities.getMaxAnisotropy?.() ?? 4, 8);

    const pmrem = new THREE.PMREMGenerator(glRenderer);
    envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();
  }

  // 3-point warm/cool studio rig (never flat ambient alone)
  const hemi = new THREE.HemisphereLight(0xcbe4ff, 0x1e293b, 1.35);
  hemi.position.set(0, 4, 0);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.2);
  keyLight.position.set(1.8, 3.2, 1.4);
  if (!isSoftwareGl) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.3;
    keyLight.shadow.camera.far = 8;
    const d = 2.4;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
  }
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.95);
  rimLight.position.set(-1.6, 2.0, -2.4);
  scene.add(rimLight);

  return {
    isSoftwareGl,
    maxAnisotropy,
    dispose: () => {
      envRT?.dispose();
      hemi.removeFromParent();
      keyLight.removeFromParent();
      rimLight.removeFromParent();
    },
  };
}
