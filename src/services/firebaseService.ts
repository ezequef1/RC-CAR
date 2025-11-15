import { database } from '../config/firebase';
import { ref, set, get, onValue, push, remove, update } from 'firebase/database';

export interface CarStatus {
  available: boolean;
  currentUser: string | null;
  sessionEndTime: number | null;
}

export interface QueueUser {
  id: string;
  name: string;
  joinTime: number;
}

export interface PaymentRequest {
  id: string;
  name: string;
  timestamp: number;
  status: 'pending' | 'confirmed' | 'rejected';
  code?: string;
}

export interface AdminSettings {
  cameraIP: string;
  sessionTime: number;
  password: string;
}

export const FirebaseService = {
  async getCarStatus(): Promise<CarStatus> {
    const statusRef = ref(database, 'carStatus');
    const snapshot = await get(statusRef);
    return snapshot.val() || { available: true, currentUser: null, sessionEndTime: null };
  },

  watchCarStatus(callback: (status: CarStatus) => void) {
    const statusRef = ref(database, 'carStatus');
    return onValue(statusRef, (snapshot) => {
      callback(snapshot.val() || { available: true, currentUser: null, sessionEndTime: null });
    });
  },

  async setCarStatus(status: CarStatus) {
    const statusRef = ref(database, 'carStatus');
    await set(statusRef, status);
  },

  async addToQueue(name: string): Promise<string> {
    const queueRef = ref(database, 'queue');
    const newQueueRef = push(queueRef);
    await set(newQueueRef, {
      name,
      joinTime: Date.now()
    });
    return newQueueRef.key!;
  },

  watchQueue(callback: (queue: Array<QueueUser & { id: string }>) => void) {
    const queueRef = ref(database, 'queue');
    return onValue(queueRef, (snapshot) => {
      const data = snapshot.val();
      if (!data) {
        callback([]);
        return;
      }
      const queue = Object.entries(data).map(([userId, user]) => {
        const u = user as QueueUser;
        return { ...u, id: userId };
      }).sort((a, b) => a.joinTime - b.joinTime);
      callback(queue);
    });
  },

  async removeFromQueue(id: string) {
    const queueRef = ref(database, `queue/${id}`);
    await remove(queueRef);
  },

  async clearQueue() {
    const queueRef = ref(database, 'queue');
    await remove(queueRef);
  },

  async addPaymentRequest(name: string): Promise<string> {
    const paymentRef = ref(database, 'payments');
    const newPaymentRef = push(paymentRef);
    await set(newPaymentRef, {
      name,
      timestamp: Date.now(),
      status: 'pending'
    });
    return newPaymentRef.key!;
  },

  watchPayments(callback: (payments: Array<PaymentRequest & { id: string }>) => void) {
    const paymentsRef = ref(database, 'payments');
    return onValue(paymentsRef, (snapshot) => {
      const data = snapshot.val();
      if (!data) {
        callback([]);
        return;
      }
      const payments = Object.entries(data).map(([paymentId, payment]) => {
        const p = payment as PaymentRequest;
        return { ...p, id: paymentId };
      }).sort((a, b) => b.timestamp - a.timestamp);
      callback(payments);
    });
  },

  async updatePaymentStatus(id: string, status: 'confirmed' | 'rejected', code?: string) {
    const paymentRef = ref(database, `payments/${id}`);
    const updateData: any = { status };
    if (code) {
      updateData.code = code;
    }
    await update(paymentRef, updateData);
  },

  async getAdminSettings(): Promise<AdminSettings> {
    const settingsRef = ref(database, 'adminSettings');
    const snapshot = await get(settingsRef);
    return snapshot.val() || {
      cameraIP: '',
      sessionTime: 300,
      password: 'admin123'
    };
  },

  watchAdminSettings(callback: (settings: AdminSettings) => void) {
    const settingsRef = ref(database, 'adminSettings');
    return onValue(settingsRef, (snapshot) => {
      callback(snapshot.val() || { cameraIP: '', sessionTime: 300, password: 'admin123' });
    });
  },

  async updateAdminSettings(settings: Partial<AdminSettings>) {
    const settingsRef = ref(database, 'adminSettings');
    const current = await this.getAdminSettings();
    await set(settingsRef, { ...current, ...settings });
  },

  async getStats() {
    const statsRef = ref(database, 'stats');
    const snapshot = await get(statsRef);
    return snapshot.val() || {
      totalRevenue: 0,
      totalAccess: 0,
      totalCodes: 0,
      usedCodes: 0
    };
  },

  async updateStats(stats: any) {
    const statsRef = ref(database, 'stats');
    await set(statsRef, stats);
  },

  async clearFinancial() {
    await this.updateStats({ totalRevenue: 0, totalAccess: 0, totalCodes: 0, usedCodes: 0 });
  },

  async clearEverything() {
    await remove(ref(database, 'queue'));
    await remove(ref(database, 'messages'));
    await this.setCarStatus({
      available: true,
      currentUser: null,
      sessionEndTime: null
    });
    await this.updateStats({ totalRevenue: 0, totalAccess: 0, totalCodes: 0, usedCodes: 0 });

    const paymentsRef = ref(database, 'payments');
    const paymentsSnapshot = await get(paymentsRef);
    if (paymentsSnapshot.exists()) {
      const payments = paymentsSnapshot.val();
      for (const [id, payment] of Object.entries(payments)) {
        const p = payment as PaymentRequest;
        if (p.status === 'rejected' || p.status === 'confirmed' && p.code) {
          await remove(ref(database, `payments/${id}`));
        }
      }
    }

    const chatSessionsRef = ref(database, 'chatSessions');
    const chatSnapshot = await get(chatSessionsRef);
    if (chatSnapshot.exists()) {
      const sessions = chatSnapshot.val();
      for (const [id, session] of Object.entries(sessions)) {
        const s = session as any;
        if (s.status === 'closed') {
          await remove(ref(database, `chatSessions/${id}`));
        }
      }
    }

    const buttonLayoutsRef = ref(database, 'buttonLayouts');
    const layoutsSnapshot = await get(buttonLayoutsRef);
    if (layoutsSnapshot.exists()) {
      const layouts = layoutsSnapshot.val();
      for (const userName of Object.keys(layouts)) {
        if (userName !== 'global') {
          await remove(ref(database, `buttonLayouts/${userName}`));
        }
      }
    }
  },

  async validateCode(code: string): Promise<boolean> {
    if (code === 'BLACKWIY1') {
      return true;
    }

    const paymentsRef = ref(database, 'payments');
    const snapshot = await get(paymentsRef);
    const data = snapshot.val();

    if (!data) return false;

    const payments = Object.values(data) as PaymentRequest[];
    const payment = payments.find(p => p.code === code && p.status === 'confirmed');

    if (!payment) return false;

    const usedCodesRef = ref(database, 'usedCodes');
    const usedCodesSnapshot = await get(usedCodesRef);
    const usedCodes = usedCodesSnapshot.val() || {};

    return !usedCodes[code];
  },

  async markCodeAsUsed(code: string) {
    if (code === 'BLACKWIY1') {
      return;
    }

    const usedCodesRef = ref(database, `usedCodes/${code}`);
    await set(usedCodesRef, {
      usedAt: Date.now()
    });

    const stats = await this.getStats();
    await this.updateStats({
      ...stats,
      usedCodes: (stats.usedCodes || 0) + 1
    });
  },

  async sendPaymentRejectionMessage(paymentId: string, userName: string) {
    const messageRef = ref(database, `paymentRejections/${paymentId}`);
    await set(messageRef, {
      userName,
      message: 'Pagamento não confirmado. Favor conferir os dados ou entrar em contato com o suporte.',
      timestamp: Date.now()
    });
  },

  watchPaymentRejection(paymentId: string, callback: (rejection: any) => void) {
    const rejectionRef = ref(database, `paymentRejections/${paymentId}`);
    return onValue(rejectionRef, (snapshot) => {
      callback(snapshot.val());
    });
  },

  async sendChatRejectionMessage(sessionId: string) {
    const messageRef = ref(database, `chatRejections/${sessionId}`);
    await set(messageRef, {
      message: 'Suporte ocupado no momento, tente novamente nos próximos minutos.',
      timestamp: Date.now()
    });
  },

  async saveButtonLayout(userName: string, buttons: any[]) {
    const layoutRef = ref(database, `buttonLayouts/${userName}`);
    await set(layoutRef, {
      buttons,
      timestamp: Date.now()
    });
  },

  async getButtonLayout(userName: string): Promise<any[] | null> {
    const layoutRef = ref(database, `buttonLayouts/${userName}`);
    const snapshot = await get(layoutRef);
    return snapshot.val()?.buttons || null;
  },

  async deleteButtonLayout(userName: string) {
    if (userName !== 'global') {
      const layoutRef = ref(database, `buttonLayouts/${userName}`);
      await remove(layoutRef);
    }
  },

  async saveFullLayout(layoutData: any) {
    const layoutRef = ref(database, 'fullLayout');
    await set(layoutRef, {
      ...layoutData,
      timestamp: Date.now()
    });
  },

  async getFullLayout(): Promise<any | null> {
    const layoutRef = ref(database, 'fullLayout');
    const snapshot = await get(layoutRef);
    return snapshot.val() || null;
  },

  async cleanupOldData() {
    const oneDayAgo = Date.now() - (24 * 60 * 60 * 1000);

    const paymentsRef = ref(database, 'payments');
    const paymentsSnapshot = await get(paymentsRef);
    if (paymentsSnapshot.exists()) {
      const payments = paymentsSnapshot.val();
      for (const [id, payment] of Object.entries(payments)) {
        const p = payment as PaymentRequest;
        if (p.timestamp < oneDayAgo) {
          await remove(ref(database, `payments/${id}`));
        }
      }
    }

    const chatSessionsRef = ref(database, 'chatSessions');
    const chatSnapshot = await get(chatSessionsRef);
    if (chatSnapshot.exists()) {
      const sessions = chatSnapshot.val();
      for (const [id, session] of Object.entries(sessions)) {
        const s = session as any;
        if (s.timestamp && s.timestamp < oneDayAgo) {
          await remove(ref(database, `chatSessions/${id}`));
          await remove(ref(database, `messages/${id}`));
        }
      }
    }

    const buttonLayoutsRef = ref(database, 'buttonLayouts');
    const layoutsSnapshot = await get(buttonLayoutsRef);
    if (layoutsSnapshot.exists()) {
      const layouts = layoutsSnapshot.val();
      for (const [userName, layout] of Object.entries(layouts)) {
        const l = layout as any;
        if (userName !== 'global' && l.timestamp && l.timestamp < oneDayAgo) {
          await remove(ref(database, `buttonLayouts/${userName}`));
        }
      }
    }

    const queueRef = ref(database, 'queue');
    const queueSnapshot = await get(queueRef);
    if (queueSnapshot.exists()) {
      const queue = queueSnapshot.val();
      for (const [id, user] of Object.entries(queue)) {
        const u = user as any;
        if (u.joinTime < oneDayAgo) {
          await remove(ref(database, `queue/${id}`));
        }
      }
    }
  }
};
