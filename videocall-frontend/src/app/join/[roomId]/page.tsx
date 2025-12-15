'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Video } from 'lucide-react';

export default function JoinRoom() {
  const router = useRouter();
  const params = useParams();
  const roomId = params.roomId as string;
  const [userName, setUserName] = useState('');

  useEffect(() => {
    // Check if user already has a name saved
    const savedName = localStorage.getItem('userName');
    if (savedName) {
      setUserName(savedName);
    }
  }, []);

  const handleJoin = () => {
    if (!userName.trim()) {
      return;
    }
    
    localStorage.setItem('userName', userName.trim());
    router.push(`/camera-setup?roomId=${roomId}&name=${encodeURIComponent(userName)}`);
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-md bg-white p-8">
        <div className="text-center mb-6">
          <Video className="h-12 w-12 text-[#1a73e8] mx-auto mb-4" />
          <h1 className="text-2xl font-semibold text-gray-900">Join Meeting</h1>
          <p className="text-gray-600 mt-2">Enter your name to join room: <span className="font-mono">{roomId}</span></p>
        </div>

        <div className="space-y-4">
          <Input
            type="text"
            placeholder="Enter your name"
            value={userName}
            onChange={(e) => setUserName(e.target.value)}
            onKeyPress={(e) => {
              if (e.key === 'Enter' && userName.trim()) {
                handleJoin();
              }
            }}
            className="h-12"
            autoFocus
          />

          <Button
            onClick={handleJoin}
            disabled={!userName.trim()}
            className="w-full h-12 bg-[#1a73e8] hover:bg-[#1765cc]"
          >
            Continue
          </Button>
        </div>
      </Card>
    </div>
  );
}