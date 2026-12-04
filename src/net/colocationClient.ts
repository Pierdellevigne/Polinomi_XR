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

export class ColocationClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private disposed = false;
  private callbacks: ColocationCallbacks;

  public connected = false;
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
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;

    try {
      this.ws = new WebSocket(url);
    } catch {
      this.scheduleReconnect();
      return;
    }

    this.ws.addEventListener('open', () => {
      this.connected = true;
      this.callbacks.onConnectionChange(true);
      this.send({type: 'room:list'});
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
      this.connected = false;
      this.callbacks.onConnectionChange(false);
      this.scheduleReconnect();
    });

    this.ws.addEventListener('error', () => {
      this.ws?.close();
    });
  }

  private scheduleReconnect(): void {
    if (this.disposed || this.reconnectTimer !== null) return;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, 2000);
  }

  private handleMessage(msg: ServerMessage): void {
    switch (msg.type) {
      case 'session:welcome':
        this.peerId = msg.peerId;
        this.lanUrls = msg.lanUrls;
        this.callbacks.onWelcome(msg.peerId, msg.lanUrls);
        break;
      case 'room:list':
        this.availableRooms = msg.rooms;
        this.callbacks.onRoomsUpdated(msg.rooms);
        break;
      case 'room:joined':
        this.roomCode = msg.room.roomCode;
        this.isHost = msg.isHost;
        this.callbacks.onRoomJoined(msg.room, msg.peers, msg.isHost);
        break;
      case 'state:sync':
        this.isHost = msg.room.hostPeerId === this.peerId;
        this.callbacks.onStateSync(msg.room);
        break;
      case 'peers:sync':
        this.callbacks.onPeersSync(msg.peers);
        break;
      case 'align:trigger':
        this.callbacks.onAlignTrigger(msg.alignmentVersion, msg.fromPeerId);
        break;
      case 'room:error':
        this.callbacks.onError(msg.message);
        break;
    }
  }

  private send(msg: ClientMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  hostRoom(roomCode?: string): void {
    this.send({type: 'room:host', roomCode});
  }

  joinRoom(roomCode: string): void {
    this.send({type: 'room:join', roomCode});
  }

  leaveRoom(): void {
    this.roomCode = null;
    this.isHost = false;
    this.send({type: 'room:leave'});
  }

  refreshRooms(): void {
    this.send({type: 'room:list'});
  }

  sendWindow(activeWindow: WindowId): void {
    if (!this.roomCode) return;
    this.send({type: 'state:window', activeWindow});
  }

  sendTheory(theory: TheorySyncState): void {
    if (!this.roomCode) return;
    this.send({type: 'state:theory', theory});
  }

  sendSpecial(special: SpecialProductSyncState): void {
    if (!this.roomCode) return;
    this.send({type: 'state:special', special});
  }

  sendExercise(exercise: ExerciseSyncState): void {
    if (!this.roomCode) return;
    this.send({type: 'state:exercise', exercise});
  }

  broadcastAlignment(): void {
    if (!this.roomCode) return;
    this.send({type: 'align:broadcast'});
  }

  sendPose(pose: Omit<PeerPose, 'peerId' | 'color' | 'isHost'>): void {
    if (!this.roomCode) return;
    const now = performance.now();
    if (now - this.lastPoseSentAt < 55) return; // ~18 Hz
    this.lastPoseSentAt = now;
    this.send({type: 'pose:update', pose});
  }

  dispose(): void {
    this.disposed = true;
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.ws?.close();
    this.ws = null;
  }
}
