import * as THREE from 'three';
import * as xb from 'xrblocks';
import type {ExerciseSyncState, WorkspaceBlockState} from '../shared/protocol.ts';
import {
  EXERCISES,
  evaluateExerciseAttempt,
  formatPolynomial,
  formatWorkspaceRaw,
  getLocalizedRule,
  hasUncancelledZeroPairs,
  sumWorkspaceBlocks,
  type PaletteItem,
  type RulePopup,
  type TermKey,
} from '../math/polynomials.ts';
import {getBundle, type LanguageCode} from '../i18n/translations.ts';
import {
  TERM_COLORS,
  TERM_DIMENSIONS,
  createAlgebraPrismGroup,
  createPedestalStand,
  disposeObjectResources,
} from '../three/algebraBlocks.ts';
import {InteractiveBlock} from './InteractiveBlock.ts';
import {soundFX} from '../audio/soundEffects.ts';
import {EDU_PALETTE, EduButton} from '../ui/eduTheme.ts';

let nextBlockUid = 1;

function easeInOutQuad(t: number): number {
  const c = THREE.MathUtils.clamp(t, 0, 1);
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

export class ExerciseWindow extends xb.Script {
  public readonly card: xb.UICard;
  public readonly rulePopupCard: xb.UICard;
  public readonly stageGroup = new THREE.Group();

  private state: ExerciseSyncState = {
    exerciseIndex: 0,
    operatorMode: 'add',
    workspaceBlocks: [],
    solved: false,
  };
  private attemptCount = 0;
  private lang: LanguageCode = 'en';
  private feedbackState: 'ready' | 'zeroCancelled' | 'alreadySimplified' | 'checked' = 'ready';
  private lastZeroCancelledSym: string | null = null;
  private activeRuleId: string | null = null;
  private onStateChange: (state: ExerciseSyncState) => void;
  private maxAnisotropy: number;

  // Pre-Exercise-1 Demo animation state
  private hasPlayedIntroDemo = false;
  private demoActive = false;
  private demoTime = 0;
  private demoPhase = -1;
  private demoTargetVisible = false;
  private targetRevealScale = 0.05;

  // UI elements
  private headerText!: xb.UIText;
  private demoBtn!: EduButton;
  private ruleCardBtn!: EduButton;
  private exTitleText!: xb.UIText;
  private exPromptText!: xb.UIText;
  private currentExprText!: xb.UIText;
  private feedbackHeadline!: xb.UIText;
  private feedbackBody!: xb.UIText;
  private feedbackPanel!: xb.UIPanel;
  private addModeBtn!: EduButton;
  private subModeBtn!: EduButton;
  private simplifyBtn!: EduButton;
  private checkBtn!: EduButton;
  private resetBtn!: EduButton;
  private prevBtn!: EduButton;
  private nextBtn!: EduButton;

  // Rule Pop-up UI
  private ruleTransition!: xb.VisibilityTransition;
  private popupHeaderText!: xb.UIText;
  private gotItBtn!: EduButton;
  private ruleTitleText!: xb.UIText;
  private ruleFormulaText!: xb.UIText;
  private ruleBodyText!: xb.UIText;

  // 3D Stage
  private targetPedestal!: THREE.Group;
  private targetBlocksGroup = new THREE.Group();
  private workspacePedestal!: THREE.Group;
  private workspaceBlocksGroup = new THREE.Group();
  private supplyTrayGroup = new THREE.Group();
  private demoGroup = new THREE.Group();
  private activeWorkspaceBlocks: Array<{data: WorkspaceBlockState; script: InteractiveBlock}> = [];
  private activeSupplyBlocks: InteractiveBlock[] = [];

  // Demo 3D props
  private demoBrickX2: THREE.Group | null = null;
  private demoBrickX1A: THREE.Group | null = null;
  private demoBrickX1B: THREE.Group | null = null;
  private demoBrickNegX: THREE.Group | null = null;
  private demoCursorMesh: THREE.Mesh | null = null;
  private demoCancelRing: THREE.Mesh | null = null;

  constructor(
    maxAnisotropy: number,
    onStateChange: (state: ExerciseSyncState) => void
  ) {
    super();
    this.maxAnisotropy = maxAnisotropy;
    this.onStateChange = onStateChange;

    this.card = this.buildCard();
    this.card.position.set(-0.46, 1.32, -1.16);
    this.card.rotation.y = 0.14;
    this.add(this.card);

    this.rulePopupCard = this.buildRulePopupCard();
    this.rulePopupCard.position.set(0.30, 1.64, -1.04);
    this.add(this.rulePopupCard);

    this.stageGroup.position.set(0.30, 1.04, -1.16);
    this.add(this.stageGroup);
    this.buildStage();

    this.loadExercise(0, false);
  }

  private buildCard(): xb.UICard {
    const t = getBundle(this.lang).exercise;
    this.exTitleText = new xb.UIText({
      text: EXERCISES[0].title,
      style: {fontSize: 21, fontWeight: 'bold', color: EDU_PALETTE.titleText},
    });
    this.exPromptText = new xb.UIText({
      text: EXERCISES[0].prompt,
      style: {fontSize: 16, lineHeight: 1.40, color: EDU_PALETTE.bodyText, whiteSpace: 'pre-line'},
    });
    this.currentExprText = new xb.UIText({
      text: 'Your Workspace: 0',
      style: {fontSize: 18, fontWeight: 'bold', color: EDU_PALETTE.headerAccent, textAlign: 'center'},
    });

    this.feedbackHeadline = new xb.UIText({
      text: t.readyHeadline,
      style: {fontSize: 16, fontWeight: 'bold', color: EDU_PALETTE.titleText},
    });
    this.feedbackBody = new xb.UIText({
      text: `${t.readyBody}\n${t.targetHiddenNote}`,
      style: {fontSize: 15, lineHeight: 1.38, color: EDU_PALETTE.bodyText, whiteSpace: 'pre-line'},
    });
    this.feedbackPanel = new xb.UIPanel({
      style: {
        width: '100%',
        flexDirection: 'column',
        gap: 4,
        padding: 12,
        borderRadius: 12,
        backgroundColor: EDU_PALETTE.subPanelBg,
        borderColor: EDU_PALETTE.subPanelBorder,
        borderWidth: 1.5,
      },
      children: [this.feedbackHeadline, this.feedbackBody],
    });

    this.addModeBtn = new EduButton({
      text: t.addBtn,
      icon: 'add',
      variant: 'success',
      style: {flexGrow: 1},
      onClick: () => {
        if (this.demoActive) this.finishIntroDemo(false);
        soundFX.playSnap();
        this.state.operatorMode = 'add';
        this.updateOperatorButtons();
        this.emitSync();
      },
    });
    this.subModeBtn = new EduButton({
      text: t.subBtn,
      icon: 'remove',
      variant: 'default',
      style: {flexGrow: 1},
      onClick: () => {
        if (this.demoActive) this.finishIntroDemo(false);
        soundFX.playSnap();
        this.state.operatorMode = 'sub';
        this.updateOperatorButtons();
        this.emitSync();
      },
    });
    this.simplifyBtn = new EduButton({
      text: t.cancelPairsBtn,
      icon: 'auto_awesome',
      variant: 'default',
      style: {flexGrow: 1},
      onClick: () => {
        if (this.demoActive) this.finishIntroDemo(false);
        this.cancelZeroPairs(true);
      },
    });

    this.headerText = new xb.UIText({
      text: t.header,
      style: {fontSize: 15, fontWeight: 'bold', color: EDU_PALETTE.headerAccent},
    });
    this.demoBtn = new EduButton({
      text: t.demoBtn,
      icon: 'play_circle',
      variant: 'default',
      onClick: () => {
        soundFX.playSnap();
        if (this.demoActive) {
          this.finishIntroDemo(true);
        } else {
          this.startIntroDemo();
        }
      },
    });
    this.ruleCardBtn = new EduButton({
      text: t.ruleCardBtn,
      icon: 'menu_book',
      variant: 'amber',
      onClick: () => {
        const ex = EXERCISES[this.state.exerciseIndex];
        this.showRulePopup(getLocalizedRule(ex.ruleId, this.lang));
      },
    });
    this.checkBtn = new EduButton({
      text: t.checkBtn,
      icon: 'check_circle',
      variant: 'active',
      style: {flexGrow: 1},
      onClick: () => {
        if (this.demoActive) this.finishIntroDemo(false);
        this.checkAnswer();
      },
    });
    this.resetBtn = new EduButton({
      text: t.resetBtn,
      icon: 'restart_alt',
      variant: 'default',
      style: {flexGrow: 1},
      onClick: () => {
        soundFX.playSnap();
        if (this.demoActive) this.finishIntroDemo(false);
        this.loadExercise(this.state.exerciseIndex, true);
      },
    });
    this.prevBtn = new EduButton({
      text: t.prevBtn,
      icon: 'chevron_left',
      variant: 'default',
      onClick: () => {
        soundFX.playSnap();
        if (this.demoActive) this.finishIntroDemo(false);
        const prev =
          (this.state.exerciseIndex - 1 + EXERCISES.length) %
          EXERCISES.length;
        this.loadExercise(prev, true);
      },
    });
    this.nextBtn = new EduButton({
      text: t.nextBtn,
      icon: 'chevron_right',
      variant: 'default',
      onClick: () => {
        soundFX.playSnap();
        if (this.demoActive) this.finishIntroDemo(false);
        const next = (this.state.exerciseIndex + 1) % EXERCISES.length;
        this.loadExercise(next, true);
      },
    });

    return new xb.UICard({
      size: {width: 0.60, height: 'auto'},
      manipulation: true,
      edge: true,
      style: {
        flexDirection: 'column',
        gap: 11,
        padding: 18,
        backgroundColor: EDU_PALETTE.cardBg,
        borderColor: EDU_PALETTE.cardBorder,
        borderWidth: 2,
      },
      children: [
        new xb.UIPanel({
          style: {
            width: '100%',
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 6,
          },
          children: [
            this.headerText,
            new xb.UIPanel({
              style: {flexDirection: 'row', alignItems: 'center', gap: 6},
              children: [this.demoBtn, this.ruleCardBtn],
            }),
          ],
        }),
        this.exTitleText,
        this.exPromptText,
        new xb.UIPanel({
          style: {width: '100%', flexDirection: 'row', gap: 8},
          children: [this.addModeBtn, this.subModeBtn],
        }),
        this.currentExprText,
        this.feedbackPanel,
        new xb.UIPanel({
          style: {width: '100%', flexDirection: 'row', gap: 8},
          children: [this.checkBtn, this.simplifyBtn],
        }),
        new xb.UIPanel({
          style: {width: '100%', flexDirection: 'row', gap: 8},
          children: [this.resetBtn, this.prevBtn, this.nextBtn],
        }),
      ],
    });
  }

  private buildRulePopupCard(): xb.UICard {
    const t = getBundle(this.lang).exercise;
    this.popupHeaderText = new xb.UIText({
      text: t.conceptPopupHeader,
      style: {fontSize: 14, fontWeight: 'bold', color: EDU_PALETTE.warningText},
    });
    this.gotItBtn = new EduButton({
      text: t.gotItBtn,
      icon: 'close',
      variant: 'amber',
      onClick: () => this.hideRulePopup(),
    });
    this.ruleTitleText = new xb.UIText({
      text: 'Rule: Combining Like Terms',
      style: {fontSize: 19, fontWeight: 'bold', color: EDU_PALETTE.titleText},
    });
    this.ruleFormulaText = new xb.UIText({
      text: 'm·xⁿ + k·xⁿ = (m + k)·xⁿ',
      style: {
        fontSize: 19,
        fontWeight: 'bold',
        color: EDU_PALETTE.headerAccent,
        textAlign: 'center',
        padding: 11,
        borderRadius: 12,
        backgroundColor: EDU_PALETTE.subPanelBg,
        borderColor: '#38bdf8',
        borderWidth: 1.5,
      },
    });
    this.ruleBodyText = new xb.UIText({
      text: '',
      style: {fontSize: 15, lineHeight: 1.40, color: EDU_PALETTE.bodyText},
    });

    const card = new xb.UICard({
      size: {width: 0.54, height: 'auto'},
      manipulation: true,
      edge: true,
      style: {
        flexDirection: 'column',
        gap: 10,
        padding: 16,
        backgroundColor: EDU_PALETTE.cardBg,
        borderColor: EDU_PALETTE.ruleBorder,
        borderWidth: 2,
      },
      children: [
        new xb.UIPanel({
          style: {
            width: '100%',
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
          },
          children: [this.popupHeaderText, this.gotItBtn],
        }),
        this.ruleTitleText,
        this.ruleFormulaText,
        this.ruleBodyText,
      ],
    });
    card.visible = false;
    this.ruleTransition = new xb.VisibilityTransition({duration: 0.25});
    card.add(this.ruleTransition);
    return card;
  }

  private buildStage(): void {
    // 3D Target Solution Pedestal (hidden until exercise is solved)
    this.targetPedestal = createPedestalStand(
      '3D TARGET SOLUTION',
      0.56,
      0.34,
      0xf59e0b,
      this.maxAnisotropy
    );
    this.targetPedestal.position.set(0, 0.16, -0.32);
    this.targetPedestal.visible = false;
    this.stageGroup.add(this.targetPedestal);

    this.targetBlocksGroup.position.set(0, 0.16, -0.32);
    this.targetBlocksGroup.visible = false;
    this.stageGroup.add(this.targetBlocksGroup);

    // Student Workspace Pedestal (center)
    this.workspacePedestal = createPedestalStand(
      'YOUR WORKSPACE',
      0.66,
      0.38,
      0x38bdf8,
      this.maxAnisotropy
    );
    this.workspacePedestal.position.set(0, 0, 0.04);
    this.stageGroup.add(this.workspacePedestal);

    this.workspaceBlocksGroup.position.set(0, 0, 0.04);
    this.stageGroup.add(this.workspaceBlocksGroup);

    // Pre-Exercise-1 Demo Container (aligned over workspace pedestal)
    this.demoGroup.position.set(0, 0, 0.04);
    this.demoGroup.visible = false;
    this.stageGroup.add(this.demoGroup);

    // Supply Tray base bar in front
    this.supplyTrayGroup.position.set(0, -0.02, 0.34);
    this.stageGroup.add(this.supplyTrayGroup);
  }

  public applySyncState(sync: ExerciseSyncState): void {
    if (this.demoActive) {
      this.finishIntroDemo(false);
    }
    this.state = {
      exerciseIndex: sync.exerciseIndex,
      operatorMode: sync.operatorMode,
      workspaceBlocks: sync.workspaceBlocks.map((b) => ({
        ...b,
        position: [...b.position] as [number, number, number],
      })),
      solved: sync.solved,
    };
    this.rebuildExerciseView(false);
  }

  private loadExercise(index: number, emit: boolean): void {
    const ex = EXERCISES[index] ?? EXERCISES[0];
    const t = getBundle(this.lang).exercise;
    this.attemptCount = 0;
    this.feedbackState = 'ready';
    this.lastZeroCancelledSym = null;
    this.hideRulePopup();

    this.state = {
      exerciseIndex: index,
      operatorMode: 'add',
      workspaceBlocks: ex.initialBlocks.map((b) => ({
        ...b,
        id: `blk_${nextBlockUid++}`,
        position: [...b.position] as [number, number, number],
      })),
      solved: false,
    };

    const readyMsg = ex.hintTopic === 'zeroPair' ? t.readyZeroPairBody : t.readyBody;
    this.feedbackHeadline.text = t.readyHeadline;
    this.feedbackHeadline.style.color = EDU_PALETTE.titleText;
    this.feedbackBody.text = `${readyMsg}\n${t.targetHiddenNote}`;
    this.feedbackPanel.style.backgroundColor = EDU_PALETTE.subPanelBg;
    this.feedbackPanel.style.borderColor = EDU_PALETTE.subPanelBorder;

    this.rebuildExerciseView(emit);
  }

  private rebuildExerciseView(emit: boolean): void {
    const ex = EXERCISES[this.state.exerciseIndex] ?? EXERCISES[0];
    const t = getBundle(this.lang).exercise;
    const locEx = t.exercises[this.state.exerciseIndex] ?? t.exercises[0];
    this.exTitleText.text = locEx?.title ?? ex.title;
    this.exPromptText.text = locEx?.prompt ?? ex.prompt;
    this.updateOperatorButtons();
    this.rebuildTargetPedestal(ex.target);
    this.syncTargetVisibility();
    this.rebuildSupplyTray(ex.palette);
    this.rebuildWorkspaceBlocks();
    this.updateExpressionReadout();

    if (emit) this.emitSync();
  }

  private syncTargetVisibility(): void {
    const shouldShow = this.state.solved || this.demoTargetVisible;
    const wasVisible = this.targetPedestal.visible;
    this.targetPedestal.visible = shouldShow;
    this.targetBlocksGroup.visible = shouldShow;
    if (shouldShow && !wasVisible) {
      this.targetRevealScale = 0.05;
      this.targetPedestal.scale.setScalar(this.targetRevealScale);
      this.targetBlocksGroup.scale.setScalar(this.targetRevealScale);
    } else if (!shouldShow) {
      this.targetRevealScale = 0.05;
      this.targetPedestal.scale.setScalar(1);
      this.targetBlocksGroup.scale.setScalar(1);
    }
  }

  private updateOperatorButtons(): void {
    const isAdd = this.state.operatorMode === 'add';
    this.addModeBtn.setVariant(isAdd ? 'success' : 'default');
    this.subModeBtn.setVariant(!isAdd ? 'danger' : 'default');
  }

  private rebuildTargetPedestal(target: {x3: number; x2: number; x1: number; c0: number}): void {
    while (this.targetBlocksGroup.children.length > 0) {
      const ch = this.targetBlocksGroup.children[0];
      ch.removeFromParent();
      disposeObjectResources(ch);
    }

    const cols: Array<{key: TermKey; label: string; x: number}> = [
      {key: 'x2', label: 'x²', x: -0.15},
      {key: 'x1', label: 'x', x: 0.02},
      {key: 'c0', label: '1', x: 0.16},
    ];

    for (const col of cols) {
      const count = target[col.key];
      if (count === 0) continue;
      const sign: 1 | -1 = count > 0 ? 1 : -1;
      const abs = Math.abs(count);
      const dims = TERM_DIMENSIONS[col.key];
      const color = sign > 0 ? TERM_COLORS[col.key].pos : TERM_COLORS[col.key].neg;
      const lbl = sign > 0 ? col.label : `-${col.label}`;

      for (let i = 0; i < abs; i++) {
        const meshGroup = createAlgebraPrismGroup({
          width: dims.width * 0.86,
          height: dims.height * 0.86,
          depth: dims.depth * 0.86,
          colorHex: color,
          label: lbl,
          sign,
          maxAnisotropy: this.maxAnisotropy,
          withShadow: i === 0,
        });
        meshGroup.xb = {pointerEvents: 'none'};
        meshGroup.position.set(col.x, i * (dims.height * 0.86), 0);
        this.targetBlocksGroup.add(meshGroup);
      }
    }
  }

  private rebuildSupplyTray(palette: PaletteItem[]): void {
    for (const s of this.activeSupplyBlocks) {
      s.removeFromParent();
      s.dispose();
    }
    this.activeSupplyBlocks = [];

    const spacing = 0.135;
    const startX = -((palette.length - 1) * spacing) / 2;

    palette.forEach((item, idx) => {
      const dims = TERM_DIMENSIONS[item.primaryTerm];
      const color =
        item.sign > 0
          ? TERM_COLORS[item.primaryTerm].pos
          : TERM_COLORS[item.primaryTerm].neg;
      const px = startX + idx * spacing;

      const block = new InteractiveBlock({
        width: dims.width * 0.78,
        height: dims.height * 0.82,
        depth: dims.depth * 0.78,
        colorHex: color,
        label: item.label,
        sign: item.sign,
        maxAnisotropy: this.maxAnisotropy,
        draggable: true,
        onTap: () => {
          if (this.demoActive) this.finishIntroDemo(false);
          this.spawnFromPalette(item, [
            (Math.random() - 0.5) * 0.34,
            0,
            (Math.random() - 0.5) * 0.16,
          ]);
        },
        onDrop: (dropped) => {
          // Check if dragged onto workspace area (local z < -0.14 relative to supplyTray at z=0.34)
          const droppedOnWorkspace = dropped.position.z < -0.14;
          if (droppedOnWorkspace) {
            if (this.demoActive) this.finishIntroDemo(false);
            const wx = THREE.MathUtils.clamp(dropped.position.x, -0.24, 0.24);
            const wz = THREE.MathUtils.clamp(dropped.position.z + 0.30, -0.12, 0.12);
            this.spawnFromPalette(item, [wx, 0, wz]);
          }
          // Return supply template back to its tray slot
          dropped.setTarget(px, 0, 0);
        },
      });
      block.setTarget(px, 0, 0, true);
      this.supplyTrayGroup.add(block);
      this.activeSupplyBlocks.push(block);
    });
  }

  private spawnFromPalette(item: PaletteItem, position: [number, number, number]): void {
    // Apply current Add or Subtract operator mode!
    const opMult: 1 | -1 = this.state.operatorMode === 'sub' ? -1 : 1;
    const effectiveSign = (item.sign * opMult) as 1 | -1;

    soundFX.playSnap();
    const newBlock: WorkspaceBlockState = {
      id: `blk_${nextBlockUid++}`,
      term: item.primaryTerm,
      sign: effectiveSign,
      count: 1,
      position,
    };
    this.state.workspaceBlocks.push(newBlock);
    this.state.solved = false;
    this.syncTargetVisibility();

    this.addWorkspaceBlockVisual(newBlock);
    this.updateExpressionReadout();
    this.emitSync();
  }

  private rebuildWorkspaceBlocks(): void {
    for (const item of this.activeWorkspaceBlocks) {
      item.script.removeFromParent();
      item.script.dispose();
    }
    this.activeWorkspaceBlocks = [];

    for (const blk of this.state.workspaceBlocks) {
      this.addWorkspaceBlockVisual(blk);
    }
  }

  private addWorkspaceBlockVisual(blk: WorkspaceBlockState): void {
    const dims = TERM_DIMENSIONS[blk.term];
    const termSym = blk.term === 'x3' ? 'x³' : blk.term === 'x2' ? 'x²' : blk.term === 'x1' ? 'x' : '1';
    const label = blk.sign > 0 ? `+${termSym}` : `-${termSym}`;
    const color = blk.sign > 0 ? TERM_COLORS[blk.term].pos : TERM_COLORS[blk.term].neg;

    const script = new InteractiveBlock({
      width: dims.width * 0.86,
      height: dims.height * 0.86,
      depth: dims.depth * 0.86,
      colorHex: color,
      label,
      sign: blk.sign,
      maxAnisotropy: this.maxAnisotropy,
      draggable: true,
      onTap: () => {
        // Check if there is an opposite zero-pair to cancel with on tap!
        const pairIdx = this.state.workspaceBlocks.findIndex(
          (other) => other.id !== blk.id && other.term === blk.term && other.sign === -blk.sign
        );
        if (pairIdx >= 0) {
          this.removeBlockById(this.state.workspaceBlocks[pairIdx].id);
          this.removeBlockById(blk.id);
          soundFX.playZeroCancel();
          const t = getBundle(this.lang).exercise;
          this.feedbackState = 'zeroCancelled';
          this.lastZeroCancelledSym = termSym;
          this.feedbackHeadline.text = t.zeroCancelledHeadline;
          this.feedbackHeadline.style.color = '#6ee7b7';
          this.feedbackBody.text = t.zeroCancelledDetail(termSym);
          this.updateExpressionReadout();
          this.emitSync();
        }
      },
      onDrop: (dropped) => {
        const outOfBounds =
          Math.abs(dropped.position.x) > 0.36 ||
          Math.abs(dropped.position.z) > 0.24 ||
          dropped.position.y > 0.25;

        if (outOfBounds) {
          // Removed from workspace
          this.removeBlockById(blk.id);
          this.state.solved = false;
          this.syncTargetVisibility();
          soundFX.playSnap();
          this.updateExpressionReadout();
          this.emitSync();
          return;
        }

        // Check proximity to an opposite sign block for tactile zero-pair cancellation
        const partner = this.activeWorkspaceBlocks.find(
          (other) =>
            other.data.id !== blk.id &&
            other.data.term === blk.term &&
            other.data.sign === -blk.sign &&
            other.script.position.distanceTo(dropped.position) < 0.095
        );
        if (partner) {
          this.removeBlockById(partner.data.id);
          this.removeBlockById(blk.id);
          soundFX.playZeroCancel();
          const t = getBundle(this.lang).exercise;
          this.feedbackState = 'zeroCancelled';
          this.lastZeroCancelledSym = termSym;
          this.feedbackHeadline.text = t.zeroCancelledHeadline;
          this.feedbackHeadline.style.color = '#6ee7b7';
          this.feedbackBody.text = t.zeroCancelledDetail(termSym);
          this.updateExpressionReadout();
          this.emitSync();
          return;
        }

        // Snap cleanly onto workspace pad surface (y = 0)
        const nx = THREE.MathUtils.clamp(dropped.position.x, -0.26, 0.26);
        const nz = THREE.MathUtils.clamp(dropped.position.z, -0.14, 0.14);
        blk.position = [nx, 0, nz];
        dropped.setTarget(nx, 0, nz);
        soundFX.playSnap();
        this.emitSync();
      },
    });

    script.setTarget(blk.position[0], blk.position[1], blk.position[2], true);
    this.workspaceBlocksGroup.add(script);
    this.activeWorkspaceBlocks.push({data: blk, script});
  }

  private removeBlockById(id: string): void {
    this.state.workspaceBlocks = this.state.workspaceBlocks.filter((b) => b.id !== id);
    const idx = this.activeWorkspaceBlocks.findIndex((item) => item.data.id === id);
    if (idx >= 0) {
      const [removed] = this.activeWorkspaceBlocks.splice(idx, 1);
      removed.script.removeFromParent();
      removed.script.dispose();
    }
  }

  private cancelZeroPairs(emit: boolean): void {
    const t = getBundle(this.lang).exercise;
    if (!hasUncancelledZeroPairs(this.state.workspaceBlocks)) {
      this.feedbackState = 'alreadySimplified';
      this.feedbackHeadline.text = t.alreadySimplifiedHeadline;
      this.feedbackHeadline.style.color = '#cbd5e1';
      this.feedbackBody.text = t.alreadySimplifiedBody;
      return;
    }

    const counts = sumWorkspaceBlocks(this.state.workspaceBlocks);
    const simplified: WorkspaceBlockState[] = [];
    const cols: Array<{key: TermKey; x: number}> = [
      {key: 'x3', x: -0.20},
      {key: 'x2', x: -0.12},
      {key: 'x1', x: 0.04},
      {key: 'c0', x: 0.18},
    ];
    for (const col of cols) {
      const total = counts[col.key];
      if (total === 0) continue;
      const sign: 1 | -1 = total > 0 ? 1 : -1;
      for (let i = 0; i < Math.abs(total); i++) {
        simplified.push({
          id: `blk_${nextBlockUid++}`,
          term: col.key,
          sign,
          count: 1,
          position: [col.x, 0, (i - (Math.abs(total) - 1) / 2) * 0.08],
        });
      }
    }

    this.state.workspaceBlocks = simplified;
    soundFX.playZeroCancel();
    this.feedbackState = 'zeroCancelled';
    this.lastZeroCancelledSym = null;
    this.feedbackHeadline.text = t.zeroCancelledHeadline;
    this.feedbackHeadline.style.color = '#6ee7b7';
    this.feedbackBody.text = t.zeroCancelledSimple;
    this.rebuildWorkspaceBlocks();
    this.updateExpressionReadout();
    if (emit) this.emitSync();
  }

  private updateExpressionReadout(): void {
    if (this.demoActive) return;
    const t = getBundle(this.lang).exercise;
    const hasPairs = hasUncancelledZeroPairs(this.state.workspaceBlocks);
    const expr = hasPairs
      ? formatWorkspaceRaw(this.state.workspaceBlocks)
      : formatPolynomial(sumWorkspaceBlocks(this.state.workspaceBlocks));
    this.currentExprText.text = `${t.workspacePrefix} ${expr}`;
    this.simplifyBtn.setDisabledState(!hasPairs);
  }

  private checkAnswer(): void {
    const ex = EXERCISES[this.state.exerciseIndex] ?? EXERCISES[0];
    this.attemptCount += 1;
    this.feedbackState = 'checked';
    const result = evaluateExerciseAttempt(
      this.state.workspaceBlocks,
      ex,
      this.attemptCount,
      this.lang
    );

    this.feedbackHeadline.text = result.headline;
    this.feedbackBody.text = result.message;

    if (result.matched) {
      soundFX.playSuccess();
      this.state.solved = true;
      this.syncTargetVisibility();
      this.feedbackHeadline.style.color = EDU_PALETTE.successText;
      this.feedbackPanel.style.backgroundColor = '#064e3b';
      this.feedbackPanel.style.borderColor = '#34d399';
      this.hideRulePopup();
      this.emitSync();
    } else {
      soundFX.playTip();
      this.feedbackHeadline.style.color = EDU_PALETTE.warningText;
      this.feedbackPanel.style.backgroundColor = '#451a03';
      this.feedbackPanel.style.borderColor = '#fbbf24';
      if (result.rulePopup) {
        this.showRulePopup(result.rulePopup);
      }
    }
  }

  private showRulePopup(rule: RulePopup): void {
    this.activeRuleId = rule.id;
    this.ruleTitleText.text = rule.title;
    this.ruleFormulaText.text = rule.formula;
    this.ruleBodyText.text = rule.explanation;
    this.ruleTransition.show();
  }

  private hideRulePopup(): void {
    this.activeRuleId = null;
    this.ruleTransition.hide();
  }

  // ---- Pre-Exercise 1 Interactive Animation ----

  private startIntroDemo(): void {
    const t = getBundle(this.lang).exercise;
    this.hasPlayedIntroDemo = true;
    this.demoActive = true;
    this.demoTime = 0;
    this.demoPhase = -1;
    this.demoTargetVisible = false;
    this.hideRulePopup();

    // Temporarily populate target pedestal with the demo's own polynomial (x² + x)
    // so Exercise 1's target is never spoiled during the tutorial.
    this.rebuildTargetPedestal({x3: 0, x2: 1, x1: 1, c0: 0});
    this.syncTargetVisibility();

    this.workspaceBlocksGroup.visible = false;
    this.clearDemoProps();
    this.createDemoProps();
    this.demoGroup.visible = true;

    this.demoBtn.setText(t.skipDemoBtn);
    this.demoBtn.setIcon('skip_next');
    this.demoBtn.setVariant('active');

    this.exTitleText.text = t.demoHeadline;
    this.exPromptText.text = 'Demo: (x² + 2x) - x';
    this.feedbackHeadline.text = t.demoHeadline;
    this.feedbackHeadline.style.color = EDU_PALETTE.headerAccent;
    this.feedbackPanel.style.backgroundColor = '#0c2340';
    this.feedbackPanel.style.borderColor = '#38bdf8';
    this.feedbackBody.text = t.demoSteps[0];
    this.currentExprText.text = `${t.workspacePrefix} 0`;
    this.simplifyBtn.setDisabledState(true);
    this.updateDemoAnimation(0);
  }

  private finishIntroDemo(reloadEx1: boolean): void {
    if (!this.demoActive) return;
    this.demoActive = false;
    this.demoTargetVisible = false;
    this.clearDemoProps();
    this.demoGroup.visible = false;
    this.workspaceBlocksGroup.visible = true;

    const t = getBundle(this.lang).exercise;
    this.demoBtn.setText(t.demoBtn);
    this.demoBtn.setIcon('play_circle');
    this.demoBtn.setVariant('default');
    this.checkBtn.setVariant('active');

    if (reloadEx1) {
      this.loadExercise(0, false);
    } else {
      this.rebuildExerciseView(false);
    }
  }

  private createDemoProps(): void {
    const createBrick = (key: TermKey, sign: 1 | -1, label: string) => {
      const dims = TERM_DIMENSIONS[key];
      const color = sign > 0 ? TERM_COLORS[key].pos : TERM_COLORS[key].neg;
      const g = createAlgebraPrismGroup({
        width: dims.width * 0.86,
        height: dims.height * 0.86,
        depth: dims.depth * 0.86,
        colorHex: color,
        label,
        sign,
        maxAnisotropy: this.maxAnisotropy,
        withShadow: true,
      });
      g.xb = {pointerEvents: 'none'};
      g.visible = false;
      this.demoGroup.add(g);
      return g;
    };

    this.demoBrickX2 = createBrick('x2', 1, '+x²');
    this.demoBrickX1A = createBrick('x1', 1, '+x');
    this.demoBrickX1B = createBrick('x1', 1, '+x');
    this.demoBrickNegX = createBrick('x1', -1, '-x');

    this.demoCursorMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.016, 16, 16),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.92,
      })
    );
    this.demoCursorMesh.xb = {pointerEvents: 'none'};
    this.demoGroup.add(this.demoCursorMesh);

    const ringGeo = new THREE.RingGeometry(0.024, 0.042, 32);
    ringGeo.rotateX(-Math.PI / 2);
    this.demoCancelRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: 0x6ee7b7,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.demoCancelRing.xb = {pointerEvents: 'none'};
    this.demoGroup.add(this.demoCancelRing);
  }

  private clearDemoProps(): void {
    while (this.demoGroup.children.length > 0) {
      const ch = this.demoGroup.children[0];
      ch.removeFromParent();
      disposeObjectResources(ch);
    }
    this.demoBrickX2 = null;
    this.demoBrickX1A = null;
    this.demoBrickX1B = null;
    this.demoBrickNegX = null;
    this.demoCursorMesh = null;
    this.demoCancelRing = null;
  }

  private animateArcBrick(
    brick: THREE.Group | null,
    from: [number, number, number],
    to: [number, number, number],
    progress: number
  ): void {
    if (!brick) return;
    const e = easeInOutQuad(progress);
    const x = THREE.MathUtils.lerp(from[0], to[0], e);
    const z = THREE.MathUtils.lerp(from[2], to[2], e);
    const y = THREE.MathUtils.lerp(from[1], to[1], e) + Math.sin(e * Math.PI) * 0.09;
    brick.visible = true;
    brick.scale.setScalar(1);
    brick.position.set(x, y, z);
    if (this.demoCursorMesh) {
      this.demoCursorMesh.position.set(x, y + 0.065, z);
    }
  }

  private updateDemoAnimation(dt: number): void {
    this.demoTime += dt;
    const t = getBundle(this.lang).exercise;
    const time = this.demoTime;

    if (time >= 10.8) {
      this.finishIntroDemo(true);
      return;
    }

    const phase = time < 2.8 ? 0 : time < 5.5 ? 1 : time < 8.0 ? 2 : 3;
    if (phase !== this.demoPhase) {
      this.demoPhase = phase;
      this.feedbackBody.text = t.demoSteps[phase];

      if (phase === 0) {
        this.addModeBtn.setVariant('success');
        this.subModeBtn.setVariant('default');
        this.checkBtn.setVariant('active');
      } else if (phase === 1) {
        this.addModeBtn.setVariant('default');
        this.subModeBtn.setVariant('danger');
        this.checkBtn.setVariant('active');
      } else if (phase === 2) {
        this.addModeBtn.setVariant('default');
        this.subModeBtn.setVariant('danger');
        this.checkBtn.setVariant('active');
      } else {
        this.addModeBtn.setVariant('success');
        this.subModeBtn.setVariant('default');
        this.checkBtn.setVariant('success');
        this.feedbackHeadline.text = t.targetMatchedHeadline;
        this.feedbackHeadline.style.color = EDU_PALETTE.successText;
        this.demoTargetVisible = true;
        this.syncTargetVisibility();
        soundFX.playSuccess();
      }
    }

    if (this.demoCancelRing) {
      (this.demoCancelRing.material as THREE.MeshBasicMaterial).opacity = 0;
    }

    if (time < 1.0) {
      this.animateArcBrick(this.demoBrickX2, [-0.14, 0.02, 0.30], [-0.14, 0, 0], time / 1.0);
      this.currentExprText.text = `${t.workspacePrefix} x²`;
    } else if (time < 1.9) {
      this.demoBrickX2!.visible = true;
      this.demoBrickX2!.position.set(-0.14, 0, 0);
      this.animateArcBrick(this.demoBrickX1A, [-0.04, 0.02, 0.30], [0.02, 0, -0.04], (time - 1.0) / 0.9);
      this.currentExprText.text = `${t.workspacePrefix} x² + x`;
    } else if (time < 2.8) {
      this.demoBrickX2!.position.set(-0.14, 0, 0);
      this.demoBrickX1A!.visible = true;
      this.demoBrickX1A!.position.set(0.02, 0, -0.04);
      this.animateArcBrick(this.demoBrickX1B, [-0.04, 0.02, 0.30], [0.10, 0, -0.04], (time - 1.9) / 0.9);
      this.currentExprText.text = `${t.workspacePrefix} x² + 2x`;
    } else if (time < 3.6) {
      this.demoBrickX2!.position.set(-0.14, 0, 0);
      this.demoBrickX1A!.position.set(0.02, 0, -0.04);
      this.demoBrickX1B!.visible = true;
      this.demoBrickX1B!.position.set(0.10, 0, -0.04);
      if (this.demoCursorMesh) {
        this.demoCursorMesh.position.set(0.14, 0.08 + Math.sin(time * 8) * 0.015, 0.28);
      }
    } else if (time < 5.5) {
      this.animateArcBrick(this.demoBrickNegX, [0.14, 0.02, 0.30], [0.10, 0, 0.09], (time - 3.6) / 1.4);
      this.currentExprText.text = `${t.workspacePrefix} x² + 2x - x`;
    } else if (time < 8.0) {
      const cancelU = (time - 5.5) / 1.4;
      if (cancelU < 1) {
        const e = easeInOutQuad(cancelU);
        const nz = THREE.MathUtils.lerp(0.09, -0.04, e);
        this.demoBrickNegX!.visible = true;
        this.demoBrickNegX!.position.set(0.10, 0, nz);
        if (this.demoCursorMesh) {
          this.demoCursorMesh.position.set(0.10, 0.075, nz);
        }
      } else {
        const shrinkU = THREE.MathUtils.clamp((time - 6.9) / 0.7, 0, 1);
        const scale = Math.max(0.001, 1 - shrinkU);
        this.demoBrickX1B!.scale.setScalar(scale);
        this.demoBrickNegX!.scale.setScalar(scale);
        if (shrinkU >= 1) {
          this.demoBrickX1B!.visible = false;
          this.demoBrickNegX!.visible = false;
        }
        if (this.demoCancelRing) {
          this.demoCancelRing.position.set(0.10, 0.02, -0.04);
          this.demoCancelRing.scale.setScalar(1 + shrinkU * 2.2);
          (this.demoCancelRing.material as THREE.MeshBasicMaterial).opacity =
            (1 - shrinkU) * 0.85;
        }
        this.currentExprText.text = `${t.workspacePrefix} x² + x`;
      }
    } else {
      this.demoBrickX2!.position.set(-0.14, 0, 0);
      this.demoBrickX1A!.position.set(0.02, 0, -0.04);
      this.demoBrickX1B!.visible = false;
      this.demoBrickNegX!.visible = false;
      this.currentExprText.text = `${t.workspacePrefix} x² + x`;
      if (this.demoCursorMesh) {
        this.demoCursorMesh.position.set(0, 0.14 + Math.sin(time * 5) * 0.015, -0.22);
      }
    }
  }

  override update(): void {
    const dt = Math.min(xb.getDeltaTime(), 0.05);
    if (this.demoActive) {
      this.updateDemoAnimation(dt);
    }
    if (this.targetPedestal.visible && this.targetRevealScale < 0.999) {
      const alpha = 1 - Math.exp(-10 * dt);
      this.targetRevealScale = THREE.MathUtils.lerp(this.targetRevealScale, 1, alpha);
      if (this.targetRevealScale > 0.995) {
        this.targetRevealScale = 1;
      }
      this.targetPedestal.scale.setScalar(this.targetRevealScale);
      this.targetBlocksGroup.scale.setScalar(this.targetRevealScale);
    }
  }

  public setLanguage(lang: LanguageCode): void {
    this.lang = lang;
    const t = getBundle(lang).exercise;

    this.headerText.text = t.header;
    this.ruleCardBtn.setText(t.ruleCardBtn);
    this.demoBtn.setText(this.demoActive ? t.skipDemoBtn : t.demoBtn);
    this.addModeBtn.setText(t.addBtn);
    this.subModeBtn.setText(t.subBtn);
    this.simplifyBtn.setText(t.cancelPairsBtn);
    this.checkBtn.setText(t.checkBtn);
    this.resetBtn.setText(t.resetBtn);
    this.prevBtn.setText(t.prevBtn);
    this.nextBtn.setText(t.nextBtn);
    this.popupHeaderText.text = t.conceptPopupHeader;
    this.gotItBtn.setText(t.gotItBtn);

    if (this.demoActive) {
      this.exTitleText.text = t.demoHeadline;
      this.feedbackHeadline.text = this.demoPhase === 3 ? t.targetMatchedHeadline : t.demoHeadline;
      this.feedbackBody.text = t.demoSteps[Math.max(0, this.demoPhase)] ?? t.demoSteps[0];
      return;
    }

    const ex = EXERCISES[this.state.exerciseIndex] ?? EXERCISES[0];
    const locEx = t.exercises[this.state.exerciseIndex] ?? t.exercises[0];
    this.exTitleText.text = locEx?.title ?? ex.title;
    this.exPromptText.text = locEx?.prompt ?? ex.prompt;
    this.updateExpressionReadout();

    if (this.feedbackState === 'ready') {
      const readyMsg = ex.hintTopic === 'zeroPair' ? t.readyZeroPairBody : t.readyBody;
      this.feedbackHeadline.text = t.readyHeadline;
      this.feedbackBody.text = `${readyMsg}\n${t.targetHiddenNote}`;
    } else if (this.feedbackState === 'zeroCancelled') {
      this.feedbackHeadline.text = t.zeroCancelledHeadline;
      this.feedbackBody.text = this.lastZeroCancelledSym
        ? t.zeroCancelledDetail(this.lastZeroCancelledSym)
        : t.zeroCancelledSimple;
    } else if (this.feedbackState === 'alreadySimplified') {
      this.feedbackHeadline.text = t.alreadySimplifiedHeadline;
      this.feedbackBody.text = t.alreadySimplifiedBody;
    } else if (this.feedbackState === 'checked') {
      const result = evaluateExerciseAttempt(
        this.state.workspaceBlocks,
        ex,
        this.attemptCount,
        this.lang
      );
      this.feedbackHeadline.text = result.headline;
      this.feedbackBody.text = result.message;
    }

    if (this.rulePopupCard.visible && this.activeRuleId) {
      const rule = getLocalizedRule(this.activeRuleId, lang);
      this.ruleTitleText.text = rule.title;
      this.ruleFormulaText.text = rule.formula;
      this.ruleBodyText.text = rule.explanation;
    }
  }

  private emitSync(): void {
    this.onStateChange({
      ...this.state,
      workspaceBlocks: this.state.workspaceBlocks.map((b) => ({
        ...b,
        position: [...b.position] as [number, number, number],
      })),
    });
  }

  setWindowVisible(visible: boolean): void {
    this.visible = visible;
    if (!visible) {
      this.rulePopupCard.visible = false;
      if (this.demoActive) {
        this.finishIntroDemo(true);
      }
    } else if (
      !this.hasPlayedIntroDemo &&
      !this.demoActive &&
      !this.state.solved &&
      this.state.exerciseIndex === 0
    ) {
      this.startIntroDemo();
    }
  }

  override dispose(): void {
    this.clearDemoProps();
    disposeObjectResources(this.stageGroup);
  }
}
