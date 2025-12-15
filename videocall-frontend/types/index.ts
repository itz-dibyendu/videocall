export interface Participant {
  socketId: string;
  userId: string;
  userName?: string;
  stream?: MediaStream;
  peer?: RTCPeerConnection;
  isAudioEnabled?: boolean;
  isVideoEnabled?: boolean;
}

export interface Room {
  id: string;
  name?: string;
  participants: Participant[];
  createdAt: Date;
}

export interface SignalingMessage {
  type: 'offer' | 'answer' | 'ice-candidate';
  from: string;
  to: string;
  data: any;
}