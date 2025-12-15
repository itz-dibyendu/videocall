'use client';

import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { io, Socket } from 'socket.io-client';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '@/components/ui/dropdown-menu';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  PhoneOff,
  MoreHorizontal,
  Users as UsersIcon,
  MessageSquare,
  Monitor,
  Hand,
  Smile,
  Settings,
  Copy,
  Check,
  Send,
  Paperclip,
  X,
  FileIcon,
  Download,
  Image as ImageIcon,
  Film,
  AlertCircle,
  Camera,
  Grid3x3,
  Maximize2,
  ChevronLeft,
  ChevronRight,
  Phone,
  Info,
  UserPlus,
  Shield,
  Volume2,
  Link
} from 'lucide-react';
import { WebRTCPeer, rtcConfiguration } from '@/lib/webrtc';
import toast from 'react-hot-toast';

interface Participant {
  socketId: string;
  userId: string;
  userName: string;
  stream?: MediaStream;
  peer?: WebRTCPeer;
  handRaised?: boolean;
  isAudioEnabled?: boolean;
  isVideoEnabled?: boolean;
}

interface ChatMessage {
  id: string;
  sender: string;
  senderName: string;
  content: string;
  timestamp: Date;
  type: 'text' | 'file' | 'image' | 'video';
  fileUrl?: string;
  fileName?: string;
  fileSize?: number;
}

interface Reaction {
  id: string;
  emoji: string;
  userId: string;
  userName: string;
}

// Memoized Video Component to prevent re-renders
const VideoTile = React.memo(({
  participant,
  isLocal = false,
  localStream,
  userName = '',
  isVideoEnabled = true,
  isAudioEnabled = true,
  handRaised = false,
  reaction = null,
  onPin
}: {
  participant?: Participant;
  isLocal?: boolean;
  localStream?: MediaStream | null;
  userName?: string;
  isVideoEnabled?: boolean;
  isAudioEnabled?: boolean;
  handRaised?: boolean;
  reaction?: string | null;
  onPin?: () => void;
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current) {
      if (isLocal && localStream) {
        // For local video, use the localStream prop
        videoRef.current.srcObject = localStream;
      } else if (!isLocal && participant?.stream) {
        // For remote participants
        videoRef.current.srcObject = participant.stream;
      }
    }
  }, [participant?.stream, isLocal, localStream]);

  const displayName = isLocal ? userName : participant?.userName || 'Anonymous';
  const showVideo = isLocal ? isVideoEnabled : (participant?.stream && participant?.isVideoEnabled !== false);

  return (
    <div className="relative bg-white rounded-xl overflow-hidden shadow-md group h-full">
      <video
        ref={videoRef}
        autoPlay
        muted={isLocal}
        playsInline
        className={`w-full h-full object-cover ${isLocal ? 'transform scale-x-[-1]' : ''}`}
        style={{ display: showVideo ? 'block' : 'none' }}
      />
      {!showVideo && (
        <div className="absolute inset-0 bg-gray-100 flex items-center justify-center">
          <div className="text-center">
            <div className="w-24 h-24 bg-gray-300 rounded-full flex items-center justify-center mx-auto mb-3">
              <span className="text-3xl text-gray-700 font-medium">
                {displayName.charAt(0).toUpperCase()}
              </span>
            </div>
            <p className="text-gray-600 text-sm">Camera off</p>
          </div>
        </div>
      )}
      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-3">
        <p className="text-white text-sm font-medium">
          {displayName} {isLocal && '(You)'}
        </p>
      </div>
      {((isLocal && !isAudioEnabled) || (!isLocal && participant?.isAudioEnabled === false)) && (
        <div className="absolute top-3 right-3 bg-black/50 rounded-full p-1.5">
          <MicOff className="h-4 w-4 text-white" />
        </div>
      )}
      {(handRaised || participant?.handRaised) && (
        <div className="absolute top-3 left-3 bg-yellow-400 rounded-full p-1.5">
          <Hand className="h-4 w-4 text-gray-900" />
        </div>
      )}
      {reaction && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="animate-bounce text-6xl">{reaction}</div>
        </div>
      )}
      {!isLocal && onPin && (
        <button
          onClick={onPin}
          className="absolute top-3 right-3 bg-black/50 rounded-full p-1.5 opacity-0 group-hover:opacity-100 transition-opacity"
        >
          <Maximize2 className="h-4 w-4 text-white" />
        </button>
      )}
    </div>
  );
});

VideoTile.displayName = 'VideoTile';

