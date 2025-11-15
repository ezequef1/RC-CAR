import { database } from '../config/firebase';
import { ref, push, set, onValue, remove, update } from 'firebase/database';

export interface ChatMessage {
  id: string;
  sender: 'user' | 'admin';
  text: string;
  timestamp: number;
  imageUrl?: string;
  imageType?: string;
}

export interface ChatSession {
  id: string;
  userName: string;
  startTime: number;
  status: 'pending' | 'active' | 'closed';
}

export const ChatService = {
  async createChatSession(userName: string): Promise<string> {
    const sessionsRef = ref(database, 'chatSessions');
    const newSessionRef = push(sessionsRef);
    await set(newSessionRef, {
      userName,
      startTime: Date.now(),
      status: 'pending'
    });
    return newSessionRef.key!;
  },

  watchChatSessions(callback: (sessions: Array<ChatSession & { id: string }>) => void) {
    const sessionsRef = ref(database, 'chatSessions');
    return onValue(sessionsRef, (snapshot) => {
      const data = snapshot.val();
      if (!data) {
        callback([]);
        return;
      }
      const sessions = Object.entries(data).map(([sessionId, session]) => {
        const s = session as ChatSession;
        return { ...s, id: sessionId };
      }).filter(s => s.status !== 'closed').sort((a, b) => b.startTime - a.startTime);
      callback(sessions);
    });
  },

  async updateChatStatus(sessionId: string, status: 'pending' | 'active' | 'closed') {
    const sessionRef = ref(database, `chatSessions/${sessionId}`);
    await update(sessionRef, { status });
  },

  async sendMessage(sessionId: string, sender: 'user' | 'admin', text: string, imageUrl?: string, imageType?: string) {
    const messagesRef = ref(database, `chatMessages/${sessionId}`);
    const newMessageRef = push(messagesRef);
    await set(newMessageRef, {
      sender,
      text,
      timestamp: Date.now(),
      ...(imageUrl && { imageUrl, imageType })
    });
  },

  watchMessages(sessionId: string, callback: (messages: Array<ChatMessage & { id: string }>) => void) {
    const messagesRef = ref(database, `chatMessages/${sessionId}`);
    return onValue(messagesRef, (snapshot) => {
      const data = snapshot.val();
      if (!data) {
        callback([]);
        return;
      }
      const messages = Object.entries(data).map(([messageId, message]) => {
        const m = message as ChatMessage;
        return { ...m, id: messageId };
      }).sort((a, b) => a.timestamp - b.timestamp);
      callback(messages);
    });
  },

  async closeChat(sessionId: string) {
    await this.updateChatStatus(sessionId, 'closed');
    const messagesRef = ref(database, `chatMessages/${sessionId}`);
    await remove(messagesRef);
  },

  async endChat(sessionId: string) {
    await this.closeChat(sessionId);
  }
};
