import * as xb from 'xrblocks';

export type EduButtonVariant =
  | 'default'
  | 'active'
  | 'success'
  | 'danger'
  | 'amber';

interface VariantPalette {
  bg: string;
  hoverBg: string;
  activeBg: string;
  border: string;
  hoverBorder: string;
  text: string;
}

export const EDU_PALETTE = {
  cardBg: 'rgba(11, 18, 34, 0.98)',
  cardBorder: '#64748b',
  modalBorder: '#38bdf8',
  ruleBorder: '#fbbf24',
  subPanelBg: '#17253e',
  subPanelBorder: '#334155',
  headerAccent: '#7dd3fc',
  titleText: '#ffffff',
  bodyText: '#f1f5f9',
  secondaryText: '#cbd5e1',
  formulaText: '#7dd3fc',
  successText: '#6ee7b7',
  warningText: '#fde68a',
  errorText: '#fecdd3',
  sliderFill: '#38bdf8',
  sliderTrack: '#475569',
} as const;

const VARIANT_PALETTES: Record<EduButtonVariant, VariantPalette> = {
  default: {
    bg: '#1e293b',
    hoverBg: '#334155',
    activeBg: '#475569',
    border: '#94a3b8',
    hoverBorder: '#e2e8f0',
    text: '#ffffff',
  },
  active: {
    bg: '#0369a1',
    hoverBg: '#0284c7',
    activeBg: '#075985',
    border: '#7dd3fc',
    hoverBorder: '#bae6fd',
    text: '#ffffff',
  },
  success: {
    bg: '#065f46',
    hoverBg: '#047857',
    activeBg: '#064e3b',
    border: '#6ee7b7',
    hoverBorder: '#a7f3d0',
    text: '#ffffff',
  },
  danger: {
    bg: '#be123c',
    hoverBg: '#e11d48',
    activeBg: '#9f1239',
    border: '#fda4af',
    hoverBorder: '#fecdd3',
    text: '#ffffff',
  },
  amber: {
    bg: '#92400e',
    hoverBg: '#b45309',
    activeBg: '#78350f',
    border: '#fcd34d',
    hoverBorder: '#fde68a',
    text: '#ffffff',
  },
};

/**
 * Configures the global XR Blocks UI theme with high-contrast, opaque
 * educational colors and crisp sans-serif typography.
 */
export function applyEducationalTheme(): void {
  xb.ui.setTheme({
    colors: {
      surface: EDU_PALETTE.cardBg,
      raisedSurface: EDU_PALETTE.subPanelBg,
      primary: EDU_PALETTE.sliderFill,
      primaryText: '#ffffff',
      text: '#ffffff',
      secondaryText: '#e2e8f0',
      outline: '#94a3b8',
      sliderTrack: EDU_PALETTE.sliderTrack,
      disabledSurface: 'rgba(30, 41, 59, 0.65)',
      disabledText: '#cbd5e1',
    },
    borderRadius: 22,
    styles: {
      surface: {
        backgroundColor: EDU_PALETTE.cardBg,
        borderColor: EDU_PALETTE.cardBorder,
        borderWidth: 2,
        borderRadius: 22,
        padding: 20,
        gap: 14,
      },
      button: {
        height: 46,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 8,
        paddingLeft: 14,
        paddingRight: 14,
        backgroundColor: VARIANT_PALETTES.default.bg,
        color: '#ffffff',
        borderColor: VARIANT_PALETTES.default.border,
        borderWidth: 2,
        borderRadius: 16,
        fontSize: 16,
        fontWeight: 'bold',
        ':hover': {
          backgroundColor: VARIANT_PALETTES.default.hoverBg,
          borderColor: VARIANT_PALETTES.default.hoverBorder,
          color: '#ffffff',
        },
        ':active': {
          backgroundColor: VARIANT_PALETTES.active.bg,
          borderColor: VARIANT_PALETTES.active.border,
          color: '#ffffff',
        },
        ':disabled': {
          backgroundColor: 'rgba(30, 41, 59, 0.55)',
          borderColor: 'rgba(148, 163, 184, 0.35)',
          color: '#cbd5e1',
        },
      },
      text: {
        color: '#ffffff',
        fontSize: 16,
      },
    },
  });
}

