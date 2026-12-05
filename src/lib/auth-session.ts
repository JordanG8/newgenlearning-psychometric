import { getNeonAuth } from "./neon-auth";

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  emailVerified: boolean;
  image: string | null;
}

export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  const auth = getNeonAuth();
  if (!auth) return null;
  try {
    const session = await auth.getSession();
    const user = session.data?.user;
    if (!user?.id) return null;
    return {
      id: user.id,
      email: user.email ?? "",
      name: user.name ?? "",
      emailVerified: Boolean(user.emailVerified),
      image: user.image ?? null,
    };
  } catch {
    return null;
  }
}

export async function requireUser(): Promise<
  { user: AuthenticatedUser; errorResponse?: never } | { user?: never; errorResponse: Response }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      errorResponse: Response.json({ error: "נדרשת התחברות למערכת." }, { status: 401 }),
    };
  }
  return { user };
}
