import db from "./firestore";

import {
    collection,
    getDocs,
    addDoc,
    deleteDoc,
    doc,
    onSnapshot,
    query,
    orderBy,
} from "firebase/firestore";

const taskTypesRef = collection(db, "taskTypes");

export async function getTaskTypes() {

    const snapshot = await getDocs(taskTypesRef);

    return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
    }));
}

export async function addTaskType(name) {

    await addDoc(taskTypesRef, {
        name,
        createdAt: new Date()
    });

}

export async function deleteTaskType(id) {

    await deleteDoc(doc(db, "taskTypes", id));

}

export function subscribeToTaskTypes(callback) {

    const q = query(
        taskTypesRef,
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