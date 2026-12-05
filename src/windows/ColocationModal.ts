import * as xb from 'xrblocks';
import type {RoomSummary} from '../shared/protocol.ts';
import {soundFX} from '../audio/soundEffects.ts';
import {getBundle, type LanguageCode} from '../i18n/translations.ts';
import {EDU_PALETTE, EduButton} from '../ui/eduTheme.ts';

export interface ColocationDrawerCallbacks {
  onHostRoom: (customCode?: string) => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onAlignMyView: () => void;
  onAlignAllViews: () => void;
  onRefreshRooms: () => void;
}

function setElementVisible(el: xb.UIElement, visible: boolean): void {
  el.visible = visible;
  el.style.display = visible ? 'flex' : 'none';
}

export class ColocationModal extends xb.Script {
  public readonly card: xb.UICard;
  private callbacks: ColocationDrawerCallbacks;
  private lang: LanguageCode = 'en';
  private transition!: xb.VisibilityTransition;
  private headerText!: xb.UIText;
  private closeBtn!: EduButton;
  private statusText!: xb.UIText;
  private roomBannerPanel!: xb.UIPanel;
  private roomCodeDisplayText!: xb.UIText;
  private roomBannerSubText!: xb.UIText;
  private lanUrlText!: xb.UIText;
  private roomsText!: xb.UIText;
  private codeInput!: xb.UITextInput;
  private keypadToggleBtn!: EduButton;
  private keypadPanel!: xb.UIPanel;
  private keypadVisible = false;
  private releaseNativeKeyboard: (() => void) | null = null;

  private hostBtn!: EduButton;
  private joinBtn!: EduButton;
  private leaveBtn!: EduButton;
  private refreshBtn!: EduButton;
  private alignMyViewBtn!: EduButton;
  private alignAllBtn!: EduButton;
  private quickJoinBtn!: EduButton;
  private firstDiscoveredRoomCode = '';

  private latestUrls: string[] = [];
  private latestConn = {
    connected: true,
    roomCode: null as string | null,
    isHost: false,
    peerCount: 1,
  };
  private latestRooms: RoomSummary[] = [];

  private onDocumentKeyDown = (event: KeyboardEvent): void => {
    if (!this.card.visible || (!this.keypadVisible && !this.codeInput.focused)) return;
    if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;

    const activeEl = document.activeElement;
    const isNativeInputFocused =
      activeEl instanceof HTMLElement &&
      (activeEl.matches('input, textarea, select') || activeEl.isContentEditable);

    // If the native hidden <input> has focus, let it handle standard typing
    // (avoid double characters), except ensure Escape closes the keypad.
    if (isNativeInputFocused) {
      if (event.key === 'Escape') {
        this.setKeypadVisible(false);
      }
      return;
    }

    if (/^[a-zA-Z0-9]$/.test(event.key)) {
      event.preventDefault();
      event.stopPropagation();
      this.appendKeypadChar(event.key.toUpperCase());
    } else if (event.key === 'Backspace') {
      event.preventDefault();
      event.stopPropagation();
      this.backspaceCode();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      event.stopPropagation();
      this.submitCodeFromInput();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.setKeypadVisible(false);
    }
  };

  private onDocumentImeSync = (event: Event): void => {
    if (!this.card.visible) return;
    const activeEl = document.activeElement;
    if (!(activeEl instanceof HTMLInputElement)) return;
    if (activeEl.getAttribute('aria-label') !== 'Room code') return;

    // Android / Meta Quest IME sometimes updates composition data or .value via
    // beforeinput/compositionupdate without firing a clean input event.
    const inputData = (event as {data?: unknown}).data;
    const rawData = typeof inputData === 'string' ? inputData : '';
    queueMicrotask(() => {
      const candidate = activeEl.value || rawData;
      const cleaned = this.sanitizeCode(candidate);
      if (cleaned !== this.codeInput.value && candidate.length > 0) {
        this.codeInput.value = cleaned;
      }
    });
  };

