import { Socket } from 'socket.io';

export interface SocketWithAuth extends Socket {
  userId?: string;
  roomId?: string;
}

export interface RoomParticipant {
  socketId: string;
  userId: string;
  userName?: string;
  joinedAt: Date;
}

export interface SignalingPayload {
  roomId: string;
  to?: string;
  from?: string;
  offer?: RTCSessionDescriptionInit;
  answer?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}