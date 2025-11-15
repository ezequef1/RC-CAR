import { useState, useEffect, useRef } from 'react';
import { Send, X, Image as ImageIcon, MessageSquareOff } from 'lucide-react';
import { ChatService, ChatMessage } from '../services/chatService';
import { useNotification } from '../hooks/useNotification';
import ConfirmModal from '../components/ConfirmModal';

interface ChatAdminProps {
  sessionId: string;
  onNavigate: (page: string) => void;
}

export default function ChatAdmin({ sessionId, onNavigate }: ChatAdminProps) {
  const { showNotification, NotificationComponent } = useNotification();
  const [messages, setMessages] = useState<Array<ChatMessage & { id: string }>>([]);
  const [newMessage, setNewMessage] = useState('');
  const [userName, setUserName] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [showCloseModal, setShowCloseModal] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const lastMessageCountRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const loadSession = async () => {
      const { ref, get, onValue } = await import('firebase/database');
      const { database } = await import('../config/firebase');
      const sessionRef = ref(database, `chatSessions/${sessionId}`);
      const snapshot = await get(sessionRef);
      if (snapshot.exists()) {
        setUserName(snapshot.val().userName);
      }

      const unsubscribeStatus = onValue(sessionRef, (snapshot) => {
        if (snapshot.exists()) {
          const sessionData = snapshot.val();
          if (sessionData.status === 'closed') {
            showNotification('O usuário encerrou o chat', 'info');
            setTimeout(() => {
              onNavigate('admin');
            }, 2000);
          }
        }
      });

      return unsubscribeStatus;
    };

    const statusUnsubscribe = loadSession();

    const unsubscribeMessages = ChatService.watchMessages(sessionId, (msgs) => {
      setMessages(msgs);
      if (msgs.length > lastMessageCountRef.current) {
        const lastMsg = msgs[msgs.length - 1];
        if (lastMsg.sender === 'user') {
          setIsTyping(false);
        }
      }
      lastMessageCountRef.current = msgs.length;
    });

    return () => {
      unsubscribeMessages();
      statusUnsubscribe.then(unsub => unsub?.());
    };
  }, [sessionId, onNavigate, showNotification]);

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
    if (newMessage.trim() || selectedImage) {
      await ChatService.sendMessage(
        sessionId,
        'admin',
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

  const handleCloseChat = async () => {
    await ChatService.closeChat(sessionId);
    showNotification('success', 'Chat finalizado com sucesso!');
    setTimeout(() => onNavigate('admin'), 1500);
  };

  return (
    <>
      {NotificationComponent}
      <div className="h-screen w-screen bg-gradient-to-br from-gray-800 via-gray-900 to-black flex items-center justify-center p-4 overflow-hidden">
      <div className="max-w-2xl w-full bg-white rounded-3xl shadow-2xl overflow-hidden" style={{ height: '80vh' }}>
        <div className="bg-gradient-to-r from-gray-800 to-gray-900 p-4 flex items-center justify-between">
          <div className="flex items-center">
            <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center mr-3">
              <span className="text-gray-800 font-bold">A</span>
            </div>
            <div>
              <h2 className="text-white font-bold">Admin</h2>
              <p className="text-gray-300 text-sm">Conversando com {userName}</p>
            </div>
          </div>
          <button
            onClick={() => setShowCloseModal(true)}
            className="text-white hover:bg-white/20 p-2 rounded-full transition-all duration-300"
          >
            <X size={24} />
          </button>
        </div>

        <div className="flex flex-col h-full" style={{ height: 'calc(80vh - 140px)' }}>
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.sender === 'admin' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-xs lg:max-w-md px-4 py-3 rounded-2xl ${
                    msg.sender === 'admin'
                      ? 'bg-gray-800 text-white rounded-br-none'
                      : 'bg-white text-gray-800 rounded-bl-none shadow-md border-2 border-blue-200'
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
                    msg.sender === 'admin' ? 'text-gray-400' : 'text-gray-500'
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
                <div className="bg-white px-4 py-3 rounded-2xl rounded-bl-none shadow-md border-2 border-blue-200">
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
                  className="rounded-xl max-h-32 border-2 border-gray-300"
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
                className="flex-1 px-4 py-3 border-2 border-gray-300 rounded-full focus:border-gray-800 focus:outline-none transition-colors"
              />
              <button
                onClick={handleSendMessage}
                disabled={!newMessage.trim() && !selectedImage}
                className="bg-gray-800 hover:bg-gray-900 disabled:opacity-50 disabled:cursor-not-allowed text-white p-3 rounded-full transition-all duration-300 transform hover:scale-105"
              >
                <Send size={24} />
              </button>
            </div>
            <button
              onClick={() => setShowCloseModal(true)}
              className="w-full mt-3 py-3 bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white rounded-xl font-semibold transition-all duration-300 shadow-lg flex items-center justify-center gap-2"
            >
              <MessageSquareOff size={20} />
              Finalizar Chat
            </button>
          </div>
        </div>
      </div>
    </div>
      <ConfirmModal
        isOpen={showCloseModal}
        title="Finalizar Chat"
        message="Tem certeza que deseja encerrar esta conversa? O usuário não poderá mais enviar mensagens."
        confirmText="Sim, Finalizar"
        cancelText="Cancelar"
        type="danger"
        onConfirm={handleCloseChat}
        onCancel={() => setShowCloseModal(false)}
      />
    </>
  );
}
