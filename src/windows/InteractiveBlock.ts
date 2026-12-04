import * as THREE from 'three';
import * as xb from 'xrblocks';
import {createAlgebraPrismGroup, disposeObjectResources} from '../three/algebraBlocks.ts';
import {soundFX} from '../audio/soundEffects.ts';

export interface InteractiveBlockConfig {
  width: number;
  height: number;
  depth: number;
  colorHex: number;
  label: string;
  sign: 1 | -1;
  studCols?: number;
  studRows?: number;
  maxAnisotropy?: number;
  draggable?: boolean;
  onDrop?: (block: InteractiveBlock) => void;
  onTap?: (block: InteractiveBlock) => void;
  onHoverChange?: (block: InteractiveBlock, hovered: boolean) => void;
}

export class InteractiveBlock extends xb.Script {
  public readonly blockGroup: THREE.Group;
  public targetPosition = new THREE.Vector3();
  public hasTargetPosition = false;
  public isBeingManipulated = false;
  public metadata: Record<string, unknown> = {};

  private readonly config: InteractiveBlockConfig;
  private dragStartPos = new THREE.Vector3();

  constructor(config: InteractiveBlockConfig) {
    super();
    this.config = config;
    this.blockGroup = createAlgebraPrismGroup({
      width: config.width,
      height: config.height,
      depth: config.depth,
      colorHex: config.colorHex,
      label: config.label,
      sign: config.sign,
      studCols: config.studCols,
      studRows: config.studRows,
      maxAnisotropy: config.maxAnisotropy,
    });
    this.add(this.blockGroup);

    if (config.draggable !== false) {
      this.xb = {
        manipulation: {
          actions: {
            translate: {faceCamera: false},
            rotate: {axis: 'y', space: 'world'},
            scale: false,
          },
        },
      };
    }
  }

  setTarget(x: number, y: number, z: number, immediate = false): void {
    this.targetPosition.set(x, y, z);
    this.hasTargetPosition = true;
    if (immediate) {
      this.position.copy(this.targetPosition);
    }
  }

  override update(): void {
    if (!this.isBeingManipulated && this.hasTargetPosition) {
      const dt = Math.min(xb.getDeltaTime(), 0.05);
      const alpha = 1 - Math.exp(-14 * dt);
      this.position.lerp(this.targetPosition, alpha);
      if (this.position.distanceToSquared(this.targetPosition) < 0.000004) {
        this.position.copy(this.targetPosition);
      }
    }
  }

  override onHoverEnter(event: xb.HoverEvent): void {
    this.setHighlight(true);
    this.config.onHoverChange?.(this, true);
    event.stopPropagation();
  }

  override onHoverExit(event: xb.HoverEvent): void {
    this.setHighlight(false);
    this.config.onHoverChange?.(this, false);
    event.stopPropagation();
  }

  override onObjectSelectStart(event: xb.SelectEvent): void {
    this.dragStartPos.copy(this.position);
    soundFX.playSnap();
    event.stopPropagation();
  }

  override onObjectSelectEnd(event: xb.SelectEvent): void {
    const moved = this.position.distanceTo(this.dragStartPos);
    if (moved < 0.025 && this.config.onTap) {
      this.config.onTap(this);
    }
    event.stopPropagation();
  }

  override onObjectManipulate(event: xb.ManipulationEvent): void {
    if (event.phase === 'start') {
      this.isBeingManipulated = true;
      this.hasTargetPosition = false;
      this.setHighlight(true);
    } else if (event.phase === 'end' || event.phase === 'cancel') {
      this.isBeingManipulated = false;
      this.setHighlight(false);
      this.config.onDrop?.(this);
    }
    event.stopPropagation();
  }

  setHighlight(active: boolean): void {
    const mat = this.blockGroup.userData.bodyMaterial as THREE.MeshPhysicalMaterial | undefined;
    if (!mat) return;
    if (active) {
      mat.emissive.setHex(this.config.colorHex);
      mat.emissiveIntensity = 0.28;
    } else {
      mat.emissive.setHex(0x000000);
      mat.emissiveIntensity = 0;
    }
  }

  override dispose(): void {
    disposeObjectResources(this.blockGroup);
  }
}
