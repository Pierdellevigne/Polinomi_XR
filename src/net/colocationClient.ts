import Peer, {type DataConnection} from 'peerjs';
import type {
  ExerciseSyncState,
  PeerPose,
  RoomSummary,
  SharedRoomState,
  SpecialProductSyncState,
  TheorySyncState,
  WindowId,
} from '../shared/protocol.ts';

export interface ColocationCallbacks {
  onConnectionChange: (connected: boolean) => void;
  onWelcome: (peerId: string, lanUrls: string[]) => void;
  onRoomsUpdated: (rooms: RoomSummary[]) => void;
  onRoomJoined: (room: SharedRoomState, peers: PeerPose[], isHost: boolean) => void;
  onStateSync: (room: SharedRoomState) => void;
  onPeersSync: (peers: PeerPose[]) => void;
  onAlignTrigger: (version: number, fromPeerId: string) => void;
  onError: (message: string) => void;
}

const ROOM_HOST_PREFIX = 'polyspace-xr-room-';
const PEER_COLORS = [
  '#38bdf8',
  '#34d399',
  '#f59e0b',
  '#a78bfa',
  '#fb7185',
  '#2dd4bf',
];

type PeerWireMessage =
  | {type: 'INIT'; state: SharedRoomState; peers: PeerPose[]}
  | {type: 'STATE_PATCH'; patch: Partial<SharedRoomState>}
  | {type: 'ACTION'; action: string; payload?: unknown}
  | {type: 'HEAD_POSE'; userId: string; pose: PeerPose}
  | {type: 'PEERS_SYNC'; peers: PeerPose[]}
  | {type: 'USER_LEFT'; userId: string};

function generateRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

function createDefaultRoomState(roomCode: string, hostPeerId: string): SharedRoomState {
  return {
    roomCode,
    hostPeerId,
    activeWindow: 'theory',
    theory: {
      topicIndex: 0,
      mode: '3d',
      coeffs: {x3: 0, x2: 1, x1: 2, c0: 1},
    },
    special: {
      formulaId: 'sumSq',
      aVal: 3,
      bVal: 1,
      explode: 0.15,
      snappedSlotIds: [],
    },
    exercise: {
      exerciseIndex: 0,
      operatorMode: 'add',
      workspaceBlocks: [],
      solved: false,
    },
    alignmentVersion: 0,
    updatedAt: Date.now(),
  };
}

export class ColocationClient {
  private peer: Peer | null = null;
  private hostConnection: DataConnection | null = null;
  private readonly clientConnections = new Map<string, DataConnection>();
  private readonly peersMap = new Map<string, PeerPose>();
  private broadcastChannel: BroadcastChannel | null = null;
  private joinTimeoutTimer: number | null = null;
  private disposed = false;
  private callbacks: ColocationCallbacks;

  private sharedState: SharedRoomState = createDefaultRoomState('', '');
  private myColor = PEER_COLORS[0];

  public connected = true;
  public peerId = '';
  public lanUrls: string[] = [];
  public roomCode: string | null = null;
  public isHost = false;
  public availableRooms: RoomSummary[] = [];
  public lastPoseSentAt = 0;

  constructor(callbacks: ColocationCallbacks) {
    this.callbacks = callbacks;
  }

  connect(): void {
    if (this.disposed) return;

    // PeerJS works directly P2P without requiring a custom server
    this.connected = true;
    this.callbacks.onConnectionChange(true);
    this.callbacks.onWelcome(this.peerId, [window.location.origin]);

    if (typeof BroadcastChannel !== 'undefined') {
      try {
        this.broadcastChannel = new BroadcastChannel('polyspace-xr-rooms');
        this.broadcastChannel.addEventListener('message', (ev) => {
          const msg = ev.data as {type?: string; room?: RoomSummary; roomCode?: string};
          if (msg?.type === 'announce' && msg.room) {
            this.upsertDiscoveredRoom(msg.room);
          } else if (msg?.type === 'remove' && msg.roomCode) {
            this.availableRooms = this.availableRooms.filter(
              (r) => r.roomCode !== msg.roomCode
            );
            this.callbacks.onRoomsUpdated(this.availableRooms);
          } else if (msg?.type === 'ping' && this.isHost && this.roomCode) {
            this.announceLocalRoom();
          }
        });
        this.broadcastChannel.postMessage({type: 'ping'});
      } catch {
        this.broadcastChannel = null;
      }
    }

    // Best-effort check for local LAN IP/rooms if Express dev server happens to be running
    void this.fetchOptionalDiscovery();
  }

