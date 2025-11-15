import { useState, useCallback } from 'react';
import Notification from '../components/Notification';

type NotificationType = 'success' | 'error' | 'warning';

interface NotificationState {
  show: boolean;
  type: NotificationType;
  message: string;
}

export function useNotification() {
  const [notification, setNotification] = useState<NotificationState>({
    show: false,
    type: 'success',
    message: ''
  });

  const showNotification = useCallback((type: NotificationType, message: string) => {
    setNotification({ show: true, type, message });
  }, []);

  const hideNotification = useCallback(() => {
    setNotification(prev => ({ ...prev, show: false }));
  }, []);

  const NotificationComponent = notification.show ? (
    <Notification
      type={notification.type}
      message={notification.message}
      onClose={hideNotification}
    />
  ) : null;

  return {
    showNotification,
    NotificationComponent
  };
}
