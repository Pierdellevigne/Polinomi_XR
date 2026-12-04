import * as THREE from 'three';
import * as xb from 'xrblocks';
import type {SpecialFormulaId, SpecialProductSyncState} from '../shared/protocol.ts';
import {SPECIAL_FORMULAS, type SpecialPieceSpec} from '../math/polynomials.ts';
import {getBundle, type LanguageCode} from '../i18n/translations.ts';
import {createPedestalStand, disposeObjectResources} from '../three/algebraBlocks.ts';
import {InteractiveBlock} from './InteractiveBlock.ts';
import {soundFX} from '../audio/soundEffects.ts';
import {EDU_PALETTE, EduButton} from '../ui/eduTheme.ts';

interface PieceInstance {
  spec: SpecialPieceSpec;
  block: InteractiveBlock;
  snapped: boolean;
  trayPos: THREE.Vector3;
}

const SCALE_UNIT = 0.048; // 1 stud unit = 4.8 cm in XR space

export class SpecialProductsWindow extends xb.Script {
  public readonly card: xb.UICard;
  public readonly stageGroup = new THREE.Group();

  private state: SpecialProductSyncState = {
    formulaId: 'sumSq',
    aVal: 3,
    bVal: 1,
    explode: 0.15,
    snappedSlotIds: [],
  };
  private lang: LanguageCode = 'en';
  private onStateChange: (state: SpecialProductSyncState) => void;
  private maxAnisotropy: number;

  // UI elements
  private headerText!: xb.UIText;
  private formulaTitleText!: xb.UIText;
  private formulaExpandedText!: xb.UIText;
  private insightText!: xb.UIText;
  private progressText!: xb.UIText;
  private activeTermText!: xb.UIText;
  private aTitleText!: xb.UIText;
  private bTitleText!: xb.UIText;
  private explodeTitleText!: xb.UIText;
  private aLabelText!: xb.UIText;
  private bLabelText!: xb.UIText;
  private explodeLabelText!: xb.UIText;
  private aSlider!: xb.UISlider;
  private bSlider!: xb.UISlider;
  private explodeSlider!: xb.UISlider;
  private autoSnapBtn!: EduButton;
  private formulaButtons = new Map<SpecialFormulaId, EduButton>();

  // 3D Stage
  private pedestal!: THREE.Group;
  private targetFrameGroup = new THREE.Group();
  private piecesContainer = new THREE.Group();
  private pieceInstances: PieceInstance[] = [];
  private assemblyCenterY = 0.24;

  constructor(
    maxAnisotropy: number,
    onStateChange: (state: SpecialProductSyncState) => void
  ) {
    super();
    this.maxAnisotropy = maxAnisotropy;
    this.onStateChange = onStateChange;

    this.card = this.buildCard();
    this.card.position.set(-0.46, 1.32, -1.16);
    this.card.rotation.y = 0.14;
    this.add(this.card);

    this.stageGroup.position.set(0.30, 1.04, -1.16);
    this.add(this.stageGroup);
    this.buildStage();
    this.rebuildAssembly(false);
  }