// Updated component with proper props
export default function VideoCall({ 
  roomId, 
  userId, 
  userName,
  startWithVideo = true,
  startWithAudio = true
}: {
  roomId: string;
  userId: string;
  userName: string;
  startWithVideo?: boolean;
  startWithAudio?: boolean;
}) {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [participants, setParticipants] = useState<Map<string, Participant>>(new Map());
  const [isAudioEnabled, setIsAudioEnabled] = useState(startWithAudio);
  const [isVideoEnabled, setIsVideoEnabled] = useState(startWithVideo);
  const [isConnecting, setIsConnecting] = useState(true);
  const [copied, setCopied] = useState(false);
  const [showParticipants, setShowParticipants] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [permissionError, setPermissionError] = useState(false);
  const [mediaMode, setMediaMode] = useState<'both' | 'audio' | 'video' | 'none'>('both');
  const [handRaised, setHandRaised] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [pinnedParticipant, setPinnedParticipant] = useState<string | null>(null);
  const [callDuration, setCallDuration] = useState(0);
  const [localReaction, setLocalReaction] = useState<string | null>(null);
  const [remoteReactions, setRemoteReactions] = useState<Map<string, string>>(new Map());

  // Chat states
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const socketRef = useRef<Socket | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const participantsRef = useRef<Map<string, Participant>>(new Map());
  const chatEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const callStartTime = useRef<Date>(new Date());

  // Available emoji reactions
  const emojis = [
    { emoji: '👍', label: 'Thumbs up' },
    { emoji: '👏', label: 'Clap' },
    { emoji: '😂', label: 'Laugh' },
    { emoji: '❤️', label: 'Heart' },
    { emoji: '😮', label: 'Surprised' },
    { emoji: '🎉', label: 'Celebrate' },
    { emoji: '👋', label: 'Wave' },
    { emoji: '🔥', label: 'Fire' },
    { emoji: '😊', label: 'Smile' },
    { emoji: '🤔', label: 'Thinking' },
    { emoji: '👀', label: 'Eyes' },
    { emoji: '✨', label: 'Sparkles' }
  ];

  // Copy meeting link
  const copyMeetingLink = () => {
    const meetingLink = `${window.location.origin}/room/${roomId}`;
    navigator.clipboard.writeText(meetingLink);
    setCopied(true);
    toast.success('Meeting link copied!');
    setTimeout(() => setCopied(false), 2000);
  };

  // Copy meeting code
  const copyMeetingCode = () => {
    navigator.clipboard.writeText(roomId);
    toast.success('Meeting code copied!');
  };

  // Send reaction
  const sendReaction = (emoji: string) => {
    if (socket) {
      socket.emit('reaction', { roomId, emoji, userName });
      // Show local reaction
      setLocalReaction(emoji);
      setTimeout(() => setLocalReaction(null), 3000);
      
      toast(`You reacted with ${emoji}`, {
        duration: 1500,
      });
    }
  };

  // Update call duration
  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      const diff = Math.floor((now.getTime() - callStartTime.current.getTime()) / 1000);
      setCallDuration(diff);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Format duration
  const formatDuration = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hrs > 0) {
      return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Update participants ref when state changes
  useEffect(() => {
    participantsRef.current = participants;
  }, [participants]);

  // Update local video when stream changes
  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  // Scroll to bottom of chat when new messages arrive
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Reset unread count when chat is opened
  useEffect(() => {
    if (showChat) {
      setUnreadCount(0);
    }
  }, [showChat]);

  // Memoize grid layout to prevent recalculation
  const gridClassName = useMemo(() => {
    const totalParticipants = participants.size + 1;
    if (totalParticipants === 1) return 'grid-cols-1';
    if (totalParticipants === 2) return 'grid-cols-2';
    if (totalParticipants <= 4) return 'grid-cols-2 grid-rows-2';
    if (totalParticipants <= 6) return 'grid-cols-3 grid-rows-2';
    if (totalParticipants <= 9) return 'grid-cols-3 grid-rows-3';
    return 'grid-cols-4 grid-rows-3';
  }, [participants.size]);

  // Create peer connection with batched updates
  const createPeerConnection = useCallback(async (
    participantSocketId: string,
    participantUserId: string,
    participantUserName: string,
    createOffer: boolean
  ) => {
    console.log(`Creating peer connection for ${participantUserName} (${participantSocketId}), createOffer: ${createOffer}`);

    if (!socketRef.current || !localStreamRef.current) {
      console.error('Socket or local stream not ready');
      return;
    }

    const peer = new WebRTCPeer(
      rtcConfiguration,
      (candidate) => {
        console.log(`Sending ICE candidate to ${participantSocketId}`);
        socketRef.current?.emit('ice-candidate', {
          candidate,
          to: participantSocketId,
          roomId
        });
      },
      (stream) => {
        console.log(`Received remote stream from ${participantUserName}`);

        // Batch update to prevent multiple renders
        setParticipants((prev) => {
          const updated = new Map(prev);
          const participant = updated.get(participantSocketId);
          if (participant) {
            // Update existing participant with stream
            updated.set(participantSocketId, {
              ...participant,
              stream: stream
            });
          }
          return updated;
        });
      }
    );

    await peer.setLocalStream(localStreamRef.current);
    console.log(`Local stream set for peer connection with ${participantUserName}`);

    // Add participant with peer in one update
    setParticipants((prev) => {
      const updated = new Map(prev);
      const existing = updated.get(participantSocketId);
      updated.set(participantSocketId, {
        socketId: participantSocketId,
        userId: participantUserId,
        userName: participantUserName,
        peer,
        stream: existing?.stream, // Preserve stream if it exists
        handRaised: existing?.handRaised || false,
        isAudioEnabled: existing?.isAudioEnabled !== false,
        isVideoEnabled: existing?.isVideoEnabled !== false
      });
      return updated;
    });

    if (createOffer) {
      setTimeout(async () => {
        try {
          const offer = await peer.createOffer();
          console.log(`Sending offer to ${participantSocketId}`);
          socketRef.current?.emit('offer', {
            offer,
            to: participantSocketId,
            roomId
          });
        } catch (error) {
          console.error('Error creating offer:', error);
        }
      }, 100);
    }
  }, [roomId]);

  // Remove peer connection
  const removePeerConnection = useCallback((socketId: string) => {
    console.log(`Removing peer connection for ${socketId}`);
    setParticipants((prev) => {
      const updated = new Map(prev);
      const participant = updated.get(socketId);
      if (participant?.peer) {
        participant.peer.close();
      }
      updated.delete(socketId);
      return updated;
    });

    // Remove any reactions for this participant
    setRemoteReactions((prev) => {
      const updated = new Map(prev);
      updated.delete(socketId);
      return updated;
    });
  }, []);

  // Initialize media - ALWAYS request permissions for both audio and video
  const initializeMedia = useCallback(async (mode: 'both' | 'audio' | 'video' | 'none' = 'both') => {
    console.log('Requesting media access...', mode);
    
    // Determine what the user wants initially
    let wantsVideo = startWithVideo;
    let wantsAudio = startWithAudio;

    try {
      let stream: MediaStream | null = null;

      // Always try to get both permissions
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 1280 },
            height: { ideal: 720 },
            facingMode: 'user'
          },
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true
          }
        });
        
        console.log('✅ Got both media streams');
        
        // Disable tracks based on user preference
        const videoTracks = stream.getVideoTracks();
        const audioTracks = stream.getAudioTracks();
        
        videoTracks.forEach(track => {
          track.enabled = wantsVideo;
        });
        
        audioTracks.forEach(track => {
          track.enabled = wantsAudio;
        });
        
        setIsVideoEnabled(wantsVideo);
        setIsAudioEnabled(wantsAudio);
        
      } catch (error: any) {
        console.error('Failed to get both streams:', error);
        
        // If we can't get both, create an empty stream and we'll add tracks later
        stream = new MediaStream();
        setIsVideoEnabled(false);
        setIsAudioEnabled(false);
      }

      console.log('✅ Media initialized');
      setLocalStream(stream);
      localStreamRef.current = stream;

      setPermissionError(false);
      setMediaMode(mode);
      return true;
    } catch (error: any) {
      console.error('❌ Media access error:', error);

      if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
        setPermissionError(true);
        setIsConnecting(false);
        return false;
      } else {
        toast.error('Failed to access camera/microphone');
      }

      return false;
    }
  }, [startWithVideo, startWithAudio]);

  // Initialize socket with chat support
  const initializeSocket = useCallback(() => {
    console.log('Initializing socket connection...');

    const newSocket = io('http://localhost:3001', {
      transports: ['websocket', 'polling'],
    });

    socketRef.current = newSocket;
    setSocket(newSocket);

    newSocket.on('connect', () => {
      console.log('✅ Connected to signaling server');
      newSocket.emit('join-room', { roomId, userId, userName });
      setIsConnecting(false);
    });

    newSocket.on('connect_error', (error) => {
      console.error('❌ Socket connection error:', error);
      setIsConnecting(false);
      toast.error('Failed to connect to server');
    });

    // Chat message handler
    newSocket.on('chat-message', (message: ChatMessage) => {
      console.log('Received chat message:', message);
      setMessages(prev => [...prev, message]);

      if (!showChat && message.sender !== userId) {
        setUnreadCount(prev => prev + 1);

        if (message.type === 'text') {
          toast(`${message.senderName}: ${message.content}`, {
            icon: '💬',
            duration: 3000,
          });
        } else {
          toast(`${message.senderName} sent a ${message.type}`, {
            icon: '📎',
            duration: 3000,
          });
        }
      }
    });

    // Hand raise handler
    newSocket.on('hand-raise', ({ socketId, raised, userName: raisedUserName }: { socketId: string; raised: boolean; userName: string }) => {
      console.log(`Hand raise event: ${raisedUserName} - ${raised}`);
      
      if (socketId !== newSocket.id) {
        setParticipants((prev) => {
          const updated = new Map(prev);
          const participant = updated.get(socketId);
          if (participant) {
            updated.set(socketId, {
              ...participant,
              handRaised: raised
            });
          }
          return updated;
        });
        
        if (raised) {
          toast(`${raisedUserName} raised hand`, {
            icon: '✋',
            duration: 2000,
          });
        }
      }
    });

    // Track mute/unmute status
    newSocket.on('track-toggle', ({ socketId, trackKind, enabled }: { socketId: string; trackKind: 'audio' | 'video'; enabled: boolean }) => {
      if (socketId !== newSocket.id) {
        setParticipants((prev) => {
          const updated = new Map(prev);
          const participant = updated.get(socketId);
          if (participant) {
            if (trackKind === 'audio') {
              updated.set(socketId, {
                ...participant,
                isAudioEnabled: enabled
              });
            } else {
              updated.set(socketId, {
                ...participant,
                isVideoEnabled: enabled
              });
            }
          }
          return updated;
        });
      }
    });

    // Reaction handler
    newSocket.on('reaction', ({ socketId, emoji, userName }: { socketId: string; emoji: string; userName: string }) => {
      if (socketId !== newSocket.id) {
        setRemoteReactions((prev) => {
          const updated = new Map(prev);
          updated.set(socketId, emoji);
          return updated;
        });

        // Remove reaction after 3 seconds
        setTimeout(() => {
          setRemoteReactions((prev) => {
            const updated = new Map(prev);
            updated.delete(socketId);
            return updated;
          });
        }, 3000);

        toast(`${userName} reacted ${emoji}`, {
          duration: 2000,
        });
      }
    });

    newSocket.on('room-participants', (existingParticipants: Array<{
      socketId: string;
      userId: string;
      userName?: string;
    }>) => {
      console.log('Existing participants:', existingParticipants);

      // Batch create all peer connections
      existingParticipants.forEach((participant) => {
        createPeerConnection(
          participant.socketId,
          participant.userId,
          participant.userName || 'Anonymous',
          true
        );
      });
    });

    newSocket.on('user-joined', ({ socketId, userId, userName }: {
      socketId: string;
      userId: string;
      userName?: string;
    }) => {
      console.log(`New user joined: ${userName || userId}`);
      toast.success(`${userName || 'Someone'} joined the call`);
      createPeerConnection(
        socketId,
        userId,
        userName || 'Anonymous',
        false
      );
    });

    newSocket.on('user-left', ({ socketId }: { socketId: string }) => {
      console.log(`User left: ${socketId}`);
      const participant = participantsRef.current.get(socketId);
      if (participant) {
        toast(`${participant.userName} left the call`);
      }
      removePeerConnection(socketId);
    });

    // Handle offers, answers, and ICE candidates
    newSocket.on('offer', async ({ offer, from }: {
      offer: RTCSessionDescriptionInit;
      from: string
    }) => {
      console.log(`Received offer from ${from}`);
      setTimeout(async () => {
        const participant = participantsRef.current.get(from);
        if (participant?.peer) {
          try {
            const answer = await participant.peer.createAnswer(offer);
            console.log(`Sending answer to ${from}`);
            newSocket.emit('answer', { answer, to: from, roomId });
          } catch (error) {
            console.error('Error creating answer:', error);
          }
        } else {
          console.error(`No peer found for ${from}`);
        }
      }, 100);
    });

    newSocket.on('answer', async ({ answer, from }: {
      answer: RTCSessionDescriptionInit;
      from: string
    }) => {
      console.log(`Received answer from ${from}`);
      const participant = participantsRef.current.get(from);
      if (participant?.peer) {
        try {
          await participant.peer.setRemoteDescription(answer);
          console.log(`Set remote description for ${from}`);
        } catch (error) {
          console.error('Error setting remote description:', error);
        }
      }
    });

    newSocket.on('ice-candidate', async ({ candidate, from }: {
      candidate: RTCIceCandidate;
      from: string
    }) => {
      console.log(`Received ICE candidate from ${from}`);
      const participant = participantsRef.current.get(from);
      if (participant?.peer) {
        try {
          await participant.peer.addIceCandidate(candidate);
        } catch (error) {
          console.error('Error adding ICE candidate:', error);
        }
      } else {
        console.warn(`No peer found for ${from}, might be a timing issue`);
      }
    });

    newSocket.on('disconnect', () => {
      console.log('Disconnected from server');
    });
  }, [roomId, userId, userName, createPeerConnection, removePeerConnection, showChat]);

  // Send chat message
  const sendMessage = () => {
    if (!newMessage.trim() || !socket) return;

    const message: ChatMessage = {
      id: Date.now().toString(),
      sender: userId,
      senderName: userName,
      content: newMessage.trim(),
      timestamp: new Date(),
      type: 'text'
    };

    socket.emit('chat-message', { roomId, message });
    setMessages(prev => [...prev, message]);
    setNewMessage('');
  };

  // Handle file upload
  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !socket) return;

    setIsUploading(true);

    try {
      const reader = new FileReader();
      reader.onload = () => {
        const base64 = reader.result as string;

        let type: 'file' | 'image' | 'video' = 'file';
        if (file.type.startsWith('image/')) {
          type = 'image';
        } else if (file.type.startsWith('video/')) {
          type = 'video';
        }

        const message: ChatMessage = {
          id: Date.now().toString(),
          sender: userId,
          senderName: userName,
          content: `Sent a ${type}`,
          timestamp: new Date(),
          type: type,
          fileUrl: base64,
          fileName: file.name,
          fileSize: file.size
        };

        socket.emit('chat-message', { roomId, message });
        setMessages(prev => [...prev, message]);
        toast.success(`${type} sent successfully`);
      };

      reader.readAsDataURL(file);
    } catch (error) {
      console.error('Error uploading file:', error);
      toast.error('Failed to send file');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  // Format file size
  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B';
    else if (bytes < 1048576) return Math.round(bytes / 1024) + ' KB';
    else return Math.round(bytes / 1048576) + ' MB';
  };

  // Retry with different media mode
  const retryWithMode = async (mode: 'both' | 'audio' | 'video' | 'none') => {
    setPermissionError(false);
    setIsConnecting(true);

    const success = await initializeMedia(mode);
    if (success) {
      initializeSocket();
    }
  };

  // Main initialization
  useEffect(() => {
    let mounted = true;

    const initialize = async () => {
      console.log('Starting initialization...');
      const mediaSuccess = await initializeMedia('both');

      if (!mounted) return;

      if (mediaSuccess) {
        initializeSocket();
      }
    };

    initialize();

    return () => {
      mounted = false;
      console.log('Cleaning up...');
      localStreamRef.current?.getTracks().forEach(track => track.stop());
      participants.forEach(participant => participant.peer?.close());
      socketRef.current?.disconnect();
    };
  }, [initializeMedia, initializeSocket]);

  const toggleAudio = async () => {
    if (localStream) {
      const audioTracks = localStream.getAudioTracks();
      
      if (audioTracks.length > 0) {
        const audioTrack = audioTracks[0];
        audioTrack.enabled = !audioTrack.enabled;
        setIsAudioEnabled(audioTrack.enabled);
        
        // Notify other participants
        if (socket) {
          socket.emit('track-toggle', { 
            roomId, 
            trackKind: 'audio', 
            enabled: audioTrack.enabled 
          });
        }
      } else {
        // No audio track, request one
        try {
          const newStream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true
            }
          });
          
          const newAudioTrack = newStream.getAudioTracks()[0];
          if (newAudioTrack && localStreamRef.current) {
            localStreamRef.current.addTrack(newAudioTrack);
            setLocalStream(localStreamRef.current);
            setIsAudioEnabled(true);
            
            // Update all peer connections
            participants.forEach(participant => {
              if (participant.peer) {
                // Add track to peer connection
                const pc = (participant.peer as any).peerConnection;
                if (pc) {
                  pc.addTrack(newAudioTrack, localStreamRef.current!);
                }
              }
            });
            
            // Notify other participants
            if (socket) {
              socket.emit('track-toggle', { 
                roomId, 
                trackKind: 'audio', 
                enabled: true 
              });
            }
            
            toast.success('Microphone enabled');
          }
        } catch (error) {
          console.error('Failed to enable microphone:', error);
          toast.error('Failed to enable microphone');
        }
      }
    }
  };

  const toggleVideo = async () => {
    if (localStream) {
      const videoTracks = localStream.getVideoTracks();
      
      if (videoTracks.length > 0) {
        const videoTrack = videoTracks[0];
        videoTrack.enabled = !videoTrack.enabled;
        setIsVideoEnabled(videoTrack.enabled);
        
        // Notify other participants
        if (socket) {
          socket.emit('track-toggle', { 
            roomId, 
            trackKind: 'video', 
            enabled: videoTrack.enabled 
          });
        }
      } else {
        // No video track, request one
        try {
          const newStream = await navigator.mediaDevices.getUserMedia({
            video: {
              width: { ideal: 1280 },
              height: { ideal: 720 },
              facingMode: 'user'
            }
          });
          
          const newVideoTrack = newStream.getVideoTracks()[0];
          if (newVideoTrack && localStreamRef.current) {
            localStreamRef.current.addTrack(newVideoTrack);
            setLocalStream(localStreamRef.current);
            setIsVideoEnabled(true);
            
            // Update all peer connections
            participants.forEach(participant => {
              if (participant.peer) {
                // Add track to peer connection
                const pc = (participant.peer as any).peerConnection;
                if (pc) {
                  pc.addTrack(newVideoTrack, localStreamRef.current!);
                }
              }
            });
            
            // Notify other participants
            if (socket) {
              socket.emit('track-toggle', { 
                roomId, 
                trackKind: 'video', 
                enabled: true 
              });
            }
            
            toast.success('Camera enabled');
          }
        } catch (error) {
          console.error('Failed to enable camera:', error);
          toast.error('Failed to enable camera');
        }
      }
    }
  };

  const toggleHandRaise = () => {
    const newHandRaised = !handRaised;
    setHandRaised(newHandRaised);
    
    // Broadcast hand raise status to other participants
    if (socket) {
      socket.emit('hand-raise', { 
        roomId, 
        raised: newHandRaised, 
        userName 
      });
    }
    
    if (newHandRaised) {
      toast('Hand raised');
    } else {
      toast('Hand lowered');
    }
  };

  const endCall = () => {
    window.location.href = '/';
  };

  const toggleScreenShare = async () => {
    if (!isScreenSharing) {
      try {
        const screenStream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: false
        });
        setIsScreenSharing(true);
        toast.success('Screen sharing started');
      } catch (error) {
        console.error('Error sharing screen:', error);
        toast.error('Failed to share screen');
      }
    } else {
      setIsScreenSharing(false);
      toast('Screen sharing stopped');
    }
  };

  // Permission error screen (unchanged)
  if (permissionError) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Card className="max-w-md w-full p-6 bg-white shadow-lg">
          <div className="text-center">
            <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-gray-900 mb-2">Camera & Microphone Access Required</h2>
            <p className="text-gray-600 mb-6">
              To join the video call, we need access to your camera and microphone.
            </p>

            <div className="space-y-3 mb-6">
              <Button
                onClick={() => retryWithMode('both')}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white"
              >
                <Camera className="mr-2 h-4 w-4" />
                Allow Camera & Microphone
              </Button>

              <Button
                onClick={() => retryWithMode('audio')}
                variant="secondary"
                className="w-full border-blue-600 text-blue-600 hover:bg-blue-50"
              >
                <Mic className="mr-2 h-4 w-4" />
                Join with Audio Only
              </Button>

              <Button
                onClick={() => retryWithMode('none')}
                variant="ghost"
                className="w-full text-gray-600"
              >
                Join without Audio/Video
              </Button>
            </div>

            <div className="text-left bg-gray-50 p-4 rounded-lg mb-4">
              <h3 className="font-semibold text-gray-900 mb-2 flex items-center">
                <Settings className="h-4 w-4 mr-2" />
                How to enable permissions:
              </h3>
              <ol className="text-sm text-gray-600 space-y-1">
                <li>1. Click the camera icon in your browser's address bar</li>
                <li>2. Select "Allow" for camera and microphone</li>
                <li>3. Refresh the page if needed</li>
              </ol>
            </div>

            <Button
              onClick={endCall}
              variant="outline"
              className="w-full"
            >
              Back to Home
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (isConnecting) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-700">Connecting to call...</p>
        </div>
      </div>
    );
  }

  const totalParticipants = participants.size + 1;

  return (
    <div className="h-screen bg-gray-50 flex flex-col overflow-hidden">
      {/* Top Bar - Light Theme */}
      <div className="bg-white border-b border-gray-200 h-14 px-6 flex items-center justify-between shadow-sm">
        <div className="flex items-center space-x-4">
          <button
            onClick={() => setShowParticipants(!showParticipants)}
            className={`px-4 py-2 rounded-lg flex items-center gap-2 text-sm transition-colors ${showParticipants ? 'bg-blue-100 text-blue-700' : 'text-gray-700 hover:bg-gray-100'
              }`}
          >
            <UsersIcon className="h-4 w-4" />
            People ({totalParticipants})
          </button>

          <button
            onClick={() => setShowChat(!showChat)}
            className={`px-4 py-2 rounded-lg flex items-center gap-2 text-sm transition-colors relative ${showChat ? 'bg-blue-100 text-blue-700' : 'text-gray-700 hover:bg-gray-100'
              }`}
          >
            <MessageSquare className="h-4 w-4" />
            Chat
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>
        </div>

        <div className="flex items-center space-x-2">
          <span className="text-gray-600 text-sm font-medium">{formatDuration(callDuration)}</span>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex overflow-hidden bg-gray-100">
        {/* Left Sidebar - Participants */}
        {showParticipants && (
          <div className="w-72 bg-white border-r border-gray-200 flex flex-col shadow-lg">
            <div className="p-4 border-b border-gray-200">
              <h3 className="text-gray-900 font-semibold">In this meeting</h3>
            </div>
            <div className="flex-1 overflow-y-auto p-3">
              {/* Current user */}
              <div className="flex items-center space-x-3 p-3 rounded-lg hover:bg-gray-50 transition-colors mb-2">
                <div className="w-10 h-10 bg-blue-500 rounded-full flex items-center justify-center">
                  <span className="text-white font-medium">{userName.charAt(0).toUpperCase()}</span>
                </div>
                <div className="flex-1">
                  <p className="text-gray-900 text-sm font-medium">{userName} (You)</p>
                  {!isAudioEnabled && <p className="text-gray-500 text-xs">Muted</p>}
                </div>
                {handRaised && <Hand className="h-4 w-4 text-yellow-500" />}
              </div>

              {/* Other participants */}
              {Array.from(participants.values()).map((participant) => (
                <div key={participant.socketId} className="flex items-center space-x-3 p-3 rounded-lg hover:bg-gray-50 transition-colors mb-2">
                  <div className="w-10 h-10 bg-blue-400 rounded-full flex items-center justify-center">
                    <span className="text-white font-medium">{participant.userName.charAt(0).toUpperCase()}</span>
                  </div>
                  <div className="flex-1">
                    <p className="text-gray-900 text-sm font-medium">{participant.userName}</p>
                    {participant.isAudioEnabled === false && <p className="text-gray-500 text-xs">Muted</p>}
                  </div>
                  {participant.handRaised && <Hand className="h-4 w-4 text-yellow-500" />}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Video Grid */}
        <div className="flex-1 p-6">
          <div className={`h-full grid gap-4 ${gridClassName}`}>
            {/* Local Video */}
            <VideoTile
              isLocal={true}
              localStream={localStream}
              userName={userName}
              isVideoEnabled={isVideoEnabled}
              isAudioEnabled={isAudioEnabled}
              handRaised={handRaised}
              reaction={localReaction}
            />

            {/* Remote Videos */}
            {Array.from(participants.values()).map((participant) => (
              <VideoTile
                key={participant.socketId}
                participant={participant}
                reaction={remoteReactions.get(participant.socketId) || null}
                onPin={() => setPinnedParticipant(participant.socketId)}
              />
            ))}
          </div>
        </div>

        {/* Right Sidebar - Chat (unchanged) */}
        {showChat && (
          <div className="w-80 bg-white border-l border-gray-200 flex flex-col shadow-lg">
            {/* Chat Header */}
            <div className="p-4 border-b border-gray-200">
              <h3 className="text-gray-900 font-semibold">Meeting chat</h3>
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gray-50">
              {messages.length === 0 ? (
                <p className="text-gray-500 text-center text-sm">
                  No messages yet. Start the conversation!
                </p>
              ) : (
                messages.map((message) => (
                  <div key={message.id} className={`${message.sender === userId ? 'items-end' : 'items-start'} flex flex-col`}>
                    <div className={`max-w-[85%] rounded-lg p-3 ${message.sender === userId ? 'bg-blue-600 text-white' : 'bg-white border border-gray-200'
                      }`}>
                      <div className="flex items-baseline gap-2 mb-1">
                        <span className={`text-xs font-medium ${message.sender === userId ? 'text-blue-100' : 'text-gray-600'
                          }`}>
                          {message.senderName}
                        </span>
                        <span className={`text-xs ${message.sender === userId ? 'text-blue-100' : 'text-gray-400'
                          }`}>
                          {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>

                      {message.type === 'text' ? (
                        <p className={`text-sm ${message.sender === userId ? 'text-white' : 'text-gray-900'
                          }`}>{message.content}</p>
                      ) : message.type === 'image' ? (
                        <div>
                          <img
                            src={message.fileUrl}
                            alt={message.fileName}
                            className="max-w-full rounded cursor-pointer hover:opacity-90"
                            onClick={() => window.open(message.fileUrl, '_blank')}
                          />
                          <p className={`text-xs mt-1 ${message.sender === userId ? 'text-blue-100' : 'text-gray-500'
                            }`}>{message.fileName}</p>
                        </div>
                      ) : message.type === 'video' ? (
                        <div>
                          <video
                            src={message.fileUrl}
                            controls
                            className="max-w-full rounded"
                          />
                          <p className={`text-xs mt-1 ${message.sender === userId ? 'text-blue-100' : 'text-gray-500'
                            }`}>{message.fileName}</p>
                        </div>
                      ) : (
                        <div className="flex items-center space-x-2 cursor-pointer hover:opacity-90"
                          onClick={() => {
                            const link = document.createElement('a');
                            link.href = message.fileUrl!;
                            link.download = message.fileName!;
                            link.click();
                          }}>
                          <FileIcon className={`h-8 w-8 ${message.sender === userId ? 'text-blue-200' : 'text-gray-400'
                            }`} />
                          <div>
                            <p className={`text-sm ${message.sender === userId ? 'text-white' : 'text-gray-900'
                              }`}>{message.fileName}</p>
                            <p className={`text-xs ${message.sender === userId ? 'text-blue-100' : 'text-gray-400'
                              }`}>
                              {message.fileSize && formatFileSize(message.fileSize)}
                            </p>
                          </div>
                          <Download className={`h-4 w-4 ${message.sender === userId ? 'text-blue-200' : 'text-gray-400'
                            }`} />
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Chat Input */}
            <div className="p-4 border-t border-gray-200 bg-white">
              <div className="flex items-center space-x-2">
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileUpload}
                  className="hidden"
                  accept="image/*,video/*,application/*"
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                  className="text-gray-500 hover:text-gray-700 transition-colors"
                >
                  <Paperclip className="h-5 w-5" />
                </button>
                <Input
                  type="text"
                  placeholder="Type a message"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  onKeyPress={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      sendMessage();
                    }
                  }}
                  className="flex-1 bg-gray-50 border-gray-300 text-gray-900 placeholder-gray-500 focus:ring-2 focus:ring-blue-500"
                />
                <button
                  onClick={sendMessage}
                  disabled={!newMessage.trim() || isUploading}
                  className="text-blue-600 hover:text-blue-700 transition-colors disabled:opacity-50"
                >
                  <Send className="h-5 w-5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Control Bar - Light Theme */}
      <div className="bg-white border-t border-gray-200 px-8 py-4 shadow-lg">
        <div className="flex items-center justify-center space-x-4 relative">
          <Button
            onClick={toggleVideo}
            className={`px-5 py-3 rounded-full flex items-center gap-2 transition-all ${isVideoEnabled
                ? 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                : 'bg-red-500 hover:bg-red-600 text-white'
              }`}
          >
            {isVideoEnabled ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5" />}
          </Button>

          <Button
            onClick={toggleAudio}
            className={`px-5 py-3 rounded-full flex items-center gap-2 transition-all ${isAudioEnabled
                ? 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                : 'bg-red-500 hover:bg-red-600 text-white'
              }`}
          >
            {isAudioEnabled ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
          </Button>

          <Button
            onClick={toggleScreenShare}
            className={`px-5 py-3 rounded-full flex items-center gap-2 transition-all ${isScreenSharing
                ? 'bg-blue-500 hover:bg-blue-600 text-white'
                : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
              }`}
          >
            <Monitor className="h-5 w-5" />
            {isScreenSharing && <span className="text-sm">Sharing</span>}
          </Button>

          {/* Emoji Reactions Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button className="px-5 py-3 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700">
                <Smile className="h-5 w-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="center" className="w-64">
              <DropdownMenuLabel>Send a reaction</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <div className="grid grid-cols-4 gap-2 p-2">
                {emojis.map((item) => (
                  <button
                    key={item.emoji}
                    onClick={() => sendReaction(item.emoji)}
                    className="text-2xl p-2 hover:bg-gray-100 rounded-lg transition-colors"
                    title={item.label}
                  >
                    {item.emoji}
                  </button>
                ))}
              </div>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            onClick={toggleHandRaise}
            className={`px-5 py-3 rounded-full flex items-center gap-2 transition-all ${handRaised
                ? 'bg-yellow-500 hover:bg-yellow-600 text-white'
                : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
              }`}
          >
            <Hand className="h-5 w-5" />
          </Button>

          <div className="w-px h-8 bg-gray-300 mx-2" />

          {/* More Menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button className="px-5 py-3 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700">
                <MoreHorizontal className="h-5 w-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem onClick={copyMeetingCode}>
                <Copy className="mr-2 h-4 w-4" />
                Copy meeting code
              </DropdownMenuItem>
              
              <DropdownMenuItem onClick={copyMeetingLink}>
                <Link className="mr-2 h-4 w-4" />
                Copy meeting link
              </DropdownMenuItem>
              
              <DropdownMenuSeparator />
              
              <DropdownMenuItem 
                onClick={() => {
                  toast('Settings coming soon!', {
                    icon: 'ℹ️',
                  });
                }}
              >
                <Settings className="mr-2 h-4 w-4" />
                Settings
              </DropdownMenuItem>
              
              <DropdownMenuItem 
                onClick={() => {
                  toast('Host controls coming soon!', {
                    icon: 'ℹ️',
                  });
                }}
              >
                <Shield className="mr-2 h-4 w-4" />
                Host controls
              </DropdownMenuItem>
              
              <DropdownMenuSeparator />
              
              <div className="px-2 py-1.5">
                <p className="text-xs text-gray-500 mb-1">Meeting code</p>
                <p className="text-sm font-mono text-gray-900 select-all">{roomId}</p>
              </div>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            onClick={endCall}
            className="ml-6 px-6 py-3 rounded-full bg-red-500 hover:bg-red-600 text-white flex items-center gap-2"
          >
            <Phone className="h-5 w-5" />
            Leave
          </Button>
        </div>
      </div>
    </div>
  );
}