import { useState, lazy, Suspense } from 'react';

const Home = lazy(() => import('./pages/Home'));
const Session = lazy(() => import('./pages/Session'));
const Queue = lazy(() => import('./pages/Queue'));
const Payment = lazy(() => import('./pages/Payment'));
const Admin = lazy(() => import('./pages/Admin'));
const ChatStart = lazy(() => import('./pages/ChatStart'));
const ChatUser = lazy(() => import('./pages/ChatUser'));
const ChatAdmin = lazy(() => import('./pages/ChatAdmin'));

type Page = 'home' | 'session' | 'queue' | 'payment' | 'admin' | 'chat-start' | 'chat-user' | 'chat-admin';

function App() {
  const [currentPage, setCurrentPage] = useState<Page>('home');
  const [userName, setUserName] = useState('');
  const [chatSessionId, setChatSessionId] = useState('');

  const navigate = (page: string, param?: string) => {
    if (page === 'session' && param) {
      setUserName(param);
    }
    if (page === 'chat-admin' && param) {
      setChatSessionId(param);
    }
    setCurrentPage(page as Page);
  };

  const handleStartChat = (name: string, sessionId: string) => {
    setUserName(name);
    setChatSessionId(sessionId);
    setCurrentPage('chat-user');
  };

  const renderPage = () => {
    switch (currentPage) {
      case 'home':
        return <Home onNavigate={navigate} />;
      case 'session':
        return <Session userName={userName} onNavigate={navigate} />;
      case 'queue':
        return <Queue onNavigate={navigate} userName={userName} />;
      case 'payment':
        return <Payment onNavigate={navigate} />;
      case 'admin':
        return <Admin onNavigate={navigate} />;
      case 'chat-start':
        return <ChatStart onNavigate={navigate} onStartChat={handleStartChat} />;
      case 'chat-user':
        return <ChatUser userName={userName} sessionId={chatSessionId} onNavigate={navigate} />;
      case 'chat-admin':
        return <ChatAdmin sessionId={chatSessionId} onNavigate={navigate} />;
      default:
        return <Home onNavigate={navigate} />;
    }
  };

  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-800 flex items-center justify-center">
        <div className="text-cyan-400 text-2xl font-bold animate-pulse">Carregando...</div>
      </div>
    }>
      {renderPage()}
    </Suspense>
  );
}

export default App;