  private buildCard(): xb.UICard {
    this.formulaTitleText = new xb.UIText({
      text: 'Square of a Sum: (a + b)²',
      style: {fontSize: 21, fontWeight: 'bold', color: EDU_PALETTE.titleText},
    });
    this.formulaExpandedText = new xb.UIText({
      text: '= a² + 2ab + b²',
      style: {fontSize: 22, fontWeight: 'bold', color: EDU_PALETTE.successText, textAlign: 'center'},
    });
    this.insightText = new xb.UIText({
      text: SPECIAL_FORMULAS.sumSq.insight,
      style: {fontSize: 15, lineHeight: 1.38, color: EDU_PALETTE.bodyText},
    });
    this.activeTermText = new xb.UIText({
      text: 'Drag any 3D prism into the glowing frame to construct the formula.',
      style: {
        fontSize: 15,
        lineHeight: 1.36,
        color: EDU_PALETTE.warningText,
        padding: 11,
        borderRadius: 12,
        backgroundColor: EDU_PALETTE.subPanelBg,
        borderColor: '#fbbf24',
        borderWidth: 1.5,
      },
    });
    this.progressText = new xb.UIText({
      text: 'Assembled: 0 / 4 pieces',
      style: {fontSize: 15, fontWeight: 'bold', color: EDU_PALETTE.headerAccent, textAlign: 'center'},
    });

    this.aLabelText = new xb.UIText({
      text: 'a = 3',
      style: {fontSize: 15, fontWeight: 'bold', color: EDU_PALETTE.headerAccent},
    });
    this.bLabelText = new xb.UIText({
      text: 'b = 1',
      style: {fontSize: 15, fontWeight: 'bold', color: EDU_PALETTE.headerAccent},
    });
    this.explodeLabelText = new xb.UIText({
      text: '15%',
      style: {fontSize: 15, fontWeight: 'bold', color: EDU_PALETTE.headerAccent},
    });

    this.aSlider = new xb.UISlider({
      ariaLabel: 'Dimension a',
      min: 2,
      max: 5,
      step: 1,
      value: 3,
      style: {width: '100%', height: 26},
      onInput: (v) => {
        const nextA = Math.max(2, Math.min(5, Math.round(v)));
        this.state.aVal = nextA;
        if (this.state.bVal >= nextA) {
          this.state.bVal = Math.max(1, nextA - 1);
        }
        this.rebuildAssembly(true);
      },
    });
    this.bSlider = new xb.UISlider({
      ariaLabel: 'Dimension b',
      min: 1,
      max: 4,
      step: 1,
      value: 1,
      style: {width: '100%', height: 26},
      onInput: (v) => {
        const nextB = Math.round(v);
        this.state.bVal = Math.max(1, Math.min(nextB, this.state.aVal - 1));
        this.rebuildAssembly(true);
      },
    });
    this.explodeSlider = new xb.UISlider({
      ariaLabel: 'Explode separation',
      min: 0,
      max: 1,
      step: 0.05,
      value: 0.15,
      style: {width: '100%', height: 26},
      onInput: (v) => {
        this.state.explode = v;
        this.updatePieceTargets();
        this.explodeLabelText.text = `${Math.round(v * 100)}%`;
        this.emitSync();
      },
    });

    const formulaBtn = (id: SpecialFormulaId, label: string) => {
      const btn = new EduButton({
        text: label,
        variant: id === this.state.formulaId ? 'active' : 'default',
        fontSize: 14,
        style: {flexGrow: 1, flexBasis: 0, paddingLeft: 6, paddingRight: 6, height: 42},
        onClick: () => {
          soundFX.playSnap();
          this.state = {
            ...this.state,
            formulaId: id,
            snappedSlotIds: [],
          };
          this.rebuildAssembly(true);
        },
      });
      this.formulaButtons.set(id, btn);
      return btn;
    };

    this.headerText = new xb.UIText({
      text: 'SPECIAL PRODUCTS 3D BUILDER',
      style: {fontSize: 15, fontWeight: 'bold', color: EDU_PALETTE.headerAccent},
    });
    this.aTitleText = new xb.UIText({
      text: 'Length a',
      style: {fontSize: 15, fontWeight: 'medium', color: EDU_PALETTE.bodyText},
    });
    this.bTitleText = new xb.UIText({
      text: 'Length b',
      style: {fontSize: 15, fontWeight: 'medium', color: EDU_PALETTE.bodyText},
    });
    this.explodeTitleText = new xb.UIText({
      text: 'Explode View',
      style: {fontSize: 15, fontWeight: 'medium', color: EDU_PALETTE.bodyText},
    });
    this.autoSnapBtn = new EduButton({
      text: 'Auto-Snap All',
      icon: 'auto_fix_high',
      variant: 'success',
      style: {width: '100%'},
      onClick: () => {
        const spec = SPECIAL_FORMULAS[this.state.formulaId];
        this.state.snappedSlotIds = spec.pieces.map((p) => p.slotId);
        soundFX.playSuccess();
        this.updatePieceTargets();
        this.updateTexts();
        this.emitSync();
      },
    });

    const sliderRow = (titleEl: xb.UIText, readout: xb.UIText, slider: xb.UISlider) =>
      new xb.UIPanel({
        style: {width: '100%', flexDirection: 'column', gap: 4},
        children: [
          new xb.UIPanel({
            style: {width: '100%', flexDirection: 'row', justifyContent: 'space-between'},
            children: [titleEl, readout],
          }),
          slider,
        ],
      });

    return new xb.UICard({
      size: {width: 0.60, height: 'auto'},
      manipulation: true,
      edge: true,
      style: {
        flexDirection: 'column',
        gap: 10,
        padding: 18,
        backgroundColor: EDU_PALETTE.cardBg,
        borderColor: EDU_PALETTE.cardBorder,
        borderWidth: 2,
      },
      children: [
        this.headerText,
        new xb.UIPanel({
          style: {width: '100%', flexDirection: 'row', gap: 6},
          children: [
            formulaBtn('sumSq', '(a+b)²'),
            formulaBtn('diffSq', '(a-b)²'),
            formulaBtn('diffOfSq', '(a+b)(a-b)'),
            formulaBtn('sumCube', '(a+b)³'),
          ],
        }),
        this.formulaTitleText,
        this.formulaExpandedText,
        this.insightText,
        this.activeTermText,
        sliderRow(this.aTitleText, this.aLabelText, this.aSlider),
        sliderRow(this.bTitleText, this.bLabelText, this.bSlider),
        sliderRow(this.explodeTitleText, this.explodeLabelText, this.explodeSlider),
        this.progressText,
        this.autoSnapBtn,
      ],
    });
  }

