import * as THREE from 'three';
import type {PeerPose} from '../shared/protocol.ts';
import {disposeObjectResources} from '../three/algebraBlocks.ts';

interface PeerVisual {
  root: THREE.Group;
  headGroup: THREE.Group;
  rayLine: THREE.Line;
  targetPos: THREE.Vector3;
  targetQuat: THREE.Quaternion;
  rayPositions: Float32Array;
}

export class PeerAvatarsManager extends THREE.Group {
  private visuals = new Map<string, PeerVisual>();

  syncPeers(peers: PeerPose[], selfPeerId: string): void {
    const activeIds = new Set<string>();

    for (const peer of peers) {
      if (peer.peerId === selfPeerId) continue;
      activeIds.add(peer.peerId);

      let vis = this.visuals.get(peer.peerId);
      if (!vis) {
        vis = this.createPeerVisual(peer.color, peer.isHost);
        this.visuals.set(peer.peerId, vis);
        this.add(vis.root);
      }

      vis.targetPos.set(peer.headPos[0], peer.headPos[1], peer.headPos[2]);
      vis.targetQuat.set(
        peer.headQuat[0],
        peer.headQuat[1],
        peer.headQuat[2],
        peer.headQuat[3]
      );

      if (peer.rayOrigin && peer.rayEnd) {
        vis.rayLine.visible = true;
        vis.rayPositions[0] = peer.rayOrigin[0];
        vis.rayPositions[1] = peer.rayOrigin[1];
        vis.rayPositions[2] = peer.rayOrigin[2];
        vis.rayPositions[3] = peer.rayEnd[0];
        vis.rayPositions[4] = peer.rayEnd[1];
        vis.rayPositions[5] = peer.rayEnd[2];
        vis.rayLine.geometry.attributes.position.needsUpdate = true;
      } else {
        vis.rayLine.visible = false;
      }
    }

    for (const [id, vis] of this.visuals.entries()) {
      if (!activeIds.has(id)) {
        vis.root.removeFromParent();
        disposeObjectResources(vis.root);
        this.visuals.delete(id);
      }
    }
  }

  private createPeerVisual(colorHexStr: string, isHost: boolean): PeerVisual {
    const root = new THREE.Group();
    root.xb = {pointerEvents: 'none'};

    const headGroup = new THREE.Group();
    const color = new THREE.Color(colorHexStr);

    // Composite 3-part minimalist headset visor avatar
    const visorGeo = new THREE.BoxGeometry(0.16, 0.075, 0.085);
    const visorMat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.35,
      metalness: 0.4,
      transparent: true,
      opacity: 0.72,
    });
    const visor = new THREE.Mesh(visorGeo, visorMat);
    headGroup.add(visor);

    const lensGeo = new THREE.BoxGeometry(0.135, 0.045, 0.015);
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.15,
      metalness: 0.85,
    });
    const lens = new THREE.Mesh(lensGeo, lensMat);
    lens.position.set(0, 0, -0.044);
    headGroup.add(lens);

    if (isHost) {
      const crownGeo = new THREE.TorusGeometry(0.055, 0.006, 8, 24);
      crownGeo.rotateX(Math.PI / 2);
      const crownMat = new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xfbbf24,
        emissiveIntensity: 0.4,
        roughness: 0.25,
        metalness: 0.8,
      });
      const crown = new THREE.Mesh(crownGeo, crownMat);
      crown.position.y = 0.065;
      headGroup.add(crown);
    }

    root.add(headGroup);

    // Peer pointer ray
    const rayPositions = new Float32Array(6);
    const rayGeo = new THREE.BufferGeometry();
    rayGeo.setAttribute('position', new THREE.BufferAttribute(rayPositions, 3));
    const rayMat = new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity: 0.6,
    });
    const rayLine = new THREE.Line(rayGeo, rayMat);
    rayLine.visible = false;
    rayLine.frustumCulled = false;
    root.add(rayLine);

    return {
      root,
      headGroup,
      rayLine,
      targetPos: new THREE.Vector3(0, 1.5, 0),
      targetQuat: new THREE.Quaternion(),
      rayPositions,
    };
  }

  updateDamped(dt: number): void {
    const alpha = 1 - Math.exp(-12 * dt);
    for (const vis of this.visuals.values()) {
      vis.headGroup.position.lerp(vis.targetPos, alpha);
      vis.headGroup.quaternion.slerp(vis.targetQuat, alpha);
    }
  }

  clearAll(): void {
    for (const vis of this.visuals.values()) {
      vis.root.removeFromParent();
      disposeObjectResources(vis.root);
    }
    this.visuals.clear();
  }
}
