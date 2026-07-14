import { useEffect, useState } from "react";
import { subscribeToTaskMessages } from "../services/firebase/chatService";

export default function useRealtimeTaskMessages(taskId) {

  const [messages, setMessages] = useState([]);

  useEffect(() => {

    if (!taskId) return;

    const unsubscribe = subscribeToTaskMessages(
      taskId,
      setMessages
    );

    return unsubscribe;

  }, [taskId]);

  return messages;

}