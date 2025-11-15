import { useState, useEffect } from 'react';
import {
  Settings,
  DollarSign,
  Users,
  Clock,
  Camera,
  Trash2,
  CheckCircle,
  XCircle,
  MessageCircle,
  Lock,
  Home,
  AlertTriangle
} from 'lucide-react';
import { FirebaseService, PaymentRequest, AdminSettings } from '../services/firebaseService';
import { ChatService } from '../services/chatService';
import { useNotification } from '../hooks/useNotification';
import ConfirmModal from '../components/ConfirmModal';

interface AdminProps {
  onNavigate: (page: string, sessionId?: string) => void;
}

export default function Admin({ onNavigate }: AdminProps) {
  const { showNotification, NotificationComponent } = useNotification();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
    type?: 'warning' | 'danger';
  }>({ isOpen: false, title: '', message: '', onConfirm: () => {}, type: 'warning' });
  const [settings, setSettings] = useState<AdminSettings>({
    cameraIP: '',
    sessionTime: 300,
    password: 'admin123'
  });
  const [stats, setStats] = useState({
    totalRevenue: 0,
    totalAccess: 0,
    totalCodes: 0,
    usedCodes: 0
  });
  const [payments, setPayments] = useState<Array<PaymentRequest & { id: string }>>([]);
  const [chatSessions, setChatSessions] = useState<any[]>([]);
  const [newCameraIP, setNewCameraIP] = useState('');
  const [newSessionMinutes, setNewSessionMinutes] = useState(5);
  const [newSessionSeconds, setNewSessionSeconds] = useState(0);
  const [newPassword, setNewPassword] = useState('');
  const [notificationAudio] = useState(() => {
    const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
    audio.volume = 0.5;
    return audio;
  });

  useEffect(() => {
    const loadInitialData = async () => {
      const s = await FirebaseService.getAdminSettings();
      setSettings(s);
      setNewCameraIP(s.cameraIP);
      setNewSessionMinutes(Math.floor(s.sessionTime / 60));
      setNewSessionSeconds(s.sessionTime % 60);

      const stats = await FirebaseService.getStats();
      setStats(stats);

      await FirebaseService.cleanupOldData();
    };

    loadInitialData();

    const cleanupInterval = setInterval(() => {
      FirebaseService.cleanupOldData();
    }, 60 * 60 * 1000);

    return () => clearInterval(cleanupInterval);
  }, []);

  useEffect(() => {
    const unsubscribePayments = FirebaseService.watchPayments((newPayments) => {
      const prevPendingCount = payments.filter(p => p.status === 'pending').length;
      const newPendingCount = newPayments.filter(p => p.status === 'pending').length;

      if (newPendingCount > prevPendingCount && isAuthenticated) {
        notificationAudio.play().catch(err => console.log('Audio play failed:', err));
        showNotification('success', '💰 Novo pagamento pendente recebido!');
      }

      setPayments(newPayments);
    });

    const unsubscribeChats = ChatService.watchChatSessions((newSessions) => {
      const prevPendingCount = chatSessions.filter(s => s.status === 'pending').length;
      const newPendingCount = newSessions.filter(s => s.status === 'pending').length;

      if (newPendingCount > prevPendingCount && isAuthenticated) {
        notificationAudio.play().catch(err => console.log('Audio play failed:', err));
        showNotification('warning', '💬 Nova solicitação de suporte recebida!');
      }

      setChatSessions(newSessions);
    });

    return () => {
      unsubscribePayments();
      unsubscribeChats();
    };
  }, [isAuthenticated, payments, chatSessions, showNotification]);

  const handleLogin = () => {
    if (password === settings.password) {
      setIsAuthenticated(true);
      showNotification('success', 'Login realizado com sucesso!');
    } else {
      showNotification('error', 'Senha incorreta!');
    }
  };

  const handleUpdateSettings = async () => {
    try {
      const totalSeconds = (newSessionMinutes * 60) + newSessionSeconds;
      console.log('Salvando configurações:', {
        cameraIP: newCameraIP,
        sessionTime: totalSeconds,
        minutes: newSessionMinutes,
        seconds: newSessionSeconds
      });

      const newSettings = {
        cameraIP: newCameraIP,
        sessionTime: totalSeconds,
        ...(newPassword ? { password: newPassword } : { password: settings.password })
      };

      await FirebaseService.updateAdminSettings(newSettings);
      setSettings(newSettings);

      console.log('Configurações salvas com sucesso!');
      showNotification('success', 'Configurações atualizadas com sucesso!');
      if (newPassword) {
        setNewPassword('');
      }
    } catch (error) {
      console.error('Erro ao atualizar configurações:', error);
      showNotification('error', 'Erro ao salvar configurações. Tente novamente.');
    }
  };

  const handleConfirmPayment = async (paymentId: string) => {
    const code = Math.random().toString(36).substring(2, 10).toUpperCase();
    await FirebaseService.updatePaymentStatus(paymentId, 'confirmed', code);

    const newStats = {
      ...stats,
      totalRevenue: stats.totalRevenue + 5,
      totalCodes: stats.totalCodes + 1
    };
    await FirebaseService.updateStats(newStats);
    setStats(newStats);
  };

  const handleRejectPayment = async (paymentId: string, userName: string) => {
    try {
      await FirebaseService.updatePaymentStatus(paymentId, 'rejected');
      await FirebaseService.sendPaymentRejectionMessage(paymentId, userName);
      showNotification('success', 'Pagamento rejeitado');
    } catch (error) {
      console.error('Erro ao rejeitar pagamento:', error);
      showNotification('error', 'Erro ao rejeitar pagamento. Tente novamente.');
    }
  };

  const handleClearQueue = async () => {
    setConfirmModal({
      isOpen: true,
      title: 'Limpar Fila',
      message: 'Tem certeza que deseja remover todas as pessoas da fila? Esta ação não pode ser desfeita.',
      type: 'warning',
      onConfirm: async () => {
        await FirebaseService.clearQueue();
        showNotification('success', '✓ Fila limpa com sucesso!');
      }
    });
  };

  const handleClearSession = async () => {
    setConfirmModal({
      isOpen: true,
      title: 'Finalizar Sessão',
      message: 'Tem certeza que deseja finalizar a sessão atual? O usuário será desconectado imediatamente.',
      type: 'danger',
      onConfirm: async () => {
        await FirebaseService.setCarStatus({
          available: true,
          currentUser: null,
          sessionEndTime: null
        });
        showNotification('success', '✓ Sessão finalizada com sucesso!');
      }
    });
  };

  const handleClearFinancial = async () => {
    setConfirmModal({
      isOpen: true,
      title: 'Limpar Financeiro',
      message: 'Tem certeza que deseja zerar todas as estatísticas financeiras? Esta ação não pode ser desfeita.',
      type: 'warning',
      onConfirm: async () => {
        await FirebaseService.clearFinancial();
        setStats({ totalRevenue: 0, totalAccess: 0, totalCodes: 0, usedCodes: 0 });
        showNotification('success', '✓ Dados financeiros limpos!');
      }
    });
  };

  const handleClearEverything = async () => {
    setConfirmModal({
      isOpen: true,
      title: '⚠️ RESET COMPLETO',
      message: 'Esta ação irá limpar: fila, mensagens, sessão atual, códigos usados, pagamentos recusados, chats fechados, layouts personalizados de botões e estatísticas. Pagamentos pendentes serão mantidos. Esta ação é IRREVERSÍVEL!',
      type: 'danger',
      onConfirm: async () => {
        await FirebaseService.clearEverything();
        setStats({ totalRevenue: 0, totalAccess: 0, totalCodes: 0, usedCodes: 0 });
        setChatSessions([]);
        showNotification('success', '✓ Sistema resetado completamente!');
      }
    });
  };

  const handleAcceptChat = async (sessionId: string) => {
    await ChatService.updateChatStatus(sessionId, 'active');
    onNavigate('chat-admin', sessionId);
  };

  const handleRejectChat = async (sessionId: string) => {
    await ChatService.updateChatStatus(sessionId, 'closed');
    await FirebaseService.sendChatRejectionMessage(sessionId);
  };

  if (!isAuthenticated) {
    return (
      <>
        {NotificationComponent}
        <div className="min-h-screen bg-gradient-to-br from-gray-800 via-gray-900 to-black flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl p-8">
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-20 h-20 bg-gray-100 rounded-full mb-4">
              <Lock className="w-10 h-10 text-gray-800" />
            </div>
            <h1 className="text-3xl font-bold text-gray-800 mb-2">
              Painel Admin
            </h1>
            <p className="text-gray-600">Digite a senha para acessar</p>
          </div>

          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleLogin()}
            placeholder="Senha"
            className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-gray-800 focus:outline-none transition-colors mb-4"
          />

          <button
            onClick={handleLogin}
            className="w-full py-4 bg-gradient-to-r from-gray-800 to-gray-900 text-white rounded-xl font-bold text-lg hover:from-gray-900 hover:to-black transition-all duration-300 transform hover:scale-105 shadow-lg"
          >
            Entrar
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
      </>
    );
  }

  return (
    <>
      {NotificationComponent}
      <ConfirmModal
        isOpen={confirmModal.isOpen}
        title={confirmModal.title}
        message={confirmModal.message}
        type={confirmModal.type}
        onConfirm={confirmModal.onConfirm}
        onCancel={() => setConfirmModal({ ...confirmModal, isOpen: false })}
      />
      <div className="h-screen w-screen bg-gradient-to-br from-gray-800 via-gray-900 to-black p-2 sm:p-4 overflow-y-auto flex flex-col">
      <div className="max-w-6xl mx-auto w-full flex-shrink-0 pt-2 sm:pt-4">
        <div className="text-center mb-4 sm:mb-6">
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-white mb-1 sm:mb-2">Painel Administrativo</h1>
          <p className="text-xs sm:text-sm text-gray-400">Gerencie todo o sistema RC Car Online</p>
        </div>

        {payments.filter(p => p.status === 'pending').length > 0 && (
          <div className="bg-white rounded-xl sm:rounded-2xl shadow-xl p-3 sm:p-5 mb-3 sm:mb-5">
            <h2 className="text-lg sm:text-xl font-bold text-gray-800 mb-3 sm:mb-4">Pagamentos Pendentes</h2>
            <div className="space-y-2 sm:space-y-3 max-h-80 sm:max-h-96 overflow-y-auto">
              {payments.filter(p => p.status === 'pending').map((payment) => (
                <div key={payment.id} className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-3 sm:p-4 bg-blue-50 border-2 border-blue-200 rounded-lg sm:rounded-xl gap-2 sm:gap-0">
                  <div className="flex-1">
                    <p className="font-bold text-sm sm:text-base text-gray-800">{payment.name}</p>
                    <p className="text-xs sm:text-sm text-gray-600">
                      {new Date(payment.timestamp).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex gap-2 w-full sm:w-auto">
                    <button
                      onClick={() => handleConfirmPayment(payment.id)}
                      className="flex-1 sm:flex-none bg-green-600 hover:bg-green-700 text-white px-3 sm:px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-300 flex items-center justify-center"
                    >
                      <CheckCircle className="mr-1" size={16} />
                      Confirmar
                    </button>
                    <button
                      onClick={() => handleRejectPayment(payment.id, payment.name)}
                      className="flex-1 sm:flex-none bg-red-600 hover:bg-red-700 text-white px-3 sm:px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-300 flex items-center justify-center"
                    >
                      <XCircle className="mr-1" size={16} />
                      Rejeitar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {chatSessions.filter(s => s.status === 'pending').length > 0 && (
          <div className="bg-white rounded-xl sm:rounded-2xl shadow-xl p-3 sm:p-5 mb-3 sm:mb-5">
            <h2 className="text-lg sm:text-xl font-bold text-gray-800 mb-3 sm:mb-4 flex items-center">
              <MessageCircle className="mr-2" size={20} /> Solicitações de Chat
            </h2>
            <div className="space-y-2 sm:space-y-3">
              {chatSessions.filter(s => s.status === 'pending').map((session) => (
                <div key={session.id} className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-3 sm:p-4 bg-yellow-50 border-2 border-yellow-200 rounded-lg sm:rounded-xl gap-2 sm:gap-0">
                  <div className="flex-1">
                    <p className="font-bold text-sm sm:text-base text-gray-800">{session.userName}</p>
                    <p className="text-xs sm:text-sm text-gray-600">
                      {new Date(session.startTime).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex gap-2 w-full sm:w-auto">
                    <button
                      onClick={() => handleAcceptChat(session.id)}
                      className="flex-1 sm:flex-none bg-green-600 hover:bg-green-700 text-white px-3 sm:px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-300"
                    >
                      ✅ Aceitar
                    </button>
                    <button
                      onClick={() => handleRejectChat(session.id)}
                      className="flex-1 sm:flex-none bg-red-600 hover:bg-red-700 text-white px-3 sm:px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-300"
                    >
                      ❌ Ocupado
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-4 mb-4 sm:mb-6">
          <div className="bg-gradient-to-br from-green-500 to-green-600 rounded-xl sm:rounded-2xl p-3 sm:p-5 text-white shadow-xl">
            <DollarSign className="w-6 h-6 sm:w-8 sm:h-8 mb-1 sm:mb-2" />
            <div className="text-xl sm:text-2xl md:text-3xl font-bold">R$ {stats.totalRevenue.toFixed(2)}</div>
            <div className="text-xs sm:text-sm text-green-100">Receita Total</div>
          </div>

          <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl sm:rounded-2xl p-3 sm:p-5 text-white shadow-xl">
            <Users className="w-6 h-6 sm:w-8 sm:h-8 mb-1 sm:mb-2" />
            <div className="text-xl sm:text-2xl md:text-3xl font-bold">{stats.totalAccess}</div>
            <div className="text-xs sm:text-sm text-blue-100">Total de Acessos</div>
          </div>

          <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl sm:rounded-2xl p-3 sm:p-5 text-white shadow-xl">
            <CheckCircle className="w-6 h-6 sm:w-8 sm:h-8 mb-1 sm:mb-2" />
            <div className="text-xl sm:text-2xl md:text-3xl font-bold">{stats.totalCodes}</div>
            <div className="text-xs sm:text-sm text-purple-100">Códigos Gerados</div>
          </div>

          <div className="bg-gradient-to-br from-orange-500 to-orange-600 rounded-xl sm:rounded-2xl p-3 sm:p-5 text-white shadow-xl">
            <Clock className="w-6 h-6 sm:w-8 sm:h-8 mb-1 sm:mb-2" />
            <div className="text-xl sm:text-2xl md:text-3xl font-bold">{stats.usedCodes}</div>
            <div className="text-xs sm:text-sm text-orange-100">Códigos Usados</div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <div className="bg-white rounded-2xl shadow-xl p-6">
            <h2 className="text-2xl font-bold text-gray-800 mb-4 flex items-center">
              <Settings className="mr-2" /> Configurações
            </h2>

            <div className="space-y-4">
              <div>
                <label className="block text-gray-700 font-semibold mb-2">
                  <Camera className="inline mr-2" size={18} />
                  URL da Câmera
                </label>
                <input
                  type="text"
                  value={newCameraIP}
                  onChange={(e) => setNewCameraIP(e.target.value)}
                  placeholder="https://exemplo.trycloudflare.com/"
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-blue-500 focus:outline-none transition-colors"
                />
                <p className="text-sm text-gray-500 mt-1">
                  URL da transmissão de vídeo (CloudFlare Tunnel, MJPEG, etc)
                </p>
              </div>

              <div>
                <label className="block text-gray-700 font-semibold mb-2">
                  <Clock className="inline mr-2" size={18} />
                  Tempo de Sessão
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm text-gray-600 mb-1">Minutos</label>
                    <input
                      type="number"
                      min="0"
                      value={newSessionMinutes}
                      onChange={(e) => {
                        const val = e.target.value === '' ? 0 : Number(e.target.value);
                        console.log('Alterando minutos para:', val);
                        setNewSessionMinutes(val);
                      }}
                      className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-blue-500 focus:outline-none transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-600 mb-1">Segundos</label>
                    <input
                      type="number"
                      min="0"
                      max="59"
                      value={newSessionSeconds}
                      onChange={(e) => {
                        const val = e.target.value === '' ? 0 : Number(e.target.value);
                        console.log('Alterando segundos para:', val);
                        setNewSessionSeconds(val);
                      }}
                      className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-blue-500 focus:outline-none transition-colors"
                    />
                  </div>
                </div>
                <p className="text-sm text-gray-500 mt-1">
                  Total: {(newSessionMinutes * 60) + newSessionSeconds} segundos
                </p>
              </div>

              <div>
                <label className="block text-gray-700 font-semibold mb-2">
                  <Lock className="inline mr-2" size={18} />
                  Nova Senha (deixe vazio para manter)
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Digite nova senha"
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-blue-500 focus:outline-none transition-colors"
                />
              </div>

              <button
                onClick={handleUpdateSettings}
                className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold transition-all duration-300"
              >
                Salvar Configurações
              </button>
            </div>
          </div>

          <div className="bg-gradient-to-br from-gray-50 to-white rounded-2xl shadow-xl p-6 border border-gray-100">
            <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center">
              <div className="w-10 h-10 bg-gradient-to-r from-blue-500 to-purple-500 rounded-xl flex items-center justify-center mr-3">
                <Settings className="w-5 h-5 text-white" />
              </div>
              Ações Rápidas
            </h2>
            <div className="space-y-3">
              <button
                onClick={handleClearQueue}
                className="group relative w-full py-4 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white rounded-xl font-bold transition-all duration-300 flex items-center justify-center shadow-lg hover:shadow-xl hover:scale-105 overflow-hidden"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white to-transparent opacity-0 group-hover:opacity-20 transition-opacity duration-300"></div>
                <Trash2 className="mr-3 relative z-10" size={22} />
                <span className="relative z-10">Limpar Fila</span>
              </button>

              <button
                onClick={handleClearSession}
                className="group relative w-full py-4 bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white rounded-xl font-bold transition-all duration-300 flex items-center justify-center shadow-lg hover:shadow-xl hover:scale-105 overflow-hidden"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white to-transparent opacity-0 group-hover:opacity-20 transition-opacity duration-300"></div>
                <XCircle className="mr-3 relative z-10" size={22} />
                <span className="relative z-10">Finalizar Sessão Atual</span>
              </button>

              <button
                onClick={handleClearFinancial}
                className="group relative w-full py-4 bg-gradient-to-r from-purple-500 to-purple-600 hover:from-purple-600 hover:to-purple-700 text-white rounded-xl font-bold transition-all duration-300 flex items-center justify-center shadow-lg hover:shadow-xl hover:scale-105 overflow-hidden"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white to-transparent opacity-0 group-hover:opacity-20 transition-opacity duration-300"></div>
                <Trash2 className="mr-3 relative z-10" size={22} />
                <span className="relative z-10">Limpar Financeiro</span>
              </button>

              <div className="pt-3 mt-3 border-t-2 border-gray-200">
                <button
                  onClick={handleClearEverything}
                  className="group relative w-full py-4 bg-gradient-to-r from-gray-700 via-gray-800 to-black hover:from-red-600 hover:via-red-700 hover:to-red-800 text-white rounded-xl font-bold transition-all duration-500 flex items-center justify-center shadow-lg hover:shadow-2xl hover:shadow-red-500/50 hover:scale-105 overflow-hidden border-2 border-gray-600 hover:border-red-500"
                >
                  <div className="absolute inset-0 bg-gradient-to-r from-red-500/0 via-red-500/20 to-red-500/0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 animate-pulse"></div>
                  <AlertTriangle className="mr-3 relative z-10 group-hover:animate-bounce" size={22} />
                  <span className="relative z-10">LIMPAR TUDO (RESET TOTAL)</span>
                </button>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
    </>
  );
}
