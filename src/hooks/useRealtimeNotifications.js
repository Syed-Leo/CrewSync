import { useEffect, useState } from "react";
import { subscribeToNotifications } from "../services/firebase/notificationService";

export default function useRealtimeNotifications(uid) {
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    if (!uid) {
      setNotifications([]);
      return;
    }

    const unsubscribe = subscribeToNotifications(uid, (data) => {
      setNotifications(data);
    });

    return unsubscribe;
  }, [uid]);

  return notifications;
}