  constructor(callbacks: ColocationDrawerCallbacks) {
    super();
    this.callbacks = callbacks;

    const t = getBundle(this.lang).colocation;
    this.statusText = new xb.UIText({
      text: t.connectedSolo,
      style: {fontSize: 16, fontWeight: 'bold', color: EDU_PALETTE.titleText},
    });

    this.roomCodeDisplayText = new xb.UIText({
      text: 'ROOM CODE: ----',
      style: {
        fontSize: 24,
        fontWeight: 'bold',
        color: EDU_PALETTE.successText,
        textAlign: 'center',
      },
    });
    this.roomBannerSubText = new xb.UIText({
      text: t.noOtherRooms,
      style: {
        fontSize: 13,
        color: EDU_PALETTE.secondaryText,
        textAlign: 'center',
      },
    });
    this.roomBannerPanel = new xb.UIPanel({
      style: {
        width: '100%',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 4,
        padding: 12,
        borderRadius: 14,
        backgroundColor: '#064e3b',
        borderColor: EDU_PALETTE.successText,
        borderWidth: 2,
      },
      children: [this.roomCodeDisplayText, this.roomBannerSubText],
    });
    setElementVisible(this.roomBannerPanel, false);

    this.lanUrlText = new xb.UIText({
      text: `${t.questUrlPrefix} ${typeof window !== 'undefined' ? window.location.origin : '…'}`,
      style: {fontSize: 14, color: EDU_PALETTE.secondaryText},
    });
    this.roomsText = new xb.UIText({
      text: t.noOtherRooms,
      style: {fontSize: 15, color: EDU_PALETTE.headerAccent},
    });
    this.codeInput = new xb.UITextInput({
      ariaLabel: 'Room code',
      placeholder: t.roomPlaceholder,
      maxLength: 6,
      onInput: (value) => {
        const cleaned = this.sanitizeCode(value);
        if (cleaned !== value) {
          this.codeInput.value = cleaned;
        }
      },
      onFocus: () => {
        soundFX.playSnap();
        if (this.shouldUseSpatialKeypadByDefault()) {
          this.setKeypadVisible(true);
        }
      },
      onSubmit: () => {
        this.submitCodeFromInput();
      },
      style: {
        flexGrow: 1,
        flexBasis: 0,
        minWidth: 0,
        minHeight: 52,
        height: 52,
        fontSize: 20,
        backgroundColor: EDU_PALETTE.subPanelBg,
        color: '#ffffff',
        borderColor: '#64748b',
        borderWidth: 1.5,
        borderRadius: 12,
        paddingLeft: 14,
        paddingRight: 14,
      },
    });

    this.keypadToggleBtn = new EduButton({
      text: '',
      icon: 'keyboard',
      ariaLabel: 'Toggle keypad',
      variant: 'default',
      iconSize: 24,
      style: {
        width: 52,
        height: 52,
        flexShrink: 0,
        paddingLeft: 0,
        paddingRight: 0,
      },
      onClick: () => {
        soundFX.playSnap();
        this.setKeypadVisible(!this.keypadVisible);
      },
    });
    this.keypadToggleBtn.xb = {preserveTextFocus: true};

    this.keypadPanel = this.buildSpatialKeypad();
    setElementVisible(this.keypadPanel, false);

    this.hostBtn = new EduButton({
      text: t.hostSpace,
      icon: 'wifi_tethering',
      variant: 'active',
      style: {flexGrow: 1},
      onClick: () => {
        soundFX.playSnap();
        this.setKeypadVisible(false);
        this.setPendingHost();
        const customCode = this.sanitizeCode(this.codeInput.value);
        callbacks.onHostRoom(customCode || undefined);
      },
    });
    this.joinBtn = new EduButton({
      text: t.joinCode,
      icon: 'login',
      variant: 'default',
      style: {flexGrow: 1},
      onClick: () => this.submitCodeFromInput(),
    });
    this.quickJoinBtn = new EduButton({
      text: t.joinCode,
      icon: 'group_add',
      variant: 'success',
      style: {width: '100%'},
      onClick: () => {
        if (this.firstDiscoveredRoomCode) {
          soundFX.playSnap();
          this.setKeypadVisible(false);
          this.setPendingJoin(this.firstDiscoveredRoomCode);
          callbacks.onJoinRoom(this.firstDiscoveredRoomCode);
        }
      },
    });
    setElementVisible(this.quickJoinBtn, false);

    this.leaveBtn = new EduButton({
      text: t.leaveRoom,
      icon: 'logout',
      variant: 'danger',
      style: {flexGrow: 1},
      onClick: () => {
        soundFX.playSnap();
        callbacks.onLeaveRoom();
      },
    });
    setElementVisible(this.leaveBtn, false);

    this.refreshBtn = new EduButton({
      text: t.refresh,
      icon: 'refresh',
      variant: 'default',
      onClick: () => {
        soundFX.playSnap();
        callbacks.onRefreshRooms();
      },
    });
    this.alignMyViewBtn = new EduButton({
      text: t.alignMyView,
      icon: 'my_location',
      variant: 'default',
      style: {flexGrow: 1},
      onClick: () => {
        soundFX.playSnap();
        callbacks.onAlignMyView();
      },
    });
    this.alignAllBtn = new EduButton({
      text: t.alignAllHeadsets,
      icon: 'center_focus_strong',
      variant: 'success',
      style: {flexGrow: 1},
      onClick: () => {
        soundFX.playSuccess();
        callbacks.onAlignAllViews();
      },
    });
    setElementVisible(this.alignAllBtn, false);

    this.headerText = new xb.UIText({
      text: t.header,
      style: {fontSize: 16, fontWeight: 'bold', color: EDU_PALETTE.headerAccent},
    });
    this.closeBtn = new EduButton({
      text: t.close,
      icon: 'close',
      variant: 'default',
      onClick: () => this.hide(),
    });

    this.card = new xb.UICard({
      size: {width: 0.64, height: 'auto'},
      manipulation: true,
      edge: true,
      style: {
        flexDirection: 'column',
        gap: 10,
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
          children: [this.headerText, this.closeBtn],
        }),
        this.statusText,
        this.roomBannerPanel,
        this.lanUrlText,
        new xb.UIPanel({
          style: {width: '100%', flexDirection: 'row', gap: 8},
          children: [this.hostBtn, this.leaveBtn],
        }),
        this.roomsText,
        this.quickJoinBtn,
        new xb.UIPanel({
          style: {
            width: '100%',
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
          },
          children: [this.codeInput, this.keypadToggleBtn],
        }),
        this.keypadPanel,
        new xb.UIPanel({
          style: {width: '100%', flexDirection: 'row', gap: 8},
          children: [this.joinBtn, this.refreshBtn],
        }),
        new xb.UIPanel({
          style: {width: '100%', flexDirection: 'row', gap: 8},
          children: [this.alignMyViewBtn, this.alignAllBtn],
        }),
      ],
    });
    this.card.position.set(0.24, 1.46, -0.92);
    this.card.visible = false;
    this.transition = new xb.VisibilityTransition({duration: 0.22});
    this.card.add(this.transition);
    this.add(this.card);
  }

  override init(): void {
    document.addEventListener('keydown', this.onDocumentKeyDown, true);
    document.addEventListener('beforeinput', this.onDocumentImeSync, true);
    document.addEventListener('compositionupdate', this.onDocumentImeSync, true);
    this.syncKeyboardSuppression();
  }

  override update(): void {
    if (this.card.visible) {
      this.syncKeyboardSuppression();
    }
  }

  override dispose(): void {
    document.removeEventListener('keydown', this.onDocumentKeyDown, true);
    document.removeEventListener('beforeinput', this.onDocumentImeSync, true);
    document.removeEventListener('compositionupdate', this.onDocumentImeSync, true);
    this.releaseNativeKeyboard?.();
    this.releaseNativeKeyboard = null;
  }

  private sanitizeCode(raw: string): string {
    return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  }

  private shouldUseSpatialKeypadByDefault(): boolean {
    const isPresenting = Boolean(xb.core.renderer?.xr?.isPresenting);
    const isQuestBrowser =
      typeof navigator !== 'undefined' &&
      /OculusBrowser|Quest|Android XR/i.test(navigator.userAgent);
    return isPresenting || isQuestBrowser;
  }

  private syncKeyboardSuppression(): void {
    const shouldSuppress = this.keypadVisible || this.shouldUseSpatialKeypadByDefault();
    if (shouldSuppress && !this.releaseNativeKeyboard) {
      this.releaseNativeKeyboard = this.codeInput.suppressNativeKeyboard();
    } else if (!shouldSuppress && this.releaseNativeKeyboard) {
      this.releaseNativeKeyboard();
      this.releaseNativeKeyboard = null;
    }
  }

  private buildSpatialKeypad(): xb.UIPanel {
    const rows = [
      ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
      ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
      ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
      ['Z', 'X', 'C', 'V', 'B', 'N', 'M'],
    ];

    const makeCharKey = (ch: string): EduButton => {
      const btn = new EduButton({
        text: ch,
        ariaLabel: `Key ${ch}`,
        variant: 'default',
        fontSize: 15,
        style: {
          flexGrow: 1,
          flexBasis: 0,
          height: 38,
          paddingLeft: 0,
          paddingRight: 0,
          borderRadius: 10,
        },
        onClick: () => this.appendKeypadChar(ch),
      });
      btn.xb = {preserveTextFocus: true};
      return btn;
    };

    const backspaceBtn = new EduButton({
      text: '',
      icon: 'backspace',
      ariaLabel: 'Backspace',
      variant: 'amber',
      iconSize: 18,
      style: {
        flexGrow: 1,
        flexBasis: 0,
        height: 38,
        paddingLeft: 0,
        paddingRight: 0,
        borderRadius: 10,
      },
      onClick: () => this.backspaceCode(),
    });
    backspaceBtn.xb = {preserveTextFocus: true};

    const clearBtn = new EduButton({
      text: 'CLR',
      ariaLabel: 'Clear room code',
      variant: 'danger',
      fontSize: 13,
      style: {
        flexGrow: 1.5,
        flexBasis: 0,
        height: 38,
        paddingLeft: 0,
        paddingRight: 0,
        borderRadius: 10,
      },
      onClick: () => this.clearCode(),
    });
    clearBtn.xb = {preserveTextFocus: true};

    const okBtn = new EduButton({
      text: 'OK',
      ariaLabel: 'Submit room code',
      variant: 'success',
      fontSize: 14,
      style: {
        flexGrow: 1.5,
        flexBasis: 0,
        height: 38,
        paddingLeft: 0,
        paddingRight: 0,
        borderRadius: 10,
      },
      onClick: () => this.submitCodeFromInput(),
    });
    okBtn.xb = {preserveTextFocus: true};

    const rowStyle: xb.UIStyle = {
      width: '100%',
      flexDirection: 'row',
      gap: 5,
    };

    const panel = new xb.UIPanel({
      style: {
        width: '100%',
        flexDirection: 'column',
        gap: 5,
        padding: 8,
        borderRadius: 14,
        backgroundColor: '#0f172a',
        borderColor: EDU_PALETTE.subPanelBorder,
        borderWidth: 1.5,
      },
      children: [
        new xb.UIPanel({
          style: rowStyle,
          children: rows[0].map(makeCharKey),
        }),
        new xb.UIPanel({
          style: rowStyle,
          children: rows[1].map(makeCharKey),
        }),
        new xb.UIPanel({
          style: rowStyle,
          children: [...rows[2].map(makeCharKey), backspaceBtn],
        }),
        new xb.UIPanel({
          style: rowStyle,
          children: [...rows[3].map(makeCharKey), clearBtn, okBtn],
        }),
      ],
    });
    panel.xb = {preserveTextFocus: true};
    return panel;
  }

  private setKeypadVisible(visible: boolean): void {
    this.keypadVisible = visible;
    setElementVisible(this.keypadPanel, visible);
    this.keypadToggleBtn.setVariant(visible ? 'active' : 'default');
    this.syncKeyboardSuppression();
  }

  private appendKeypadChar(ch: string): void {
    soundFX.playSnap();
    const current = this.sanitizeCode(this.codeInput.value);
    if (current.length >= 6) return;
    this.codeInput.value = current + ch;
  }

  private backspaceCode(): void {
    soundFX.playSnap();
    const current = this.codeInput.value;
    if (current.length > 0) {
      this.codeInput.value = current.slice(0, -1);
    }
  }

  private clearCode(): void {
    soundFX.playSnap();
    this.codeInput.value = '';
  }

  private submitCodeFromInput(): void {
    const code = this.sanitizeCode(this.codeInput.value);
    if (code) {
      soundFX.playSnap();
      this.setKeypadVisible(false);
      this.codeInput.blur();
      this.setPendingJoin(code);
      this.callbacks.onJoinRoom(code);
    } else if (this.firstDiscoveredRoomCode) {
      soundFX.playSnap();
      this.setKeypadVisible(false);
      this.codeInput.blur();
      this.setPendingJoin(this.firstDiscoveredRoomCode);
      this.callbacks.onJoinRoom(this.firstDiscoveredRoomCode);
    } else {
      soundFX.playTip();
      this.setError(getBundle(this.lang).colocation.emptyCodeHint);
    }
  }

  private setPendingHost(): void {
    const t = getBundle(this.lang).colocation;
    this.statusText.text = t.creatingRoom;
    this.statusText.style.color = EDU_PALETTE.headerAccent;
    this.hostBtn.setDisabledState(true);
    this.joinBtn.setDisabledState(true);
  }

  private setPendingJoin(code: string): void {
    this.statusText.text = `${code}…`;
    this.statusText.style.color = EDU_PALETTE.headerAccent;
    this.hostBtn.setDisabledState(true);
    this.joinBtn.setDisabledState(true);
  }

  toggle(): void {
    const opening = !this.card.visible;
    this.transition.toggle();
    if (opening) {
      this.syncKeyboardSuppression();
      this.callbacks.onRefreshRooms();
    } else {
      this.setKeypadVisible(false);
      this.codeInput.blur();
    }
  }

  show(): void {
    this.syncKeyboardSuppression();
    this.transition.show();
    this.callbacks.onRefreshRooms();
  }

  hide(): void {
    this.setKeypadVisible(false);
    this.codeInput.blur();
    this.transition.hide();
  }

  setCodeInput(code: string): void {
    this.codeInput.value = this.sanitizeCode(code);
  }

  setLanUrls(urls: string[]): void {
    this.latestUrls = urls;
    this.refreshShareUrl();
  }

  private refreshShareUrl(): void {
    const t = getBundle(this.lang).colocation;
    const base =
      this.latestUrls[0] ||
      (typeof window !== 'undefined' ? window.location.origin : '…');
    const url = this.latestConn.roomCode
      ? `${base}/?room=${this.latestConn.roomCode}`
      : base;
    this.lanUrlText.text = `${t.questUrlPrefix} ${url}`;
  }

  setConnectionState(connected: boolean, roomCode: string | null, isHost: boolean, peerCount: number): void {
    this.latestConn = {connected, roomCode, isHost, peerCount};
    const t = getBundle(this.lang).colocation;
    this.hostBtn.setDisabledState(false);
    this.joinBtn.setDisabledState(false);

    if (!roomCode) {
      this.statusText.text = connected ? t.connectedSolo : t.connecting;
      this.statusText.style.color = EDU_PALETTE.titleText;
      setElementVisible(this.roomBannerPanel, false);
      setElementVisible(this.hostBtn, true);
      setElementVisible(this.leaveBtn, false);
      setElementVisible(this.alignAllBtn, false);
    } else {
      const role = isHost ? t.hostRole : t.guestRole;
      this.statusText.text = t.roomStatus(roomCode, role, peerCount);
      this.statusText.style.color = EDU_PALETTE.successText;
      this.roomCodeDisplayText.text = t.roomCodeBanner(roomCode);
      this.roomBannerSubText.text = t.sharingRoom(roomCode);
      setElementVisible(this.roomBannerPanel, true);
      setElementVisible(this.hostBtn, false);
      setElementVisible(this.leaveBtn, true);
      setElementVisible(this.alignAllBtn, true);
      this.setKeypadVisible(false);
    }
    this.refreshShareUrl();
  }

  setRooms(rooms: RoomSummary[], currentRoomCode: string | null): void {
    this.latestRooms = rooms;
    const t = getBundle(this.lang).colocation;
    const others = rooms.filter((r) => r.roomCode !== currentRoomCode);
    if (others.length === 0) {
      this.roomsText.text = currentRoomCode
        ? t.sharingRoom(currentRoomCode)
        : t.noOtherRooms;
      setElementVisible(this.quickJoinBtn, false);
      this.firstDiscoveredRoomCode = '';
    } else {
      const listStr = others.map((r) => `${r.roomCode} (${r.peerCount})`).join(', ');
      this.roomsText.text = t.activeRooms(listStr);
      this.firstDiscoveredRoomCode = others[0].roomCode;
      this.quickJoinBtn.setText(t.joinRoomBtn(others[0].roomCode, others[0].peerCount));
      setElementVisible(this.quickJoinBtn, true);
    }
  }

  setError(message: string): void {
    this.hostBtn.setDisabledState(false);
    this.joinBtn.setDisabledState(false);
    this.statusText.text = message;
    this.statusText.style.color = EDU_PALETTE.errorText;
  }

  public setLanguage(lang: LanguageCode): void {
    this.lang = lang;
    const t = getBundle(lang).colocation;

    this.headerText.text = t.header;
    this.closeBtn.setText(t.close);
    this.codeInput.placeholder = t.roomPlaceholder;
    this.hostBtn.setText(t.hostSpace);
    this.joinBtn.setText(t.joinCode);
    this.leaveBtn.setText(t.leaveRoom);
    this.refreshBtn.setText(t.refresh);
    this.alignMyViewBtn.setText(t.alignMyView);
    this.alignAllBtn.setText(t.alignAllHeadsets);

    this.setLanUrls(this.latestUrls);
    this.setConnectionState(
      this.latestConn.connected,
      this.latestConn.roomCode,
      this.latestConn.isHost,
      this.latestConn.peerCount
    );
    this.setRooms(this.latestRooms, this.latestConn.roomCode);
  }
}
