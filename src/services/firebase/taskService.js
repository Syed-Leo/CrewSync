import db from "./firestore";

import {
    collection,
    addDoc,
    getDocs,
    query,
    orderBy,
    onSnapshot,
    Timestamp,
    doc,
    updateDoc,
    arrayUnion,
    getDoc,
    deleteDoc,
    serverTimestamp,
    arrayRemove,
} from "firebase/firestore";

import { rewardVolunteer, updateVolunteerAvailability, } from "./userService";


export async function acceptTaskInFirestore(taskId, uid) {

    const taskRef = doc(db, "tasks", taskId);

    const snapshot = await getDoc(taskRef);

    if (!snapshot.exists()) return;

    const task = snapshot.data();

    const acceptedCount =
        (task.acceptedBy || []).length + 1;

    const isTaskFull =
        acceptedCount >= task.volunteersNeeded;

    if (isTaskFull) {

        await updateDoc(taskRef, {

            acceptedBy: arrayUnion(uid),

            status: "assigned",

        });

    } else {

        await updateDoc(taskRef, {

            acceptedBy: arrayUnion(uid),

        });

    }

    await updateVolunteerAvailability(uid, false);

}

export async function requestTaskCompletion(taskId, uid, note) {

    const taskRef = doc(db, "tasks", taskId);

    await updateDoc(taskRef, {

        completionRequested: true,

        completionRequestedBy: uid,

        completionNote: note,

        completionRequestedAt: serverTimestamp(),

    });

}

export function subscribeToTasks(callback) {

    const q = query(
        collection(db, "tasks"),
        orderBy("createdAt", "desc")
    );

    return onSnapshot(q, (snapshot) => {

        const tasks = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data(),
        }));

        callback(tasks);

    });

}

export async function createTask(task) {

    const docRef = await addDoc(
        collection(db, "tasks"),
        {

            ...task,

            status: "pending",

            acceptedBy: [],

            interestedVolunteers: [],

            messages: [],

            createdAt: Timestamp.now(),

        }
    );

    return docRef.id;

}

export async function getTasks() {

    const q = query(

        collection(db, "tasks"),

        orderBy("createdAt", "desc")

    );

    const snapshot = await getDocs(q);

    return snapshot.docs.map(doc => ({

        id: doc.id,

        ...doc.data(),

    }));

}

export async function completeTaskInFirestore(taskId, organizerUid) {


    const taskRef = doc(db, "tasks", taskId);

    const snapshot = await getDoc(taskRef);

    if (!snapshot.exists()) return;

    const task = snapshot.data();

    if (task.status === "completed") return;

    if (task.acceptedBy && task.acceptedBy.length > 0) {

        if (task.acceptedBy?.length) {
        
            for (const uid of task.acceptedBy) {
            
                try {
                
                    await rewardVolunteer(uid);

                    await updateVolunteerAvailability(uid, true);
                
                } catch (err) {
                
                    console.error(
                        "Reward failed:",
                        uid,
                        err
                    );
                
                }
            
            }
        
        }

    }

    await addDoc(collection(db, "taskHistory"), {

        ...task,

        status: "completed",

        completedAt: Timestamp.now(),

        completedByOrganizer: true,

        completedBy: organizerUid,

        originalTaskId: taskId,

        completionRequested: false,

    });

    await deleteDoc(taskRef);

}

export async function leaveTaskInFirestore(taskId, uid) {

    const taskRef = doc(db, "tasks", taskId);

    const snapshot = await getDoc(taskRef);

    if (!snapshot.exists()) return;

    const task = snapshot.data();

    const acceptedBy = (task.acceptedBy || []).filter(
        id => id !== uid
    );

    await updateDoc(taskRef, {

        acceptedBy,

        status:
            acceptedBy.length === 0
                ? "pending"
                : "assigned",

    });

     await updateVolunteerAvailability(uid,true);

}

export async function cancelTaskInFirestore(taskId) {

    const taskRef = doc(db, "tasks", taskId);

    const snapshot = await getDoc(taskRef);

    if (!snapshot.exists()) return;

    const task = snapshot.data();

    // Release every assigned volunteer
    if (task.acceptedBy?.length) {

        for (const uid of task.acceptedBy) {

            try {

                await updateVolunteerAvailability(uid, true);

            } catch (err) {

                console.error("Failed to update volunteer:", uid, err);

            }

        }

    }

    // Move to history
    await addDoc(collection(db, "taskHistory"), {

        ...task,

        status: "cancelled",

        cancelledAt: Timestamp.now(),

        originalTaskId: taskId,

    });

    await deleteDoc(taskRef);

}

export async function deleteTaskInFirestore(taskId) {

    const taskRef = doc(db, "tasks", taskId);

    const snapshot = await getDoc(taskRef);

    if (!snapshot.exists()) return;

    const task = snapshot.data();

    // Release volunteers if anyone was assigned
    if (task.acceptedBy?.length) {

        for (const uid of task.acceptedBy) {

            try {

                await updateVolunteerAvailability(uid, true);

            } catch (err) {

                console.error(err);

            }

        }

    }

    await deleteDoc(taskRef);

}

export async function expireTaskInFirestore(taskId) {

    const taskRef = doc(db, "tasks", taskId);

    const snapshot = await getDoc(taskRef);

    if (!snapshot.exists()) return;

    const task = snapshot.data();

    // Release volunteers
    if (task.acceptedBy?.length) {

        for (const uid of task.acceptedBy) {

            try {

                await updateVolunteerAvailability(uid, true);

            } catch (err) {

                console.error(err);

            }

        }

    }

    await addDoc(collection(db, "taskHistory"), {

        ...task,

        status: "expired",

        expiredAt: Timestamp.now(),

        originalTaskId: taskId,

    });

    await deleteDoc(taskRef);

}

export async function expressInterestInFirestore(taskId, uid) {

    const taskRef = doc(db, "tasks", taskId);

    await updateDoc(taskRef, {
        interestedVolunteers: arrayUnion(uid),
    });

}

export async function approveInterestInFirestore(taskId, uid) {

    const taskRef = doc(db, "tasks", taskId);

    const snapshot = await getDoc(taskRef);

    if (!snapshot.exists()) return;

    const task = snapshot.data();

    const acceptedBy = [...(task.acceptedBy || []), uid];

    const interested = (task.interestedVolunteers || []).filter(
        id => id !== uid
    );

    const isFull = acceptedBy.length >= task.volunteersNeeded;

    await updateDoc(taskRef, {
        acceptedBy,
        interestedVolunteers: interested,
        status: isFull ? "assigned" : task.status,
    });

    await updateVolunteerAvailability(uid, false);
}