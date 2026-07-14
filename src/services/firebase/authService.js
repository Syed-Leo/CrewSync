import {
    auth,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signOut
} from "./auth";

import { createApprovalNotification } from "./notificationService";

import { createUserDocument } from "./userService";

export async function signupUser(userData) {

    const credential =
        await createUserWithEmailAndPassword(
            auth,
            userData.email,
            userData.password
        );

    await createUserDocument({

        uid: credential.user.uid,

        name: userData.name,

        email: userData.email,

        role: userData.role,

        skills: userData.skills

    });

    // Notify organizer only for volunteers awaiting approval
    if (userData.role === "volunteer") {
        await createApprovalNotification({
            uid: credential.user.uid,
            name: userData.name,
            email: userData.email,
            role: userData.role,
        });
    }

    return credential.user;
}

import { getUserDocument } from "./userService";

export async function loginUser(email, password) {

    try {

        const credential = await signInWithEmailAndPassword(
            auth,
            email,
            password
        );

        return credential;

    } catch (error) {

        console.log(error);

        console.log(error.code);

        console.log(error.message);

        throw error;

    }

}

export async function logoutUser(){

    await signOut(auth);

}