  private async fetchOptionalDiscovery(): Promise<void> {
    try {
      const res = await fetch('/api/network-info');
      if (!res.ok) return;
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) return;
      const data = (await res.json()) as {lanUrls?: string[]; rooms?: RoomSummary[]};
      if (Array.isArray(data.lanUrls) && data.lanUrls.length > 0) {
        this.lanUrls = data.lanUrls;
        this.callbacks.onWelcome(this.peerId, this.lanUrls);
      }
      if (Array.isArray(data.rooms)) {
        for (const r of data.rooms) {
          this.upsertDiscoveredRoom(r);
        }
      }
    } catch {
      // Static hosting without backend is completely supported via PeerJS
    }
  }

  private upsertDiscoveredRoom(room: RoomSummary): void {
    const idx = this.availableRooms.findIndex((r) => r.roomCode === room.roomCode);
    if (idx >= 0) {
      this.availableRooms[idx] = room;
    } else {
      this.availableRooms = [...this.availableRooms, room];
    }
    this.callbacks.onRoomsUpdated(this.availableRooms);
  }

  private announceLocalRoom(): void {
    if (!this.isHost || !this.roomCode) return;
    const summary: RoomSummary = {
      roomCode: this.roomCode,
      peerCount: this.peersMap.size || 1,
      activeWindow: this.sharedState.activeWindow,
    };
    try {
      this.broadcastChannel?.postMessage({type: 'announce', room: summary});
    } catch {
      // Ignore BroadcastChannel errors
    }
    // Best-effort optional LAN registry
    void fetch('/api/rooms/host', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        peerId: this.peerId || undefined,
        roomCode: this.roomCode,
      }),
    }).catch(() => {});
  }

  hostRoom(requestedCode?: string, retryCount = 0): void {
    this.cleanupPeer();
    this.isHost = true;

    const cleanReq = requestedCode?.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    const code =
      cleanReq && cleanReq.length >= 2 && retryCount === 0
        ? cleanReq.slice(0, 6)
        : generateRoomCode();
    const hostPeerId = `${ROOM_HOST_PREFIX}${code}`;

    let opened = false;
    const peer = new Peer(hostPeerId, {debug: 1});
    this.peer = peer;

    peer.on('open', (id) => {
      if (this.peer !== peer) return;
      opened = true;
      this.peerId = id;
      this.roomCode = code;
      this.isHost = true;
      this.myColor = PEER_COLORS[0];

      this.sharedState = createDefaultRoomState(code, id);
      this.peersMap.clear();
      this.peersMap.set(id, {
        peerId: id,
        label: 'Host',
        color: this.myColor,
        isHost: true,
        headPos: [0, 1.5, 0],
        headQuat: [0, 0, 0, 1],
      });

      const peerList = this.getPeerList();
      this.callbacks.onConnectionChange(true);
      this.callbacks.onRoomJoined(this.sharedState, peerList, true);
      this.announceLocalRoom();
    });

    peer.on('connection', (conn) => {
      if (this.peer !== peer) return;
      this.clientConnections.set(conn.peer, conn);
      const colorIdx = this.clientConnections.size % PEER_COLORS.length;
      const guestColor = PEER_COLORS[colorIdx];

      this.peersMap.set(conn.peer, {
        peerId: conn.peer,
        label: `Student ${this.clientConnections.size}`,
        color: guestColor,
        isHost: false,
        headPos: [0, 1.5, 0],
        headQuat: [0, 0, 0, 1],
      });

      conn.on('open', () => {
        const peerList = this.getPeerList();
        conn.send({
          type: 'INIT',
          state: this.sharedState,
          peers: peerList,
        } satisfies PeerWireMessage);
        this.broadcastFromHost({type: 'PEERS_SYNC', peers: peerList}, conn.peer);
        this.callbacks.onPeersSync(peerList);
        this.announceLocalRoom();
      });

      conn.on('data', (raw) => {
        this.handleIncomingMessage(raw, conn.peer);
      });

      conn.on('close', () => {
        this.clientConnections.delete(conn.peer);
        this.peersMap.delete(conn.peer);
        const peerList = this.getPeerList();
        this.broadcastFromHost({type: 'USER_LEFT', userId: conn.peer}, conn.peer);
        this.broadcastFromHost({type: 'PEERS_SYNC', peers: peerList}, conn.peer);
        this.callbacks.onPeersSync(peerList);
        this.announceLocalRoom();
      });
    });

    peer.on('error', (err) => {
      if (this.peer !== peer) return;
      if (!opened && err.type === 'unavailable-id' && retryCount < 4) {
        this.hostRoom(undefined, retryCount + 1);
        return;
      }
      if (!opened) {
        this.isHost = false;
        this.roomCode = null;
      }
      this.callbacks.onError(`Host error: ${err.type}`);
    });
  }

  joinRoom(roomCode: string): void {
    const code = roomCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!code) {
      this.callbacks.onError('Enter a room code (e.g. A4B2).');
      return;
    }

    this.cleanupPeer();
    this.isHost = false;
    const targetHostId = `${ROOM_HOST_PREFIX}${code}`;

    const peer = new Peer({debug: 1});
    this.peer = peer;
    let joined = false;

    this.joinTimeoutTimer = window.setTimeout(() => {
      if (!joined && this.peer === peer) {
        this.cleanupPeer();
        this.callbacks.onError(`Room "${code}" did not respond. Check the code and try again.`);
      }
    }, 12000);

    peer.on('open', (myId) => {
      if (this.peer !== peer) return;
      this.peerId = myId;
      this.myColor = PEER_COLORS[1 + (Math.floor(Math.random() * (PEER_COLORS.length - 1)))];

      const conn = peer.connect(targetHostId, {reliable: true});
      this.hostConnection = conn;

      conn.on('open', () => {
        if (this.hostConnection !== conn) return;
        this.roomCode = code;
        this.isHost = false;
      });

      conn.on('data', (raw) => {
        if (!joined) {
          joined = true;
          this.clearJoinTimeout();
        }
        this.handleIncomingMessage(raw, targetHostId);
      });

      conn.on('close', () => {
        if (this.hostConnection === conn) {
          this.clearJoinTimeout();
          const wasInRoom = Boolean(this.roomCode);
          this.roomCode = null;
          this.isHost = false;
          this.peersMap.clear();
          this.callbacks.onConnectionChange(true);
          if (wasInRoom) {
            this.callbacks.onError('Disconnected from host.');
          }
        }
      });

      conn.on('error', (err) => {
        this.clearJoinTimeout();
        this.callbacks.onError(`Connection error: ${String(err)}`);
      });
    });

    peer.on('error', (err) => {
      if (this.peer !== peer) return;
      this.clearJoinTimeout();
      this.roomCode = null;
      this.isHost = false;
      const msg =
        err.type === 'peer-unavailable'
          ? `Room "${code}" not found.`
          : `Connection error: ${err.type}`;
      this.callbacks.onError(msg);
    });
  }

  leaveRoom(): void {
    const prevCode = this.roomCode;
    const wasHost = this.isHost;
    const prevPeerId = this.peerId;
    this.cleanupPeer();
    this.roomCode = null;
    this.isHost = false;
    this.callbacks.onConnectionChange(true);

    if (wasHost && prevCode) {
      try {
        this.broadcastChannel?.postMessage({type: 'remove', roomCode: prevCode});
      } catch {
        // Ignore
      }
      this.availableRooms = this.availableRooms.filter((r) => r.roomCode !== prevCode);
      this.callbacks.onRoomsUpdated(this.availableRooms);
      void fetch('/api/rooms/leave', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({peerId: prevPeerId}),
      }).catch(() => {});
    }
  }

  refreshRooms(): void {
    try {
      this.broadcastChannel?.postMessage({type: 'ping'});
    } catch {
      // Ignore
    }
    void this.fetchOptionalDiscovery();
    this.callbacks.onRoomsUpdated(this.availableRooms);
  }

  private handleIncomingMessage(raw: unknown, senderId: string): void {
    const msg = raw as PeerWireMessage;
    if (!msg || typeof msg.type !== 'string') return;

    if (msg.type === 'INIT' && msg.state) {
      this.sharedState = msg.state;
      this.roomCode = msg.state.roomCode;
      this.peersMap.clear();
      if (Array.isArray(msg.peers)) {
        for (const p of msg.peers) {
          this.peersMap.set(p.peerId, p);
        }
      }
      this.callbacks.onConnectionChange(true);
      this.callbacks.onRoomJoined(this.sharedState, this.getPeerList(), this.isHost);
      return;
    }

    if (msg.type === 'STATE_PATCH' && msg.patch) {
      this.sharedState = {
        ...this.sharedState,
        ...msg.patch,
        updatedAt: Date.now(),
      };
      this.callbacks.onStateSync(this.sharedState);
      if (this.isHost) {
        this.broadcastFromHost(msg, senderId);
      }
      return;
    }

    if (msg.type === 'ACTION' && msg.action === 'ALIGN') {
      const payload = (msg.payload ?? {}) as {alignmentVersion?: number; fromPeerId?: string};
      const nextVersion = payload.alignmentVersion ?? this.sharedState.alignmentVersion + 1;
      this.sharedState.alignmentVersion = nextVersion;
      this.callbacks.onAlignTrigger(nextVersion, payload.fromPeerId ?? senderId);
      if (this.isHost) {
        this.broadcastFromHost(msg, senderId);
      }
      return;
    }

    if (msg.type === 'HEAD_POSE' && msg.pose) {
      const userId = msg.userId || senderId;
      const existing = this.peersMap.get(userId);
      const merged: PeerPose = {
        ...msg.pose,
        peerId: userId,
        color: existing?.color ?? msg.pose.color ?? PEER_COLORS[0],
        isHost: existing?.isHost ?? (userId === this.sharedState.hostPeerId),
      };
      this.peersMap.set(userId, merged);
      this.callbacks.onPeersSync(this.getPeerList());
      if (this.isHost) {
        this.broadcastFromHost({...msg, userId, pose: merged}, senderId);
      }
      return;
    }

    if (msg.type === 'PEERS_SYNC' && Array.isArray(msg.peers)) {
      this.peersMap.clear();
      for (const p of msg.peers) {
        this.peersMap.set(p.peerId, p);
      }
      this.callbacks.onPeersSync(this.getPeerList());
      return;
    }

    if (msg.type === 'USER_LEFT' && typeof msg.userId === 'string') {
      this.peersMap.delete(msg.userId);
      this.callbacks.onPeersSync(this.getPeerList());
    }
  }

  private broadcastFromHost(payload: PeerWireMessage, excludePeerId?: string): void {
    for (const [peerId, conn] of this.clientConnections) {
      if (peerId !== excludePeerId && conn.open) {
        conn.send(payload);
      }
    }
  }

  private sendMessage(payload: PeerWireMessage): void {
    if (this.isHost) {
      this.broadcastFromHost(payload);
    } else if (this.hostConnection && this.hostConnection.open) {
      this.hostConnection.send(payload);
    }
  }

  private getPeerList(): PeerPose[] {
    return [...this.peersMap.values()];
  }

  sendWindow(activeWindow: WindowId): void {
    if (!this.roomCode) return;
    this.sendStatePatch({activeWindow});
    if (this.isHost) this.announceLocalRoom();
  }

  sendTheory(theory: TheorySyncState): void {
    if (!this.roomCode) return;
    this.sendStatePatch({theory});
  }

  sendSpecial(special: SpecialProductSyncState): void {
    if (!this.roomCode) return;
    this.sendStatePatch({special});
  }

  sendExercise(exercise: ExerciseSyncState): void {
    if (!this.roomCode) return;
    this.sendStatePatch({exercise});
  }

  private sendStatePatch(patch: Partial<SharedRoomState>): void {
    this.sharedState = {
      ...this.sharedState,
      ...patch,
      updatedAt: Date.now(),
    };
    this.sendMessage({type: 'STATE_PATCH', patch});
  }

  broadcastAlignment(): void {
    if (!this.roomCode) return;
    this.sharedState.alignmentVersion += 1;
    this.sendMessage({
      type: 'ACTION',
      action: 'ALIGN',
      payload: {
        alignmentVersion: this.sharedState.alignmentVersion,
        fromPeerId: this.peerId,
      },
    });
  }

  sendPose(pose: Omit<PeerPose, 'peerId' | 'color' | 'isHost'>): void {
    if (!this.roomCode || !this.peerId) return;
    const now = performance.now();
    if (now - this.lastPoseSentAt < 65) return; // ~15 Hz
    this.lastPoseSentAt = now;

    const fullPose: PeerPose = {
      ...pose,
      peerId: this.peerId,
      color: this.myColor,
      isHost: this.isHost,
    };
    this.peersMap.set(this.peerId, fullPose);
    this.sendMessage({
      type: 'HEAD_POSE',
      userId: this.peerId,
      pose: fullPose,
    });
  }

  private clearJoinTimeout(): void {
    if (this.joinTimeoutTimer !== null) {
      clearTimeout(this.joinTimeoutTimer);
      this.joinTimeoutTimer = null;
    }
  }

  private cleanupPeer(): void {
    this.clearJoinTimeout();
    this.hostConnection?.close();
    this.hostConnection = null;
    for (const conn of this.clientConnections.values()) {
      conn.close();
    }
    this.clientConnections.clear();
    this.peersMap.clear();
    this.peer?.destroy();
    this.peer = null;
  }

  dispose(): void {
    this.disposed = true;
    this.leaveRoom();
    this.broadcastChannel?.close();
    this.broadcastChannel = null;
  }
}
