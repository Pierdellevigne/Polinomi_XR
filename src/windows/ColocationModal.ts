import * as xb from 'xrblocks';
import type {RoomSummary} from '../shared/protocol.ts';
import {soundFX} from '../audio/soundEffects.ts';
import {getBundle, type LanguageCode} from '../i18n/translations.ts';
import {EDU_PALETTE, EduButton} from '../ui/eduTheme.ts';

export interface ColocationDrawerCallbacks {
  onHostRoom: () => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onAlignMyView: () => void;
  onAlignAllViews: () => void;
  onRefreshRooms: () => void;
}

export class ColocationModal extends xb.Script {
  public readonly card: xb.UICard;
  private lang: LanguageCode = 'en';
  private transition!: xb.VisibilityTransition;
  private headerText!: xb.UIText;
  private closeBtn!: EduButton;
  private statusText!: xb.UIText;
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
    connected: false,
    roomCode: null as string | null,
    isHost: false,
    peerCount: 1,
  };
  private latestRooms: RoomSummary[] = [];

  constructor(callbacks: ColocationDrawerCallbacks) {
    super();

    const t = getBundle(this.lang).colocation;
    this.statusText = new xb.UIText({
      text: t.soloDefault,
      style: {fontSize: 16, fontWeight: 'bold', color: EDU_PALETTE.titleText},
    });
    this.lanUrlText = new xb.UIText({
      text: `${t.questUrlPrefix} …`,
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
        callbacks.onHostRoom();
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
          callbacks.onJoinRoom(code);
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
          callbacks.onJoinRoom(this.firstDiscoveredRoomCode);
        }
      },
    });
    this.quickJoinBtn.visible = false;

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
    this.leaveBtn.visible = false;

    this.refreshBtn = new EduButton({
      text: t.refresh,
      icon: 'refresh',
      variant: 'default',
      onClick: () => callbacks.onRefreshRooms(),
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
    this.alignAllBtn.visible = false;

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
          children: [this.headerText, this.closeBtn],
        }),
        this.statusText,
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
    this.card.position.set(0.24, 1.46, -0.98);
    this.card.visible = false;
    this.transition = new xb.VisibilityTransition({duration: 0.22});
    this.card.add(this.transition);
    this.add(this.card);
  }

  toggle(): void {
    this.transition.toggle();
  }

  show(): void {
    this.transition.show();
  }

  hide(): void {
    this.transition.hide();
  }

  setLanUrls(urls: string[]): void {
    this.latestUrls = urls;
    const t = getBundle(this.lang).colocation;
    this.lanUrlText.text = `${t.questUrlPrefix} ${urls[0] ?? window.location.origin}`;
  }

  setConnectionState(connected: boolean, roomCode: string | null, isHost: boolean, peerCount: number): void {
    this.latestConn = {connected, roomCode, isHost, peerCount};
    const t = getBundle(this.lang).colocation;
    if (!connected) {
      this.statusText.text = t.connecting;
      return;
    }
    if (!roomCode) {
      this.statusText.text = t.connectedSolo;
      this.statusText.style.color = EDU_PALETTE.titleText;
      this.hostBtn.visible = true;
      this.leaveBtn.visible = false;
      this.alignAllBtn.visible = false;
    } else {
      const role = isHost ? t.hostRole : t.guestRole;
      this.statusText.text = t.roomStatus(roomCode, role, peerCount);
      this.statusText.style.color = EDU_PALETTE.successText;
      this.hostBtn.visible = false;
      this.leaveBtn.visible = true;
      this.alignAllBtn.visible = true;
    }
  }

  setRooms(rooms: RoomSummary[], currentRoomCode: string | null): void {
    this.latestRooms = rooms;
    const t = getBundle(this.lang).colocation;
    const others = rooms.filter((r) => r.roomCode !== currentRoomCode);
    if (others.length === 0) {
      this.roomsText.text = currentRoomCode
        ? t.sharingRoom(currentRoomCode)
        : t.noOtherRooms;
      this.quickJoinBtn.visible = false;
      this.firstDiscoveredRoomCode = '';
    } else {
      const listStr = others.map((r) => `${r.roomCode} (${r.peerCount})`).join(', ');
      this.roomsText.text = t.activeRooms(listStr);
      this.firstDiscoveredRoomCode = others[0].roomCode;
      this.quickJoinBtn.setText(t.joinRoomBtn(others[0].roomCode, others[0].peerCount));
      this.quickJoinBtn.visible = true;
    }
  }

  setError(message: string): void {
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
