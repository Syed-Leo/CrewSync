import app from "./config";

import {

getAuth,
createUserWithEmailAndPassword,
signInWithEmailAndPassword,
signOut

} from "firebase/auth";

export const auth=getAuth(app);

export {

createUserWithEmailAndPassword,
signInWithEmailAndPassword,
signOut

};