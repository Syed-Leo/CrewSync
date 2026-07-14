import { useEffect, useState } from "react";
import { subscribeToConversation } from "../services/firebase/directMessageService";

export default function useRealtimeConversation(
    currentUserUid,
    partnerUid
) {

    const [messages, setMessages] = useState([]);

    useEffect(() => {

        if (!currentUserUid || !partnerUid) {
            setMessages([]);
            return;
        }

        const unsubscribe = subscribeToConversation(
            currentUserUid,
            partnerUid,
            setMessages
        );

        return unsubscribe;

    }, [currentUserUid, partnerUid]);

    return messages;

}