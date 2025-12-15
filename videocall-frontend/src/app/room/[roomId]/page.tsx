'use client';

import { useParams, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';

// Dynamically import VideoCall to avoid SSR issues
const VideoCall = dynamic(() => import('@/components/VideoCall'), {
  ssr: false,
  loading: () => (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="text-gray-600">Loading video call...</div>
    </div>
  )
});

function VideoCallRoom() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  
  const roomId = params.roomId as string;
  const userName = searchParams.get('name') || 'Anonymous';
  const startWithVideo = searchParams.get('video') === 'true';
  const startWithAudio = searchParams.get('audio') !== 'false';
  
  // Generate userId only once using useMemo
  const userId = useMemo(() => {
    return Math.random().toString(36).substring(2, 15);
  }, []);

  // Store redirect state to prevent multiple redirects
  const [shouldRedirect, setShouldRedirect] = useState(false);

  useEffect(() => {
    if (!searchParams.has('video') && !shouldRedirect) {
      setShouldRedirect(true);
      router.replace(`/camera-setup?roomId=${roomId}&name=${encodeURIComponent(userName)}`);
    }
  }, [searchParams, roomId, userName, router, shouldRedirect]);

  if (!searchParams.has('video')) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-600">Redirecting to camera setup...</div>
      </div>
    );
  }

  return (
    <VideoCall 
      roomId={roomId} 
      userId={userId} 
      userName={userName}
      startWithVideo={startWithVideo}
      startWithAudio={startWithAudio}
    />
  );
}

// Main component that's exported as default
function RoomPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-600">Loading...</div>
      </div>
    }>
      <VideoCallRoom />
    </Suspense>
  );
}

// Make sure to export as default
export default RoomPage;