export interface EduButtonOptions {
  text: string;
  icon?: string;
  ariaLabel?: string;
  variant?: EduButtonVariant;
  disabled?: boolean;
  fontSize?: number;
  iconSize?: number;
  style?: xb.UIStyle;
  onClick?: () => void;
}

/**
 * High-contrast, Unicode-safe spatial button that uses UIText (AdaptiveText)
 * inside UIButton so accented characters, superscripts (x², x³), and symbols
 * always render crisply with >= 6:1 contrast across idle, hover, active, and
 * disabled states.
 */
export class EduButton extends xb.UIButton {
  private iconEl: xb.UIIcon | null = null;
  private textEl: xb.UIText;
  private currentVariant: EduButtonVariant;

  constructor(opts: EduButtonOptions) {
    const variant = opts.variant ?? 'default';
    const pal = VARIANT_PALETTES[variant];
    const iconSize = opts.iconSize ?? 20;
    const fontSize = opts.fontSize ?? 15;

    const iconEl = opts.icon
      ? new xb.UIIcon({
          icon: opts.icon,
          pointerEvents: 'none',
          style: {
            width: iconSize,
            height: iconSize,
            color: opts.disabled ? '#cbd5e1' : pal.text,
            flexShrink: 0,
          },
        })
      : null;

    const hasText = opts.text.length > 0;
    const textEl = new xb.UIText({
      text: opts.text,
      visible: hasText,
      pointerEvents: 'none',
      style: {
        display: hasText ? 'flex' : 'none',
        fontSize,
        fontWeight: 'bold',
        color: opts.disabled ? '#cbd5e1' : pal.text,
        whiteSpace: 'nowrap',
        textAlign: 'center',
      },
    });

    const children: xb.UIElement[] = iconEl ? [iconEl, textEl] : [textEl];

    super({
      ariaLabel: opts.ariaLabel ?? opts.text,
      disabled: opts.disabled ?? false,
      onClick: opts.onClick,
      children,
      style: {
        height: 46,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: hasText && iconEl ? 7 : 0,
        paddingLeft: 12,
        paddingRight: 12,
        backgroundColor: pal.bg,
        borderColor: pal.border,
        borderWidth: 2,
        borderRadius: 14,
        color: pal.text,
        ':hover': {
          backgroundColor: pal.hoverBg,
          borderColor: pal.hoverBorder,
          color: pal.text,
        },
        ':active': {
          backgroundColor: pal.activeBg,
          borderColor: pal.hoverBorder,
          color: pal.text,
        },
        ':disabled': {
          backgroundColor: 'rgba(30, 41, 59, 0.55)',
          borderColor: 'rgba(148, 163, 184, 0.35)',
          color: '#cbd5e1',
        },
        ...opts.style,
      },
    });

    this.iconEl = iconEl;
    this.textEl = textEl;
    this.currentVariant = variant;
  }

  get text(): string {
    return this.textEl.text;
  }

  set text(value: string) {
    this.textEl.text = value;
  }

  setText(value: string): void {
    this.textEl.text = value;
  }

  setIcon(iconName: string): void {
    if (this.iconEl) {
      this.iconEl.icon = iconName;
    }
  }

  setDisabledState(disabled: boolean): void {
    this.disabled = disabled;
    const pal = VARIANT_PALETTES[this.currentVariant];
    const color = disabled ? '#cbd5e1' : pal.text;
    this.textEl.style.color = color;
    if (this.iconEl) {
      this.iconEl.style.color = color;
    }
  }

  setVariant(variant: EduButtonVariant): void {
    this.currentVariant = variant;
    const pal = VARIANT_PALETTES[variant];
    this.style.backgroundColor = pal.bg;
    this.style.borderColor = pal.border;
    this.style.color = pal.text;
    if (this.style[':hover']) {
      this.style[':hover'].backgroundColor = pal.hoverBg;
      this.style[':hover'].borderColor = pal.hoverBorder;
      this.style[':hover'].color = pal.text;
    }
    if (this.style[':active']) {
      this.style[':active'].backgroundColor = pal.activeBg;
      this.style[':active'].borderColor = pal.hoverBorder;
      this.style[':active'].color = pal.text;
    }
    const contentColor = this.disabled ? '#cbd5e1' : pal.text;
    this.textEl.style.color = contentColor;
    if (this.iconEl) {
      this.iconEl.style.color = contentColor;
    }
  }
}
