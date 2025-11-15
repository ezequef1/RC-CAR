import { useState } from 'react';
import { MessageCircle, Home } from 'lucide-react';

interface ChatStartProps {
  onNavigate: (page: string, sessionId?: string) => void;
  onStartChat: (userName: string, sessionId: string) => void;
}

export default function ChatStart({ onNavigate, onStartChat }: ChatStartProps) {
  const [userName, setUserName] = useState('');

  const handleStart = async () => {
    if (userName.trim()) {
      const { ChatService } = await import('../services/chatService');
      const sessionId = await ChatService.createChatSession(userName.trim());
      onStartChat(userName.trim(), sessionId);
    }
  };

  return (
    <div className="h-screen w-screen bg-gradient-to-br from-purple-600 via-blue-600 to-cyan-600 flex items-center justify-center p-4 overflow-hidden">
      <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl p-8">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-purple-100 rounded-full mb-4">
            <MessageCircle className="w-10 h-10 text-purple-600" />
          </div>
          <h1 className="text-3xl font-bold text-gray-800 mb-2">
            Iniciar Chat
          </h1>
          <p className="text-gray-600">
            Converse em tempo real com o suporte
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
            onKeyPress={(e) => e.key === 'Enter' && userName.trim() && handleStart()}
            placeholder="Digite seu nome"
            className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-purple-500 focus:outline-none transition-colors"
          />
        </div>

        <button
          onClick={handleStart}
          disabled={!userName.trim()}
          className="w-full py-4 bg-gradient-to-r from-purple-600 to-purple-700 text-white rounded-xl font-bold text-lg hover:from-purple-700 hover:to-purple-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 transform hover:scale-105 shadow-lg"
        >
          Iniciar Conversa
        </button>

        <button
          onClick={() => onNavigate('payment')}
          className="w-full mt-4 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-semibold transition-all duration-300 flex items-center justify-center gap-2"
        >
          <Home className="w-5 h-5" />
          Voltar
        </button>
      </div>
    </div>
  );
}
