import * as THREE from 'three';
import * as xb from 'xrblocks';
import type {PeerPose, SharedRoomState, WindowId} from '../shared/protocol.ts';
import {applyStudioLighting, type StudioLightingRig} from '../three/studioSetup.ts';
import {disposeObjectResources} from '../three/algebraBlocks.ts';
import {ColocationClient} from '../net/colocationClient.ts';
import {PeerAvatarsManager} from '../net/peerAvatars.ts';
import {TheoryWindow} from '../windows/TheoryWindow.ts';
import {SpecialProductsWindow} from '../windows/SpecialProductsWindow.ts';
import {ExerciseWindow} from '../windows/ExerciseWindow.ts';
import {ColocationModal} from '../windows/ColocationModal.ts';
import {LanguageModal} from '../windows/LanguageModal.ts';
import {
  SUPPORTED_LANGUAGES,
  getBundle,
  type LanguageCode,
} from '../i18n/translations.ts';
import {soundFX} from '../audio/soundEffects.ts';
import {EDU_PALETTE, EduButton, applyEducationalTheme} from '../ui/eduTheme.ts';

// Pre-allocated scratch math objects (zero GC in update loop)
const _camPos = new THREE.Vector3();
const _camQuat = new THREE.Quaternion();
const _camForward = new THREE.Vector3();
const _invRootQuat = new THREE.Quaternion();
const _localPos = new THREE.Vector3();
const _localQuat = new THREE.Quaternion();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _rayEnd = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

export class PolyLabScene extends xb.Script {
  private sharedRoot = new THREE.Group();
  private lightingRig: StudioLightingRig | null = null;

  private navCard!: xb.UICard;
  private tabTheoryBtn!: EduButton;
  private tabSpecialBtn!: EduButton;
  private tabExerciseBtn!: EduButton;
  private colocationBtn!: EduButton;
  private alignBtn!: EduButton;
  private translateBtn!: EduButton;

  private theoryWindow!: TheoryWindow;
  private specialWindow!: SpecialProductsWindow;
  private exerciseWindow!: ExerciseWindow;
  private colocationModal!: ColocationModal;
  private languageModal!: LanguageModal;
  private peerAvatars = new PeerAvatarsManager();
  private colocation!: ColocationClient;

  private activeWindow: WindowId = 'theory';
  private lang: LanguageCode = 'en';
  private peerCount = 1;
  private suppressSyncEmit = false;

  // Damped sharedRoot alignment state
  private alignTargetPos = new THREE.Vector3(0, 0, 0);
  private alignTargetQuat = new THREE.Quaternion();
  private isAligning = false;

