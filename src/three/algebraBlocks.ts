import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {
  createPedestalGridTexture,
  getContactShadowTexture,
  getFaceBadgeTexture,
  getSharedRoughnessTexture,
} from './proceduralTextures.ts';
import type {TermKey} from '../math/polynomials.ts';

export interface AlgebraBlockDimensions {
  width: number;
  height: number;
  depth: number;
}

export const TERM_DIMENSIONS: Record<TermKey, AlgebraBlockDimensions> = {
  x3: {width: 0.135, height: 0.135, depth: 0.135},
  x2: {width: 0.115, height: 0.044, depth: 0.115},
  x1: {width: 0.044, height: 0.044, depth: 0.115},
  c0: {width: 0.044, height: 0.044, depth: 0.044},
};

export const TERM_COLORS: Record<TermKey, {pos: number; neg: number}> = {
  x3: {pos: 0x6366f1, neg: 0xe11d48},
  x2: {pos: 0x2563eb, neg: 0xf43f5e},
  x1: {pos: 0x10b981, neg: 0xfb7185},
  c0: {pos: 0xf59e0b, neg: 0xf472b6},
};

export interface PrismCreateOptions {
  width: number;
  height: number;
  depth: number;
  colorHex: number;
  label: string;
  sign: 1 | -1;
  studCols?: number;
  studRows?: number;
  transparent?: boolean;
  opacity?: number;
  maxAnisotropy?: number;
  withShadow?: boolean;
}

/**
 * Builds a linear Lego-style algebra brick with sharp corners:
 * 1) Sharp BoxGeometry body resting cleanly from y = 0 to y = height
 * 2) Merged grid of cylindrical Lego studs on top (+Y) to show interlocking fit
 * 3) Crisp linear EdgesGeometry seams (no rounded corners or elaborate collars)
 * 4) Sharp rectangular front-face (+Z) algebraic label badge
 * 5) Ephemeral translucent reddish/pinkish styling for negative blocks (sign < 0)
 * 6) Optional grounded contact shadow
 */
export function createAlgebraPrismGroup(opts: PrismCreateOptions): THREE.Group {
  const {
    width,
    height,
    depth,
    colorHex,
    label,
    sign,
    studCols,
    studRows,
    transparent = false,
    opacity = 1,
    maxAnisotropy = 4,
    withShadow = true,
  } = opts;

  const group = new THREE.Group();
  const isNegative = sign < 0;
  const isTranslucent = transparent || isNegative;
  const brickOpacity = isNegative ? Math.min(opacity, 0.56) : opacity;

  // 1. Linear sharp-edged brick body (pivot at bottom-center: y = 0..height)
  const bodyGeo = new THREE.BoxGeometry(width, height, depth);
  bodyGeo.translate(0, height / 2, 0);

  const roughnessMap = getSharedRoughnessTexture();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: isNegative ? 0.24 : 0.34,
    roughnessMap,
    metalness: 0.05,
    clearcoat: isNegative ? 0.45 : 0.35,
    clearcoatRoughness: 0.22,
    transparent: isTranslucent,
    opacity: brickOpacity,
    depthWrite: !isTranslucent,
  });

  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.castShadow = !isTranslucent;
  bodyMesh.receiveShadow = true;
  bodyMesh.renderOrder = isTranslucent ? 2 : 0;
  group.add(bodyMesh);

  // 2. Proportional Lego-style cylindrical stud array on top (+Y)
  const cols =
    studCols !== undefined
      ? Math.max(1, Math.round(studCols))
      : Math.max(1, Math.min(6, Math.round(width / 0.038)));
  const rows =
    studRows !== undefined
      ? Math.max(1, Math.round(studRows))
      : Math.max(1, Math.min(6, Math.round(depth / 0.038)));
  const cellW = width / cols;
  const cellD = depth / rows;
  const studRadius = Math.max(0.005, Math.min(cellW, cellD) * 0.29);
  const studHeight = Math.min(0.007, height * 0.18);

  const studGeos: THREE.BufferGeometry[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const sg = new THREE.CylinderGeometry(studRadius, studRadius, studHeight, 18);
      const sx = -width / 2 + cellW * (c + 0.5);
      const sz = -depth / 2 + cellD * (r + 0.5);
      sg.translate(sx, height + studHeight / 2, sz);
      studGeos.push(sg);
    }
  }
  const mergedStudsGeo = mergeGeometries(studGeos, false);
  for (const sg of studGeos) sg.dispose();

  if (mergedStudsGeo) {
    const studsMesh = new THREE.Mesh(mergedStudsGeo, bodyMat);
    studsMesh.castShadow = !isTranslucent;
    studsMesh.receiveShadow = true;
    studsMesh.renderOrder = isTranslucent ? 2 : 0;
    studsMesh.xb = {pointerEvents: 'none'};
    group.add(studsMesh);
  }

  // 3. Crisp linear edge lines so stacked bricks read clearly as interlocking units
  const edgesGeo = new THREE.EdgesGeometry(bodyGeo);
  const edgesMat = new THREE.LineBasicMaterial({
    color: isNegative ? 0xfecdd3 : 0x0f172a,
    transparent: true,
    opacity: isNegative ? 0.85 : 0.45,
  });
  const edges = new THREE.LineSegments(edgesGeo, edgesMat);
  edges.renderOrder = isTranslucent ? 3 : 1;
  edges.xb = {pointerEvents: 'none'};
  group.add(edges);

  // 4. Front-face (+Z) sharp rectangular badge so top stays pure Lego studs
  const badgeSize = Math.min(width, height) * 0.84;
  const badgeGeo = new THREE.PlaneGeometry(badgeSize, badgeSize);
  const badgeTex = getFaceBadgeTexture(label, colorHex, sign, maxAnisotropy);
  const badgeMat = new THREE.MeshStandardMaterial({
    map: badgeTex,
    transparent: true,
    opacity: isNegative ? 0.92 : 1,
    roughness: 0.35,
    metalness: 0.05,
    depthWrite: !isTranslucent,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const badgeMesh = new THREE.Mesh(badgeGeo, badgeMat);
  badgeMesh.position.set(0, height / 2, depth / 2 + 0.0008);
  badgeMesh.renderOrder = isTranslucent ? 3 : 1;
  badgeMesh.xb = {pointerEvents: 'none'};
  group.add(badgeMesh);

  // 5. Optional grounded radial contact shadow
  if (withShadow) {
    const shadowGeo = new THREE.PlaneGeometry(width * 1.32, depth * 1.32);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      opacity: isNegative ? 0.22 : 0.4,
      depthWrite: false,
    });
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.position.y = 0.0006;
    shadow.xb = {pointerEvents: 'none'};
    group.add(shadow);
  }

  group.userData.bodyMaterial = bodyMat;
  group.userData.baseColor = colorHex;
  return group;
}

