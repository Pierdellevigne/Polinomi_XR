import express from 'express';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {WebSocketServer, WebSocket} from 'ws';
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
} from './src/shared/protocol.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';
const HTTP_PEER_TTL_MS = 30_000;

const PEER_COLORS = [
  '#38bdf8',
  '#34d399',
  '#f59e0b',
  '#a78bfa',
  '#fb7185',
  '#2dd4bf',
];

function isPrivateLanIpv4(addr: string): boolean {
  if (addr.startsWith('192.168.') || addr.startsWith('10.')) return true;
  if (addr.startsWith('172.')) {
    const second = Number(addr.split('.')[1]);
    return second >= 16 && second <= 31;
  }
  return false;
}

function getLocalLanUrls(): string[] {
  const privateUrls: string[] = [];
  const otherUrls: string[] = [];
  const interfaces = os.networkInterfaces();
  for (const entries of Object.values(interfaces)) {
    if (!entries) continue;
    for (const info of entries) {
      if (info.family !== 'IPv4' || info.internal) continue;
      // Ignore link-local / cloud metadata addresses (169.254.x.x)
      if (info.address.startsWith('169.254.')) continue;
      const url = `http://${info.address}:${PORT}`;
      if (isPrivateLanIpv4(info.address)) {
        privateUrls.push(url);
      } else {
        otherUrls.push(url);
      }
    }
  }
  return [...privateUrls, ...otherUrls];
}

function createInitialRoomState(roomCode: string, hostPeerId: string): SharedRoomState {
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

function generateRoomCode(existing: Set<string>): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 40; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    if (!existing.has(code)) return code;
  }
  return 'XR' + String(Math.floor(10 + Math.random() * 89));
}

interface ConnectedPeer {
  peerId: string;
  ws: WebSocket | null;
  roomCode: string | null;
  color: string;
  pose: PeerPose;
  lastSeenAt: number;
}

const rooms = new Map<string, SharedRoomState>();
const peers = new Map<string, ConnectedPeer>();
let peerCounter = 0;

function getOrCreatePeer(requestedPeerId?: string | null, ws: WebSocket | null = null): ConnectedPeer {
  const cleaned =
    typeof requestedPeerId === 'string' && /^[a-zA-Z0-9_-]{2,24}$/.test(requestedPeerId.trim())
      ? requestedPeerId.trim()
      : null;

  if (cleaned) {
    const existing = peers.get(cleaned);
    if (existing) {
      if (ws) existing.ws = ws;
      existing.lastSeenAt = Date.now();
      return existing;
    }
  }

  peerCounter += 1;
  const peerId = cleaned ?? `p${peerCounter}`;
  const color = PEER_COLORS[(peerCounter - 1) % PEER_COLORS.length];
  const peer: ConnectedPeer = {
    peerId,
    ws,
    roomCode: null,
    color,
    lastSeenAt: Date.now(),
    pose: {
      peerId,
      label: `Student ${peerCounter}`,
      color,
      isHost: false,
      headPos: [0, 1.5, 0],
      headQuat: [0, 0, 0, 1],
    },
  };
  peers.set(peerId, peer);
  return peer;
}

