export class WebRTCPeer {
  private pc: RTCPeerConnection;
  private localStream: MediaStream | null = null;
  private remoteStream: MediaStream;
  private pendingIceCandidates: RTCIceCandidate[] = [];
  private remoteDescriptionSet: boolean = false;

  constructor(
    private configuration: RTCConfiguration,
    private onIceCandidate: (candidate: RTCIceCandidate) => void,
    private onTrack: (stream: MediaStream) => void,
  ) {
    this.pc = new RTCPeerConnection(configuration);
    this.remoteStream = new MediaStream();
    
    this.pc.onicecandidate = (event) => {
      if (event.candidate) {
        console.log('Local ICE candidate generated');
        this.onIceCandidate(event.candidate);
      }
    };

    this.pc.ontrack = (event) => {
      console.log('Received remote track:', event.track.kind);
      event.streams[0].getTracks().forEach((track) => {
        this.remoteStream.addTrack(track);
      });
      this.onTrack(this.remoteStream);
    };

    this.pc.oniceconnectionstatechange = () => {
      console.log('ICE connection state:', this.pc.iceConnectionState);
    };

    this.pc.onconnectionstatechange = () => {
      console.log('Connection state:', this.pc.connectionState);
    };

    this.pc.onsignalingstatechange = () => {
      console.log('Signaling state:', this.pc.signalingState);
    };
  }

  async setLocalStream(stream: MediaStream) {
    this.localStream = stream;
    
    // Remove existing tracks
    const senders = this.pc.getSenders();
    senders.forEach(sender => {
      this.pc.removeTrack(sender);
    });
    
    // Add new tracks
    stream.getTracks().forEach((track) => {
      console.log(`Adding ${track.kind} track to peer connection`);
      this.pc.addTrack(track, stream);
    });
  }

  async createOffer(): Promise<RTCSessionDescriptionInit> {
    const offer = await this.pc.createOffer({
      offerToReceiveAudio: true,
      offerToReceiveVideo: true
    });
    await this.pc.setLocalDescription(offer);
    return offer;
  }

  async createAnswer(offer: RTCSessionDescriptionInit): Promise<RTCSessionDescriptionInit> {
    await this.pc.setRemoteDescription(offer);
    this.remoteDescriptionSet = true;
    
    // Process any pending ICE candidates
    await this.processPendingIceCandidates();
    
    const answer = await this.pc.createAnswer();
    await this.pc.setLocalDescription(answer);
    return answer;
  }

  async setRemoteDescription(description: RTCSessionDescriptionInit) {
    await this.pc.setRemoteDescription(description);
    this.remoteDescriptionSet = true;
    
    // Process any pending ICE candidates
    await this.processPendingIceCandidates();
  }

  async addIceCandidate(candidate: RTCIceCandidate) {
    if (!this.remoteDescriptionSet) {
      console.log('Remote description not set yet, queuing ICE candidate');
      this.pendingIceCandidates.push(candidate);
      return;
    }
    
    try {
      await this.pc.addIceCandidate(candidate);
      console.log('ICE candidate added successfully');
    } catch (error) {
      console.error('Error adding ICE candidate:', error);
    }
  }

  private async processPendingIceCandidates() {
    if (this.pendingIceCandidates.length > 0) {
      console.log(`Processing ${this.pendingIceCandidates.length} pending ICE candidates`);
      
      for (const candidate of this.pendingIceCandidates) {
        try {
          await this.pc.addIceCandidate(candidate);
          console.log('Pending ICE candidate added successfully');
        } catch (error) {
          console.error('Error adding pending ICE candidate:', error);
        }
      }
      
      this.pendingIceCandidates = [];
    }
  }

  close() {
    this.pc.close();
    this.localStream?.getTracks().forEach(track => track.stop());
  }

  getStats() {
    return this.pc.getStats();
  }

  getConnectionState() {
    return {
      iceConnectionState: this.pc.iceConnectionState,
      connectionState: this.pc.connectionState,
      signalingState: this.pc.signalingState,
      remoteDescriptionSet: this.remoteDescriptionSet
    };
  }
}

export const rtcConfiguration: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};