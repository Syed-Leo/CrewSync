import db from "./firestore";

import {
    collection,
    query,
    where,
    onSnapshot,
} from "firebase/firestore";

export function subscribeToUnreadConversations(
    uid,
    callback
) {

    const q = query(
        collection(db, "conversations"),
        where("participants", "array-contains", uid)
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