  private buildStage(): void {
    this.pedestal = createPedestalStand(
      'SPECIAL PRODUCT STAGE',
      0.86,
      0.68,
      0x10b981,
      this.maxAnisotropy
    );
    this.stageGroup.add(this.pedestal);
    this.stageGroup.add(this.targetFrameGroup);
    this.stageGroup.add(this.piecesContainer);
  }

  public applySyncState(sync: SpecialProductSyncState): void {
    const aVal = Math.max(2, Math.min(5, Math.round(sync.aVal)));
    const bVal = Math.max(1, Math.min(Math.round(sync.bVal), aVal - 1));
    const needsRebuild =
      sync.formulaId !== this.state.formulaId ||
      aVal !== this.state.aVal ||
      bVal !== this.state.bVal;

    this.state = {
      ...sync,
      aVal,
      bVal,
      snappedSlotIds: [...sync.snappedSlotIds],
    };

    if (needsRebuild) {
      this.rebuildAssembly(false);
    } else {
      this.updatePieceTargets();
      this.updateTexts();
    }
  }

  private rebuildAssembly(emit: boolean): void {
    // Clear previous frame & blocks
    while (this.targetFrameGroup.children.length > 0) {
      const ch = this.targetFrameGroup.children[0];
      ch.removeFromParent();
      disposeObjectResources(ch);
    }
    for (const inst of this.pieceInstances) {
      inst.block.removeFromParent();
      inst.block.dispose();
    }
    this.pieceInstances = [];

    const spec = SPECIAL_FORMULAS[this.state.formulaId];
    const aUnits = Math.max(2, Math.round(this.state.aVal));
    const bUnits = Math.max(1, Math.min(Math.round(this.state.bVal), aUnits - 1));
    const a = aUnits * SCALE_UNIT;
    const b = bUnits * SCALE_UNIT;

    const [fw, fh, fd] = spec.frameSize(a, b);
    this.assemblyCenterY = fh / 2;

    // Ghost wireframe target frame seated cleanly on pedestal (y = 0..fh)
    const boxGeo = new THREE.BoxGeometry(fw + 0.008, fh + 0.008, fd + 0.008);
    const edges = new THREE.EdgesGeometry(boxGeo);
    boxGeo.dispose();
    const frameLines = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({color: 0x34d399, transparent: true, opacity: 0.65})
    );
    frameLines.position.set(0, this.assemblyCenterY, 0);
    frameLines.xb = {pointerEvents: 'none'};
    this.targetFrameGroup.add(frameLines);

