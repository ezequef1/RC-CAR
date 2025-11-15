import { useEffect, useState, useCallback } from 'react';
import { mqttService } from '../services/mqttService';
import { FirebaseService } from '../services/firebaseService';

interface SessionProps {
  userName: string;
  onNavigate: (page: string) => void;
}

export default function Session({ userName, onNavigate }: SessionProps) {
  const [timeLeft, setTimeLeft] = useState(0);
  const [cameraIP, setCameraIP] = useState('');
  const [editMode, setEditMode] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [wifiStatus, setWifiStatus] = useState({ connected: false, level: 0, color: '#ff0000' });
  const [isAdmin, setIsAdmin] = useState(false);
  const [buttons, setButtons] = useState([
    { id: 'up', type: 'traseiro' as const, cmd: 'frente', arrow: 'cima', x: 0, y: 0, size: 90 },
    { id: 'down', type: 'traseiro' as const, cmd: 're', arrow: 'baixo', x: 0, y: 120, size: 90 },
    { id: 'left', type: 'dianteiro' as const, cmd: 'esquerda', arrow: 'esquerda', x: 0, y: 0, size: 90 },
    { id: 'right', type: 'dianteiro' as const, cmd: 'direita', arrow: 'direita', x: 120, y: 0, size: 90 }
  ]);
  const [isDragging, setIsDragging] = useState<string | null>(null);
  const [isResizing, setIsResizing] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [initialSize, setInitialSize] = useState(0);
  const [initialMousePos, setInitialMousePos] = useState({ x: 0, y: 0 });
  const [layoutElements, setLayoutElements] = useState({
    title: { x: 50, y: 2, visible: true },
    timer: { x: 50, y: 11, visible: true },
    camera: { x: 50, y: 50, width: 70, height: 60, visible: true },
    wifi: { x: 95, y: 2, visible: true },
    topButtons: { x: 5, y: 2, visible: true }
  });
  const [editLayoutMode, setEditLayoutMode] = useState(false);

  useEffect(() => {
    if (screen.orientation && 'lock' in screen.orientation) {
      (screen.orientation as any).lock('landscape').catch(() => {});
    }

    mqttService.connect();

    const initSession = async () => {
      const settings = await FirebaseService.getAdminSettings();
      setCameraIP(settings.cameraIP);

      const fullLayout = await FirebaseService.getFullLayout();
      if (fullLayout && fullLayout.elements) {
        setLayoutElements(fullLayout.elements);
      }

      if (userName === 'BLACKWIY1') {
        setIsAdmin(true);
        const globalLayout = await FirebaseService.getButtonLayout('global');
        if (globalLayout) {
          setButtons(globalLayout);
        }
      } else {
        const userLayout = await FirebaseService.getButtonLayout(userName);
        if (userLayout) {
          setButtons(userLayout);
        } else {
          const globalLayout = await FirebaseService.getButtonLayout('global');
          if (globalLayout) {
            setButtons(globalLayout);
          }
        }
      }

      const carStatus = await FirebaseService.getCarStatus();

      if (carStatus.sessionEndTime && carStatus.currentUser === userName) {
        const remainingTime = Math.max(0, Math.floor((carStatus.sessionEndTime - Date.now()) / 1000));
        setTimeLeft(remainingTime);
      } else {
        const newEndTime = Date.now() + settings.sessionTime * 1000;
        setTimeLeft(settings.sessionTime);

        await FirebaseService.setCarStatus({
          available: false,
          currentUser: userName,
          sessionEndTime: newEndTime
        });

        const stats = await FirebaseService.getStats();
        await FirebaseService.updateStats({ ...stats, totalAccess: (stats.totalAccess || 0) + 1 });
      }
    };

    initSession();

    const handleBeforeUnload = async () => {
      await FirebaseService.setCarStatus({
        available: true,
        currentUser: null,
        sessionEndTime: null
      });
      await FirebaseService.deleteButtonLayout(userName);
    };

    window.addEventListener('beforeunload', handleBeforeUnload);

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          endSession();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (editMode) return;

      switch (e.key.toLowerCase()) {
        case 'w':
          mqttService.pressionarTraseiro('frente');
          break;
        case 's':
          mqttService.pressionarTraseiro('re');
          break;
        case 'a':
          mqttService.pressionarDianteiro('esquerda');
          break;
        case 'd':
          mqttService.pressionarDianteiro('direita');
          break;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (editMode) return;

      switch (e.key.toLowerCase()) {
        case 'w':
          mqttService.soltarTraseiro('frente');
          break;
        case 's':
          mqttService.soltarTraseiro('re');
          break;
        case 'a':
          mqttService.soltarDianteiro('esquerda');
          break;
        case 'd':
          mqttService.soltarDianteiro('direita');
          break;
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('keyup', handleKeyUp);

    return () => {
      clearInterval(timer);
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      mqttService.stop();
      mqttService.disconnect();
    };
  }, [editMode]);

  const endSession = async () => {
    await FirebaseService.setCarStatus({
      available: true,
      currentUser: null,
      sessionEndTime: null
    });
    await FirebaseService.deleteButtonLayout(userName);
    onNavigate('home');
  };

  const resetLayout = async () => {
    if (!isAdmin) {
      const globalLayout = await FirebaseService.getButtonLayout('global');
      if (globalLayout) {
        setButtons(globalLayout);
        await FirebaseService.saveButtonLayout(userName, globalLayout);
      }
    }
  };

  const saveFullLayout = async () => {
    await FirebaseService.saveFullLayout({
      elements: layoutElements,
      buttons: buttons
    });
    setEditLayoutMode(false);
  };

  const formatTime = useCallback((seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }, []);

  const handleControlPress = useCallback((type: 'traseiro' | 'dianteiro', cmd: string) => {
    if (editMode) return;

    if (type === 'traseiro') {
      mqttService.pressionarTraseiro(cmd);
    } else {
      mqttService.pressionarDianteiro(cmd);
    }
  }, [editMode]);

  const handleControlRelease = useCallback((type: 'traseiro' | 'dianteiro', cmd: string) => {
    if (editMode) return;

    if (type === 'traseiro') {
      mqttService.soltarTraseiro(cmd);
    } else {
      mqttService.soltarDianteiro(cmd);
    }
  }, [editMode]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  const handleButtonDragStart = (e: React.MouseEvent | React.TouchEvent, buttonId: string) => {
    if (!editMode) return;
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(buttonId);

    const button = buttons.find(b => b.id === buttonId);
    if (!button) return;

    const target = e.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();

    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    setDragOffset({
      x: clientX - rect.left,
      y: clientY - rect.top
    });
  };

  const handleResizeStart = (e: React.MouseEvent | React.TouchEvent, buttonId: string) => {
    if (!editMode) return;
    e.preventDefault();
    e.stopPropagation();
    setIsResizing(buttonId);

    const button = buttons.find(b => b.id === buttonId);
    if (!button) return;

    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    setInitialSize(button.size);
    setInitialMousePos({ x: clientX, y: clientY });
  };

  const handleDragMove = (e: MouseEvent | TouchEvent) => {
    if (!editMode || (!isDragging && !isResizing)) return;

    e.preventDefault();
    e.stopPropagation();

    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    if (isDragging) {
      const newX = clientX - dragOffset.x;
      const newY = clientY - dragOffset.y;

      setButtons(prev => prev.map(btn =>
        btn.id === isDragging ? { ...btn, x: newX, y: newY } : btn
      ));
    }

    if (isResizing) {
      const button = buttons.find(b => b.id === isResizing);
      if (!button) return;

      const deltaX = clientX - initialMousePos.x;
      const deltaY = clientY - initialMousePos.y;
      const delta = Math.max(deltaX, deltaY);
      const newSize = Math.max(50, Math.min(150, initialSize + delta));

      setButtons(prev => prev.map(btn =>
        btn.id === isResizing ? { ...btn, size: newSize } : btn
      ));
    }
  };

  const handleDragEnd = async () => {
    if (isDragging || isResizing) {
      if (isAdmin) {
        await FirebaseService.saveButtonLayout('global', buttons);
      } else {
        await FirebaseService.saveButtonLayout(userName, buttons);
      }
    }
    setIsDragging(null);
    setIsResizing(null);
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  useEffect(() => {
    if (isDragging || isResizing) {
      const moveHandler = (e: Event) => handleDragMove(e as MouseEvent | TouchEvent);
      const endHandler = () => handleDragEnd();

      document.addEventListener('mousemove', moveHandler);
      document.addEventListener('mouseup', endHandler);
      document.addEventListener('touchmove', moveHandler, { passive: false });
      document.addEventListener('touchend', endHandler);
      document.addEventListener('touchcancel', endHandler);

      return () => {
        document.removeEventListener('mousemove', moveHandler);
        document.removeEventListener('mouseup', endHandler);
        document.removeEventListener('touchmove', moveHandler);
        document.removeEventListener('touchend', endHandler);
        document.removeEventListener('touchcancel', endHandler);
      };
    }
  }, [isDragging, isResizing, dragOffset, buttons, editMode, initialSize, initialMousePos]);

  useEffect(() => {
    setWifiStatus({ connected: true, level: 3, color: '#00ff00' });

    const animateWifi = () => {
      const arcs = document.querySelectorAll('.wifi-arc.active');
      arcs.forEach((arc, i) => {
        const scale = 0.95 + 0.05 * Math.sin(Date.now() / 600 + i * 0.8);
        (arc as HTMLElement).style.transform = `scale(${scale})`;
      });
      requestAnimationFrame(animateWifi);
    };
    animateWifi();
  }, []);

  return (
    <>
      <style>{`
        * {
          box-sizing: border-box;
          touch-action: manipulation;
        }

        .session-container {
          margin: 0;
          background: #0b1221;
          color: #00cfff;
          font-family: Arial, sans-serif;
          height: 100vh;
          overflow: hidden;
          position: fixed;
          inset: 0;
        }

        .session-title {
          position: fixed;
          top: 1.5vh;
          left: 50%;
          transform: translateX(-50%);
          font-size: 2.8vw;
          z-index: 2;
          white-space: nowrap;
          margin: 0;
          font-weight: 900;
          letter-spacing: 0.15em;
          background: linear-gradient(135deg, #00cfff 0%, #00ffff 25%, #00d4ff 50%, #00ffff 75%, #00cfff 100%);
          background-size: 300% auto;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
          animation: gradient-shift 4s ease-in-out infinite, title-glow 2s ease-in-out infinite;
          text-shadow: 0 0 30px rgba(0, 207, 255, 0.8);
        }

        @keyframes gradient-shift {
          0%, 100% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
        }

        @keyframes title-glow {
          0%, 100% {
            filter: drop-shadow(0 0 15px rgba(0, 207, 255, 0.8))
                    drop-shadow(0 0 25px rgba(0, 207, 255, 0.5));
          }
          50% {
            filter: drop-shadow(0 0 25px rgba(0, 255, 255, 1))
                    drop-shadow(0 0 40px rgba(0, 207, 255, 0.7));
          }
        }

        .timer-display {
          position: fixed;
          top: 11vh;
          left: 50%;
          transform: translateX(-50%);
          background: rgba(0, 207, 255, 0.15);
          border: 2px solid #00cfff;
          border-radius: 20px;
          padding: 5px 25px;
          z-index: 2;
          box-shadow: 0 0 20px rgba(0, 207, 255, 0.5), inset 0 0 10px rgba(0, 207, 255, 0.1);
        }

        .timer-text {
          color: #00cfff;
          font-size: 1.5vw;
          font-weight: bold;
          text-shadow: 0 0 10px #00cfff;
          margin: 0;
          letter-spacing: 1px;
        }

        .session-video {
          position: fixed;
          top: 0;
          left: 0;
          width: 100vw;
          height: 100vh;
          object-fit: fill;
          z-index: 0;
        }

        .session-iframe {
          position: fixed;
          top: 0;
          left: 0;
          width: 100vw;
          height: 100vh;
          border: none;
          z-index: 0;
        }

        .botao {
          background: #111;
          border: 2px solid #00cfff;
          border-radius: 15px;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: 0.2s;
          box-shadow: 0 0 12px #00cfff;
          position: fixed;
          user-select: none;
        }

        .botao:not(.edit-mode):hover {
          box-shadow: 0 0 25px #00ffff;
          transform: scale(1.1);
        }

        .botao:not(.edit-mode):active {
          box-shadow: 0 0 6px #00cfff inset;
          transform: scale(0.95);
        }

        .botao.edit-mode {
          cursor: move;
          border-color: #ffcc00;
          box-shadow: 0 0 20px #ffcc00;
          touch-action: none;
          -webkit-user-drag: none;
        }

        .botao.edit-mode:active {
          opacity: 0.8;
          box-shadow: 0 0 30px #ffcc00;
          z-index: 9999;
        }

        .resize-handle {
          position: absolute;
          bottom: 2px;
          right: 2px;
          width: 24px;
          height: 24px;
          cursor: nwse-resize;
          background: rgba(255, 204, 0, 0.3);
          border-radius: 0 0 10px 0;
          display: none;
          touch-action: none;
        }

        .resize-handle:active {
          background: rgba(255, 204, 0, 0.6);
        }

        .botao.edit-mode .resize-handle {
          display: block;
        }

        .resize-handle::after {
          content: '';
          position: absolute;
          bottom: 3px;
          right: 3px;
          width: 10px;
          height: 10px;
          border-right: 2px solid #ffcc00;
          border-bottom: 2px solid #ffcc00;
        }

        .seta { width: 0; height: 0; border-style: solid; }
        .seta-cima { border-width: 0 22px 32px 22px; border-color: transparent transparent #00cfff transparent; }
        .seta-baixo { border-width: 32px 22px 0 22px; border-color: #00cfff transparent transparent transparent; }
        .seta-esquerda { border-width: 22px 36px 22px 0; border-color: transparent #00cfff transparent transparent; }
        .seta-direita { border-width: 22px 0 22px 36px; border-color: transparent transparent transparent #00cfff; }

        .top-bar {
          position: fixed;
          top: 2vh;
          right: 2vw;
          display: flex;
          align-items: center;
          gap: 20px;
          z-index: 3;
        }

        .wifi-container {
          width: 50px;
          height: 50px;
          position: relative;
          display: flex;
          justify-content: center;
          align-items: center;
          filter: drop-shadow(0 0 8px rgba(0, 255, 0, 0.4));
        }

        .wifi-icon {
          width: 100%;
          height: 100%;
        }

        .wifi-arc {
          fill: none;
          stroke-width: 4;
          stroke-linecap: round;
          stroke: gray;
          transform-origin: center;
          stroke-dasharray: 58;
          stroke-dashoffset: 58;
          transition: stroke-dashoffset 0.6s ease, stroke 0.6s ease;
          filter: drop-shadow(0 0 3px currentColor);
        }

        .wifi-arc.active {
          stroke-dashoffset: 0;
        }

        .wifi-dot {
          width: 12px;
          height: 12px;
          border-radius: 50%;
          background-color: red;
          position: absolute;
          bottom: -15%;
          left: 50%;
          transform: translate(-50%, 0);
          transition: background-color 0.5s ease, box-shadow 0.5s ease;
          box-shadow: 0 0 8px currentColor;
        }

        .wifi-dot.connected {
          background-color: #00ff00;
          box-shadow: 0 0 12px #00ff00, 0 0 24px rgba(0, 255, 0, 0.3);
          animation: pulse 2s ease-in-out infinite;
        }

        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.6; }
        }

        .top-btn {
          width: 50px;
          height: 50px;
          background: #111;
          border: 2px solid #00cfff;
          border-radius: 12px;
          box-shadow: 0 0 12px #00cfff;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: 0.2s;
        }

        .top-btn:hover { box-shadow: 0 0 25px #00ffff; transform: scale(1.1); }
        .top-btn svg { width: 75%; height: 75%; fill: #00cfff; transition: 0.2s; }
        .top-btn.active svg { fill: #ffcc00; }


        @media (max-width: 768px) {
          .session-title {
            font-size: 5vw;
            top: 1vh;
          }

          .timer-display {
            top: 9vh;
          }

          .top-bar {
            gap: 15px;
          }

          .wifi-container,
          .top-btn {
            width: 45px;
            height: 45px;
          }

          .botao {
            min-width: 70px;
            min-height: 70px;
          }
        }

        @media (orientation: portrait) {
          .session-container::before {
            content: '📱 Vire o celular para controlar';
            position: fixed;
            inset: 0;
            background: rgba(11, 18, 33, 0.98);
            color: #00cfff;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 1.8rem;
            font-weight: 900;
            text-align: center;
            padding: 20px;
            z-index: 9999;
            animation: pulse 2s ease-in-out infinite;
            letter-spacing: 0.05em;
          }
        }
      `}</style>

      <div className="session-container">
        {layoutElements.title.visible && (
          <h1
            className="session-title"
            style={{
              left: `${layoutElements.title.x}%`,
              top: `${layoutElements.title.y}vh`,
              cursor: editLayoutMode ? 'move' : 'default'
            }}
          >
            RC CAR ONLINE
          </h1>
        )}

        {layoutElements.timer.visible && (
          <div
            className="timer-display"
            style={{
              left: `${layoutElements.timer.x}%`,
              top: `${layoutElements.timer.y}vh`,
              cursor: editLayoutMode ? 'move' : 'default'
            }}
          >
            <p className="timer-text">{formatTime(timeLeft)}</p>
          </div>
        )}

        {cameraIP && (
          <>
            {cameraIP.includes('http') ? (
              <iframe
                src={cameraIP}
                title="Camera Feed"
                className="session-iframe"
                allow="camera; microphone; autoplay"
              />
            ) : (
              <img
                src={cameraIP}
                alt="Camera Feed"
                className="session-video"
              />
            )}
          </>
        )}

        <div className="top-bar">
          <div className="wifi-container">
            <svg className="wifi-icon" viewBox="0 0 60 60">
              <path className={`wifi-arc ${wifiStatus.level >= 3 ? 'active' : ''}`}
                    d="M10,40 A20,20 0 0,1 50,40"
                    style={{ stroke: wifiStatus.level >= 3 ? wifiStatus.color : 'gray' }}></path>
              <path className={`wifi-arc ${wifiStatus.level >= 2 ? 'active' : ''}`}
                    d="M17,45 A13,13 0 0,1 43,45"
                    style={{ stroke: wifiStatus.level >= 2 ? wifiStatus.color : 'gray' }}></path>
              <path className={`wifi-arc ${wifiStatus.level >= 1 ? 'active' : ''}`}
                    d="M23,50 A7,7 0 0,1 37,50"
                    style={{ stroke: wifiStatus.level >= 1 ? wifiStatus.color : 'gray' }}></path>
            </svg>
            <div className={`wifi-dot ${wifiStatus.connected ? 'connected' : ''}`}></div>
          </div>

          <button
            className={`top-btn ${editMode ? 'active' : ''}`}
            onClick={() => setEditMode(!editMode)}
            title={isAdmin ? "Editar Botões" : "Editar Meu Layout"}
          >
            <svg viewBox="0 0 24 24">
              <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM21.41 6.34a1.25 1.25 0 000-1.77l-2.34-2.34a1.25 1.25 0 00-1.77 0l-1.83 1.83 3.75 3.75 2.19-2.19z"/>
            </svg>
          </button>

          {isAdmin && (
            <button
              className={`top-btn ${editLayoutMode ? 'active' : ''}`}
              onClick={() => setEditLayoutMode(!editLayoutMode)}
              title="Editar Layout Completo"
            >
              <svg viewBox="0 0 24 24">
                <path d="M3 3h8v8H3V3zm10 0h8v8h-8V3zM3 13h8v8H3v-8zm10 0h8v8h-8v-8z"/>
              </svg>
            </button>
          )}

          {editLayoutMode && (
            <button
              className="top-btn"
              onClick={saveFullLayout}
              title="Salvar Layout"
              style={{ backgroundColor: '#00ff00' }}
            >
              <svg viewBox="0 0 24 24">
                <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z"/>
              </svg>
            </button>
          )}

          {!isAdmin && (
            <button
              className="top-btn"
              onClick={resetLayout}
              title="Resetar para Layout Padrão"
            >
              <svg viewBox="0 0 24 24">
                <path d="M17.65 6.35A7.958 7.958 0 0012 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0112 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"/>
              </svg>
            </button>
          )}

          <button
            className={`top-btn ${isFullscreen ? 'active' : ''}`}
            onClick={toggleFullscreen}
            title="Tela Cheia"
          >
            <svg viewBox="0 0 24 24">
              <path d="M7 14H5v5h5v-2H7v-3zm12 3h-3v2h5v-5h-2v3zM7 7h3V5H5v5h2V7zm10 0h3v3h2V5h-5v2z"/>
            </svg>
          </button>
        </div>

        {buttons.map((btn) => {
          const isRightGroup = btn.id === 'up' || btn.id === 'down';
          const defaultRight = window.innerWidth * 0.06;
          const defaultBottom = window.innerHeight * 0.06;

          let defaultX = isRightGroup ? window.innerWidth - defaultRight - btn.size : defaultRight;
          let defaultY = window.innerHeight - defaultBottom - btn.size;

          if (btn.id === 'up') {
            defaultY -= 120;
          } else if (btn.id === 'right') {
            defaultX += 120;
          }

          return (
            <button
              key={btn.id}
              className={`botao ${editMode ? 'edit-mode' : ''}`}
              style={{
                left: btn.x || defaultX,
                top: btn.y || defaultY,
                width: btn.size,
                height: btn.size
              }}
              onMouseDown={(e) => {
                if (editMode) {
                  handleButtonDragStart(e, btn.id);
                } else {
                  handleControlPress(btn.type, btn.cmd);
                }
              }}
              onMouseUp={() => !editMode && handleControlRelease(btn.type, btn.cmd)}
              onMouseLeave={() => !editMode && handleControlRelease(btn.type, btn.cmd)}
              onTouchStart={(e) => {
                if (editMode) {
                  e.preventDefault();
                  handleButtonDragStart(e, btn.id);
                } else {
                  e.preventDefault();
                  handleControlPress(btn.type, btn.cmd);
                }
              }}
              onTouchEnd={(e) => {
                if (!editMode) {
                  e.preventDefault();
                  handleControlRelease(btn.type, btn.cmd);
                }
              }}
            >
              <div className={`seta seta-${btn.arrow}`}></div>
              {editMode && (
                <div
                  className="resize-handle"
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    handleResizeStart(e, btn.id);
                  }}
                  onTouchStart={(e) => {
                    e.stopPropagation();
                    handleResizeStart(e, btn.id);
                  }}
                />
              )}
            </button>
          );
        })}
      </div>
    </>
  );
}
