import { useState, useEffect } from 'react';
import { Copy, CheckCircle, MessageCircle, XCircle, Home } from 'lucide-react';
import { FirebaseService } from '../services/firebaseService';

interface PaymentProps {
  onNavigate: (page: string) => void;
}

export default function Payment({ onNavigate }: PaymentProps) {
  const [name, setName] = useState('');
  const [copied, setCopied] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [paymentId, setPaymentId] = useState<string | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [rejectionMessage, setRejectionMessage] = useState<string | null>(null);

  const pixKey = '00020101021126840014br.gov.bcb.pix01366eb35982-ac82-4042-b6df-8ccb175d66810222RCCARONLINE.PAGAMENTOS52040000530398654045.005802BR5923Ezequiel Flegler Feitos6009SAO PAULO61080131010062250521RCCARONLINEPAGAMENTOS6304391A';

  useEffect(() => {
    FirebaseService.getAdminSettings().then(() => {
      // Settings loaded
    });
  }, []);

  useEffect(() => {
    if (paymentId) {
      const unsubscribe = FirebaseService.watchPayments((payments) => {
        const payment = payments.find(p => p.id === paymentId);
        if (payment && payment.status === 'confirmed' && payment.code) {
          setCode(payment.code);
        }
      });

      const rejectionUnsubscribe = FirebaseService.watchPaymentRejection(paymentId, (rejection) => {
        if (rejection) {
          setRejectionMessage(rejection.message);
        }
      });

      return () => {
        unsubscribe();
        rejectionUnsubscribe();
      };
    }
  }, [paymentId]);

  const handleCopyPix = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(pixKey);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = pixKey;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        try {
          document.execCommand('copy');
        } catch (err) {
          console.error('Fallback: Erro ao copiar', err);
        }
        document.body.removeChild(textArea);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch (err) {
      console.error('Erro ao copiar PIX:', err);
    }
  };

  const handleConfirmPayment = async () => {
    if (name.trim()) {
      const id = await FirebaseService.addPaymentRequest(name.trim());
      setPaymentId(id);
      setSubmitted(true);
    }
  };

  const handleCopyCode = async () => {
    if (code) {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(code);
        } else {
          const textArea = document.createElement('textarea');
          textArea.value = code;
          textArea.style.position = 'fixed';
          textArea.style.left = '-999999px';
          document.body.appendChild(textArea);
          textArea.focus();
          textArea.select();
          try {
            document.execCommand('copy');
          } catch (err) {
            console.error('Fallback: Erro ao copiar', err);
          }
          document.body.removeChild(textArea);
        }
        setCodeCopied(true);
        setTimeout(() => setCodeCopied(false), 3000);
      } catch (err) {
        console.error('Erro ao copiar código:', err);
      }
    }
  };

  const handleStartChat = () => {
    onNavigate('chat-start');
  };

  if (rejectionMessage) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-500 via-orange-500 to-yellow-500 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl p-8 text-center">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-red-100 rounded-full mb-6">
            <XCircle className="w-12 h-12 text-red-600" />
          </div>
          <h1 className="text-3xl font-bold text-gray-800 mb-4">
            Pagamento Não Confirmado
          </h1>
          <p className="text-gray-600 text-lg mb-6">{rejectionMessage}</p>
          <button
            onClick={() => {
              setRejectionMessage(null);
              setSubmitted(false);
              setPaymentId(null);
            }}
            className="w-full py-4 bg-gradient-to-r from-red-600 to-orange-600 text-white rounded-xl font-bold text-lg hover:from-red-700 hover:to-orange-700 transition-all duration-300 transform hover:scale-105 shadow-lg"
          >
            Tentar Novamente
          </button>
          <button
            onClick={handleStartChat}
            className="w-full mt-4 py-3 bg-gradient-to-r from-purple-600 to-purple-700 text-white rounded-xl font-semibold hover:from-purple-700 hover:to-purple-800 transition-all duration-300"
          >
            <span className="flex items-center justify-center">
              <MessageCircle className="mr-2" size={20} />
              Conversar com Suporte
            </span>
          </button>
        </div>
      </div>
    );
  }

  if (code) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-600 via-green-500 to-emerald-500 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl p-8 text-center">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-green-100 rounded-full mb-6 animate-bounce">
            <CheckCircle className="w-12 h-12 text-green-600" />
          </div>
          <h1 className="text-3xl font-bold text-gray-800 mb-4">
            Pagamento Confirmado!
          </h1>
          <p className="text-gray-600 mb-6">
            Seu código de acesso está pronto
          </p>

          <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-2xl p-6 mb-6">
            <p className="text-sm text-gray-600 mb-2">Seu Código</p>
            <div className="text-3xl font-bold text-blue-600 mb-4 tracking-wider">
              {code}
            </div>
            <button
              onClick={handleCopyCode}
              className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg font-semibold transition-all duration-300"
            >
              {codeCopied ? (
                <>
                  <CheckCircle className="inline mr-2" size={18} />
                  Copiado
                </>
              ) : (
                <>
                  <Copy className="inline mr-2" size={18} />
                  Copiar Código
                </>
              )}
            </button>
          </div>

          <button
            onClick={() => onNavigate('home')}
            className="w-full py-4 bg-gradient-to-r from-green-600 to-green-700 text-white rounded-xl font-bold text-lg hover:from-green-700 hover:to-green-800 transition-all duration-300 transform hover:scale-105 shadow-lg"
          >
            Ir para o Início
          </button>
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-600 via-blue-500 to-cyan-500 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl p-8 text-center">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-blue-100 rounded-full mb-6">
            <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
          </div>
          <h1 className="text-3xl font-bold text-gray-800 mb-4">
            Aguarde...
          </h1>
          <p className="text-gray-600 mb-2">
            Seu código será enviado em breve!
          </p>
          <p className="text-sm text-gray-500">
            Estamos processando sua confirmação
          </p>

          <button
            onClick={() => onNavigate('home')}
            className="w-full mt-6 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-semibold transition-all duration-300 flex items-center justify-center gap-2"
          >
            <Home className="w-5 h-5" />
            Voltar ao Início
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen bg-gradient-to-br from-purple-600 via-blue-600 to-cyan-600 p-4 overflow-y-auto flex flex-col">
      <div className="max-w-2xl mx-auto w-full flex-shrink-0 pt-2 sm:pt-4">
        <div className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl p-4 sm:p-6 mb-4">
          <div className="text-center mb-4 sm:mb-6">
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-800 mb-2">
              Pagamento via PIX
            </h1>
            <div className="inline-block bg-gradient-to-r from-green-500 to-green-600 text-white px-6 sm:px-8 py-2 sm:py-3 rounded-full text-2xl sm:text-3xl font-bold shadow-lg">
              R$ 5,00
            </div>
          </div>

          <div className="bg-gradient-to-br from-gray-50 to-gray-100 rounded-xl sm:rounded-2xl p-4 sm:p-5 mb-4 sm:mb-6">
            <h2 className="text-lg sm:text-xl font-bold text-gray-800 mb-3 sm:mb-4">
              Instruções:
            </h2>
            <ol className="space-y-2 sm:space-y-3 text-xs sm:text-sm text-gray-700">
              <li className="flex items-start">
                <span className="bg-blue-600 text-white w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center mr-2 sm:mr-3 flex-shrink-0 font-bold text-xs sm:text-sm">1</span>
                <span>Copie a chave PIX abaixo</span>
              </li>
              <li className="flex items-start">
                <span className="bg-blue-600 text-white w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center mr-2 sm:mr-3 flex-shrink-0 font-bold text-xs sm:text-sm">2</span>
                <span>Abra o aplicativo do seu BANCO</span>
              </li>
              <li className="flex items-start">
                <span className="bg-blue-600 text-white w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center mr-2 sm:mr-3 flex-shrink-0 font-bold text-xs sm:text-sm">3</span>
                <span>Cole a chave PIX e realize o pagamento</span>
              </li>
              <li className="flex items-start">
                <span className="bg-blue-600 text-white w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center mr-2 sm:mr-3 flex-shrink-0 font-bold text-xs sm:text-sm">4</span>
                <span>Após o pagamento, insira o nome completo para confirmação</span>
              </li>
              <li className="flex items-start">
                <span className="bg-blue-600 text-white w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center mr-2 sm:mr-3 flex-shrink-0 font-bold text-xs sm:text-sm">5</span>
                <span>Aguarde seu código ser enviado</span>
              </li>
              <li className="flex items-start">
                <span className="bg-blue-600 text-white w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center mr-2 sm:mr-3 flex-shrink-0 font-bold text-xs sm:text-sm">6</span>
                <span>Bom aproveito!</span>
              </li>
            </ol>
          </div>

          <div className="bg-blue-50 border-2 border-blue-200 rounded-xl sm:rounded-2xl p-3 sm:p-4 mb-4 sm:mb-6">
            <p className="text-xs sm:text-sm text-gray-600 mb-2 font-semibold">Chave PIX (Copia e Cola)</p>
            <div className="bg-white p-2 sm:p-3 rounded-lg mb-2 sm:mb-3 break-all text-xs sm:text-sm text-gray-700 font-mono">
              {pixKey}
            </div>
            <button
              onClick={handleCopyPix}
              className="w-full py-2 sm:py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg sm:rounded-xl text-sm sm:text-base font-bold hover:from-blue-700 hover:to-blue-800 transition-all duration-300 transform hover:scale-105 shadow-lg"
            >
              {copied ? (
                <span className="flex items-center justify-center">
                  <CheckCircle className="mr-2" size={20} />
                  Copiado!
                </span>
              ) : (
                <span className="flex items-center justify-center">
                  <Copy className="mr-2" size={20} />
                  Copiar Chave PIX
                </span>
              )}
            </button>
          </div>

          <div className="mb-6">
            <label className="block text-gray-700 font-semibold mb-2">
              Nome Completo
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Digite seu nome completo"
              className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-blue-500 focus:outline-none transition-colors"
            />
          </div>

          <button
            onClick={handleConfirmPayment}
            disabled={!name.trim()}
            className="w-full py-4 bg-gradient-to-r from-green-600 to-green-700 text-white rounded-xl font-bold text-lg hover:from-green-700 hover:to-green-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 transform hover:scale-105 shadow-lg mb-4"
          >
            Confirmar Pagamento
          </button>

          <button
            onClick={handleStartChat}
            className="w-full py-4 bg-gradient-to-r from-purple-600 to-purple-700 text-white rounded-xl font-bold text-lg hover:from-purple-700 hover:to-purple-800 transition-all duration-300 transform hover:scale-105 shadow-lg"
          >
            <span className="flex items-center justify-center">
              <MessageCircle className="mr-2" size={20} />
              Conversar com Suporte
            </span>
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
    </div>
  );
}
