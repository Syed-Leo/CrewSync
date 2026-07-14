import db from "./firestore";

import {
  doc,
  collection,
  addDoc,
  setDoc,
  updateDoc,
  getDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  Timestamp,
  increment,
  getDocs,
  writeBatch,
} from "firebase/firestore";
import {
    createDirectMessageNotification,
} from "./notificationService";

export function getConversationId(uid1, uid2) {

    return [uid1, uid2].sort().join("_");

}

export async function createConversationIfNeeded(user1, user2) {

    const conversationId = getConversationId(
        user1.uid,
        user2.uid
    );

    const conversationRef = doc(
        db,
        "conversations",
        conversationId
    );

    const snapshot = await getDoc(conversationRef);

    if (!snapshot.exists()) {

        await setDoc(conversationRef, {

            participants: [
                user1.uid,
                user2.uid,
            ],
        
            participantNames: [
                user1.name,
                user2.name,
            ],
        
            unreadCounts: {
            
                [user1.uid]: 0,
            
                [user2.uid]: 0,
            
            },
        
            lastMessage: "",
        
            lastSenderUid: null,
        
            updatedAt: serverTimestamp(),
        
        });

    }

    return conversationId;

}

export async function sendDirectMessage(
    sender,
    receiver,
    text
) {

    const conversationId =
        await createConversationIfNeeded(
            sender,
            receiver
        );

    const expires = new Date();
    expires.setHours(expires.getHours() + 24);

    await addDoc(

        collection(
            db,
            "conversations",
            conversationId,
            "messages"
        ),

        {

            senderUid: sender.uid,

            receiverUid: receiver.uid,

            senderName: sender.name,

            text,

            createdAt: serverTimestamp(),

            expiresAt: Timestamp.fromDate(expires),

            read: false,
            

        }

    );

    await updateDoc(

        doc(db, "conversations", conversationId),

        {

            lastMessage: text,

            lastSenderUid: sender.uid,

            updatedAt: serverTimestamp(),

            [`unreadCounts.${receiver.uid}`]: increment(1),

        }

    );

    await createDirectMessageNotification(
        sender,
        receiver,
        text
    );

}

export function subscribeToConversation(
    uid1,
    uid2,
    callback
) {

    const conversationId = getConversationId(
        uid1,
        uid2
    );

    const q = query(
        collection(
            db,
            "conversations",
            conversationId,
            "messages"
        ),
        orderBy("createdAt", "asc")
    );

    return onSnapshot(q, (snapshot) => {

        const now = new Date();

        const messages = snapshot.docs
            .map(doc => ({
                id: doc.id,
                ...doc.data(),
            }))
            .filter(msg => {
                // Hide expired messages immediately
                if (!msg.expiresAt) return true;
                return msg.expiresAt.toDate() > now;
            });

        callback(messages);

    });

}

export async function markConversationAsRead(
    currentUid,
    partnerUid
) {

    const conversationId =
        getConversationId(
            currentUid,
            partnerUid
        );

    const messagesQuery = query(
        collection(
            db,
            "conversations",
            conversationId,
            "messages"
        )
    );

    const snapshot = await getDocs(messagesQuery);

    const batch = writeBatch(db);

    snapshot.forEach(message => {

        const data = message.data();

        if (
            data.receiverUid === currentUid &&
            !data.read
        ) {

            batch.update(
                message.ref,
                {
                    read: true
                }
            );

        }

    });

    batch.update(

        doc(
            db,
            "conversations",
            conversationId
        ),

        {
            [`unreadCounts.${currentUid}`]: 0
        }

    );

    await batch.commit();

}