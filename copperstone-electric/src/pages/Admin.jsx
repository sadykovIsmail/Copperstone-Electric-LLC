import React, { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";
import ProjectManager from "../components/ProjectManager.jsx";
import SiteContentManager from "../components/SiteContentManager.jsx";

function normalizeAllowlistEntry(entry) {
  const value = String(entry ?? "").trim().toLowerCase();
  return value.replace(/^vite_admin_emails\s*=\s*/i, "").trim();
}

const ADMIN_EMAIL_ALLOWLIST = (import.meta.env.VITE_ADMIN_EMAILS ?? "")
  .split(",")
  .map((entry) => normalizeAllowlistEntry(entry))
  .filter(Boolean);

function normalizeEmail(email) {
  return (email ?? "").trim().toLowerCase();
}

function isAllowedAdminEmail(email) {
  if (import.meta.env.DEV) return true;
  if (ADMIN_EMAIL_ALLOWLIST.length === 0) return false;
  return ADMIN_EMAIL_ALLOWLIST.includes(normalizeEmail(email));
}

export default function Admin() {
  const adminRedirectFromEnv = String(import.meta.env.VITE_ADMIN_REDIRECT_TO ?? "")
    .trim()
    .replace(/^VITE_ADMIN_REDIRECT_TO\s*=\s*/i, "")
    .replace(/^['\"]|['\"]$/g, "");
  const adminRedirect = adminRedirectFromEnv || `${typeof window !== "undefined" ? window.location.origin : ""}/#/admin`;
  const [session, setSession] = useState(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [resetPasswordConfirm, setResetPasswordConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [authMessage, setAuthMessage] = useState("");
  const [recoveryMode, setRecoveryMode] = useState(false);
  const isCompact = typeof window !== "undefined" && window.innerWidth < 900;
  const allowLocalAdmin = import.meta.env.DEV;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    const authType = params.get("type");

    if (authType === "recovery") {
      setRecoveryMode(true);
    }

    if (!code || !supabase?.auth?.exchangeCodeForSession) return undefined;

    let ignore = false;
    const exchangeAuthCode = async () => {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (ignore) return;
      if (error) {
        setAuthMessage(error.message);
        return;
      }

      if (authType === "recovery") {
        setRecoveryMode(true);
        setAuthMessage("Create a new password to finish the recovery link.");
      } else if (authType === "signup" || authType === "email") {
        setAuthMessage("Email verified. You can sign in now.");
      }

      window.history.replaceState({}, document.title, `${window.location.pathname}${window.location.hash}`);
    };

    exchangeAuthCode();
    return () => {
      ignore = true;
    };
  }, []);

  // Check if a user is logged in when the page loads
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user?.email && !isAllowedAdminEmail(session.user.email)) {
        supabase.auth.signOut({ scope: "local" });
        setSession(null);
        setAuthMessage("That account is not approved for admin access.");
        return;
      }

      setSession(session);
    });

    // Listen for login/logout events
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === "PASSWORD_RECOVERY") {
        setRecoveryMode(true);
        setAuthMessage("Create a new password to finish the recovery link.");
      }

      if (event === "SIGNED_OUT") {
        setRecoveryMode(false);
      }

      if (nextSession?.user?.email && !isAllowedAdminEmail(nextSession.user.email)) {
        supabase.auth.signOut({ scope: "local" });
        setSession(null);
        setAuthMessage("That account is not approved for admin access.");
        return;
      }

      setSession(nextSession);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!import.meta.env.DEV && ADMIN_EMAIL_ALLOWLIST.length === 0) {
      setAuthMessage("Set VITE_ADMIN_EMAILS in production before signing in.");
      return;
    }

    setLoading(true);
    setAuthMessage("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      setAuthMessage(error.message);
      setLoading(false);
      return;
    }

    const normalizedEmail = normalizeEmail(email);
    if (!isAllowedAdminEmail(normalizedEmail)) {
      await supabase.auth.signOut({ scope: "local" });
      setSession(null);
      setAuthMessage("That account is not approved for admin access.");
    }

    setLoading(false);
  };

  const handleResetPasswordEmail = async () => {
    if (!email.trim()) {
      setAuthMessage("Enter your admin email first, then request a reset link.");
      return;
    }

    setLoading(true);
    setAuthMessage("");
    const redirectTo = adminRedirect;
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });

    if (error) {
      setAuthMessage(error.message);
    } else {
      setAuthMessage("Password reset link sent. Check your email and come back here.");
    }

    setLoading(false);
  };

  const handleResendVerification = async () => {
    if (!email.trim()) {
      setAuthMessage("Enter your admin email first, then resend verification.");
      return;
    }

    setLoading(true);
    setAuthMessage("");
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: email.trim(),
      options: {
        emailRedirectTo: adminRedirect,
      },
    });

    if (error) {
      setAuthMessage(error.message);
    } else {
      setAuthMessage("Verification email sent. Check your inbox and spam folder.");
    }

    setLoading(false);
  };

  const handleSetNewPassword = async (e) => {
    e.preventDefault();

    if (!resetPassword || resetPassword.length < 8) {
      setAuthMessage("Use a password with at least 8 characters.");
      return;
    }

    if (resetPassword !== resetPasswordConfirm) {
      setAuthMessage("Passwords do not match.");
      return;
    }

    setResetLoading(true);
    setAuthMessage("");
    const { error } = await supabase.auth.updateUser({ password: resetPassword });

    if (error) {
      setAuthMessage(error.message);
      setResetLoading(false);
      return;
    }

    await supabase.auth.signOut({ scope: "local" });
    setRecoveryMode(false);
    setSession(null);
    setResetPassword("");
    setResetPasswordConfirm("");
    setAuthMessage("Password updated. Sign in again with your new password.");
    setResetLoading(false);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  // If not logged in, show the Login Form
  if (!session && !allowLocalAdmin && !recoveryMode) {
    return (
      <div style={{ maxWidth: "400px", margin: "100px auto", padding: "20px", fontFamily: "sans-serif" }}>
        <h2>{recoveryMode ? "Set New Password" : "Admin Login"}</h2>
        {authMessage && <p style={{ color: "#5F564D", lineHeight: 1.5 }}>{authMessage}</p>}

        {recoveryMode && !session ? (
          <p style={{ color: "#5F564D", lineHeight: 1.5 }}>Opening your recovery link and restoring your session...</p>
        ) : recoveryMode && session ? (
          <form onSubmit={handleSetNewPassword} style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
            <input
              type="password"
              placeholder="New password"
              value={resetPassword}
              onChange={(e) => setResetPassword(e.target.value)}
              required
              minLength={8}
              style={{ padding: "10px" }}
            />
            <input
              type="password"
              placeholder="Confirm new password"
              value={resetPasswordConfirm}
              onChange={(e) => setResetPasswordConfirm(e.target.value)}
              required
              minLength={8}
              style={{ padding: "10px" }}
            />
            <button type="submit" disabled={resetLoading} style={{ padding: "10px", cursor: "pointer", background: "#C87533", color: "white", border: "none", borderRadius: "6px" }}>
              {resetLoading ? "Saving..." : "Update Password"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleLogin} style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
            <input
              type="email"
              placeholder="Admin Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              style={{ padding: "10px" }}
            />
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              style={{ padding: "10px" }}
            />
            <button type="submit" disabled={loading} style={{ padding: "10px", cursor: "pointer", background: "#C87533", color: "white", border: "none", borderRadius: "6px" }}>
              {loading ? "Logging in..." : "Login"}
            </button>
            <button type="button" onClick={handleResetPasswordEmail} disabled={loading} style={{ padding: "10px", cursor: "pointer", background: "white", color: "#070605", border: "1px solid #d9d9d9", borderRadius: "6px" }}>
              Forgot password?
            </button>
            <button type="button" onClick={handleResendVerification} disabled={loading} style={{ padding: "10px", cursor: "pointer", background: "white", color: "#070605", border: "1px solid #d9d9d9", borderRadius: "6px" }}>
              Resend verification email
            </button>
            {import.meta.env.DEV ? (
              <div style={{ fontSize: 12, color: "#5F564D", lineHeight: 1.5 }}>
                Development mode bypass is enabled locally only.
              </div>
            ) : ADMIN_EMAIL_ALLOWLIST.length > 0 ? (
              <div style={{ fontSize: 12, color: "#5F564D", lineHeight: 1.5 }}>
                Admin access is restricted to approved emails.
              </div>
            ) : (
              <div style={{ fontSize: 12, color: "#5F564D", lineHeight: 1.5 }}>
                Production admin access is locked until <strong>VITE_ADMIN_EMAILS</strong> is configured.
              </div>
            )}
          </form>
        )}
      </div>
    );
  }

  // If logged in, show the Admin Dashboard
  return (
    <div style={{ padding: isCompact ? "16px" : "40px", fontFamily: "sans-serif", background: "#D8C39B", minHeight: "100vh", overflowY: "auto", boxSizing: "border-box" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 16, height: "100%", minHeight: 0 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: isCompact ? "flex-start" : "center", flexDirection: isCompact ? "column" : "row", gap: 16, background: "white", padding: isCompact ? "16px" : "20px", borderRadius: "8px", boxShadow: "0 4px 6px rgba(0,0,0,0.1)", flexShrink: 0 }}>
        <h2 style={{ margin: 0, fontSize: isCompact ? "1.6rem" : "2rem", lineHeight: 1.1 }}>Copperstone Admin Dashboard</h2>
        <button onClick={handleLogout} style={{ padding: "10px 20px", cursor: "pointer", background: "#5F564D", color: "white", border: "none", borderRadius: "6px", alignSelf: isCompact ? "flex-end" : "auto" }}>
          Sign Out
        </button>
      </div>
      
      <div style={{ background: "white", padding: isCompact ? "16px" : "24px", borderRadius: "8px", boxShadow: "0 4px 6px rgba(0,0,0,0.1)", flex: 1, minHeight: 0, overflow: "visible", display: "flex", flexDirection: "column", gap: 24 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ color: "#C87533", fontSize: 12, fontWeight: 800, letterSpacing: 2, textTransform: "uppercase" }}>Site Copy</div>
          <SiteContentManager />
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 10, paddingTop: 20, borderTop: "1px solid #eee" }}>
          <div style={{ color: "#C87533", fontSize: 12, fontWeight: 800, letterSpacing: 2, textTransform: "uppercase" }}>Projects</div>
          <ProjectManager />
        </div>
      </div>
      </div>
    </div>
  );
}
