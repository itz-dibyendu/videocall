import {
    WebSocketGateway,
    WebSocketServer,
    SubscribeMessage,
    MessageBody,
    ConnectedSocket,
    OnGatewayConnection,
    OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

interface Participant {
    socketId: string;
    userId: string;
    userName: string;
}

interface Room {
    id: string;
    participants: Map<string, Participant>;
}

@WebSocketGateway({
    cors: {
        origin: 'http://localhost:3000',
        credentials: true,
    },
})
export class SignalingGateway implements OnGatewayConnection, OnGatewayDisconnect {
    @WebSocketServer()
    server: Server;

    private rooms: Map<string, Room> = new Map();

    handleConnection(client: Socket) {
        console.log(`Client connected: ${client.id}`);
    }

    handleDisconnect(client: Socket) {
        console.log(`Client disconnected: ${client.id}`);
        this.removeFromAllRooms(client.id);
    }

    @SubscribeMessage('join-room')
    handleJoinRoom(
        @MessageBody() data: { roomId: string; userId: string; userName?: string },
        @ConnectedSocket() client: Socket,
    ) {
        const { roomId, userId, userName = 'Anonymous' } = data;

        // Create room if it doesn't exist
        if (!this.rooms.has(roomId)) {
            this.rooms.set(roomId, {
                id: roomId,
                participants: new Map(),
            });
        }

        const room = this.rooms.get(roomId);

        // Add null check here
        if (!room) {
            console.error(`Room ${roomId} not found`);
            return;
        }

        // Add participant to room
        const participant: Participant = {
            socketId: client.id,
            userId,
            userName
        };
        
        room.participants.set(client.id, participant);
        client.join(roomId);

        // Notify others in room
        const otherParticipants = Array.from(room.participants.values())
            .filter(p => p.socketId !== client.id);

        // Send existing participants to the new user
        client.emit('room-participants', otherParticipants);
        
        // Notify others that a new user joined
        client.to(roomId).emit('user-joined', {
            socketId: client.id,
            userId,
            userName
        });

        console.log(`User ${userName} (${userId}) joined room ${roomId}`);
        console.log(`Room ${roomId} now has ${room.participants.size} participants`);
    }

    @SubscribeMessage('leave-room')
    handleLeaveRoom(
        @MessageBody() data: { roomId: string },
        @ConnectedSocket() client: Socket,
    ) {
        this.removeFromRoom(client.id, data.roomId);
    }

    @SubscribeMessage('offer')
    handleOffer(
        @MessageBody() data: { offer: RTCSessionDescriptionInit; to: string; roomId: string },
        @ConnectedSocket() client: Socket,
    ) {
        console.log(`Forwarding offer from ${client.id} to ${data.to}`);
        client.to(data.to).emit('offer', {
            offer: data.offer,
            from: client.id,
        });
    }

    @SubscribeMessage('answer')
    handleAnswer(
        @MessageBody() data: { answer: RTCSessionDescriptionInit; to: string; roomId: string },
        @ConnectedSocket() client: Socket,
    ) {
        console.log(`Forwarding answer from ${client.id} to ${data.to}`);
        client.to(data.to).emit('answer', {
            answer: data.answer,
            from: client.id,
        });
    }

    @SubscribeMessage('ice-candidate')
    handleIceCandidate(
        @MessageBody() data: { candidate: RTCIceCandidate; to: string; roomId: string },
        @ConnectedSocket() client: Socket,
    ) {
        client.to(data.to).emit('ice-candidate', {
            candidate: data.candidate,
            from: client.id,
        });
    }

    @SubscribeMessage('chat-message')
    handleChatMessage(
        @MessageBody() data: { roomId: string; message: any },
        @ConnectedSocket() client: Socket,
    ) {
        console.log(`Chat message in room ${data.roomId} from ${client.id}:`, data.message);
        
        // Get the room to verify the sender is in it
        const room = this.rooms.get(data.roomId);
        if (!room || !room.participants.has(client.id)) {
            console.warn(`Client ${client.id} tried to send message to room ${data.roomId} they're not in`);
            return;
        }
        
        // Broadcast the message to all other participants in the room
        client.to(data.roomId).emit('chat-message', data.message);
        
        console.log(`Message broadcasted to room ${data.roomId}`);
    }

    private removeFromRoom(socketId: string, roomId: string) {
        const room = this.rooms.get(roomId);
        if (!room) {
            console.warn(`Attempted to remove user from non-existent room: ${roomId}`);
            return;
        }

        const participant = room.participants.get(socketId);
        if (participant) {
            console.log(`User ${participant.userName} (${participant.userId}) left room ${roomId}`);
        }

        room.participants.delete(socketId);
        this.server.to(roomId).emit('user-left', { socketId });

        // Clean up empty rooms
        if (room.participants.size === 0) {
            this.rooms.delete(roomId);
            console.log(`Room ${roomId} deleted (empty)`);
        } else {
            console.log(`Room ${roomId} now has ${room.participants.size} participants`);
        }
    }

    private removeFromAllRooms(socketId: string) {
        this.rooms.forEach((room, roomId) => {
            if (room.participants.has(socketId)) {
                this.removeFromRoom(socketId, roomId);
            }
        });
    }

    // Optional: Add a method to get room info
    @SubscribeMessage('get-room-info')
    handleGetRoomInfo(
        @MessageBody() data: { roomId: string },
        @ConnectedSocket() client: Socket,
    ) {
        const room = this.rooms.get(data.roomId);
        if (!room) {
            client.emit('room-info', { error: 'Room not found' });
            return;
        }

        const participants = Array.from(room.participants.values());
        client.emit('room-info', {
            roomId: room.id,
            participantCount: participants.length,
            participants: participants.map(p => ({
                userId: p.userId,
                userName: p.userName,
                socketId: p.socketId
            }))
        });
    }
}