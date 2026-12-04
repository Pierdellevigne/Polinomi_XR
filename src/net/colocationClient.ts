import type {
  ClientMessage,
  ExerciseSyncState,
  PeerPose,
  RoomSummary,
  ServerMessage,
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

interface HttpRoomPayload {
  peerId?: string;
  lanUrls?: string[];
  room: SharedRoomState;
  peers: PeerPose[];
  isHost: boolean;
  rooms?: RoomSummary[];
}

export class ColocationClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private pollTimer: number | null = null;
  private disposed = false;
  private callbacks: ColocationCallbacks;
  private wsConnected = false;
  private httpReachable = false;
  private wsFailures = 0;
  private pollTick = 0;
  private lastUpdatedAt = 0;
  private lastAlignmentVersion = 0;
  private onPageHide = () => {
    if (this.roomCode && this.peerId && typeof navigator !== 'undefined' && navigator.sendBeacon) {
      const blob = new Blob([JSON.stringify({peerId: this.peerId})], {
        type: 'application/json',
      });
      navigator.sendBeacon('/api/rooms/leave', blob);
    }
  };

  public peerId = '';
  public lanUrls: string[] = [];
  public roomCode: string | null = null;
  public isHost = false;
  public availableRooms: RoomSummary[] = [];
  public lastPoseSentAt = 0;

  constructor(callbacks: ColocationCallbacks) {
    this.callbacks = callbacks;
  }

  get connected(): boolean {
    return this.wsConnected || this.httpReachable;
  }

  connect(): void {
    if (this.disposed) return;

    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', this.onPageHide);
    }

    void this.fetchNetworkInfo();
    this.openWebSocket();
    this.startHttpPolling();
  }

  private openWebSocket(): void {
    if (this.disposed) return;
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const qs = this.peerId ? `?peerId=${encodeURIComponent(this.peerId)}` : '';
    const url = `${proto}//${window.location.host}/ws${qs}`;

    try {
      this.ws = new WebSocket(url);
    } catch {
      this.wsFailures += 1;
      this.scheduleReconnect();
      return;
    }

    let opened = false;

    this.ws.addEventListener('open', () => {
      opened = true;
      this.wsFailures = 0;
      this.wsConnected = true;
      this.callbacks.onConnectionChange(this.connected);
      if (this.peerId) {
        this.sendWs({type: 'session:identify', peerId: this.peerId});
      }
      this.sendWs({type: 'room:list'});
    });

    this.ws.addEventListener('message', (event) => {
      let msg: ServerMessage;
      try {
        msg = JSON.parse(String(event.data)) as ServerMessage;
      } catch {
        return;
      }
      this.handleMessage(msg);
    });

    this.ws.addEventListener('close', () => {
      this.wsConnected = false;
      if (!opened) this.wsFailures += 1;
      this.callbacks.onConnectionChange(this.connected);
      this.scheduleReconnect();
    });

    this.ws.addEventListener('error', () => {
      this.ws?.close();
    });
  }

  private scheduleReconnect(): void {
    if (this.disposed || this.reconnectTimer !== null) return;
    // Back off quietly when behind a proxy that blocks WebSocket upgrades
    const delayMs = this.wsFailures >= 3 && this.httpReachable ? 15000 : 2500;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.openWebSocket();
    }, delayMs);
  }

  private startHttpPolling(): void {
    if (this.pollTimer !== null) return;
    this.pollTimer = window.setInterval(() => {
      if (this.disposed || this.wsConnected) return;
      this.pollTick += 1;
      if (this.roomCode) {
        void this.pollActiveRoom();
      } else if (this.pollTick % 3 === 0) {
        void this.refreshRooms();
      }
    }, 900);
  }

  private async fetchNetworkInfo(): Promise<void> {
    try {
      const res = await fetch('/api/network-info');
      if (!res.ok) return;
      const data = (await res.json()) as {
        lanUrls?: string[];
        rooms?: RoomSummary[];
      };
      this.httpReachable = true;
      if (Array.isArray(data.lanUrls)) {
        this.lanUrls = data.lanUrls;
      }
      if (Array.isArray(data.rooms)) {
        this.availableRooms = data.rooms;
      }
      this.callbacks.onConnectionChange(this.connected);
      this.callbacks.onWelcome(this.peerId, this.lanUrls);
      this.callbacks.onRoomsUpdated(this.availableRooms);
    } catch {
      // Server unreachable right now; WS or subsequent poll will retry
    }
  }

  private async pollActiveRoom(): Promise<void> {
    if (!this.roomCode) return;
    try {
      const qs = this.peerId ? `?peerId=${encodeURIComponent(this.peerId)}` : '';
      const res = await fetch(`/api/rooms/${encodeURIComponent(this.roomCode)}${qs}`);
      if (res.status === 404) {
        const body = (await res.json().catch(() => ({}))) as {
          error?: string;
          rooms?: RoomSummary[];
        };
        this.roomCode = null;
        this.isHost = false;
        if (Array.isArray(body.rooms)) {
          this.availableRooms = body.rooms;
          this.callbacks.onRoomsUpdated(body.rooms);
        }
        this.callbacks.onConnectionChange(this.connected);
        if (body.error) this.callbacks.onError(body.error);
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as HttpRoomPayload;
      this.httpReachable = true;
      this.isHost = data.isHost;
      if (Array.isArray(data.rooms)) {
        this.availableRooms = data.rooms;
        this.callbacks.onRoomsUpdated(data.rooms);
      }
      if (data.room.alignmentVersion > this.lastAlignmentVersion) {
        this.lastAlignmentVersion = data.room.alignmentVersion;
        this.callbacks.onAlignTrigger(data.room.alignmentVersion, '');
      }
      if (data.room.updatedAt !== this.lastUpdatedAt) {
        this.lastUpdatedAt = data.room.updatedAt;
        this.callbacks.onStateSync(data.room);
      }
      this.callbacks.onPeersSync(data.peers);
    } catch {
      // Transient poll failure; keep retrying
    }
  }

  private handleMessage(msg: ServerMessage): void {
    switch (msg.type) {
      case 'session:welcome':
        if (!this.peerId) {
          this.peerId = msg.peerId;
        }
        this.lanUrls = msg.lanUrls;
        this.callbacks.onWelcome(this.peerId, msg.lanUrls);
        break;
      case 'room:list':
        this.availableRooms = msg.rooms;
        this.callbacks.onRoomsUpdated(msg.rooms);
        break;
      case 'room:joined':
        this.applyJoinedPayload({
          room: msg.room,
          peers: msg.peers,
          isHost: msg.isHost,
        });
        break;
      case 'state:sync':
        this.isHost = msg.room.hostPeerId === this.peerId;
        this.lastUpdatedAt = msg.room.updatedAt;
        this.lastAlignmentVersion = msg.room.alignmentVersion;
        this.callbacks.onStateSync(msg.room);
        break;
      case 'peers:sync':
        this.callbacks.onPeersSync(msg.peers);
        break;
      case 'align:trigger':
        this.lastAlignmentVersion = msg.alignmentVersion;
        this.callbacks.onAlignTrigger(msg.alignmentVersion, msg.fromPeerId);
        break;
      case 'room:error':
        this.callbacks.onError(msg.message);
        break;
    }
  }

  private applyJoinedPayload(data: HttpRoomPayload): void {
    if (data.peerId) {
      this.peerId = data.peerId;
    }
    if (Array.isArray(data.lanUrls)) {
      this.lanUrls = data.lanUrls;
      this.callbacks.onWelcome(this.peerId, this.lanUrls);
    }
    if (Array.isArray(data.rooms)) {
      this.availableRooms = data.rooms;
      this.callbacks.onRoomsUpdated(data.rooms);
    }
    this.httpReachable = true;
    this.roomCode = data.room.roomCode;
    this.isHost = data.isHost;
    this.lastUpdatedAt = data.room.updatedAt;
    this.lastAlignmentVersion = data.room.alignmentVersion;
    this.callbacks.onConnectionChange(this.connected);
    this.callbacks.onRoomJoined(data.room, data.peers, data.isHost);
  }

  private sendWs(msg: ClientMessage): boolean {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
      return true;
    }
    return false;
  }

  async hostRoom(roomCode?: string): Promise<void> {
    try {
      const res = await fetch('/api/rooms/host', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          peerId: this.peerId || undefined,
          roomCode,
        }),
      });
      const data = (await res.json()) as HttpRoomPayload & {error?: string};
      if (!res.ok) {
        this.callbacks.onError(data.error ?? 'Could not create Wi-Fi room.');
        return;
      }
      this.applyJoinedPayload(data);
    } catch {
      if (!this.sendWs({type: 'room:host', roomCode})) {
        this.callbacks.onError('Could not reach the local Wi-Fi server.');
      }
    }
  }

  async joinRoom(roomCode: string): Promise<void> {
    const cleaned = roomCode.trim().toUpperCase();
    if (!cleaned) {
      this.callbacks.onError('Enter a room code to join.');
      return;
    }
    try {
      const res = await fetch('/api/rooms/join', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          peerId: this.peerId || undefined,
          roomCode: cleaned,
        }),
      });
      const data = (await res.json()) as HttpRoomPayload & {
        error?: string;
        rooms?: RoomSummary[];
      };
      if (!res.ok) {
        if (Array.isArray(data.rooms)) {
          this.availableRooms = data.rooms;
          this.callbacks.onRoomsUpdated(data.rooms);
        }
        this.callbacks.onError(data.error ?? `Room "${cleaned}" not found.`);
        return;
      }
      this.applyJoinedPayload(data);
    } catch {
      if (!this.sendWs({type: 'room:join', roomCode: cleaned})) {
        this.callbacks.onError('Could not reach the local Wi-Fi server.');
      }
    }
  }

  async leaveRoom(): Promise<void> {
    const prevPeerId = this.peerId;
    this.roomCode = null;
    this.isHost = false;
    this.lastUpdatedAt = 0;
    this.lastAlignmentVersion = 0;

    if (this.sendWs({type: 'room:leave'})) {
      return;
    }
    try {
      const res = await fetch('/api/rooms/leave', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({peerId: prevPeerId}),
      });
      if (res.ok) {
        const data = (await res.json()) as {rooms?: RoomSummary[]};
        if (Array.isArray(data.rooms)) {
          this.availableRooms = data.rooms;
          this.callbacks.onRoomsUpdated(data.rooms);
        }
      }
    } catch {
      // Ignore leave error when offline
    }
  }

  async refreshRooms(): Promise<void> {
    this.sendWs({type: 'room:list'});
    try {
      const res = await fetch('/api/rooms');
      if (!res.ok) return;
      const data = (await res.json()) as {rooms?: RoomSummary[]};
      this.httpReachable = true;
      if (Array.isArray(data.rooms)) {
        this.availableRooms = data.rooms;
        this.callbacks.onConnectionChange(this.connected);
        this.callbacks.onRoomsUpdated(data.rooms);
      }
    } catch {
      // Ignore transient poll errors
    }
  }

  private postStateFallback(
    patchType: 'window' | 'theory' | 'special' | 'exercise',
    payload: unknown
  ): void {
    if (!this.roomCode) return;
    void fetch(`/api/rooms/${encodeURIComponent(this.roomCode)}/state`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        peerId: this.peerId,
        patchType,
        payload,
      }),
    }).catch(() => {});
  }

  sendWindow(activeWindow: WindowId): void {
    if (!this.roomCode) return;
    if (!this.sendWs({type: 'state:window', activeWindow})) {
      this.postStateFallback('window', activeWindow);
    }
  }

  sendTheory(theory: TheorySyncState): void {
    if (!this.roomCode) return;
    if (!this.sendWs({type: 'state:theory', theory})) {
      this.postStateFallback('theory', theory);
    }
  }

  sendSpecial(special: SpecialProductSyncState): void {
    if (!this.roomCode) return;
    if (!this.sendWs({type: 'state:special', special})) {
      this.postStateFallback('special', special);
    }
  }

  sendExercise(exercise: ExerciseSyncState): void {
    if (!this.roomCode) return;
    if (!this.sendWs({type: 'state:exercise', exercise})) {
      this.postStateFallback('exercise', exercise);
    }
  }

  broadcastAlignment(): void {
    if (!this.roomCode) return;
    if (!this.sendWs({type: 'align:broadcast'})) {
      void fetch(`/api/rooms/${encodeURIComponent(this.roomCode)}/align`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({peerId: this.peerId}),
      }).catch(() => {});
    }
  }

  sendPose(pose: Omit<PeerPose, 'peerId' | 'color' | 'isHost'>): void {
    if (!this.roomCode) return;
    const now = performance.now();
    const minInterval = this.wsConnected ? 55 : 450;
    if (now - this.lastPoseSentAt < minInterval) return;
    this.lastPoseSentAt = now;
    if (!this.sendWs({type: 'pose:update', pose})) {
      void fetch(`/api/rooms/${encodeURIComponent(this.roomCode)}/pose`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({peerId: this.peerId, pose}),
      }).catch(() => {});
    }
  }

  dispose(): void {
    this.disposed = true;
    if (typeof window !== 'undefined') {
      window.removeEventListener('pagehide', this.onPageHide);
    }
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.pollTimer !== null) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    this.ws?.close();
    this.ws = null;
  }
}
