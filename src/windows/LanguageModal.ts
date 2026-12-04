import * as xb from 'xrblocks';
import {
  SUPPORTED_LANGUAGES,
  getBundle,
  type LanguageCode,
} from '../i18n/translations.ts';
import {soundFX} from '../audio/soundEffects.ts';
import {EDU_PALETTE, EduButton} from '../ui/eduTheme.ts';

export class LanguageModal extends xb.Script {
  public readonly card: xb.UICard;
  private transition!: xb.VisibilityTransition;
  private titleText!: xb.UIText;
  private closeBtn!: EduButton;
  private langButtons = new Map<LanguageCode, EduButton>();
  private currentLang: LanguageCode;

  constructor(
    initialLang: LanguageCode,
    onSelectLanguage: (lang: LanguageCode) => void
  ) {
    super();
    this.currentLang = initialLang;
    const t = getBundle(initialLang);

    this.titleText = new xb.UIText({
      text: t.nav.langModalTitle,
      style: {fontSize: 16, fontWeight: 'bold', color: EDU_PALETTE.headerAccent},
    });
    this.closeBtn = new EduButton({
      text: t.nav.close,
      icon: 'close',
      variant: 'default',
      fontSize: 15,
      onClick: () => this.hide(),
    });

    const buttonsRow1: EduButton[] = [];
    const buttonsRow2: EduButton[] = [];

    SUPPORTED_LANGUAGES.forEach((meta, idx) => {
      const btn = new EduButton({
        text: `${meta.shortLabel} · ${meta.nativeName}`,
        variant: meta.code === initialLang ? 'active' : 'default',
        fontSize: 15,
        style: {flexGrow: 1, flexBasis: 0, height: 48},
        onClick: () => {
          soundFX.playSnap();
          this.setLanguage(meta.code);
          onSelectLanguage(meta.code);
          this.hide();
        },
      });
      this.langButtons.set(meta.code, btn);
      if (idx < 3) buttonsRow1.push(btn);
      else buttonsRow2.push(btn);
    });

    this.card = new xb.UICard({
      size: {width: 0.72, height: 'auto'},
      manipulation: true,
      edge: true,
      style: {
        flexDirection: 'column',
        gap: 12,
        padding: 18,
        backgroundColor: EDU_PALETTE.cardBg,
        borderColor: EDU_PALETTE.modalBorder,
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
          children: [this.titleText, this.closeBtn],
        }),
        new xb.UIPanel({
          style: {width: '100%', flexDirection: 'row', gap: 10},
          children: buttonsRow1,
        }),
        new xb.UIPanel({
          style: {width: '100%', flexDirection: 'row', gap: 10},
          children: buttonsRow2,
        }),
      ],
    });
    // Positioned cleanly in the open center-right area so it never overlaps the left control card
    this.card.position.set(0.24, 1.50, -0.98);
    this.card.visible = false;
    this.transition = new xb.VisibilityTransition({duration: 0.2});
    this.card.add(this.transition);
    this.add(this.card);

    this.setLanguage(initialLang);
  }

  setLanguage(lang: LanguageCode): void {
    this.currentLang = lang;
    const t = getBundle(lang);
    this.titleText.text = t.nav.langModalTitle;
    this.closeBtn.setText(t.nav.close);

    for (const [code, btn] of this.langButtons.entries()) {
      btn.setVariant(code === this.currentLang ? 'active' : 'default');
    }
  }

  toggle(): void {
    this.transition.toggle();
  }

  hide(): void {
    this.transition.hide();
  }
}
