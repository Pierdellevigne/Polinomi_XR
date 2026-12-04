import express from 'express';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {WebSocketServer, WebSocket} from 'ws';
import type {
  ClientMessage,
  PeerPose,
  RoomSummary,
  ServerMessage,
  SharedRoomState,
} from './src/shared/protocol.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const PEER_COLORS = [
  '#38bdf8',
  '#34d399',
  '#f59e0b',
  '#a78bfa',
  '#fb7185',
  '#2dd4bf',
];

function getLocalLanUrls(): string[] {
  const urls: string[] = [];
  const interfaces = os.networkInterfaces();
  for (const entries of Object.values(interfaces)) {
    if (!entries) continue;
    for (const info of entries) {
      if (info.family === 'IPv4' && !info.internal) {
        urls.push(`http://${info.address}:${PORT}`);
      }
    }
  }
  return urls.length > 0 ? urls : [`http://localhost:${PORT}`];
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
  ws: WebSocket;
  roomCode: string | null;
  color: string;
  pose: PeerPose;
}

const rooms = new Map<string, SharedRoomState>();
const peers = new Map<string, ConnectedPeer>();
let peerCounter = 0;

function sendTo(ws: WebSocket, msg: ServerMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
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

  wss.on('connection', (ws) => {
    peerCounter += 1;
    const peerId = `p${peerCounter}`;
    const color = PEER_COLORS[(peerCounter - 1) % PEER_COLORS.length];
    const peer: ConnectedPeer = {
      peerId,
      ws,
      roomCode: null,
      color,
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

    sendTo(ws, {
      type: 'session:welcome',
      peerId,
      color,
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

      if (msg.type === 'room:list') {
        sendTo(ws, {type: 'room:list', rooms: getRoomSummaries()});
        return;
      }

      if (msg.type === 'room:host') {
        detachPeerFromRoom(peer);
        const requested = msg.roomCode?.trim().toUpperCase();
        const code =
          requested && requested.length >= 2 && !rooms.has(requested)
            ? requested.slice(0, 6)
            : generateRoomCode(new Set(rooms.keys()));
        const room = createInitialRoomState(code, peerId);
        rooms.set(code, room);
        peer.roomCode = code;
        peer.pose.isHost = true;
        if (msg.label) peer.pose.label = msg.label;

        sendTo(ws, {
          type: 'room:joined',
          room,
          peers: getRoomPeers(code),
          isHost: true,
        });
        broadcastRoomList();
        return;
      }

      if (msg.type === 'room:join') {
        const code = msg.roomCode.trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          sendTo(ws, {
            type: 'room:error',
            message: `Room "${code}" not found on this Wi-Fi network.`,
          });
          return;
        }
        detachPeerFromRoom(peer);
        peer.roomCode = code;
        peer.pose.isHost = room.hostPeerId === peerId;
        if (msg.label) peer.pose.label = msg.label;

        sendTo(ws, {
          type: 'room:joined',
          room,
          peers: getRoomPeers(code),
          isHost: peer.pose.isHost,
        });
        broadcastToRoom(code, {type: 'peers:sync', peers: getRoomPeers(code)}, peerId);
        broadcastRoomList();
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
        broadcastToRoom(room.roomCode, {type: 'state:sync', room}, peerId);
        broadcastRoomList();
      } else if (msg.type === 'state:theory') {
        room.theory = msg.theory;
        room.updatedAt = Date.now();
        broadcastToRoom(room.roomCode, {type: 'state:sync', room}, peerId);
      } else if (msg.type === 'state:special') {
        room.special = msg.special;
        room.updatedAt = Date.now();
        broadcastToRoom(room.roomCode, {type: 'state:sync', room}, peerId);
      } else if (msg.type === 'state:exercise') {
        room.exercise = msg.exercise;
        room.updatedAt = Date.now();
        broadcastToRoom(room.roomCode, {type: 'state:sync', room}, peerId);
      } else if (msg.type === 'align:broadcast') {
        room.alignmentVersion += 1;
        room.updatedAt = Date.now();
        broadcastToRoom(room.roomCode, {
          type: 'align:trigger',
          alignmentVersion: room.alignmentVersion,
          fromPeerId: peerId,
        });
      } else if (msg.type === 'pose:update') {
        peer.pose = {
          ...msg.pose,
          peerId,
          color: peer.color,
          isHost: room.hostPeerId === peerId,
        };
        broadcastToRoom(
          room.roomCode,
          {type: 'peers:sync', peers: getRoomPeers(room.roomCode)},
          peerId
        );
      }
    });

    ws.on('close', () => {
      detachPeerFromRoom(peer);
      peers.delete(peerId);
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`PolySpace XR listening on http://0.0.0.0:${PORT}`);
    for (const url of getLocalLanUrls()) {
      console.log(`Local Wi-Fi URL: ${url}`);
    }
  });
}

void startServer();
