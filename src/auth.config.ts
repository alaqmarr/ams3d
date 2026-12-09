import type { NextAuthConfig } from "next-auth";
import { getAuthSecret } from "@/lib/crypto";

export const authConfig: NextAuthConfig = {
  secret: getAuthSecret(),
  trustHost: true,
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 24 * 7,
  },
  pages: {
    signIn: "/admin/login",
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as { role?: string }).role || "admin";
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = String(token.id || "");
        (session.user as { role?: string }).role = String(token.role || "admin");
      }
      return session;
    },
  },
  providers: [],
};
