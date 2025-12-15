'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { 
  Video, 
  VideoOff,
  Mic,
  MicOff,
  Settings,
  Monitor,
  ArrowRight,
  User,
  Mail,
  AlertCircle
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function CameraSetup() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const roomId = searchParams.get('roomId');
  const initialName = searchParams.get('name') || '';
  
  // User info states
  const [userName, setUserName] = useState(initialName);
  const [userEmail, setUserEmail] = useState('');
  const [nameError, setNameError] = useState('');
  const [emailError, setEmailError] = useState('');
  
  // Media states
  const [isVideoEnabled, setIsVideoEnabled] = useState(true);
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [permissionDenied, setPermissionDenied] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    initializePreview();
    
    // Cleanup function
    return () => {
      console.log('Cleaning up media stream...');
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => {
          console.log('Stopping track:', track.kind);
          track.stop();
        });
        streamRef.current = null;
      }
    };
  }, []); // Empty dependency array - only run once

  const initializePreview = async () => {
    try {
      setIsLoading(true);
      console.log('Initializing media preview...');
      
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });
      
      console.log('Media stream obtained:', stream.getTracks());
      
      streamRef.current = stream;
      setLocalStream(stream);
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        console.log('Video element updated');
      }
      
      // Check initial track states
      const videoTrack = stream.getVideoTracks()[0];
      const audioTrack = stream.getAudioTracks()[0];
      
      if (videoTrack) {
        setIsVideoEnabled(videoTrack.enabled);
      }
      if (audioTrack) {
        setIsAudioEnabled(audioTrack.enabled);
      }
      
      setPermissionDenied(false);
    } catch (error: any) {
      console.error('Error accessing media devices:', error);
      
      if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
        setPermissionDenied(true);
        toast.error('Camera and microphone access denied');
      } else if (error.name === 'NotFoundError') {
        toast.error('No camera or microphone found');
      } else {
        toast.error('Failed to access camera/microphone');
      }
      
      setIsVideoEnabled(false);
      setIsAudioEnabled(false);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleVideo = () => {
    if (streamRef.current) {
      const videoTracks = streamRef.current.getVideoTracks();
      console.log('Video tracks:', videoTracks);
      
      if (videoTracks.length > 0) {
        const videoTrack = videoTracks[0];
        videoTrack.enabled = !videoTrack.enabled;
        setIsVideoEnabled(videoTrack.enabled);
        console.log('Video toggled:', videoTrack.enabled);
      } else {
        toast.error('No video track available');
      }
    } else {
      toast.error('No media stream available');
    }
  };

  const toggleAudio = () => {
    if (streamRef.current) {
      const audioTracks = streamRef.current.getAudioTracks();
      console.log('Audio tracks:', audioTracks);
      
      if (audioTracks.length > 0) {
        const audioTrack = audioTracks[0];
        audioTrack.enabled = !audioTrack.enabled;
        setIsAudioEnabled(audioTrack.enabled);
        console.log('Audio toggled:', audioTrack.enabled);
      } else {
        toast.error('No audio track available');
      }
    } else {
      toast.error('No media stream available');
    }
  };

  const validateInputs = () => {
    let isValid = true;
    
    // Reset errors
    setNameError('');
    setEmailError('');
    
    // Validate name
    if (!userName.trim()) {
      setNameError('Please enter your name');
      isValid = false;
    } else if (userName.trim().length < 2) {
      setNameError('Name must be at least 2 characters');
      isValid = false;
    }
    
    // Validate email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!userEmail.trim()) {
      setEmailError('Please enter your email');
      isValid = false;
    } else if (!emailRegex.test(userEmail)) {
      setEmailError('Please enter a valid email address');
      isValid = false;
    }
    
    return isValid;
  };

  const joinWithSettings = (videoOn: boolean) => {
    // Validate inputs first
    if (!validateInputs()) {
      toast.error('Please fill in all required fields correctly');
      return;
    }
    
    // Stop current stream
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => {
        console.log('Stopping track before join:', track.kind);
        track.stop();
      });
      streamRef.current = null;
    }

    // Navigate to video call with settings
    const url = `/room/${roomId}?name=${encodeURIComponent(userName.trim())}&email=${encodeURIComponent(userEmail.trim())}&video=${videoOn}&audio=${isAudioEnabled}`;
    console.log('Navigating to:', url);
    
    // Store user info in localStorage for future use
    localStorage.setItem('userName', userName.trim());
    localStorage.setItem('userEmail', userEmail.trim());
    
    router.push(url);
  };

  const joinWithCurrentSettings = () => {
    // Validate inputs first
    if (!validateInputs()) {
      toast.error('Please fill in all required fields correctly');
      return;
    }
    
    // Stop current stream
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => {
        console.log('Stopping track before join:', track.kind);
        track.stop();
      });
      streamRef.current = null;
    }

    // Navigate to video call with current settings
    const url = `/room/${roomId}?name=${encodeURIComponent(userName.trim())}&email=${encodeURIComponent(userEmail.trim())}&video=${isVideoEnabled}&audio=${isAudioEnabled}`;
    console.log('Navigating to:', url);
    
    // Store user info in localStorage for future use
    localStorage.setItem('userName', userName.trim());
    localStorage.setItem('userEmail', userEmail.trim());
    
    router.push(url);
  };

  const retryPermission = async () => {
    setPermissionDenied(false);
    await initializePreview();
  };

  // Load saved user info from localStorage
  useEffect(() => {
    const savedName = localStorage.getItem('userName');
    const savedEmail = localStorage.getItem('userEmail');
    
    if (savedName && !userName) {
      setUserName(savedName);
    }
    if (savedEmail) {
      setUserEmail(savedEmail);
    }
  }, []);

  // Show loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-md bg-white shadow-lg p-8">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-700">Setting up camera and microphone...</p>
          </div>
        </Card>
      </div>
    );
  }

  // Show permission denied state
  if (permissionDenied) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-md bg-white shadow-lg p-8">
          <div className="text-center">
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <VideoOff className="h-8 w-8 text-red-600" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900 mb-2">Permission Required</h2>
            <p className="text-gray-600 mb-6">
              Please allow camera and microphone access to continue
            </p>
            <Button onClick={retryPermission} className="w-full mb-3">
              Grant Permission
            </Button>
            <Button 
              onClick={joinWithCurrentSettings} 
              variant="outline" 
              className="w-full"
            >
              Join without camera/mic
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-5xl bg-white shadow-lg">
        <div className="grid md:grid-cols-2 gap-6 p-8">
          {/* Video Preview */}
          <div className="space-y-4">
            <h2 className="text-2xl font-semibold text-gray-900">Ready to join?</h2>
            
            <div className="relative aspect-video bg-gray-100 rounded-lg overflow-hidden">
              {isVideoEnabled && streamRef.current ? (
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  className="w-full h-full object-cover"
                  style={{ transform: 'scaleX(-1)' }}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gray-200">
                  <div className="text-center">
                    <div className="w-20 h-20 bg-gray-300 rounded-full flex items-center justify-center mx-auto mb-3">
                      <span className="text-2xl font-medium text-gray-600">
                        {userName?.charAt(0).toUpperCase() || <User className="h-10 w-10 text-gray-500" />}
                      </span>
                    </div>
                    <p className="text-gray-600">Camera is off</p>
                  </div>
                </div>
              )}
              
              {/* Preview Controls */}
              <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex gap-2">
                <button
                  onClick={toggleAudio}
                  disabled={!streamRef.current}
                  className={`p-3 rounded-full transition-colors ${
                    isAudioEnabled 
                      ? 'bg-gray-700/80 hover:bg-gray-600/80 text-white' 
                      : 'bg-red-500 hover:bg-red-600 text-white'
                  } disabled:opacity-50 disabled:cursor-not-allowed`}
                >
                  {isAudioEnabled ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
                </button>
                <button
                  onClick={toggleVideo}
                  disabled={!streamRef.current}
                  className={`p-3 rounded-full transition-colors ${
                    isVideoEnabled 
                      ? 'bg-gray-700/80 hover:bg-gray-600/80 text-white' 
                      : 'bg-red-500 hover:bg-red-600 text-white'
                  } disabled:opacity-50 disabled:cursor-not-allowed`}
                >
                  {isVideoEnabled ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5" />}
                </button>
              </div>
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <p className="text-sm text-blue-800">
                <Settings className="inline h-4 w-4 mr-1" />
                You can change your camera and microphone settings at any time during the call
              </p>
            </div>
          </div>

          {/* Join Options */}
          <div className="space-y-4 flex flex-col justify-center">
            <div className="space-y-2">
              <h3 className="text-lg font-medium text-gray-900">Your Information</h3>
              <p className="text-gray-600 text-sm">Meeting code: <span className="font-mono bg-gray-100 px-2 py-1 rounded">{roomId}</span></p>
            </div>

            {/* User Info Form */}
            <div className="space-y-4 bg-gray-50 p-4 rounded-lg">
              <div className="space-y-2">
                <Label htmlFor="name" className="flex items-center gap-2">
                  <User className="h-4 w-4" />
                  Name <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="name"
                  type="text"
                  placeholder="Enter your name"
                  value={userName}
                  onChange={(e) => {
                    setUserName(e.target.value);
                    setNameError('');
                  }}
                  className={`${nameError ? 'border-red-500' : ''}`}
                />
                {nameError && (
                  <p className="text-xs text-red-500 flex items-center gap-1">
                    <AlertCircle className="h-3 w-3" />
                    {nameError}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="email" className="flex items-center gap-2">
                  <Mail className="h-4 w-4" />
                  Email <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="Enter your email"
                  value={userEmail}
                  onChange={(e) => {
                    setUserEmail(e.target.value);
                    setEmailError('');
                  }}
                  className={`${emailError ? 'border-red-500' : ''}`}
                />
                {emailError && (
                  <p className="text-xs text-red-500 flex items-center gap-1">
                    <AlertCircle className="h-3 w-3" />
                    {emailError}
                  </p>
                )}
              </div>
            </div>

            {/* Main Join Button with Current Settings */}
            <Button
              onClick={joinWithCurrentSettings}
              size="lg"
              className="w-full h-16 bg-green-600 hover:bg-green-700 text-white text-lg font-semibold"
            >
              <ArrowRight className="mr-3 h-6 w-6" />
              Join Now
              <div className="ml-3 flex items-center gap-2 text-sm font-normal opacity-90">
                {isVideoEnabled ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
                {isAudioEnabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
              </div>
            </Button>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-gray-300" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-white px-2 text-gray-500">or choose preset</span>
              </div>
            </div>

            <div className="space-y-3">
              <Button
                onClick={() => joinWithSettings(true)}
                variant="outline"
                className="w-full h-14 border-gray-300 text-gray-700 hover:bg-gray-50"
              >
                <Video className="mr-2 h-4 w-4" />
                Join with camera on
              </Button>

              <Button
                onClick={() => joinWithSettings(false)}
                variant="outline"
                className="w-full h-14 border-gray-300 text-gray-700 hover:bg-gray-50"
              >
                <VideoOff className="mr-2 h-4 w-4" />
                Join with camera off
              </Button>
            </div>

            <div className="pt-4 border-t">
              <Button
                variant="ghost"
                onClick={() => router.back()}
                className="w-full"
              >
                Back
              </Button>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}