/**
 * Builds a linear studio pedestal stand (sharp rectangular deck, grid surface plate,
 * metallic column base, crisp edge frame, and radial ground shadow).
 * Top surface sits cleanly at y = 0 in local space so child bricks rest at y = 0.
 */
export function createPedestalStand(
  title: string,
  width: number,
  depth: number,
  accentHex: number,
  maxAnisotropy = 4
): THREE.Group {
  const group = new THREE.Group();
  const deckH = 0.028;

  // 1. Linear rectangular deck surface (sits from y = -deckH to y = 0)
  const deckGeo = new THREE.BoxGeometry(width, deckH, depth);
  deckGeo.translate(0, -deckH / 2, 0);
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.55,
    metalness: 0.2,
  });
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.receiveShadow = true;
  group.add(deck);

  // Linear accent border frame around deck
  const deckEdgesGeo = new THREE.EdgesGeometry(deckGeo);
  const deckEdgesMat = new THREE.LineBasicMaterial({
    color: accentHex,
    transparent: true,
    opacity: 0.78,
  });
  const deckEdges = new THREE.LineSegments(deckEdgesGeo, deckEdgesMat);
  deckEdges.xb = {pointerEvents: 'none'};
  group.add(deckEdges);

  // 2. Grid inlay plate at y = 0.0005
  const gridGeo = new THREE.PlaneGeometry(width * 0.92, depth * 0.92);
  gridGeo.rotateX(-Math.PI / 2);
  const gridTex = createPedestalGridTexture(accentHex, title, maxAnisotropy);
  const gridMat = new THREE.MeshStandardMaterial({
    map: gridTex,
    roughness: 0.42,
    metalness: 0.1,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const grid = new THREE.Mesh(gridGeo, gridMat);
  grid.position.y = 0.0005;
  grid.receiveShadow = true;
  grid.xb = {pointerEvents: 'none'};
  group.add(grid);

  // 3. Lathe-turned metallic column base underneath
  const colRadius = Math.min(width, depth) * 0.22;
  const lathePoints = [
    new THREE.Vector2(0, -0.14),
    new THREE.Vector2(colRadius * 1.45, -0.14),
    new THREE.Vector2(colRadius * 1.35, -0.11),
    new THREE.Vector2(colRadius * 0.72, -0.09),
    new THREE.Vector2(colRadius * 0.65, -deckH),
    new THREE.Vector2(0, -deckH),
  ];
  const colGeo = new THREE.LatheGeometry(lathePoints, 28);
  const colMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.24,
    metalness: 0.85,
  });
  const col = new THREE.Mesh(colGeo, colMat);
  col.xb = {pointerEvents: 'none'};
  group.add(col);

  // 4. Soft contact shadow under pedestal base
  const shadowGeo = new THREE.PlaneGeometry(width * 1.15, depth * 1.15);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: getContactShadowTexture(),
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.position.y = -0.141;
  shadow.xb = {pointerEvents: 'none'};
  group.add(shadow);

  return group;
}

export function disposeObjectResources(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const renderable = obj as THREE.Mesh | THREE.LineSegments;
    if ((obj as THREE.Mesh).isMesh || (obj as THREE.LineSegments).isLineSegments) {
      renderable.geometry?.dispose();
      const mats = Array.isArray(renderable.material)
        ? renderable.material
        : [renderable.material];
      for (const mat of mats) {
        mat?.dispose();
      }
    }
  });
}
