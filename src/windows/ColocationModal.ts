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
      style: {
        width: '100%',
        height: 44,
        backgroundColor: EDU_PALETTE.subPanelBg,
        color: '#ffffff',
        borderColor: '#64748b',
        borderWidth: 1.5,
        borderRadius: 12,
        paddingLeft: 12,
        paddingRight: 12,
      },
    });

    this.hostBtn = new EduButton({
      text: t.hostSpace,
      icon: 'wifi_tethering',
      variant: 'active',
      style: {flexGrow: 1},
      onClick: () => {
        soundFX.playSnap();
        this.setPendingHost();
        const customCode = this.codeInput.value.trim().toUpperCase();
        callbacks.onHostRoom(customCode || undefined);
      },
    });
    this.joinBtn = new EduButton({
      text: t.joinCode,
      icon: 'login',
      variant: 'default',
      style: {flexGrow: 1},
      onClick: () => {
        const code = this.codeInput.value.trim().toUpperCase();
        if (code) {
          soundFX.playSnap();
          this.setPendingJoin(code);
          callbacks.onJoinRoom(code);
        } else if (this.firstDiscoveredRoomCode) {
          soundFX.playSnap();
          this.setPendingJoin(this.firstDiscoveredRoomCode);
          callbacks.onJoinRoom(this.firstDiscoveredRoomCode);
        } else {
          soundFX.playTip();
          this.setError(getBundle(this.lang).colocation.emptyCodeHint);
        }
      },
    });
    this.quickJoinBtn = new EduButton({
      text: t.joinCode,
      icon: 'group_add',
      variant: 'success',
      style: {width: '100%'},
      onClick: () => {
        if (this.firstDiscoveredRoomCode) {
          soundFX.playSnap();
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
      size: {width: 0.62, height: 'auto'},
      manipulation: true,
      edge: true,
      style: {
        flexDirection: 'column',
        gap: 11,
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
        this.codeInput,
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
      this.callbacks.onRefreshRooms();
    }
  }

  show(): void {
    this.transition.show();
    this.callbacks.onRefreshRooms();
  }

  hide(): void {
    this.transition.hide();
  }

  setCodeInput(code: string): void {
    this.codeInput.value = code;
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
