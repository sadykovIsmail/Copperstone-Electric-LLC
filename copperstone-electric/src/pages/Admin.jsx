import React, { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import ProjectManager from "../components/ProjectManager.jsx";
import SiteContentManager from "../components/SiteContentManager.jsx";

const ADMIN_ROUTE = "/admin";

function getAppBaseUrl() {
  if (typeof window === "undefined") return "";
  return `${window.location.origin}${window.location.pathname}`;
}

function getHashRouteDetails() {
  if (typeof window === "undefined") {
    return { routePath: "/", params: new URLSearchParams() };
  }

  const hash = window.location.hash ?? "";
  if (!hash.startsWith("#")) {
    return { routePath: "/", params: new URLSearchParams() };
  }

  const fragment = hash.slice(1);
  if (!fragment.startsWith("/")) {
    return { routePath: "/", params: new URLSearchParams(fragment) };
  }

  const [routePath, hashSearch = ""] = fragment.split("?");
  return {
    routePath: routePath || "/",
    params: new URLSearchParams(hashSearch),
  };
}

function getLocationParams() {
  if (typeof window === "undefined") return new URLSearchParams();

  const merged = new URLSearchParams(window.location.search);
  const { params: hashParams } = getHashRouteDetails();

  for (const [key, value] of hashParams.entries()) {
    merged.set(key, value);
  }

  return merged;
}

function buildRouteUrl(routePath = ADMIN_ROUTE, params = {}) {
  const baseUrl = getAppBaseUrl();
  const searchParams = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      searchParams.set(key, String(value));
    }
  });

  const normalizedRoute = routePath.startsWith("/") ? routePath : `/${routePath}`;
  const queryString = searchParams.toString();

  return `${baseUrl}#${normalizedRoute}${queryString ? `?${queryString}` : ""}`;
}

function replaceRoute(routePath = ADMIN_ROUTE, params = {}) {
  if (typeof window === "undefined") return;
  window.history.replaceState({}, document.title, buildRouteUrl(routePath, params));
}