  override init(): void {
    applyEducationalTheme();
    this.lang = this.detectInitialLanguage();
    this.lightingRig = applyStudioLighting(xb.core.scene, xb.core.renderer);
    const maxAniso = this.lightingRig.maxAnisotropy;

    this.add(this.sharedRoot);
    this.sharedRoot.add(this.peerAvatars);

    // Subtle shared co-location floor anchor marker
    this.buildAnchorMarker();

    // Minimalist Top Navigation & Co-Location Dock
    this.navCard = this.buildNavCard();
    this.navCard.position.set(0, 1.86, -1.18);
    this.sharedRoot.add(this.navCard);

    // 3 Learning Windows
    this.theoryWindow = new TheoryWindow(maxAniso, (theory) => {
      if (!this.suppressSyncEmit) this.colocation.sendTheory(theory);
    });
    this.specialWindow = new SpecialProductsWindow(maxAniso, (special) => {
      if (!this.suppressSyncEmit) this.colocation.sendSpecial(special);
    });
    this.exerciseWindow = new ExerciseWindow(maxAniso, (exercise) => {
      if (!this.suppressSyncEmit) this.colocation.sendExercise(exercise);
    });

    this.sharedRoot.add(this.theoryWindow, this.specialWindow, this.exerciseWindow);

    // Co-location P2P Drawer (PeerJS)
    this.colocationModal = new ColocationModal({
      onHostRoom: (customCode) => this.colocation.hostRoom(customCode),
      onJoinRoom: (code) => this.colocation.joinRoom(code),
      onLeaveRoom: () => {
        this.colocation.leaveRoom();
        this.peerAvatars.clearAll();
        this.peerCount = 1;
        this.updateColocationUI();
      },
      onAlignMyView: () => this.alignViewToCurrentHead(),
      onAlignAllViews: () => {
        this.alignViewToCurrentHead();
        this.colocation.broadcastAlignment();
      },
      onRefreshRooms: () => this.colocation.refreshRooms(),
    });
    this.sharedRoot.add(this.colocationModal);

    // Minimalist Language Selector Modal
    this.languageModal = new LanguageModal(this.lang, (nextLang) => {
      this.applyLanguage(nextLang);
    });
    this.sharedRoot.add(this.languageModal);

    // PeerJS WebRTC Co-Location Client (works with or without a server)
    this.colocation = new ColocationClient({
      onConnectionChange: () => this.updateColocationUI(),
      onWelcome: (_peerId, lanUrls) => {
        this.colocationModal.setLanUrls(lanUrls);
        this.updateColocationUI();
      },
      onRoomsUpdated: (rooms) => {
        this.colocationModal.setRooms(rooms, this.colocation.roomCode);
      },
      onRoomJoined: (room, peers) => {
        soundFX.playSuccess();
        this.peerCount = peers.length;
        this.peerAvatars.syncPeers(peers, this.colocation.peerId);
        this.applySharedRoomState(room);
        this.updateColocationUI();
        this.colocationModal.setRooms(
          this.colocation.availableRooms,
          room.roomCode
        );
      },
      onStateSync: (room) => {
        this.applySharedRoomState(room);
        this.updateColocationUI();
      },
      onPeersSync: (peers: PeerPose[]) => {
        this.peerCount = peers.length;
        this.peerAvatars.syncPeers(peers, this.colocation.peerId);
        this.updateColocationUI();
      },
      onAlignTrigger: () => {
        soundFX.playSuccess();
        this.alignViewToCurrentHead();
      },
      onError: (msg) => {
        soundFX.playTip();
        this.colocationModal.setError(msg);
      },
    });
    this.colocation.connect();

    this.setActiveWindow('theory', false);
    this.applyLanguage(this.lang);

    const roomParam =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('room')
        : null;
    if (roomParam && roomParam.trim().length >= 2) {
      const cleaned = roomParam.trim().toUpperCase();
      this.colocationModal.setCodeInput(cleaned);
      this.colocationModal.show();
      this.colocation.joinRoom(cleaned);
    }
  }

  private detectInitialLanguage(): LanguageCode {
    const valid = new Set<LanguageCode>(SUPPORTED_LANGUAGES.map((l) => l.code));
    try {
      const saved = window.localStorage?.getItem('polyspace_lang') as LanguageCode | null;
      if (saved && valid.has(saved)) return saved;
    } catch {
      // Ignore storage restrictions
    }
    const navLang = typeof navigator !== 'undefined' ? navigator.language?.slice(0, 2).toLowerCase() : '';
    if (valid.has(navLang as LanguageCode)) {
      return navLang as LanguageCode;
    }
    return 'en';
  }

  private buildAnchorMarker(): void {
    const ringGeo = new THREE.RingGeometry(0.18, 0.21, 40);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(0.30, 0.015, -1.16);
    ring.xb = {pointerEvents: 'none'};
    this.sharedRoot.add(ring);
  }

