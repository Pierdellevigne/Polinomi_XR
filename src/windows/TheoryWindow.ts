import * as THREE from 'three';
import * as xb from 'xrblocks';
import type {PolynomialCoeffs, TheoryMode, TheorySyncState} from '../shared/protocol.ts';
import {
  THEORY_TOPICS,
  formatPolynomial,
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
import {drawPolynomial2DGraph} from '../three/proceduralTextures.ts';
import {soundFX} from '../audio/soundEffects.ts';
import {EDU_PALETTE, EduButton} from '../ui/eduTheme.ts';

export class TheoryWindow extends xb.Script {
  public readonly card: xb.UICard;
  public readonly stageGroup = new THREE.Group();

  private state: TheorySyncState = {
    topicIndex: 0,
    mode: '3d',
    coeffs: {x3: 0, x2: 1, x1: 2, c0: 1},
  };
  private lang: LanguageCode = 'en';
  private onStateChange: (state: TheorySyncState) => void;
  private maxAnisotropy: number;

  // UI elements
  private headerText!: xb.UIText;
  private topicTitleText!: xb.UIText;
  private topicSummaryText!: xb.UIText;
  private keyRuleText!: xb.UIText;
  private polyExprText!: xb.UIText;
  private modeButton!: EduButton;
  private prevBtn!: EduButton;
  private nextBtn!: EduButton;
  private x2LabelText!: xb.UIText;
  private x1LabelText!: xb.UIText;
  private c0LabelText!: xb.UIText;
  private x2ValueText!: xb.UIText;
  private x1ValueText!: xb.UIText;
  private c0ValueText!: xb.UIText;
  private x2Slider!: xb.UISlider;
  private x1Slider!: xb.UISlider;
  private c0Slider!: xb.UISlider;

  // 2D & 3D stage visualizers
  private canvas2D: HTMLCanvasElement;
  private texture2D: THREE.CanvasTexture;
  private panel2DCard!: xb.UICard;
  private panel2DTitleText!: xb.UIText;
  private panel2DImage!: xb.UIImage;
  private pedestal3D!: THREE.Group;
  private blocks3DContainer = new THREE.Group();

  constructor(
    maxAnisotropy: number,
    onStateChange: (state: TheorySyncState) => void
  ) {
    super();
    this.maxAnisotropy = maxAnisotropy;
    this.onStateChange = onStateChange;

    this.canvas2D = document.createElement('canvas');
    this.canvas2D.width = 768;
    this.canvas2D.height = 460;
    this.texture2D = new THREE.CanvasTexture(this.canvas2D);
    this.texture2D.colorSpace = THREE.SRGBColorSpace;
    this.texture2D.minFilter = THREE.LinearFilter;
    this.texture2D.magFilter = THREE.LinearFilter;
    this.texture2D.generateMipmaps = false;
    this.texture2D.anisotropy = maxAnisotropy;

    this.card = this.buildCard();
    this.card.position.set(-0.46, 1.32, -1.16);
    this.card.rotation.y = 0.14;
    this.add(this.card);

    this.stageGroup.position.set(0.30, 1.04, -1.16);
    this.add(this.stageGroup);
    this.buildStage();
    this.refreshView(false);
  }

  private buildCard(): xb.UICard {
    this.topicTitleText = new xb.UIText({
      text: THEORY_TOPICS[0].title,
      style: {fontSize: 22, fontWeight: 'bold', color: EDU_PALETTE.titleText},
    });
    this.topicSummaryText = new xb.UIText({
      text: THEORY_TOPICS[0].summary,
      style: {fontSize: 16, lineHeight: 1.40, color: EDU_PALETTE.bodyText},
    });
    this.keyRuleText = new xb.UIText({
      text: THEORY_TOPICS[0].keyRule,
      style: {
        fontSize: 15,
        lineHeight: 1.38,
        color: '#e0f2fe',
        padding: 12,
        borderRadius: 12,
        backgroundColor: EDU_PALETTE.subPanelBg,
        borderColor: '#38bdf8',
        borderWidth: 1.5,
      },
    });
    this.polyExprText = new xb.UIText({
      text: 'P(x) = x² + 2x + 1',
      style: {
        fontSize: 21,
        fontWeight: 'bold',
        textAlign: 'center',
        color: EDU_PALETTE.formulaText,
      },
    });
    this.modeButton = new EduButton({
      text: 'Mode: 3D Model',
      icon: 'view_in_ar',
      variant: 'active',
      fontSize: 15,
      onClick: () => {
        soundFX.playSnap();
        this.state.mode = this.state.mode === '3d' ? '2d' : '3d';
        this.refreshView(true);
      },
    });

    this.x2ValueText = new xb.UIText({
      text: '1',
      style: {fontSize: 16, fontWeight: 'bold', color: EDU_PALETTE.headerAccent},
    });
    this.x1ValueText = new xb.UIText({
      text: '2',
      style: {fontSize: 16, fontWeight: 'bold', color: EDU_PALETTE.headerAccent},
    });
    this.c0ValueText = new xb.UIText({
      text: '1',
      style: {fontSize: 16, fontWeight: 'bold', color: EDU_PALETTE.headerAccent},
    });

    this.x2Slider = new xb.UISlider({
      ariaLabel: 'Coefficient of x squared',
      min: -2,
      max: 3,
      step: 1,
      value: 1,
      style: {width: '100%', height: 26},
      onInput: (val) => {
        this.state.coeffs.x2 = val;
        this.refreshView(true);
      },
    });
    this.x1Slider = new xb.UISlider({
      ariaLabel: 'Coefficient of x',
      min: -3,
      max: 3,
      step: 1,
      value: 2,
      style: {width: '100%', height: 26},
      onInput: (val) => {
        this.state.coeffs.x1 = val;
        this.refreshView(true);
      },
    });
    this.c0Slider = new xb.UISlider({
      ariaLabel: 'Constant term',
      min: -3,
      max: 3,
      step: 1,
      value: 1,
      style: {width: '100%', height: 26},
      onInput: (val) => {
        this.state.coeffs.c0 = val;
        this.refreshView(true);
      },
    });

    this.x2LabelText = new xb.UIText({
      text: 'x² term (a)',
      style: {fontSize: 15, fontWeight: 'medium', color: EDU_PALETTE.bodyText},
    });
    this.x1LabelText = new xb.UIText({
      text: 'x term (b)',
      style: {fontSize: 15, fontWeight: 'medium', color: EDU_PALETTE.bodyText},
    });
    this.c0LabelText = new xb.UIText({
      text: 'Constant (c)',
      style: {fontSize: 15, fontWeight: 'medium', color: EDU_PALETTE.bodyText},
    });

    const sliderRow = (labelText: xb.UIText, valText: xb.UIText, slider: xb.UISlider) =>
      new xb.UIPanel({
        style: {width: '100%', flexDirection: 'column', gap: 4},
        children: [
          new xb.UIPanel({
            style: {
              width: '100%',
              flexDirection: 'row',
              justifyContent: 'space-between',
            },
            children: [labelText, valText],
          }),
          slider,
        ],
      });

    this.headerText = new xb.UIText({
      text: 'POLYNOMIAL THEORY',
      style: {fontSize: 15, fontWeight: 'bold', color: EDU_PALETTE.headerAccent},
    });
    this.prevBtn = new EduButton({
      text: 'Prev',
      icon: 'chevron_left',
      variant: 'default',
      style: {flexGrow: 1},
      onClick: () => {
        soundFX.playSnap();
        const idx =
          (this.state.topicIndex - 1 + THEORY_TOPICS.length) %
          THEORY_TOPICS.length;
        this.selectTopic(idx);
      },
    });
    this.nextBtn = new EduButton({
      text: 'Next Topic',
      icon: 'chevron_right',
      variant: 'default',
      style: {flexGrow: 1},
      onClick: () => {
        soundFX.playSnap();
        const idx = (this.state.topicIndex + 1) % THEORY_TOPICS.length;
        this.selectTopic(idx);
      },
    });

    return new xb.UICard({
      size: {width: 0.60, height: 'auto'},
      manipulation: true,
      edge: true,
      style: {
        flexDirection: 'column',
        gap: 12,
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
            gap: 8,
          },
          children: [this.headerText, this.modeButton],
        }),
        this.topicTitleText,
        this.topicSummaryText,
        this.keyRuleText,
        new xb.UIPanel({
          style: {
            width: '100%',
            flexDirection: 'row',
            gap: 8,
          },
          children: [this.prevBtn, this.nextBtn],
        }),
        this.polyExprText,
        sliderRow(this.x2LabelText, this.x2ValueText, this.x2Slider),
        sliderRow(this.x1LabelText, this.x1ValueText, this.x1Slider),
        sliderRow(this.c0LabelText, this.c0ValueText, this.c0Slider),
      ],
    });
  }

  private buildStage(): void {
    // 3D pedestal
    this.pedestal3D = createPedestalStand(
      'POLYNOMIAL 3D MODEL',
      0.72,
      0.52,
      0x38bdf8,
      this.maxAnisotropy
    );
    this.stageGroup.add(this.pedestal3D);
    this.stageGroup.add(this.blocks3DContainer);

    // 2D Graph & Tiles Spatial Plate (objectFit: 'fill' avoids XR Blocks texture cloning so live slider updates render)
    this.panel2DImage = new xb.UIImage({
      src: this.texture2D,
      ariaLabel: '2D Polynomial Graph and Algebra Tiles',
      pointerEvents: 'none',
      style: {
        width: '100%',
        height: 414,
        objectFit: 'fill',
        borderRadius: 10,
      },
    });
    this.panel2DTitleText = new xb.UIText({
      text: '2D CARTESIAN CURVE & ALGEBRA TILES',
      pointerEvents: 'none',
      style: {
        fontSize: 15,
        fontWeight: 'bold',
        textAlign: 'center',
        color: EDU_PALETTE.headerAccent,
      },
    });
    this.panel2DCard = new xb.UICard({
      size: {width: 0.72, height: 'auto'},
      manipulation: true,
      edge: true,
      style: {
        padding: 14,
        gap: 10,
        backgroundColor: EDU_PALETTE.cardBg,
        borderColor: EDU_PALETTE.modalBorder,
        borderWidth: 2,
      },
      children: [
        this.panel2DTitleText,
        this.panel2DImage,
      ],
    });
    this.panel2DCard.position.set(0, 0.34, 0);
    this.stageGroup.add(this.panel2DCard);
  }

  private selectTopic(index: number): void {
    const topic = THEORY_TOPICS[index];
    this.state = {
      ...this.state,
      topicIndex: index,
      coeffs: {...topic.defaultCoeffs},
    };
    this.refreshView(true);
  }

  public applySyncState(sync: TheorySyncState): void {
    this.state = {
      topicIndex: sync.topicIndex,
      mode: sync.mode,
      coeffs: {...sync.coeffs},
    };
    this.refreshView(false);
  }

  public setLanguage(lang: LanguageCode): void {
    this.lang = lang;
    this.refreshView(false);
  }

  private refreshView(emitSync: boolean): void {
    const t = getBundle(this.lang).theory;
    const topic = t.topics[this.state.topicIndex] ?? t.topics[0];
    this.headerText.text = t.header;
    this.prevBtn.setText(t.prev);
    this.nextBtn.setText(t.nextTopic);
    this.x2LabelText.text = t.termX2;
    this.x1LabelText.text = t.termX1;
    this.c0LabelText.text = t.termC0;

    this.topicTitleText.text = topic.title;
    this.topicSummaryText.text = topic.summary;
    this.keyRuleText.text = topic.keyRule;
    this.polyExprText.text = `P(x) = ${formatPolynomial(this.state.coeffs)}`;

    this.x2ValueText.text = String(this.state.coeffs.x2);
    this.x1ValueText.text = String(this.state.coeffs.x1);
    this.c0ValueText.text = String(this.state.coeffs.c0);
    this.x2Slider.value = this.state.coeffs.x2;
    this.x1Slider.value = this.state.coeffs.x1;
    this.c0Slider.value = this.state.coeffs.c0;

    const mode: TheoryMode = this.state.mode;
    this.modeButton.setText(mode === '3d' ? t.mode3D : t.mode2D);
    this.modeButton.setIcon(mode === '3d' ? 'view_in_ar' : 'show_chart');

    this.pedestal3D.visible = mode === '3d';
    this.blocks3DContainer.visible = mode === '3d';
    this.panel2DCard.visible = mode === '2d';
    this.panel2DTitleText.text = `${t.mode2D.toUpperCase()} · ${t.tiles2DTitle.toUpperCase()}`;

    drawPolynomial2DGraph(this.canvas2D, this.state.coeffs, this.texture2D, t.tiles2DTitle);
    this.rebuild3DBlocks(this.state.coeffs);

    if (emitSync) {
      this.onStateChange({
        topicIndex: this.state.topicIndex,
        mode: this.state.mode,
        coeffs: {...this.state.coeffs},
      });
    }
  }

  private rebuild3DBlocks(coeffs: PolynomialCoeffs): void {
    while (this.blocks3DContainer.children.length > 0) {
      const child = this.blocks3DContainer.children[0];
      child.removeFromParent();
      disposeObjectResources(child);
    }

    const columns: Array<{key: TermKey; label: string; colX: number}> = [
      {key: 'x3', label: 'x³', colX: -0.25},
      {key: 'x2', label: 'x²', colX: -0.10},
      {key: 'x1', label: 'x', colX: 0.10},
      {key: 'c0', label: '1', colX: 0.24},
    ];

    for (const col of columns) {
      const count = coeffs[col.key];
      if (count === 0) continue;
      const sign: 1 | -1 = count > 0 ? 1 : -1;
      const absCount = Math.abs(count);
      const dims = TERM_DIMENSIONS[col.key];
      const colorHex = sign > 0 ? TERM_COLORS[col.key].pos : TERM_COLORS[col.key].neg;
      const displayLabel = sign > 0 ? col.label : `-${col.label}`;

      for (let i = 0; i < absCount; i++) {
        const block = createAlgebraPrismGroup({
          width: dims.width,
          height: dims.height,
          depth: dims.depth,
          colorHex,
          label: displayLabel,
          sign,
          maxAnisotropy: this.maxAnisotropy,
          withShadow: i === 0,
        });
        const stackY = i * dims.height;
        block.position.set(col.colX, stackY, 0);
        this.blocks3DContainer.add(block);
      }
    }
  }

  setWindowVisible(visible: boolean): void {
    this.visible = visible;
  }

  override dispose(): void {
    this.texture2D.dispose();
    disposeObjectResources(this.stageGroup);
  }
}
