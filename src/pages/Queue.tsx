import { useEffect, useState } from 'react';
import { Users, Clock, ArrowRight, Home } from 'lucide-react';
import { FirebaseService, QueueUser, CarStatus } from '../services/firebaseService';

interface QueueProps {
  onNavigate: (page: string, userName?: string) => void;
  userName?: string;
}

export default function Queue({ onNavigate, userName: initialUserName }: QueueProps) {
  const [userName, setUserName] = useState(initialUserName || '');
  const [isInQueue, setIsInQueue] = useState(false);
  const [queueId, setQueueId] = useState<string | null>(null);
  const [queue, setQueue] = useState<Array<QueueUser & { id: string }>>([]);
  const [position, setPosition] = useState(0);
  const [estimatedWait, setEstimatedWait] = useState(0);
  const [sessionTime, setSessionTime] = useState(300);
  const [currentSessionEndTime, setCurrentSessionEndTime] = useState<number | null>(null);
  const [canEnterSession, setCanEnterSession] = useState(false);

  useEffect(() => {
    FirebaseService.getAdminSettings().then(settings => {
      setSessionTime(settings.sessionTime);
    });

    const unsubscribeQueue = FirebaseService.watchQueue((queueData) => {
      setQueue(queueData);
    });

    const unsubscribeStatus = FirebaseService.watchCarStatus((status: CarStatus) => {
      setCurrentSessionEndTime(status.sessionEndTime);

      if (status.available && canEnterSession && queueId && queue.length > 0 && queue[0]?.id === queueId) {
        setTimeout(() => {
          FirebaseService.removeFromQueue(queueId);
          onNavigate('session', userName);
        }, 500);
      }
    });

    return () => {
      unsubscribeQueue();
      unsubscribeStatus();
    };
  }, [queueId, queue, userName, sessionTime]);

  useEffect(() => {
    const updateEstimatedTime = () => {
      if (queueId && queue.length > 0) {
        const pos = queue.findIndex(u => u.id === queueId);
        if (pos !== -1) {
          setPosition(pos + 1);

          if (pos === 0) {
            setTimeout(() => {
              setCanEnterSession(true);
            }, 2000);
          } else {
            setCanEnterSession(false);
          }

          let totalWait = 0;
          if (currentSessionEndTime && pos >= 0) {
            const remainingTime = Math.max(0, Math.floor((currentSessionEndTime - Date.now()) / 1000));
            if (pos === 0) {
              totalWait = remainingTime;
            } else {
              totalWait = remainingTime + (pos * sessionTime);
            }
          } else {
            totalWait = (pos + 1) * sessionTime;
          }
          setEstimatedWait(totalWait);
        }
      }
    };

    updateEstimatedTime();
    const interval = setInterval(updateEstimatedTime, 1000);

    return () => clearInterval(interval);
  }, [queueId, queue, currentSessionEndTime, sessionTime]);

  const handleJoinQueue = async () => {
    if (userName.trim()) {
      const id = await FirebaseService.addToQueue(userName.trim());
      setQueueId(id);
      setIsInQueue(true);
    }
  };

  const handleLeaveQueue = async () => {
    if (queueId) {
      await FirebaseService.removeFromQueue(queueId);
      setIsInQueue(false);
      setQueueId(null);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}min ${secs}s`;
  };

  if (!isInQueue) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-orange-600 via-orange-500 to-yellow-500 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl p-8">
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-20 h-20 bg-orange-100 rounded-full mb-4">
              <Users className="w-10 h-10 text-orange-600" />
            </div>
            <h1 className="text-3xl font-bold text-gray-800 mb-2">
              Fila de Espera
            </h1>
            <p className="text-gray-600">
              O carrinho está ocupado. Entre na fila!
            </p>
          </div>

          <div className="mb-6">
            <label className="block text-gray-700 font-semibold mb-2">
              Seu Nome
            </label>
            <input
              type="text"
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              placeholder="Digite seu nome"
              className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-orange-500 focus:outline-none transition-colors"
            />
          </div>

          <button
            onClick={handleJoinQueue}
            disabled={!userName.trim()}
            className="w-full py-4 bg-gradient-to-r from-orange-600 to-orange-700 text-white rounded-xl font-bold text-lg hover:from-orange-700 hover:to-orange-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 transform hover:scale-105 shadow-lg"
          >
            Entrar na Fila
          </button>

          <button
            onClick={() => onNavigate('home')}
            className="w-full mt-4 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-semibold transition-all duration-300 flex items-center justify-center gap-2"
          >
            <Home className="w-5 h-5" />
            Voltar ao Início
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen bg-gradient-to-br from-orange-600 via-orange-500 to-yellow-500 p-4 overflow-y-auto flex flex-col">
      <div className="max-w-2xl mx-auto w-full flex-shrink-0 pt-2 sm:pt-4">
        <div className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl p-4 sm:p-6 mb-4">
          <div className="text-center mb-4 sm:mb-6">
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-800 mb-2">
              Você está na Fila!
            </h1>
            <p className="text-sm sm:text-base text-gray-600">Aguarde sua vez para controlar o carrinho</p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 mb-4 sm:mb-6">
            <div className="bg-gradient-to-br from-orange-50 to-orange-100 rounded-xl sm:rounded-2xl p-4 sm:p-5 text-center">
              <div className="text-4xl sm:text-5xl font-bold text-orange-600 mb-1 sm:mb-2">
                {position}°
              </div>
              <div className="text-sm sm:text-base text-gray-700 font-semibold">
                Sua Posição
              </div>
            </div>

            <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-xl sm:rounded-2xl p-4 sm:p-5 text-center">
              <div className="flex items-center justify-center mb-2">
                <Clock className="w-6 h-6 text-blue-600 mr-2" />
                <span className="text-2xl font-bold text-blue-600">
                  {formatTime(estimatedWait)}
                </span>
              </div>
              <div className="text-gray-700 font-semibold">
                {position === 1 ? 'Aguardando Sessão Terminar' : 'Tempo Estimado'}
              </div>
            </div>
          </div>

          <div className="bg-gray-50 rounded-2xl p-6 mb-6">
            <h2 className="text-xl font-bold text-gray-800 mb-4 flex items-center">
              <Users className="mr-2" /> Pessoas na Fila
            </h2>
            <div className="space-y-3 max-h-64 overflow-y-auto">
              {queue.map((user, index) => (
                <div
                  key={user.id}
                  className={`flex items-center justify-between p-4 rounded-xl transition-all duration-300 ${
                    user.id === queueId
                      ? 'bg-orange-200 border-2 border-orange-400'
                      : 'bg-white'
                  }`}
                >
                  <div className="flex items-center">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold mr-3 ${
                      user.id === queueId
                        ? 'bg-orange-500 text-white'
                        : 'bg-gray-200 text-gray-700'
                    }`}>
                      {index + 1}
                    </div>
                    <span className="font-semibold text-gray-800">
                      {user.name}
                    </span>
                  </div>
                  {user.id === queueId && (
                    <span className="text-orange-600 font-bold">Você</span>
                  )}
                </div>
              ))}
            </div>
          </div>

          <button
            onClick={handleLeaveQueue}
            className="w-full py-4 bg-gradient-to-r from-red-500 to-red-600 text-white rounded-xl font-bold text-lg hover:from-red-600 hover:to-red-700 transition-all duration-300 transform hover:scale-105 shadow-lg"
          >
            Sair da Fila
          </button>
        </div>

        {position === 1 && (
          <div className="relative overflow-hidden bg-gradient-to-r from-green-500 via-green-600 to-green-500 text-white rounded-3xl p-8 text-center shadow-2xl">
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white to-transparent opacity-30 animate-pulse"></div>
            <div className="relative z-10">
              <div className="inline-flex items-center justify-center w-20 h-20 bg-white bg-opacity-20 rounded-full mb-4 backdrop-blur-sm">
                <ArrowRight className="w-10 h-10 animate-bounce" />
              </div>
              <p className="text-3xl font-bold mb-2 drop-shadow-lg">Você é o próximo!</p>
              <p className="text-lg opacity-90">Preparando sua sessão...</p>
              <div className="mt-4 flex items-center justify-center gap-2">
                <div className="w-2 h-2 bg-white rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                <div className="w-2 h-2 bg-white rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                <div className="w-2 h-2 bg-white rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
