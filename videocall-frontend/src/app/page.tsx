'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { 
  Video, 
  Keyboard,
  Plus,
  Calendar,
  Link2,
  Settings
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function Home() {
  const router = useRouter();
  const [roomCode, setRoomCode] = useState('');
  const [isCreatingMeeting, setIsCreatingMeeting] = useState(false);
  const [currentTime, setCurrentTime] = useState('');
  const [currentDate, setCurrentDate] = useState('');

  // Update the getCurrentTime function
  const getCurrentTime = () => {
    return new Date().toLocaleTimeString([], { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  };

  // Update the getCurrentDate function
  const getCurrentDate = () => {
    return new Date().toLocaleDateString([], { 
      weekday: 'short', 
      month: 'short', 
      day: 'numeric' 
    });
  };

  // Add useEffect for real-time updates
  useEffect(() => {
    // Set initial time and date
    setCurrentTime(getCurrentTime());
    setCurrentDate(getCurrentDate());

    // Update time every second
    const timer = setInterval(() => {
      setCurrentTime(getCurrentTime());
      setCurrentDate(getCurrentDate());
    }, 1000);

    // Cleanup interval on component unmount
    return () => clearInterval(timer);
  }, []);

  const generateRoomId = () => {
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < 3; i++) {
      if (i > 0) result += '-';
      for (let j = 0; j < 4; j++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
      }
    }
    return result;
  };

  const createNewMeeting = () => {
    setIsCreatingMeeting(true);
    const newRoomId = generateRoomId();
    
    // Get user name from localStorage or prompt
    const savedName = localStorage.getItem('userName');
    if (savedName) {
      router.push(`/room/${newRoomId}?name=${encodeURIComponent(savedName)}`);
    } else {
      // Prompt for name
      const userName = prompt('Enter your name:');
      if (userName && userName.trim()) {
        localStorage.setItem('userName', userName.trim());
        router.push(`/room/${newRoomId}?name=${encodeURIComponent(userName.trim())}`);
      } else {
        setIsCreatingMeeting(false);
        toast.error('Name is required to start a meeting');
      }
    }
  };

  const joinMeeting = () => {
    if (!roomCode.trim()) {
      toast.error('Please enter a meeting code');
      return;
    }

    const savedName = localStorage.getItem('userName');
    if (savedName) {
      router.push(`/room/${roomCode.trim().toLowerCase()}?name=${encodeURIComponent(savedName)}`);
    } else {
      const userName = prompt('Enter your name:');
      if (userName && userName.trim()) {
        localStorage.setItem('userName', userName.trim());
        router.push(`/room/${roomCode.trim().toLowerCase()}?name=${encodeURIComponent(userName.trim())}`);
      } else {
        toast.error('Name is required to join a meeting');
      }
    }
  };

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <Video className="h-8 w-8 text-[#1a73e8]" />
              <span className="ml-3 font-bold text-[22px] text-[#5f6368]">VideoOrg</span>
            </div>
            <div className="flex items-center space-x-6 text-sm text-[#5f6368]">
              <span>{currentTime}</span>
              <span>•</span>
              <span>{currentDate}</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center min-h-[calc(100vh-64px)] py-12">
          {/* Left Column */}
          <div className="space-y-8">
            <div className="space-y-4">
              <h1 className="text-[44px] leading-[52px] font-normal text-[#202124]">
                Premium video meetings.
                <br />
                Now free for everyone.
              </h1>
              <p className="text-lg text-[#5f6368] leading-7">
                We re-engineered the service we built for secure business
                meetings, Google Meet, to make it free and available for all.
              </p>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-4 flex-wrap">
              <Button
                onClick={createNewMeeting}
                disabled={isCreatingMeeting}
                className="bg-[#1a73e8] hover:bg-[#1765cc] text-white px-6 h-12 text-[15px] font-medium rounded-md shadow-sm hover:shadow-md transition-all"
              >
                <Video className="mr-3 h-5 w-5" />
                New meeting
              </Button>

              <div className="flex items-center">
                <div className="relative">
                  <Keyboard className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-[#5f6368]" />
                  <Input
                    type="text"
                    placeholder="Enter a code or link"
                    value={roomCode}
                    onChange={(e) => setRoomCode(e.target.value)}
                    onKeyPress={(e) => {
                      if (e.key === 'Enter' && roomCode.trim()) {
                        joinMeeting();
                      }
                    }}
                    className="h-12 pl-11 pr-4 w-[240px] border-[#dadce0] focus:border-[#1a73e8] rounded-md text-[15px]"
                  />
                </div>
                <Button
                  onClick={joinMeeting}
                  disabled={!roomCode.trim()}
                  variant="ghost"
                  className="ml-4 text-[#1a73e8] hover:bg-[#f8f9fa] font-medium px-6 h-12 text-[15px] disabled:text-[#80868b] disabled:hover:bg-transparent"
                >
                  Join
                </Button>
              </div>
            </div>

            <div className="border-t border-gray-200 pt-6">
              <a href="#" className="text-[#1a73e8] hover:underline text-[15px]">
                Learn more about VideoOrg
              </a>
            </div>
          </div>

          {/* Right Column - Illustration Cards */}
          <div className="lg:pl-16">
            <div className="grid grid-cols-2 gap-4">
              {/* Card 1 */}
              <div className="col-span-2">
                <Card className="p-8 border-0 shadow-lg hover:shadow-xl transition-shadow bg-[#f8f9fa] cursor-pointer">
                  <div className="flex items-start space-x-4">
                    <div className="w-12 h-12 bg-[#e8f0fe] rounded-full flex items-center justify-center flex-shrink-0">
                      <Link2 className="h-6 w-6 text-[#1a73e8]" />
                    </div>
                    <div className="space-y-2">
                      <h3 className="text-lg font-medium text-[#202124]">
                        Get a link you can share
                      </h3>
                      <p className="text-[15px] text-[#5f6368] leading-relaxed">
                        Click <span className="font-medium">New meeting</span> to get a link you can send to people
                        you want to meet with
                      </p>
                    </div>
                  </div>
                </Card>
              </div>

              {/* Card 2 */}
              <Card className="p-6 border-0 shadow-md hover:shadow-lg transition-shadow cursor-pointer">
                <div className="space-y-3">
                  <div className="w-10 h-10 bg-[#fce8e6] rounded-full flex items-center justify-center">
                    <Calendar className="h-5 w-5 text-[#d33b27]" />
                  </div>
                  <h4 className="font-medium text-[#202124]">Plan ahead</h4>
                  <p className="text-sm text-[#5f6368]">
                    Click <span className="font-medium">New meeting</span> to schedule meetings in Google Calendar and send
                    invites
                  </p>
                </div>
              </Card>

              {/* Card 3 */}
              <Card className="p-6 border-0 shadow-md hover:shadow-lg transition-shadow cursor-pointer">
                <div className="space-y-3">
                  <div className="w-10 h-10 bg-[#e6f4ea] rounded-full flex items-center justify-center">
                    <Settings className="h-5 w-5 text-[#188038]" />
                  </div>
                  <h4 className="font-medium text-[#202124]">Your meeting is safe</h4>
                  <p className="text-sm text-[#5f6368]">
                    No one can join a meeting unless invited or admitted by the host
                  </p>
                </div>
              </Card>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}