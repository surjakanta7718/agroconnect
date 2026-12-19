import { useState, useContext } from "react";
import { useNavigate } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";
import { requestRole } from "../services/api";
import "../App.css";

const roles = {
    farmer: { label: "Farmer", path: "/farmer" },
    mill_owner: { label: "Mill Owner", path: "/mill-owner" },
    inspector: { label: "Inspector", path: "/inspector" },
    admin: { label: "Admin", path: "/admin" }
};
export default function Dashboard() {
    const { user, logout, refreshUser } = useContext(AuthContext);
    const navigate = useNavigate();
    const [role, setRole] = useState("");
    const [millProfile, setMillProfile] = useState({ licenseNo: "", millName: "", millLocation: "" });
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    if (!user) return null;
    const available = ["farmer", "mill_owner", "inspector"].filter(r => !user.roles.some(a => a.role === r));
    const submit = async e => {
        e.preventDefault();
        setBusy(true); setError("");
        try {
            await requestRole({ role, ...(role === "mill_owner" ? millProfile : {}) });
            await refreshUser(); setRole(""); setMillProfile({ licenseNo: "", millName: "", millLocation: "" });
        } catch (err) { setError(err.response?.data?.error || "Role request failed"); }
        finally { setBusy(false); }
    };
    return <div className="dashboard-container">
        <div className="navbar"><h1>AgroConnect — {user.name}</h1>
            <button onClick={async () => { try { await logout(); navigate("/login"); } catch { setError("Logout failed. Please try again."); } }} className="logout-btn">Logout</button></div>
        <div className="dashboard-content">
            <h2>My roles</h2>
            <p>One account, multiple dashboards. Switch to any approved role.</p>
            <button onClick={() => refreshUser().catch(() => setError("Unable to refresh roles"))}>Refresh role status</button>
            {error && <p className="error-message">{error}</p>}
            <div className="dashboard-options">
                {user.roles.map(a => <div key={a.role} className="requirement-card">
                    <h3>{roles[a.role]?.label || a.role}</h3>
                    <p>Status: <strong>{a.status}</strong></p>
                    {a.status === "approved" && <button onClick={() => navigate(roles[a.role].path)}>Open dashboard</button>}
                    {a.status === "pending" && <p>Awaiting administrator approval.</p>}
                </div>)}
            </div>
            {available.length > 0 && <form onSubmit={submit} className="form">
                <h3>Apply for another role</h3>
                <select aria-label="Additional role" required value={role} onChange={e => setRole(e.target.value)}>
                    <option value="">Choose role</option>
                    {available.map(r => <option key={r} value={r}>{roles[r].label}</option>)}
                </select>
                {role === "mill_owner" && Object.entries(millProfile).map(([key, value]) =>
                    <input key={key} required aria-label={key} placeholder={key} value={value}
                        onChange={e => setMillProfile(p => ({ ...p, [key]: e.target.value }))} />)}
                <button disabled={busy || !role} type="submit">{busy ? "Submitting..." : "Request role"}</button>
            </form>}
        </div>
    </div>;
}
