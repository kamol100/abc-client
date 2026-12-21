"use server";
import { signIn, signOut } from '@/auth/auth';
import { Login } from '@/components/schema/login';
import { AuthError } from 'next-auth';
import { useFetch } from '@/app/actions';

/**
 * Ends the staff session: the API deletes the token (so it is of no use to anyone who kept
 * it), then the session cookie is cleared on the server (avoids client fetch to /api/auth/signout).
 */
export async function adminLogout() {
    // A token the API already refused (expired, idle too long) answers 401: nothing left to delete.
    await useFetch({ url: '/logout', method: 'POST' });
    await signOut({ redirect: false, redirectTo: '/admin' });
}

export async function authenticate(
    formData: Login,
) {
    try {
        const data = await signIn('credentials', formData);
    } catch (error) {
        if (error instanceof AuthError) {
            switch (error.type) {
                case 'CredentialsSignin':
                    return {
                        message: "login.errors.invalid_credentials",
                        error: true
                    };
                default:
                    return {
                        message: "login.errors.something_went_wrong",
                        error: true
                    };
            }
        }
        throw error;
    }
}