function sendTo(ws: WebSocket | null, msg: ServerMessage): void {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function getRoomPeers(roomCode: string): PeerPose[] {
  const list: PeerPose[] = [];
  for (const peer of peers.values()) {
    if (peer.roomCode === roomCode) {
      list.push(peer.pose);
    }
  }
  return list;
}

function broadcastToRoom(roomCode: string, msg: ServerMessage, excludePeerId?: string): void {
  for (const peer of peers.values()) {
    if (peer.roomCode === roomCode && peer.peerId !== excludePeerId) {
      sendTo(peer.ws, msg);
    }
  }
}

function getRoomSummaries(): RoomSummary[] {
  const summaries: RoomSummary[] = [];
  for (const [code, room] of rooms.entries()) {
    const peerCount = getRoomPeers(code).length;
    if (peerCount > 0) {
      summaries.push({
        roomCode: code,
        peerCount,
        activeWindow: room.activeWindow,
      });
    }
  }
  return summaries;
}

function broadcastRoomList(): void {
  const listMsg: ServerMessage = {type: 'room:list', rooms: getRoomSummaries()};
  for (const peer of peers.values()) {
    sendTo(peer.ws, listMsg);
  }
}

function detachPeerFromRoom(peer: ConnectedPeer): void {
  const prevCode = peer.roomCode;
  if (!prevCode) return;
  peer.roomCode = null;
  peer.pose.isHost = false;

  const room = rooms.get(prevCode);
  const remaining = [...peers.values()].filter((p) => p.roomCode === prevCode);
  if (remaining.length === 0) {
    rooms.delete(prevCode);
  } else if (room) {
    if (room.hostPeerId === peer.peerId) {
      const nextHost = remaining[0];
      room.hostPeerId = nextHost.peerId;
      nextHost.pose.isHost = true;
      broadcastToRoom(prevCode, {type: 'state:sync', room});
    }
    broadcastToRoom(prevCode, {type: 'peers:sync', peers: getRoomPeers(prevCode)});
  }
  broadcastRoomList();
}

function hostRoomForPeer(
  peer: ConnectedPeer,
  requestedCode?: string,
  label?: string
): {room: SharedRoomState; peers: PeerPose[]} {
  detachPeerFromRoom(peer);
  const requested = requestedCode?.trim().toUpperCase();
  const code =
    requested && requested.length >= 2 && !rooms.has(requested)
      ? requested.slice(0, 6)
      : generateRoomCode(new Set(rooms.keys()));
  const room = createInitialRoomState(code, peer.peerId);
  rooms.set(code, room);
  peer.roomCode = code;
  peer.pose.isHost = true;
  peer.lastSeenAt = Date.now();
  if (label) peer.pose.label = label;

  const roomPeers = getRoomPeers(code);
  sendTo(peer.ws, {
    type: 'room:joined',
    room,
    peers: roomPeers,
    isHost: true,
  });
  broadcastRoomList();
  return {room, peers: roomPeers};
}

function joinRoomForPeer(
  peer: ConnectedPeer,
  roomCode: string,
  label?: string
): {room: SharedRoomState; peers: PeerPose[]; isHost: boolean} | {error: string} {
  const code = roomCode.trim().toUpperCase();
  const room = rooms.get(code);
  if (!room) {
    return {error: `Room "${code}" not found on this Wi-Fi network.`};
  }
  detachPeerFromRoom(peer);
  peer.roomCode = code;
  peer.pose.isHost = room.hostPeerId === peer.peerId;
  peer.lastSeenAt = Date.now();
  if (label) peer.pose.label = label;

  const roomPeers = getRoomPeers(code);
  sendTo(peer.ws, {
    type: 'room:joined',
    room,
    peers: roomPeers,
    isHost: peer.pose.isHost,
  });
  broadcastToRoom(code, {type: 'peers:sync', peers: roomPeers}, peer.peerId);
  broadcastRoomList();
  return {room, peers: roomPeers, isHost: peer.pose.isHost};
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json());

  app.get('/api/network-info', (_req, res) => {
    res.json({
      port: PORT,
      lanUrls: getLocalLanUrls(),
      rooms: getRoomSummaries(),
    });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({rooms: getRoomSummaries()});
  });

  app.post('/api/rooms/host', (req, res) => {
    const {peerId, roomCode, label} = (req.body ?? {}) as {
      peerId?: string;
      roomCode?: string;
      label?: string;
    };
    const peer = getOrCreatePeer(peerId, null);
    const {room, peers: roomPeers} = hostRoomForPeer(peer, roomCode, label);
    res.json({
      peerId: peer.peerId,
      color: peer.color,
      lanUrls: getLocalLanUrls(),
      room,
      peers: roomPeers,
      isHost: true,
      rooms: getRoomSummaries(),
    });
  });

  app.post('/api/rooms/join', (req, res) => {
    const {peerId, roomCode, label} = (req.body ?? {}) as {
      peerId?: string;
      roomCode?: string;
      label?: string;
    };
    if (!roomCode || typeof roomCode !== 'string' || !roomCode.trim()) {
      res.status(400).json({error: 'Please enter a valid room code.'});
      return;
    }
    const peer = getOrCreatePeer(peerId, null);
    const result = joinRoomForPeer(peer, roomCode, label);
    if ('error' in result) {
      res.status(404).json({error: result.error, rooms: getRoomSummaries()});
      return;
    }
    res.json({
      peerId: peer.peerId,
      color: peer.color,
      lanUrls: getLocalLanUrls(),
      room: result.room,
      peers: result.peers,
      isHost: result.isHost,
      rooms: getRoomSummaries(),
    });
  });

  app.post('/api/rooms/leave', (req, res) => {
    const {peerId} = (req.body ?? {}) as {peerId?: string};
    const peer = peerId ? peers.get(peerId) : undefined;
    if (peer) {
      detachPeerFromRoom(peer);
    }
    res.json({ok: true, rooms: getRoomSummaries()});
  });

  app.get('/api/rooms/:code', (req, res) => {
    const code = req.params.code.trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({
        error: `Room "${code}" has ended.`,
        rooms: getRoomSummaries(),
      });
      return;
    }
    const peerId = typeof req.query.peerId === 'string' ? req.query.peerId : '';
    const peer = peerId ? peers.get(peerId) : undefined;
    if (peer && peer.roomCode === code) {
      peer.lastSeenAt = Date.now();
    }
    res.json({
      room,
      peers: getRoomPeers(code),
      isHost: Boolean(peer && room.hostPeerId === peer.peerId),
      rooms: getRoomSummaries(),
    });
  });

  app.post('/api/rooms/:code/state', (req, res) => {
    const code = req.params.code.trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({error: `Room "${code}" not found.`});
      return;
    }
    const {peerId, patchType, payload} = (req.body ?? {}) as {
      peerId?: string;
      patchType?: 'window' | 'theory' | 'special' | 'exercise';
      payload?: unknown;
    };
    const peer = peerId ? peers.get(peerId) : undefined;
    if (peer) peer.lastSeenAt = Date.now();

    if (patchType === 'window') {
      room.activeWindow = payload as WindowId;
      room.updatedAt = Date.now();
      broadcastToRoom(room.roomCode, {type: 'state:sync', room}, peerId);
      broadcastRoomList();
    } else if (patchType === 'theory') {
      room.theory = payload as TheorySyncState;
      room.updatedAt = Date.now();
      broadcastToRoom(room.roomCode, {type: 'state:sync', room}, peerId);
    } else if (patchType === 'special') {
      room.special = payload as SpecialProductSyncState;
      room.updatedAt = Date.now();
      broadcastToRoom(room.roomCode, {type: 'state:sync', room}, peerId);
    } else if (patchType === 'exercise') {
      room.exercise = payload as ExerciseSyncState;
      room.updatedAt = Date.now();
      broadcastToRoom(room.roomCode, {type: 'state:sync', room}, peerId);
    }
    res.json({room});
  });

  app.post('/api/rooms/:code/align', (req, res) => {
    const code = req.params.code.trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({error: `Room "${code}" not found.`});
      return;
    }
    const {peerId} = (req.body ?? {}) as {peerId?: string};
    const peer = peerId ? peers.get(peerId) : undefined;
    if (peer) peer.lastSeenAt = Date.now();

    room.alignmentVersion += 1;
    room.updatedAt = Date.now();
    broadcastToRoom(room.roomCode, {
      type: 'align:trigger',
      alignmentVersion: room.alignmentVersion,
      fromPeerId: peerId ?? '',
    });
    res.json({alignmentVersion: room.alignmentVersion});
  });

  app.post('/api/rooms/:code/pose', (req, res) => {
    const code = req.params.code.trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({error: `Room "${code}" not found.`});
      return;
    }
    const {peerId, pose} = (req.body ?? {}) as {
      peerId?: string;
      pose?: Omit<PeerPose, 'peerId' | 'color' | 'isHost'>;
    };
    const peer = peerId ? peers.get(peerId) : undefined;
    if (peer && peer.roomCode === code && pose) {
      peer.lastSeenAt = Date.now();
      peer.pose = {
        ...pose,
        peerId: peer.peerId,
        color: peer.color,
        isHost: room.hostPeerId === peer.peerId,
      };
      broadcastToRoom(
        room.roomCode,
        {type: 'peers:sync', peers: getRoomPeers(room.roomCode)},
        peer.peerId
      );
    }
    res.json({peers: getRoomPeers(code)});
  });

  if (IS_PROD) {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  } else {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true, hmr: false},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({server, path: '/ws'});

  wss.on('connection', (ws, req) => {
    let requestedPeerId: string | null = null;
    try {
      const reqUrl = new URL(req.url || '/ws', 'http://localhost');
      requestedPeerId = reqUrl.searchParams.get('peerId');
    } catch {
      requestedPeerId = null;
    }

    let peer = getOrCreatePeer(requestedPeerId, ws);

    sendTo(ws, {
      type: 'session:welcome',
      peerId: peer.peerId,
      color: peer.color,
      lanUrls: getLocalLanUrls(),
    });
    sendTo(ws, {type: 'room:list', rooms: getRoomSummaries()});

    ws.on('message', (raw) => {
      let msg: ClientMessage;
      try {
        msg = JSON.parse(String(raw)) as ClientMessage;
      } catch {
        return;
      }

      peer.lastSeenAt = Date.now();

      if (msg.type === 'session:identify') {
        const nextPeer = getOrCreatePeer(msg.peerId, ws);
        if (nextPeer !== peer) {
          if (peer.roomCode) detachPeerFromRoom(peer);
          if (peer.ws === ws) peer.ws = null;
          peers.delete(peer.peerId);
          peer = nextPeer;
        }
        sendTo(ws, {
          type: 'session:welcome',
          peerId: peer.peerId,
          color: peer.color,
          lanUrls: getLocalLanUrls(),
        });
        sendTo(ws, {type: 'room:list', rooms: getRoomSummaries()});
        return;
      }

      if (msg.type === 'room:list') {
        sendTo(ws, {type: 'room:list', rooms: getRoomSummaries()});
        return;
      }

      if (msg.type === 'room:host') {
        hostRoomForPeer(peer, msg.roomCode, msg.label);
        return;
      }

      if (msg.type === 'room:join') {
        const result = joinRoomForPeer(peer, msg.roomCode, msg.label);
        if ('error' in result) {
          sendTo(ws, {type: 'room:error', message: result.error});
        }
        return;
      }

      if (msg.type === 'room:leave') {
        detachPeerFromRoom(peer);
        return;
      }

      if (!peer.roomCode) return;
      const room = rooms.get(peer.roomCode);
      if (!room) return;

      if (msg.type === 'state:window') {
        room.activeWindow = msg.activeWindow;
        room.updatedAt = Date.now();
        broadcastToRoom(room.roomCode, {type: 'state:sync', room}, peer.peerId);
        broadcastRoomList();
      } else if (msg.type === 'state:theory') {
        room.theory = msg.theory;
        room.updatedAt = Date.now();
        broadcastToRoom(room.roomCode, {type: 'state:sync', room}, peer.peerId);
      } else if (msg.type === 'state:special') {
        room.special = msg.special;
        room.updatedAt = Date.now();
        broadcastToRoom(room.roomCode, {type: 'state:sync', room}, peer.peerId);
      } else if (msg.type === 'state:exercise') {
        room.exercise = msg.exercise;
        room.updatedAt = Date.now();
        broadcastToRoom(room.roomCode, {type: 'state:sync', room}, peer.peerId);
      } else if (msg.type === 'align:broadcast') {
        room.alignmentVersion += 1;
        room.updatedAt = Date.now();
        broadcastToRoom(room.roomCode, {
          type: 'align:trigger',
          alignmentVersion: room.alignmentVersion,
          fromPeerId: peer.peerId,
        });
      } else if (msg.type === 'pose:update') {
        peer.pose = {
          ...msg.pose,
          peerId: peer.peerId,
          color: peer.color,
          isHost: room.hostPeerId === peer.peerId,
        };
        broadcastToRoom(
          room.roomCode,
          {type: 'peers:sync', peers: getRoomPeers(room.roomCode)},
          peer.peerId
        );
      }
    });

    ws.on('close', () => {
      if (peer.ws === ws) {
        peer.ws = null;
        // Give a 6s grace window so tabs falling back to HTTP polling keep their room,
        // while closed tabs are cleaned up promptly by the sweep.
        peer.lastSeenAt = Date.now() - (HTTP_PEER_TTL_MS - 6000);
      }
    });
  });

  // Periodically prune stale HTTP-only peers that stopped polling
  setInterval(() => {
    const now = Date.now();
    for (const peer of [...peers.values()]) {
      if ((!peer.ws || peer.ws.readyState !== WebSocket.OPEN) && now - peer.lastSeenAt > HTTP_PEER_TTL_MS) {
        detachPeerFromRoom(peer);
        peers.delete(peer.peerId);
      }
    }
  }, 10_000);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`PolySpace XR listening on http://0.0.0.0:${PORT}`);
    for (const url of getLocalLanUrls()) {
      console.log(`Local Wi-Fi URL: ${url}`);
    }
  });
}

void startServer();
