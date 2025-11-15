import { useEffect, useState } from 'react';
import { CreditCard, Shield } from 'lucide-react';
import { FirebaseService, CarStatus } from '../services/firebaseService';

interface HomeProps {
  onNavigate: (page: string) => void;
}

export default function Home({ onNavigate }: HomeProps) {
  const [carStatus, setCarStatus] = useState<CarStatus>({
    available: true,
    currentUser: null,
    sessionEndTime: null
  });
  const [sessionTime, setSessionTime] = useState(5);
  const [showCodeModal, setShowCodeModal] = useState(false);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState('');

  useEffect(() => {
    const unsubscribe = FirebaseService.watchCarStatus((status) => {
      setCarStatus(status);
    });

    FirebaseService.getAdminSettings().then(settings => {
      setSessionTime(Math.floor(settings.sessionTime / 60));
    });

    return () => unsubscribe();
  }, []);

  const handleEnter = () => {
    setShowCodeModal(true);
    setCode('');
    setCodeError('');
  };

  const handleCodeSubmit = async () => {
    if (!code.trim()) {
      setCodeError('Por favor, insira um código');
      return;
    }

    const isValid = await FirebaseService.validateCode(code.trim());
    if (!isValid) {
      setCodeError('Código inválido ou já utilizado');
      return;
    }

    await FirebaseService.markCodeAsUsed(code.trim());
    setShowCodeModal(false);

    if (carStatus.available) {
      onNavigate('session' as any, code.trim());
    } else {
      onNavigate('queue' as any, code.trim());
    }
  };

  return (
    <div className="h-screen w-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-800 relative overflow-hidden flex flex-col">
      <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4wMyI+PHBhdGggZD0iTTM2IDE0YzMuMzEzIDAgNiAyLjY4NyA2IDZzLTIuNjg3IDYtNiA2LTYtMi42ODctNi02IDIuNjg3LTYgNi02ek0yMCAzNGMzLjMxMyAwIDYgMi42ODcgNiA2cy0yLjY4NyA2LTYgNi02LTIuNjg3LTYtNiAyLjY4Ny02IDYtNnoiLz48L2c+PC9nPjwvc3ZnPg==')] opacity-40"></div>

      <button
        onClick={() => onNavigate('admin')}
        className="fixed top-4 right-4 bg-white/10 backdrop-blur-md hover:bg-white/20 text-white p-3 rounded-full transition-all duration-300 transform hover:scale-110 z-50 border border-white/20 shadow-lg"
        title="Painel Admin"
      >
        <Shield className="w-6 h-6" />
      </button>

      <div className="relative z-10 flex-1 flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
        <div className="max-w-md w-full my-auto">
          <div className="text-center mb-3 sm:mb-6">
            <div className="inline-flex items-center justify-center mb-2 sm:mb-4 animate-float">
              <img src="/carro.png" alt="RC Car" className="w-16 h-16 sm:w-24 sm:h-24 drop-shadow-2xl filter brightness-0 invert" />
            </div>
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-black mb-2 sm:mb-3 tracking-tight leading-none">
              <span className="block bg-gradient-to-r from-cyan-400 via-blue-400 to-cyan-300 bg-clip-text text-transparent drop-shadow-[0_0_30px_rgba(6,182,212,0.6)] animate-pulse">
                RC CAR
              </span>
              <span className="block text-white drop-shadow-[0_0_20px_rgba(255,255,255,0.4)] mt-1 text-3xl sm:text-4xl md:text-5xl">
                ONLINE
              </span>
            </h1>
            <div className="flex items-center justify-center gap-2 mb-1">
              <div className="h-px w-8 sm:w-12 bg-gradient-to-r from-transparent to-cyan-400"></div>
              <p className="text-cyan-300 text-xs sm:text-sm font-semibold tracking-[0.2em] sm:tracking-[0.3em] uppercase">Controle Remoto</p>
              <div className="h-px w-8 sm:w-12 bg-gradient-to-l from-transparent to-cyan-400"></div>
            </div>
          </div>

          <div className="bg-white/10 backdrop-blur-xl rounded-2xl sm:rounded-3xl shadow-2xl p-3 sm:p-6 border border-white/20 mb-3 sm:mb-4">
            <div className="mb-3 sm:mb-4">
              <h2 className="text-lg sm:text-xl font-bold text-white mb-2 sm:mb-3">Status</h2>
              <div className="flex items-center justify-center gap-3 bg-white/10 backdrop-blur-sm rounded-xl p-3 border border-white/20">
                <div className="flex-1 text-center">
                  <p className={`text-xl sm:text-2xl font-black tracking-widest ${
                    carStatus.available ? 'text-green-400 animate-pulse' : 'text-red-400'
                  }`}>
                    {carStatus.available ? 'DISPONÍVEL' : 'OCUPADO'}
                  </p>
                </div>
                <div className={`w-5 h-5 sm:w-6 sm:h-6 rounded-full ${
                  carStatus.available
                    ? 'bg-green-400 shadow-[0_0_20px_rgba(74,222,128,0.8)] animate-pulse'
                    : 'bg-red-400 shadow-[0_0_20px_rgba(248,113,113,0.8)] animate-pulse'
                }`}></div>
              </div>
            </div>

            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3 sm:p-4 mb-3 sm:mb-4 border border-white/20">
              <div className="flex items-baseline justify-center mb-1">
                <span className="text-2xl sm:text-3xl font-bold text-white">R$</span>
                <span className="text-5xl sm:text-6xl font-black bg-gradient-to-r from-cyan-400 to-blue-400 bg-clip-text text-transparent mx-2">5</span>
                <span className="text-2xl sm:text-3xl font-bold text-white">,00</span>
              </div>
              <p className="text-blue-200 text-center text-xs sm:text-sm">{sessionTime} minutos de sessão</p>
            </div>

            <button
              onClick={handleEnter}
              className={`w-full py-3 sm:py-4 px-4 sm:px-6 rounded-xl sm:rounded-2xl font-bold text-base sm:text-lg transition-all duration-300 transform hover:scale-105 shadow-2xl mb-2 sm:mb-3 ${
                carStatus.available
                  ? 'bg-gradient-to-r from-green-500 to-emerald-600 text-white hover:shadow-green-500/50'
                  : 'bg-gradient-to-r from-orange-500 to-amber-600 text-white hover:shadow-orange-500/50'
              }`}
            >
              {carStatus.available ? '🎮 Entrar Agora' : '⏳ Entrar na Fila'}
            </button>

            <button
              onClick={() => onNavigate('payment')}
              className="w-full py-3 sm:py-4 px-4 sm:px-6 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-xl sm:rounded-2xl font-bold text-base sm:text-lg hover:from-blue-700 hover:to-cyan-700 transition-all duration-300 transform hover:scale-105 shadow-2xl hover:shadow-blue-500/50"
            >
              <span className="flex items-center justify-center gap-3">
                <CreditCard className="w-6 h-6" /> Pagar via PIX
              </span>
            </button>
          </div>

          <div className="bg-white/5 backdrop-blur-md rounded-2xl p-6 border border-white/10">
            <p className="text-blue-200 text-center text-sm leading-relaxed">
              Controle um carrinho de verdade pela internet em tempo real com câmera HD ao vivo. Uma experiência única e imersiva!
            </p>
          </div>
        </div>
      </div>

      {showCodeModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl shadow-2xl p-8 max-w-md w-full animate-fade-in">
            <h2 className="text-3xl font-bold text-gray-800 mb-4 text-center">Digite seu Código</h2>
            <p className="text-gray-600 mb-6 text-center">Insira o código que você recebeu após o pagamento</p>

            <div className="relative">
              <input
                type="text"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.toUpperCase());
                  setCodeError('');
                }}
                onKeyPress={(e) => e.key === 'Enter' && handleCodeSubmit()}
                placeholder="XXXX-XXXX"
                className="w-full px-6 py-4 pr-14 border-2 border-gray-300 rounded-2xl focus:border-blue-500 focus:outline-none transition-colors text-center text-2xl font-bold tracking-wider mb-2"
                maxLength={9}
              />
              <button
                onClick={async () => {
                  try {
                    const text = await navigator.clipboard.readText();
                    setCode(text.toUpperCase());
                    setCodeError('');
                  } catch (err) {
                    console.error('Erro ao colar:', err);
                  }
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 bg-blue-500 text-white p-2 rounded-lg hover:bg-blue-600 transition-colors"
                title="Colar código"
              >
                📋
              </button>
            </div>

            {codeError && (
              <p className="text-red-500 text-sm mb-4 text-center">{codeError}</p>
            )}

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowCodeModal(false)}
                className="flex-1 py-4 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-2xl font-bold text-lg transition-all duration-300"
              >
                Cancelar
              </button>
              <button
                onClick={handleCodeSubmit}
                className="flex-1 py-4 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white rounded-2xl font-bold text-lg transition-all duration-300 transform hover:scale-105 shadow-lg"
              >
                Confirmar
              </button>
            </div>

            <button
              onClick={() => onNavigate('payment')}
              className="w-full mt-4 py-3 text-blue-600 hover:text-blue-800 font-semibold transition-colors"
            >
              Ainda não tenho um código
            </button>
          </div>
        </div>
      )}

      <style>{`
        @keyframes fade-in {
          from { opacity: 0; transform: translateY(-30px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes float {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          50% { transform: translateY(-15px) rotate(5deg); }
        }
        @keyframes pulse-slow {
          0%, 100% { transform: scale(1); opacity: 1; }
          50% { transform: scale(1.05); opacity: 0.9; }
        }
        .animate-fade-in {
          animation: fade-in 1s ease-out;
        }
        .animate-float {
          animation: float 3s ease-in-out infinite;
        }
        .animate-pulse-slow {
          animation: pulse-slow 2s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
}