    // Spawn interactive pieces (snapped or resting in front tray arc)
    const snappedSet = new Set(this.state.snappedSlotIds);
    const total = spec.pieces.length;

    spec.pieces.forEach((piece, idx) => {
      const [pw, ph, pd] = piece.sizeExpr(a, b);
      const [studCols, studRows] = piece.studExpr(aUnits, bUnits);
      const isSnapped = snappedSet.has(piece.slotId);

      // Tray positions arranged neatly along the front edge of the pedestal
      const angle = ((idx / Math.max(1, total - 1)) - 0.5) * Math.PI * 0.85;
      const trayX = Math.sin(angle) * 0.35;
      const trayZ = 0.25 + Math.cos(angle) * 0.06;
      const trayPos = new THREE.Vector3(trayX, 0, trayZ);

      const block = new InteractiveBlock({
        width: pw,
        height: ph,
        depth: pd,
        colorHex: piece.colorHex,
        label: piece.label,
        sign: piece.sign,
        studCols,
        studRows,
        maxAnisotropy: this.maxAnisotropy,
        draggable: true,
        onHoverChange: (_b, hovered) => {
          if (hovered) {
            const t = getBundle(this.lang).special;
            this.activeTermText.text = t.hoverPiece(piece.label, piece.termTag);
          }
        },
        onTap: () => {
          this.togglePieceSnap(piece.slotId);
        },
        onDrop: (droppedBlock) => {
          this.handlePieceDropped(piece.slotId, droppedBlock);
        },
      });
      block.metadata.slotId = piece.slotId;
      block.metadata.pieceHeight = ph;

      this.piecesContainer.add(block);
      this.pieceInstances.push({
        spec: piece,
        block,
        snapped: isSnapped,
        trayPos,
      });
    });

