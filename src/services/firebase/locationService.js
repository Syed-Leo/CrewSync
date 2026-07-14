import db from "./firestore";

import {
    collection,
    getDocs,
    addDoc,
    deleteDoc,
    doc,
    serverTimestamp,
    onSnapshot,
    query,
    orderBy,
} from "firebase/firestore";

export async function getLocations() {

    const snapshot = await getDocs(collection(db, "locations"));

    return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
    }));

}

export async function addLocation(name) {

    return await addDoc(collection(db, "locations"), {

        name,

        createdAt: serverTimestamp()

    });

}

export async function deleteLocation(id) {

    return await deleteDoc(doc(db, "locations", id));

}

export function subscribeToLocations(callback) {

    const q = query(
        collection(db, "locations"),
        orderBy("name")
    );

    return onSnapshot(q, (snapshot) => {

        callback(
            snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data(),
            }))
        );

    });

}