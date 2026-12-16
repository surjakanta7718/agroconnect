import { createContext, useState, useEffect, useCallback } from "react";
import { getCurrentUser } from "../services/api";

export const AuthContext = createContext();
export const hasApprovedRole = (user, role) => user?.isActive && user.roles?.some(r => r.role === role && r.status === "approved");

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [token, setToken] = useState(() => localStorage.getItem("token"));
    const [loading, setLoading] = useState(true);
    const logout = useCallback(() => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        setToken(null);
        setUser(null);
    }, []);
    const refreshUser = useCallback(async () => {
        const currentToken = localStorage.getItem("token");
        if (!currentToken) return;
        try {
            const { data } = await getCurrentUser();
            if (localStorage.getItem("token") === currentToken) setUser(data.user);
            return data.user;
        } catch (error) {
            if (error.response?.status === 401 && localStorage.getItem("token") === currentToken) logout();
            throw error;
        }
    }, [logout]);
    useEffect(() => {
        let active = true;
        if (!token) { setLoading(false); return; }
        refreshUser().catch(() => {}).finally(() => { if (active) setLoading(false); });
        const onFocus = () => refreshUser().catch(() => {});
        window.addEventListener("focus", onFocus);
        return () => { active = false; window.removeEventListener("focus", onFocus); };
    }, [token, refreshUser]);
    const login = (userData, newToken) => {
        localStorage.removeItem("user");
        localStorage.setItem("token", newToken);
        setUser(userData);
        setToken(newToken);
    };
    return <AuthContext.Provider value={{ user, token, login, logout, loading, refreshUser, setUser }}>{children}</AuthContext.Provider>;
};
