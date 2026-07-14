import db from "./firestore";

import {
  doc,
  setDoc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  onSnapshot,
  serverTimestamp,
  increment,
  orderBy,
} from "firebase/firestore";

import { calculateLevelInfo , ACHIEVEMENTS } from "../../data/xpConfig";

export async function createUserDocument(user) {

    await setDoc(doc(db,"users",user.uid),{

        uid:user.uid,
        name:user.name,
        email:user.email,
        phone:"",
        role:user.role,

        approvalStatus:
        user.role === "organizer" ? "approved" : "pending",

        available:
        user.role === "organizer",

        skills:user.skills,
        location:"",
        xp:0,
        level:1,
        completedTasks:0,
        badges:[],
        createdAt:serverTimestamp(),
        updatedAt:serverTimestamp()

    });

}

export function subscribeToLeaderboard(callback) {

    const q = query(
        collection(db, "users"),
        orderBy("xp", "desc")
    );

    return onSnapshot(q, snapshot => {

        const users = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data(),
        }));

        callback(users);

    });

}

export async function deleteVolunteer(uid) {
    await deleteDoc(doc(db, "users", uid));
}

export async function rewardVolunteer(uid, xpReward = 50) {

    const userRef = doc(db, "users", uid);

    const snapshot = await getDoc(userRef);

    if (!snapshot.exists()) return;

    const user = snapshot.data();

    const newXP = (user.xp || 0) + xpReward;

    const completedTasks = (user.completedTasks || 0) + 1;

    const badges = [...(user.badges || [])];
    
    if (
        completedTasks >= 1 &&
        !badges.includes("First Task Completed")
    ) {
        badges.push("First Task Completed");
    }
    
    if (
        completedTasks >= 5 &&
        !badges.includes("5 Tasks Completed")
    ) {
        badges.push("5 Tasks Completed");
    }
    
    if (
        completedTasks >= 10 &&
        !badges.includes("10 Tasks Completed")
    ) {
        badges.push("10 Tasks Completed");
    }

    const levelInfo = calculateLevelInfo(newXP);

    await updateDoc(userRef, {

        xp: newXP,

        completedTasks,

        badges,

        level: levelInfo.level,

        rankTitle: levelInfo.rankTitle,

        updatedAt: new Date(),

    });

}

export async function getUserDocument(uid){

    const snapshot=await getDoc(doc(db,"users",uid));

    if(snapshot.exists()){

        return snapshot.data();

    }

    return null;

}

export async function getAllUsers() {

    const snapshot = await getDocs(
        collection(db, "users")
    );

    return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
    }));

}

export async function getPendingUsers() {

    const q = query(

        collection(db, "users"),

        where("approvalStatus", "==", "pending")

    );

    const snapshot = await getDocs(q);

    return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
    }));

}

export async function approveUser(uid) {

    await updateDoc(

        doc(db, "users", uid),

        {

            approvalStatus: "approved",

            available: true,

            updatedAt: serverTimestamp(),

        }

    );

}

export async function rejectUser(uid) {

    await updateDoc(

        doc(db, "users", uid),

        {

            approvalStatus: "rejected",

            updatedAt: serverTimestamp(),

        }

    );

}

export function subscribeToUsers(callback) {

    return onSnapshot(

        collection(db, "users"),

        (snapshot) => {

            const users = snapshot.docs.map(doc => ({
                ...doc.data(),
                docId: doc.id,
            }));

            callback(users);

        }

    );

}

export async function updateVolunteerAvailability(uid, available) {

    const userRef = doc(db, "users", uid);

    await updateDoc(userRef, {

        available,

    });

}