export default function Admin() {
  const adminRedirectFromEnv = String(import.meta.env.VITE_ADMIN_REDIRECT_TO ?? "")
    .trim()
    .replace(/^VITE_ADMIN_REDIRECT_TO\s*=\s*/i, "")
    .replace(/^['"]|['"]$/g, "");
  const adminRedirect = adminRedirectFromEnv || buildRouteUrl(ADMIN_ROUTE);
  const [session, setSession] = useState(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmationEmail, setConfirmationEmail] = useState("");
  const [confirmationCode, setConfirmationCode] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [resetPasswordConfirm, setResetPasswordConfirm] = useState("");
  const [adminApproved, setAdminApproved] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [authReady, setAuthReady] = useState(!supabase?.auth);
  const [hasResolvedInitialAuth, setHasResolvedInitialAuth] = useState(!supabase?.auth);
  const [authMessage, setAuthMessage] = useState("");
  const [recoveryMode, setRecoveryMode] = useState(false);
  const isCompact = typeof window !== "undefined" && window.innerWidth < 900;
  const allowLocalAdmin = !supabase?.auth;

  const clearPendingVerification = () => {
    setConfirmationEmail("");
    setConfirmationCode("");
  };

  const refreshAdminApproval = async (nextSession) => {
    if (!supabase?.auth) {
      setAdminApproved(true);
      setAuthReady(true);
      setHasResolvedInitialAuth(true);
      return;
    }

    if (!nextSession) {
      setAdminApproved(false);
      setAuthReady(true);
      setHasResolvedInitialAuth(true);
      return;
    }

    const { data, error } = await supabase.rpc("is_admin_user");

    if (error) {
      setAuthMessage(error.message);
      setAdminApproved(false);
      setSession(null);
      await supabase.auth.signOut({ scope: "local" });
      setAuthReady(true);
      setHasResolvedInitialAuth(true);
      return;
    }

    if (!data) {
      setAuthMessage("That account is not approved for admin access.");
      setAdminApproved(false);
      setSession(null);
      await supabase.auth.signOut({ scope: "local" });
      setAuthReady(true);
      setHasResolvedInitialAuth(true);
      return;
    }

    setAdminApproved(true);
    setAuthReady(true);
    setHasResolvedInitialAuth(true);
  };

  useEffect(() => {
    if (!supabase?.auth) return undefined;

    const params = getLocationParams();
    const authCode = params.get("code");
    const authType = params.get("type");
    const resetStatus = params.get("reset");

    if (resetStatus === "success") {
      setAuthMessage("Password updated. Sign in again with your new password.");
      replaceRoute(ADMIN_ROUTE);
    }

    if (authType === "recovery") {
      setRecoveryMode(true);
    }

    if (!authCode || !supabase.auth.exchangeCodeForSession) return undefined;

    let ignore = false;
    const exchangeAuthCode = async () => {
      const { error } = await supabase.auth.exchangeCodeForSession(authCode);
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

      replaceRoute(ADMIN_ROUTE);
    };

    exchangeAuthCode();
    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    if (!supabase?.auth) return undefined;

    supabase.auth.getSession().then(async ({ data: { session: nextSession } }) => {
      setSession(nextSession);
      if (nextSession?.user?.email) {
        setEmail(nextSession.user.email);
      }
      await refreshAdminApproval(nextSession);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === "PASSWORD_RECOVERY") {
        setRecoveryMode(true);
        clearPendingVerification();
        setAuthMessage("Create a new password to finish the recovery link.");
      }

      if (event === "SIGNED_IN") {
        clearPendingVerification();
      }

      if (event === "SIGNED_OUT") {
        setRecoveryMode(false);
        setAdminApproved(false);
        clearPendingVerification();
      }

      setSession(nextSession);
      if (nextSession?.user?.email) {
        setEmail(nextSession.user.email);
      }

      Promise.resolve(refreshAdminApproval(nextSession)).catch((error) => {
        setAuthMessage(error.message);
        setAuthReady(true);
      });
    });

    return () => subscription.unsubscribe();
  }, []);

  const sendConfirmationCode = async (targetEmail) => {
    return supabase.auth.signInWithOtp({
      email: targetEmail,
      options: {
        shouldCreateUser: false,
        emailRedirectTo: adminRedirect,
      },
    });
  };

  const handleLogin = async (e) => {
    e.preventDefault();

    if (!supabase?.auth) {
      setAuthMessage("Supabase is not configured yet.");
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      setAuthMessage("Enter your admin email.");
      return;
    }

    setLoading(true);
    setAuthMessage("");

    const { error } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });

    if (error) {
      setAuthMessage(error.message);
      setLoading(false);
      return;
    }

    const { data: isAdmin, error: adminError } = await supabase.rpc("is_admin_user");
    if (adminError) {
      await supabase.auth.signOut({ scope: "local" });
      setSession(null);
      setAdminApproved(false);
      setAuthMessage(adminError.message);
      setLoading(false);
      return;
    }

    if (!isAdmin) {
      await supabase.auth.signOut({ scope: "local" });
      setSession(null);
      setAdminApproved(false);
      setAuthMessage("That account is not approved for admin access.");
      setLoading(false);
      return;
    }

    await supabase.auth.signOut({ scope: "local" });

    const { error: confirmationError } = await sendConfirmationCode(normalizedEmail);
    if (confirmationError) {
      setAuthMessage(confirmationError.message);
      setLoading(false);
      return;
    }

    setConfirmationEmail(normalizedEmail);
    setConfirmationCode("");
    setPassword("");
    setSession(null);
    setAdminApproved(false);
    setAuthMessage("Password confirmed. We emailed a confirmation code. Enter it below to finish signing in.");
    setLoading(false);
  };

  const handleVerifyConfirmationCode = async (e) => {
    e.preventDefault();

    if (!supabase?.auth) {
      setAuthMessage("Supabase is not configured yet.");
      return;
    }

    if (!confirmationCode.trim()) {
      setAuthMessage("Enter the confirmation code from your email.");
      return;
    }

    setLoading(true);
    setAuthMessage("");

    const { error } = await supabase.auth.verifyOtp({
      email: confirmationEmail,
      token: confirmationCode.trim(),
      type: "email",
    });

    if (error) {
      setAuthMessage(error.message);
      setLoading(false);
      return;
    }

    clearPendingVerification();
    setLoading(false);
  };

  const handleResendConfirmationCode = async () => {
    if (!supabase?.auth) {
      setAuthMessage("Supabase is not configured yet.");
      return;
    }

    if (!confirmationEmail) {
      setAuthMessage("Enter your admin email and password first.");
      return;
    }

    setLoading(true);
    setAuthMessage("");

    const { error } = await sendConfirmationCode(confirmationEmail);
    if (error) {
      setAuthMessage(error.message);
    } else {
      setAuthMessage("A new confirmation code is on the way.");
    }

    setLoading(false);
  };

  const handleResetPasswordEmail = async () => {
    if (!supabase?.auth) {
      setAuthMessage("Supabase is not configured yet.");
      return;
    }

    if (!email.trim()) {
      setAuthMessage("Enter your admin email first, then request a reset link.");
      return;
    }

    setLoading(true);
    setAuthMessage("");

    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: adminRedirect,
    });

    if (error) {
      setAuthMessage(error.message);
    } else {
      setAuthMessage("Password reset link sent. Check your email and open the link to set a new password.");
    }

    setLoading(false);
  };

  const handleResendVerification = async () => {
    if (!supabase?.auth) {
      setAuthMessage("Supabase is not configured yet.");
      return;
    }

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

    if (!supabase?.auth) {
      setAuthMessage("Supabase is not configured yet.");
      return;
    }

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
    setResetLoading(false);
    window.location.replace(buildRouteUrl(ADMIN_ROUTE, { reset: "success" }));
  };

  const handleLogout = async () => {
    clearPendingVerification();
    await supabase?.auth?.signOut();
  };

  const showLoadingState = !allowLocalAdmin && !authReady && !hasResolvedInitialAuth && !recoveryMode;
  const confirmationRequired = Boolean(confirmationEmail);
  const canViewDashboard = allowLocalAdmin || Boolean(session && adminApproved && authReady && !recoveryMode);

  if (allowLocalAdmin && !session) {
    return (
      <div style={{ padding: isCompact ? "16px" : "40px", fontFamily: "sans-serif", background: "#D8C39B", minHeight: "100vh", overflowY: "auto", boxSizing: "border-box" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 16, height: "100%", minHeight: 0 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: isCompact ? "flex-start" : "center", flexDirection: isCompact ? "column" : "row", gap: 16, background: "white", padding: isCompact ? "16px" : "20px", borderRadius: "8px", boxShadow: "0 4px 6px rgba(0,0,0,0.1)", flexShrink: 0 }}>
            <div>
              <h2 style={{ margin: 0, fontSize: isCompact ? "1.6rem" : "2rem", lineHeight: 1.1 }}>Copperstone Admin Dashboard</h2>
              <p style={{ margin: "8px 0 0", color: "#5F564D" }}>Supabase auth is not configured locally, so the admin tools are open in development only.</p>
            </div>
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

  if (showLoadingState) {
    return (
      <div style={{ maxWidth: "420px", margin: "100px auto", padding: "20px", fontFamily: "sans-serif" }}>
        <h2>Checking Admin Access</h2>
        <p style={{ color: "#5F564D", lineHeight: 1.5 }}>Verifying your session and admin permissions...</p>
      </div>
    );
  }

  if (recoveryMode || !canViewDashboard) {
    return (
      <div style={{ maxWidth: "420px", margin: "100px auto", padding: "20px", fontFamily: "sans-serif" }}>
        <h2>
          {recoveryMode
            ? "Set New Password"
            : confirmationRequired
              ? "Enter Confirmation Code"
              : "Admin Login"}
        </h2>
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
        ) : confirmationRequired ? (
          <form onSubmit={handleVerifyConfirmationCode} style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
            <input
              type="email"
              value={confirmationEmail}
              readOnly
              style={{ padding: "10px", background: "#f6f4f1", color: "#5F564D" }}
            />
            <input
              type="text"
              placeholder="Confirmation code"
              value={confirmationCode}
              onChange={(e) => setConfirmationCode(e.target.value)}
              required
              autoComplete="one-time-code"
              inputMode="numeric"
              style={{ padding: "10px" }}
            />
            <button type="submit" disabled={loading} style={{ padding: "10px", cursor: "pointer", background: "#C87533", color: "white", border: "none", borderRadius: "6px" }}>
              {loading ? "Checking..." : "Verify Code"}
            </button>
            <button type="button" onClick={handleResendConfirmationCode} disabled={loading} style={{ padding: "10px", cursor: "pointer", background: "white", color: "#070605", border: "1px solid #d9d9d9", borderRadius: "6px" }}>
              Resend code
            </button>
            <button
              type="button"
              onClick={() => {
                clearPendingVerification();
                setAuthMessage("");
              }}
              disabled={loading}
              style={{ padding: "10px", cursor: "pointer", background: "white", color: "#070605", border: "1px solid #d9d9d9", borderRadius: "6px" }}
            >
              Back to login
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
              {loading ? "Checking..." : "Continue"}
            </button>
            <button type="button" onClick={handleResetPasswordEmail} disabled={loading} style={{ padding: "10px", cursor: "pointer", background: "white", color: "#070605", border: "1px solid #d9d9d9", borderRadius: "6px" }}>
              Forgot password?
            </button>
            <button type="button" onClick={handleResendVerification} disabled={loading} style={{ padding: "10px", cursor: "pointer", background: "white", color: "#070605", border: "1px solid #d9d9d9", borderRadius: "6px" }}>
              Resend verification email
            </button>
            <div style={{ fontSize: 12, color: "#5F564D", lineHeight: 1.5 }}>
              Approved admins sign in with password first, then enter the confirmation code sent to their email.
            </div>
          </form>
        )}
      </div>
    );
  }

  return (
    <div style={{ padding: isCompact ? "16px" : "40px", fontFamily: "sans-serif", background: "#D8C39B", minHeight: "100vh", overflowY: "auto", boxSizing: "border-box" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 16, height: "100%", minHeight: 0 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: isCompact ? "flex-start" : "center", flexDirection: isCompact ? "column" : "row", gap: 16, background: "white", padding: isCompact ? "16px" : "20px", borderRadius: "8px", boxShadow: "0 4px 6px rgba(0,0,0,0.1)", flexShrink: 0 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: isCompact ? "1.6rem" : "2rem", lineHeight: 1.1 }}>Copperstone Admin Dashboard</h2>
            <p style={{ margin: "8px 0 0", color: "#5F564D" }}>{session?.user?.email} signed in with email confirmation.</p>
          </div>
          <button onClick={handleLogout} style={{ padding: "10px 20px", cursor: "pointer", background: "#5F564D", color: "white", border: "none", borderRadius: "6px", alignSelf: isCompact ? "flex-end" : "auto" }}>
            Sign Out
          </button>
        </div>

        {authMessage ? (
          <div style={{ background: "#fff7ef", border: "1px solid #f1d3b7", color: "#5F564D", padding: "14px 16px", borderRadius: 8 }}>
            {authMessage}
          </div>
        ) : null}

        <div style={{ background: "white", padding: isCompact ? "16px" : "24px", borderRadius: "8px", boxShadow: "0 4px 6px rgba(0,0,0,0.1)", display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ color: "#C87533", fontSize: 12, fontWeight: 800, letterSpacing: 2, textTransform: "uppercase" }}>Security</div>
          <div style={{ color: "#5F564D", fontSize: 14, lineHeight: 1.6 }}>
            This admin flow uses password plus an emailed confirmation code. Approved admin emails are managed in the `public.admin_users` table in Supabase.
          </div>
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