  private buildNavCard(): xb.UICard {
    const t = getBundle(this.lang).nav;
    const langMeta =
      SUPPORTED_LANGUAGES.find((l) => l.code === this.lang) ?? SUPPORTED_LANGUAGES[0];

    this.tabTheoryBtn = new EduButton({
      text: t.theory,
      icon: 'auto_stories',
      variant: 'active',
      fontSize: 15,
      style: {flexGrow: 1, flexShrink: 0, paddingLeft: 12, paddingRight: 12},
      onClick: () => {
        soundFX.playSnap();
        this.setActiveWindow('theory', true);
      },
    });
    this.tabSpecialBtn = new EduButton({
      text: t.special,
      icon: 'view_in_ar',
      variant: 'default',
      fontSize: 15,
      style: {flexGrow: 1, flexShrink: 0, paddingLeft: 12, paddingRight: 12},
      onClick: () => {
        soundFX.playSnap();
        this.setActiveWindow('special', true);
      },
    });
    this.tabExerciseBtn = new EduButton({
      text: t.exercise,
      icon: 'extension',
      variant: 'default',
      fontSize: 15,
      style: {flexGrow: 1, flexShrink: 0, paddingLeft: 12, paddingRight: 12},
      onClick: () => {
        soundFX.playSnap();
        this.setActiveWindow('exercise', true);
      },
    });
    this.alignBtn = new EduButton({
      text: t.alignView,
      icon: 'center_focus_strong',
      variant: 'default',
      fontSize: 15,
      style: {flexShrink: 0, paddingLeft: 12, paddingRight: 12},
      onClick: () => {
        soundFX.playSnap();
        this.alignViewToCurrentHead();
        if (this.colocation.roomCode && this.colocation.isHost) {
          this.colocation.broadcastAlignment();
        }
      },
    });
    this.colocationBtn = new EduButton({
      text: t.wifiSolo,
      icon: 'wifi',
      variant: 'default',
      fontSize: 15,
      style: {flexShrink: 0, paddingLeft: 12, paddingRight: 12},
      onClick: () => {
        soundFX.playSnap();
        this.languageModal.hide();
        this.colocationModal.toggle();
      },
    });
    this.translateBtn = new EduButton({
      text: langMeta.shortLabel,
      icon: 'translate',
      variant: 'default',
      fontSize: 15,
      style: {flexShrink: 0, paddingLeft: 12, paddingRight: 12},
      onClick: () => {
        soundFX.playSnap();
        this.colocationModal.hide();
        this.languageModal.toggle();
      },
    });

    return new xb.UICard({
      size: {width: 1.44, height: 'auto'},
      manipulation: true,
      edge: true,
      style: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        padding: 12,
        backgroundColor: EDU_PALETTE.cardBg,
        borderColor: EDU_PALETTE.cardBorder,
        borderWidth: 2,
      },
      children: [
        this.tabTheoryBtn,
        this.tabSpecialBtn,
        this.tabExerciseBtn,
        this.alignBtn,
        this.colocationBtn,
        this.translateBtn,
        new xb.UIExitButton(),
      ],
    });
  }

  private setActiveWindow(win: WindowId, emit: boolean): void {
    this.activeWindow = win;
    this.theoryWindow.setWindowVisible(win === 'theory');
    this.specialWindow.setWindowVisible(win === 'special');
    this.exerciseWindow.setWindowVisible(win === 'exercise');

    this.tabTheoryBtn.setVariant(win === 'theory' ? 'active' : 'default');
    this.tabSpecialBtn.setVariant(win === 'special' ? 'active' : 'default');
    this.tabExerciseBtn.setVariant(win === 'exercise' ? 'active' : 'default');

    if (emit) {
      this.colocation.sendWindow(win);
    }
  }

  private applySharedRoomState(room: SharedRoomState): void {
    this.suppressSyncEmit = true;
    try {
      this.setActiveWindow(room.activeWindow, false);
      this.theoryWindow.applySyncState(room.theory);
      this.specialWindow.applySyncState(room.special);
      this.exerciseWindow.applySyncState(room.exercise);
    } finally {
      this.suppressSyncEmit = false;
    }
  }

  private updateColocationUI(): void {
    const t = getBundle(this.lang).nav;
    this.colocationModal.setConnectionState(
      this.colocation.connected,
      this.colocation.roomCode,
      this.colocation.isHost,
      this.peerCount
    );

    if (!this.colocation.connected) {
      this.colocationBtn.setText(t.wifiConnecting);
      this.colocationBtn.setVariant('default');
      this.alignBtn.setText(t.alignView);
      this.alignBtn.setVariant('default');
    } else if (!this.colocation.roomCode) {
      this.colocationBtn.setText(t.wifiSolo);
      this.colocationBtn.setIcon('wifi');
      this.colocationBtn.setVariant('default');
      this.alignBtn.setText(t.alignView);
      this.alignBtn.setVariant('default');
    } else {
      const roleTag = this.colocation.isHost ? 'Host' : 'Sync';
      this.colocationBtn.setText(`${this.colocation.roomCode} (${this.peerCount})`);
      this.colocationBtn.setIcon(roleTag === 'Host' ? 'wifi_tethering' : 'group');
      this.colocationBtn.setVariant('success');
      this.alignBtn.setText(this.colocation.isHost ? t.alignAll : t.alignView);
      this.alignBtn.setVariant(this.colocation.isHost ? 'active' : 'default');
    }
  }

  public applyLanguage(lang: LanguageCode): void {
    this.lang = lang;
    try {
      window.localStorage?.setItem('polyspace_lang', lang);
    } catch {
      // Ignore storage restrictions
    }

    const t = getBundle(lang).nav;
    const langMeta =
      SUPPORTED_LANGUAGES.find((l) => l.code === lang) ?? SUPPORTED_LANGUAGES[0];

    this.tabTheoryBtn.setText(t.theory);
    this.tabSpecialBtn.setText(t.special);
    this.tabExerciseBtn.setText(t.exercise);
    this.translateBtn.setText(langMeta.shortLabel);

    this.theoryWindow.setLanguage(lang);
    this.specialWindow.setLanguage(lang);
    this.exerciseWindow.setLanguage(lang);
    this.colocationModal.setLanguage(lang);
    this.languageModal.setLanguage(lang);
    this.updateColocationUI();
  }

  /**
   * Aligns the shared virtual workspace cleanly in front of the user's current
   * head position and horizontal yaw heading (keeping Y level).
   */
  public alignViewToCurrentHead(): void {
    const cam = xb.core.camera;
    cam.getWorldPosition(_camPos);
    cam.getWorldQuaternion(_camQuat);

    _camForward.set(0, 0, -1).applyQuaternion(_camQuat);
    _camForward.y = 0;
    if (_camForward.lengthSq() < 0.0001) {
      _camForward.set(0, 0, -1);
    } else {
      _camForward.normalize();
    }

    const yaw = Math.atan2(-_camForward.x, -_camForward.z);
    _euler.set(0, yaw, 0, 'YXZ');
    this.alignTargetQuat.setFromEuler(_euler);
    // Keep workspace at comfortable eye/table height relative to head
    this.alignTargetPos.set(_camPos.x, Math.max(0, _camPos.y - 1.48), _camPos.z);
    this.isAligning = true;
  }

  override update(): void {
    const dt = Math.min(xb.getDeltaTime(), 0.05);

    if (this.isAligning) {
      const alpha = 1 - Math.exp(-10 * dt);
      this.sharedRoot.position.lerp(this.alignTargetPos, alpha);
      this.sharedRoot.quaternion.slerp(this.alignTargetQuat, alpha);
      if (
        this.sharedRoot.position.distanceToSquared(this.alignTargetPos) < 0.00001 &&
        1 - Math.abs(this.sharedRoot.quaternion.dot(this.alignTargetQuat)) < 0.0001
      ) {
        this.sharedRoot.position.copy(this.alignTargetPos);
        this.sharedRoot.quaternion.copy(this.alignTargetQuat);
        this.isAligning = false;
      }
    }

    this.peerAvatars.updateDamped(dt);
    this.broadcastLocalPose();
  }

  private broadcastLocalPose(): void {
    if (!this.colocation.roomCode) return;

    const cam = xb.core.camera;
    cam.getWorldPosition(_camPos);
    cam.getWorldQuaternion(_camQuat);

    // Transform head pose into sharedRoot local coordinates
    _invRootQuat.copy(this.sharedRoot.quaternion).invert();
    _localPos.copy(_camPos).sub(this.sharedRoot.position).applyQuaternion(_invRootQuat);
    _localQuat.copy(_invRootQuat).multiply(_camQuat);

    let rayOriginTuple: [number, number, number] | undefined;
    let rayEndTuple: [number, number, number] | undefined;
    const controllers = xb.core.input?.controllers;
    if (controllers && controllers.length > 0) {
      const ctrl = controllers[0];
      ctrl.getWorldPosition(_rayOrigin);
      _rayDir.set(0, 0, -1).applyQuaternion(ctrl.quaternion);
      _rayEnd.copy(_rayOrigin).addScaledVector(_rayDir, 1.3);

      _rayOrigin.sub(this.sharedRoot.position).applyQuaternion(_invRootQuat);
      _rayEnd.sub(this.sharedRoot.position).applyQuaternion(_invRootQuat);

      rayOriginTuple = [_rayOrigin.x, _rayOrigin.y, _rayOrigin.z];
      rayEndTuple = [_rayEnd.x, _rayEnd.y, _rayEnd.z];
    }

    this.colocation.sendPose({
      label: this.colocation.isHost ? 'Host' : 'Student',
      headPos: [_localPos.x, _localPos.y, _localPos.z],
      headQuat: [_localQuat.x, _localQuat.y, _localQuat.z, _localQuat.w],
      rayOrigin: rayOriginTuple,
      rayEnd: rayEndTuple,
    });
  }

  override dispose(): void {
    this.colocation?.dispose();
    this.peerAvatars.clearAll();
    this.lightingRig?.dispose();
    disposeObjectResources(this.sharedRoot);
  }
}
