import { useState, useEffect, useRef } from 'react';
import { Send, X, Image as ImageIcon } from 'lucide-react';
import { ChatService, ChatMessage } from '../services/chatService';
import { useNotification } from '../hooks/useNotification';

interface ChatUserProps {
  userName: string;
  sessionId: string;
  onNavigate: (page: string) => void;
}

export default function ChatUser({ userName, sessionId, onNavigate }: ChatUserProps) {
  const { showNotification, NotificationComponent } = useNotification();
  const [messages, setMessages] = useState<Array<ChatMessage & { id: string }>>([]);
  const [newMessage, setNewMessage] = useState('');
  const [status, setStatus] = useState<'pending' | 'active' | 'closed'>('pending');
  const [isTyping, setIsTyping] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [rejectionMessage, setRejectionMessage] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const lastMessageCountRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const unsubscribeMessages = ChatService.watchMessages(sessionId, (msgs) => {
      setMessages(msgs);
      if (msgs.length > lastMessageCountRef.current) {
        const lastMsg = msgs[msgs.length - 1];
        if (lastMsg.sender === 'admin') {
          setIsTyping(false);
        }
      }
      lastMessageCountRef.current = msgs.length;
    });

    const checkStatus = async () => {
      const sessionsRef = await import('firebase/database');
      const { ref, onValue } = sessionsRef;
      const { database } = await import('../config/firebase');
      const sessionRef = ref(database, `chatSessions/${sessionId}`);

      onValue(sessionRef, (snapshot) => {
        const data = snapshot.val();
        if (data) {
          setStatus(data.status);
          if (data.status === 'closed') {
            setTimeout(() => onNavigate('payment'), 2000);
          }
        }
      });
    };

    const checkRejectionMessage = async () => {
      const sessionsRef = await import('firebase/database');
      const { ref, onValue } = sessionsRef;
      const { database } = await import('../config/firebase');
      const rejectionRef = ref(database, `chatRejections/${sessionId}`);

      onValue(rejectionRef, (snapshot) => {
        const data = snapshot.val();
        if (data) {
          setRejectionMessage(data.message);
        }
      });
    };

    checkStatus();
    checkRejectionMessage();

    return () => {
      unsubscribeMessages();
    };
  }, [sessionId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        showNotification('warning', 'A imagem deve ter no máximo 5MB');
        return;
      }

      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result as string;
        setSelectedImage(base64String);
        setImagePreview(base64String);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveImage = () => {
    setSelectedImage(null);
    setImagePreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSendMessage = async () => {
    if ((newMessage.trim() || selectedImage) && status === 'active') {
      await ChatService.sendMessage(
        sessionId,
        'user',
        newMessage.trim() || '📷 Imagem',
        selectedImage || undefined,
        selectedImage ? 'image' : undefined
      );
      setNewMessage('');
      setSelectedImage(null);
      setImagePreview(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setIsTyping(true);
      setTimeout(() => setIsTyping(false), 3000);
    }
  };

  if (rejectionMessage) {
    return (
      <>
        {NotificationComponent}
        <div className="h-screen w-screen bg-gradient-to-br from-orange-500 via-red-500 to-pink-500 flex items-center justify-center p-4 overflow-hidden">
        <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl p-8 text-center">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-orange-100 rounded-full mb-6">
            <div className="text-5xl">⚠️</div>
          </div>
          <h2 className="text-3xl font-bold text-gray-800 mb-4">Suporte Ocupado</h2>
          <p className="text-gray-600 text-lg mb-6">{rejectionMessage}</p>
          <button
            onClick={() => onNavigate('payment')}
            className="w-full py-4 bg-gradient-to-r from-orange-600 to-red-600 text-white rounded-xl font-bold text-lg hover:from-orange-700 hover:to-red-700 transition-all duration-300 transform hover:scale-105 shadow-lg"
          >
            Entendi
          </button>
        </div>
      </div>
      </>
    );
  }

  if (status === 'closed') {
    return (
      <>
        {NotificationComponent}
        <div className="h-screen w-screen bg-gradient-to-br from-gray-600 via-gray-700 to-gray-800 flex items-center justify-center p-4 overflow-hidden">
        <div className="bg-white rounded-3xl shadow-2xl p-8 text-center max-w-md">
          <h2 className="text-2xl font-bold text-gray-800 mb-4">Chat Encerrado</h2>
          <p className="text-gray-600">Obrigado por entrar em contato!</p>
        </div>
      </div>
      </>
    );
  }

  const handleCancel = async () => {
    await ChatService.updateChatStatus(sessionId, 'closed');
    onNavigate('payment');
  };

  if (status === 'pending') {
    return (
      <>
        {NotificationComponent}
        <div className="h-screen w-screen bg-gradient-to-br from-purple-600 via-blue-600 to-cyan-600 flex items-center justify-center p-4 overflow-hidden">
        <div className="bg-white rounded-3xl shadow-2xl p-8 text-center max-w-md">
          <div className="w-16 h-16 border-4 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <h2 className="text-2xl font-bold text-gray-800 mb-4">Aguardando Atendimento</h2>
          <p className="text-gray-600">Um atendente irá responder em breve...</p>
          <button
            onClick={handleCancel}
            className="mt-6 px-6 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg font-semibold transition-all duration-300"
          >
            Cancelar
          </button>
        </div>
      </div>
      </>
    );
  }

  return (
    <>
      {NotificationComponent}
      <div className="h-screen w-screen bg-gradient-to-br from-purple-600 via-blue-600 to-cyan-600 flex items-center justify-center p-4 overflow-hidden">
      <div className="max-w-2xl w-full bg-white rounded-3xl shadow-2xl overflow-hidden" style={{ height: '80vh' }}>
        <div className="bg-gradient-to-r from-purple-600 to-blue-600 p-4 flex items-center justify-between">
          <div className="flex items-center">
            <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center mr-3">
              <span className="text-purple-600 font-bold">{userName[0].toUpperCase()}</span>
            </div>
            <div>
              <h2 className="text-white font-bold">{userName}</h2>
              <p className="text-purple-100 text-sm">Chat com Suporte</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={async () => {
                await ChatService.endChat(sessionId);
                onNavigate('payment');
              }}
              className="text-white hover:bg-white/20 px-3 py-1 rounded-lg text-sm font-semibold transition-all duration-300"
            >
              Finalizar Chat
            </button>
            <button
              onClick={async () => {
                await ChatService.endChat(sessionId);
                onNavigate('payment');
              }}
              className="text-white hover:bg-white/20 p-2 rounded-full transition-all duration-300"
            >
              <X size={24} />
            </button>
          </div>
        </div>

        <div className="flex flex-col h-full" style={{ height: 'calc(80vh - 140px)' }}>
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-xs lg:max-w-md px-4 py-3 rounded-2xl ${
                    msg.sender === 'user'
                      ? 'bg-purple-600 text-white rounded-br-none'
                      : 'bg-white text-gray-800 rounded-bl-none shadow-md'
                  }`}
                >
                  {msg.imageUrl && (
                    <img
                      src={msg.imageUrl}
                      alt="Imagem enviada"
                      className="rounded-xl mb-2 max-w-full h-auto cursor-pointer hover:opacity-90 transition-opacity"
                      onClick={() => window.open(msg.imageUrl, '_blank')}
                    />
                  )}
                  {msg.text && <p className="break-words">{msg.text}</p>}
                  <p className={`text-xs mt-1 ${
                    msg.sender === 'user' ? 'text-purple-200' : 'text-gray-500'
                  }`}>
                    {new Date(msg.timestamp).toLocaleTimeString('pt-BR', {
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </p>
                </div>
              </div>
            ))}
            {isTyping && (
              <div className="flex justify-start">
                <div className="bg-white px-4 py-3 rounded-2xl rounded-bl-none shadow-md">
                  <div className="flex gap-1">
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="p-4 bg-white border-t border-gray-200">
            {imagePreview && (
              <div className="mb-3 relative inline-block">
                <img
                  src={imagePreview}
                  alt="Preview"
                  className="rounded-xl max-h-32 border-2 border-purple-300"
                />
                <button
                  onClick={handleRemoveImage}
                  className="absolute -top-2 -right-2 bg-red-500 hover:bg-red-600 text-white rounded-full p-1 shadow-lg transition-all duration-300"
                >
                  <X size={16} />
                </button>
              </div>
            )}
            <div className="flex gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageSelect}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="bg-gray-200 hover:bg-gray-300 text-gray-700 p-3 rounded-full transition-all duration-300 transform hover:scale-105"
                title="Enviar imagem"
              >
                <ImageIcon size={24} />
              </button>
              <input
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && !e.shiftKey && handleSendMessage()}
                placeholder="Digite sua mensagem..."
                className="flex-1 px-4 py-3 border-2 border-gray-300 rounded-full focus:border-purple-500 focus:outline-none transition-colors"
              />
              <button
                onClick={handleSendMessage}
                disabled={!newMessage.trim() && !selectedImage}
                className="bg-purple-600 hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed text-white p-3 rounded-full transition-all duration-300 transform hover:scale-105"
              >
                <Send size={24} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
    </>
  );
}
