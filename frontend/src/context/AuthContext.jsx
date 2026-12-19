import { createContext, useState, useEffect, useCallback, useRef } from "react";
import { getCurrentUser, logoutUser } from "../services/api";

export const AuthContext = createContext();
export const hasApprovedRole = (user, role) => user?.isActive && user.roles?.some(r => r.role === role && r.status === "approved");

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const generation = useRef(0);
    const logoutRequest = useRef(null);

    const refreshUser = useCallback(async () => {
        if (logoutRequest.current) return;
        const version = generation.current;
        try {
            const { data } = await getCurrentUser();
            if (generation.current === version) setUser(data.user);
            return data.user;
        } catch (error) {
            if (error.response?.status === 401 && generation.current === version) setUser(null);
            throw error;
        }
    }, []);

    useEffect(() => {
        // Remove credentials left by the old localStorage-based version.
        try {
            localStorage.removeItem("token");
            localStorage.removeItem("user");
        } catch { /* Storage may be disabled; cookies do not depend on it. */ }
        let active = true;
        refreshUser().catch(() => {}).finally(() => { if (active) setLoading(false); });
        const onFocus = () => refreshUser().catch(() => {});
        window.addEventListener("focus", onFocus);
        return () => { active = false; window.removeEventListener("focus", onFocus); };
    }, [refreshUser]);

    // Verify that the browser actually accepted the cookie before navigating.
    const login = useCallback(async () => {
        generation.current++;
        await refreshUser();
    }, [refreshUser]);

    const logout = useCallback(() => {
        if (logoutRequest.current) return logoutRequest.current;
        generation.current++;
        logoutRequest.current = logoutUser().then(() => {
            setUser(null);
        }).finally(() => { logoutRequest.current = null; });
        return logoutRequest.current;
    }, []);

    return <AuthContext.Provider value={{ user, login, logout, loading, refreshUser }}>{children}</AuthContext.Provider>;
};
