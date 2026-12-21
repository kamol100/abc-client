import NextAuth, { CredentialsSignin } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { z } from 'zod';
import { authConfig } from './auth.config';
import { accountKindForLoginApi } from '@/lib/auth/account-kind';
import { visitorForwardHeaders } from '@/lib/auth/visitor-ip-forwarding';
const BASE_URL = `${process.env.NEXTAPI_URL}/api/v1`;

/** 1 year in seconds — keeps NextAuth JWT/cookie aligned with backend token lifetime */
const SESSION_MAX_AGE_SECONDS = 365 * 24 * 60 * 60;

const loginRequestSchema = z.object({
    api: z.string(),
    username: z.string(), //for admin-login username:username for client-login username:phone
    password: z.string().min(2),
    host: z.string().optional(),
});

type LoginRequestCredentials = z.infer<typeof loginRequestSchema>;

interface LoginApiUser {
    name?: string;
    email?: string;
    reseller_id?: string | number;
    company?: { logo?: string; favicon?: string };
    staff?: unknown;
}

class AccountLockedError extends CredentialsSignin {
    code = "account_locked";
}

/** The API refused the login: too many tries for this account or IP in the last minute. */
class TooManyAttemptsError extends CredentialsSignin {
    code = "too_many_attempts";
}

interface LoginApiResponse {
    success?: boolean;
    token?: string;
    code?: string;
    user?: LoginApiUser;
}

async function getLogin(
    credentials: LoginRequestCredentials,
    userAgent: string,
    forwardHeaders: Record<string, string>,
): Promise<LoginApiResponse> {
    try {
        const hostQuery = credentials?.host
            ? `?host=${encodeURIComponent(credentials.host)}`
            : "";
        const headers: Record<string, string> = {
            "Content-type": "application/json",
            "X-Requested-With": "XMLHttpRequest",
            // Marks the API token as a web session: the "Session expire time" setting counts only for those.
            "X-Client-App": "web",
            ...forwardHeaders,
        };
        if (userAgent !== "") {
            headers["X-Client-User-Agent"] = userAgent;
        }
        const result = await fetch(`${BASE_URL}${credentials.api}${hostQuery}`, {
            method: "POST",
            headers,
            mode: "cors",
            credentials: "include",
            body: JSON.stringify(credentials),
        });
        const data = await result.json();
        return data;
    } catch (error) {
        console.error('Failed to fetch user:', error);
        throw new Error('Failed to fetch user.');
    }
}

export const { auth, signIn, signOut, handlers } = NextAuth({
    ...authConfig,
    providers: [
        Credentials({
            async authorize(credentials, request) {
                const parsedCredentials = loginRequestSchema.safeParse(credentials);

                if (parsedCredentials.success) {
                    const userAgent = request.headers.get("user-agent") ?? "";
                    const data = await getLogin(
                        parsedCredentials.data,
                        userAgent,
                        visitorForwardHeaders(request.headers),
                    );
                    if (data?.code === "account_locked") {
                        throw new AccountLockedError();
                    }
                    if (data?.code === "too_many_attempts") {
                        throw new TooManyAttemptsError();
                    }
                    const isAuthenticated = data?.success ?? Boolean(data?.token);
                    if (!isAuthenticated || !data?.token) {
                        return null;
                    }
                    return {
                        token: data?.token,
                        name: data?.user?.name,
                        email: data?.user?.email,
                        reseller_id: data.user?.reseller_id,
                        logo: data.user?.company?.logo,
                        favicon: data.user?.company?.favicon,
                        company: data.user?.company,
                        staff: data.user?.staff,
                        account_kind: accountKindForLoginApi(parsedCredentials.data.api),
                    };
                }

                return null;
            },
        }),
    ],
    session: {
        strategy: "jwt",
        maxAge: SESSION_MAX_AGE_SECONDS,
    },
    jwt: {
        maxAge: SESSION_MAX_AGE_SECONDS,
    },
});