    this.updatePieceTargets(true);
    this.updateTexts();
    if (emit) this.emitSync();
  }

  private getSnappedPosition(piece: SpecialPieceSpec, ph: number): THREE.Vector3 {
    const aUnits = Math.max(2, Math.round(this.state.aVal));
    const bUnits = Math.max(1, Math.min(Math.round(this.state.bVal), aUnits - 1));
    const a = aUnits * SCALE_UNIT;
    const b = bUnits * SCALE_UNIT;
    const [cx, cy, cz] = piece.assembledCenter(a, b);
    const explodeOffset = this.state.explode * 0.09;
    const cubeLift = this.state.formulaId === 'sumCube' ? this.state.explode * 0.06 : 0;
    // Block pivot is bottom-center, so shift Y by -ph/2 relative to center cy
    return new THREE.Vector3(
      cx + piece.explodeDir[0] * explodeOffset,
      this.assemblyCenterY + cubeLift + cy - ph / 2 + piece.explodeDir[1] * explodeOffset,
      cz + piece.explodeDir[2] * explodeOffset
    );
  }

  private updatePieceTargets(immediate = false): void {
    for (const inst of this.pieceInstances) {
      const ph = Number(inst.block.metadata.pieceHeight ?? 0.04);
      if (inst.snapped) {
        const p = this.getSnappedPosition(inst.spec, ph);
        inst.block.setTarget(p.x, p.y, p.z, immediate);
      } else {
        inst.block.setTarget(inst.trayPos.x, inst.trayPos.y, inst.trayPos.z, immediate);
      }
    }
  }

  private togglePieceSnap(slotId: string): void {
    const inst = this.pieceInstances.find((p) => p.spec.slotId === slotId);
    if (!inst) return;
    inst.snapped = !inst.snapped;
    this.syncSnappedList();
    if (inst.snapped) {
      soundFX.playSnap();
      const t = getBundle(this.lang).special;
      this.activeTermText.text = t.snappedPiece(
        inst.spec.label,
        SPECIAL_FORMULAS[this.state.formulaId].expandedFormula
      );
    }
    this.updatePieceTargets();
    this.updateTexts();
    this.emitSync();
  }

  private handlePieceDropped(slotId: string, block: InteractiveBlock): void {
    const inst = this.pieceInstances.find((p) => p.spec.slotId === slotId);
    if (!inst) return;

    const ph = Number(block.metadata.pieceHeight ?? 0.04);
    const snapPos = this.getSnappedPosition(inst.spec, ph);
    const distToFrame = block.position.distanceTo(new THREE.Vector3(0, this.assemblyCenterY, 0));
    const distToSlot = block.position.distanceTo(snapPos);

    if (distToSlot < 0.28 || distToFrame < 0.28) {
      inst.snapped = true;
      soundFX.playSnap();
      const t = getBundle(this.lang).special;
      this.activeTermText.text = t.placedPiece(inst.spec.label, inst.spec.termTag);
    } else {
      inst.snapped = false;
    }

    this.syncSnappedList();
    this.updatePieceTargets();
    this.updateTexts();
    this.emitSync();

    const spec = SPECIAL_FORMULAS[this.state.formulaId];
    if (this.state.snappedSlotIds.length === spec.pieces.length) {
      soundFX.playSuccess();
      const t = getBundle(this.lang).special;
      this.activeTermText.text = t.completedFormula(spec.symbolicFormula, spec.expandedFormula);
    }
  }

  private syncSnappedList(): void {
    this.state.snappedSlotIds = this.pieceInstances
      .filter((p) => p.snapped)
      .map((p) => p.spec.slotId);
  }

  public setLanguage(lang: LanguageCode): void {
    this.lang = lang;
    const t = getBundle(lang).special;
    this.activeTermText.text = t.dragHint;
    this.updateTexts();
  }

  private updateTexts(): void {
    const spec = SPECIAL_FORMULAS[this.state.formulaId];
    const t = getBundle(this.lang).special;
    const loc = t.formulas[this.state.formulaId];

    this.headerText.text = t.header;
    this.aTitleText.text = t.lengthA;
    this.bTitleText.text = t.lengthB;
    this.explodeTitleText.text = t.explodeView;
    this.autoSnapBtn.setText(t.autoSnapAll);

    for (const [id, btn] of this.formulaButtons.entries()) {
      btn.setVariant(id === this.state.formulaId ? 'active' : 'default');
    }

    this.formulaTitleText.text = `${loc.name}: ${spec.symbolicFormula}`;
    this.formulaExpandedText.text = `= ${spec.expandedFormula}`;
    this.insightText.text = loc.insight;

    this.aLabelText.text = `a = ${Math.round(this.state.aVal)}`;
    this.bLabelText.text = `b = ${Math.round(this.state.bVal)}`;
    this.explodeLabelText.text = `${Math.round(this.state.explode * 100)}%`;

    this.aSlider.value = Math.round(this.state.aVal);
    this.bSlider.value = Math.round(this.state.bVal);
    this.explodeSlider.value = this.state.explode;

    const snappedCount = this.pieceInstances.filter((p) => p.snapped).length;
    this.progressText.text = t.assembledCount(snappedCount, spec.pieces.length);
  }

  private emitSync(): void {
    this.onStateChange({
      ...this.state,
      snappedSlotIds: [...this.state.snappedSlotIds],
    });
  }

  setWindowVisible(visible: boolean): void {
    this.visible = visible;
  }

  override dispose(): void {
    disposeObjectResources(this.stageGroup);
  }
}
