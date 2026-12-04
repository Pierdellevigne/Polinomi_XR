export type WindowId = 'theory' | 'special' | 'exercise';

export type TheoryMode = '2d' | '3d';

export type SpecialFormulaId = 'sumSq' | 'diffSq' | 'diffOfSq' | 'sumCube';

export interface PolynomialCoeffs {
  x3: number;
  x2: number;
  x1: number;
  c0: number;
}

export interface WorkspaceBlockState {
  id: string;
  term: keyof PolynomialCoeffs;
  sign: 1 | -1;
  count: number;
  position: [number, number, number];
}

export interface TheorySyncState {
  topicIndex: number;
  mode: TheoryMode;
  coeffs: PolynomialCoeffs;
}

export interface SpecialProductSyncState {
  formulaId: SpecialFormulaId;
  aVal: number;
  bVal: number;
  explode: number;
  snappedSlotIds: string[];
}

export interface ExerciseSyncState {
  exerciseIndex: number;
  operatorMode: 'add' | 'sub';
  workspaceBlocks: WorkspaceBlockState[];
  solved: boolean;
}

export interface SharedRoomState {
  roomCode: string;
  hostPeerId: string;
  activeWindow: WindowId;
  theory: TheorySyncState;
  special: SpecialProductSyncState;
  exercise: ExerciseSyncState;
  alignmentVersion: number;
  updatedAt: number;
}

export interface PeerPose {
  peerId: string;
  label: string;
  color: string;
  isHost: boolean;
  headPos: [number, number, number];
  headQuat: [number, number, number, number];
  rayOrigin?: [number, number, number];
  rayEnd?: [number, number, number];
}

export interface RoomSummary {
  roomCode: string;
  peerCount: number;
  activeWindow: WindowId;
}

export type ClientMessage =
  | { type: 'session:identify'; peerId: string }
  | { type: 'room:host'; roomCode?: string; label?: string }
  | { type: 'room:join'; roomCode: string; label?: string }
  | { type: 'room:leave' }
  | { type: 'room:list' }
  | { type: 'state:window'; activeWindow: WindowId }
  | { type: 'state:theory'; theory: TheorySyncState }
  | { type: 'state:special'; special: SpecialProductSyncState }
  | { type: 'state:exercise'; exercise: ExerciseSyncState }
  | { type: 'align:broadcast' }
  | { type: 'pose:update'; pose: Omit<PeerPose, 'peerId' | 'color' | 'isHost'> };

export type ServerMessage =
  | { type: 'session:welcome'; peerId: string; color: string; lanUrls: string[] }
  | { type: 'room:joined'; room: SharedRoomState; peers: PeerPose[]; isHost: boolean }
  | { type: 'room:list'; rooms: RoomSummary[] }
  | { type: 'room:error'; message: string }
  | { type: 'state:sync'; room: SharedRoomState }
  | { type: 'peers:sync'; peers: PeerPose[] }
  | { type: 'align:trigger'; alignmentVersion: number; fromPeerId: string };
