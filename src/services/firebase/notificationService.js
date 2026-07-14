import { addDoc, collection, serverTimestamp, query, where, orderBy, onSnapshot, updateDoc, doc, getDocs, } from "firebase/firestore";
import { db } from "./config";

export async function createApprovalNotification(user) {

    await notifyAllOrganizers({

        senderUid: user.uid,

        senderName: user.name,

        type: "approval_request",

        title: "New Volunteer Approval",

        message: `${user.name} requested volunteer approval.`,

    });

}

export async function createNotification(notification) {

    await addDoc(collection(db, "notifications"), {

        ...notification,

        status: "unread",

        createdAt: serverTimestamp(),

    });

}

export function subscribeToNotifications(uid, callback) {

    const q = query(

        collection(db, "notifications"),

        where("recipientUid", "==", uid),

        orderBy("createdAt", "desc")

    );

    return onSnapshot(q, snapshot => {

        callback(

            snapshot.docs.map(doc => ({

                id: doc.id,

                ...doc.data(),

            }))

        );

    });

}

export async function markNotificationRead(id) {

    await updateDoc(

        doc(db, "notifications", id),

        {

            status: "read",

        }

    );

}

export async function notifyAllOrganizers(notification) {

    const organizers = await getDocs(

        query(

            collection(db, "users"),

            where("role", "==", "organizer")

        )

    );

    const promises = organizers.docs.map(org =>

        addDoc(collection(db, "notifications"), {

            ...notification,

            recipientUid: org.data().uid,

            read: false,

            createdAt: serverTimestamp(),

        })

    );

    await Promise.all(promises);

}

export async function createDirectMessageNotification(
    sender,
    receiver,
    text
) {

    await createNotification({

        recipientUid: receiver.uid,

        senderUid: sender.uid,

        senderName: sender.name,

        type: "direct_message",

        title: "New Message",

        message:
            text.length > 60
                ? text.substring(0, 60) + "..."
                : text,

        conversationId: [
            sender.uid,
            receiver.uid,
        ].sort().join("_"),

    });

}