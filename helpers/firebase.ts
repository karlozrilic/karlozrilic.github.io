import { db } from '@/lib/firebase';
import { auth } from '@/lib/firebase';
import { GoogleAuthProvider, signInWithPopup, signOut, UserCredential } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';

async function authorizeOrReject(result: UserCredential) {
    const email = result.user.email;

    if (!email) {
        throw new Error('No email');
    }

    const allowedEmail = await getDoc(doc(db, 'allowed_users', email));

    if (!allowedEmail.exists()) {
        await result.user.delete();
        await auth.signOut();
        throw new Error('Email not authorized');
    }
}

// always a popup: phone browsers lose the result of a redirect, because the login page is on another domain
export async function loginGoogle() {
    await authorizeOrReject(await signInWithPopup(auth, new GoogleAuthProvider()));
}

export async function logout() {
    await signOut(auth);
}