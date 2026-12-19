import { useContext } from "react";
import { Navigate } from "react-router-dom";
import { AuthContext, hasApprovedRole } from "../context/AuthContext";
export default function ProtectedRoute({ children, requiredRole }) {
    const { user, loading } = useContext(AuthContext);
    if (loading) return <div>Loading...</div>;
    if (!user) return <Navigate to="/login" replace />;
    if (requiredRole && !hasApprovedRole(user, requiredRole)) return <Navigate to="/dashboard" replace />;
    return children;
}
