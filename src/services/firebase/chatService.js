import db from "./firestore";

import {
  collection,
  addDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";

export async function sendTaskMessage(taskId, sender, text) {
    try {

        console.log("🚀 sendTaskMessage called");
        console.log({ taskId, sender, text });

        const expires = new Date();
        expires.setHours(expires.getHours() + 24);

        await addDoc(
            collection(db, "tasks", taskId, "messages"),
            {
                senderUid: sender.uid,
                senderName: sender.name,
                senderRole: sender.role,
                text,
                createdAt: serverTimestamp(),
                expiresAt: Timestamp.fromDate(expires),
            }
        );

        console.log("✅ Firestore write completed");

    } catch (err) {

        console.error("❌ Firestore Error:", err);

    }
}

export function subscribeToTaskMessages(taskId, callback) {

  const q = query(
    collection(db, "tasks", taskId, "messages"),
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