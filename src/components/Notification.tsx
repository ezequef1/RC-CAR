import { useEffect, useState } from 'react';
import { CheckCircle, XCircle, AlertCircle, X } from 'lucide-react';

interface NotificationProps {
  type: 'success' | 'error' | 'warning';
  message: string;
  onClose: () => void;
  duration?: number;
}

export default function Notification({ type, message, onClose, duration = 4000 }: NotificationProps) {
  const [progress, setProgress] = useState(100);

  useEffect(() => {
    const timer = setTimeout(() => {
      onClose();
    }, duration);

    const progressInterval = setInterval(() => {
      setProgress(prev => {
        const newProgress = prev - (100 / (duration / 50));
        return newProgress <= 0 ? 0 : newProgress;
      });
    }, 50);

    return () => {
      clearTimeout(timer);
      clearInterval(progressInterval);
    };
  }, [duration, onClose]);

  const styles = {
    success: {
      bg: 'from-emerald-500 via-green-500 to-emerald-600',
      icon: CheckCircle,
      shadow: 'shadow-emerald-500/50',
      glow: 'bg-emerald-400/20',
      progressBar: 'bg-emerald-200'
    },
    error: {
      bg: 'from-red-500 via-rose-500 to-red-600',
      icon: XCircle,
      shadow: 'shadow-red-500/50',
      glow: 'bg-red-400/20',
      progressBar: 'bg-red-200'
    },
    warning: {
      bg: 'from-amber-500 via-orange-500 to-orange-600',
      icon: AlertCircle,
      shadow: 'shadow-orange-500/50',
      glow: 'bg-orange-400/20',
      progressBar: 'bg-orange-200'
    }
  };

  const style = styles[type];
  const Icon = style.icon;

  return (
    <div className="fixed top-4 right-4 z-50 animate-slide-in">
      <div className={`relative bg-gradient-to-r ${style.bg} text-white rounded-2xl shadow-2xl ${style.shadow} overflow-hidden`}>
        <div className={`absolute inset-0 ${style.glow} animate-pulse`}></div>

        <div className="relative p-5 pr-14 max-w-sm flex items-start gap-4">
          <div className="flex-shrink-0 mt-0.5">
            <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center backdrop-blur-sm">
              <Icon className="w-5 h-5" />
            </div>
          </div>

          <div className="flex-1 min-w-0">
            <p className="font-semibold text-base leading-tight">{message}</p>
          </div>

          <button
            onClick={onClose}
            className="absolute top-4 right-4 hover:bg-white/20 rounded-full p-1.5 transition-all duration-200 hover:rotate-90"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/20">
          <div
            className={`h-full ${style.progressBar} transition-all duration-50 ease-linear`}
            style={{ width: `${progress}%` }}
          ></div>
        </div>
      </div>
    </div>
  );
}
