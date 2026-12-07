import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { API_URL, clearSession } from "../utils/api";

type Status = "loading" | "ok" | "denied";

const ProtectedRoute = ({ children, adminOnly = false }: { children: React.ReactNode; adminOnly?: boolean }) => {
    const [status, setStatus] = useState<Status>("loading");
    const [role, setRole] = useState<number | null>(null);

    useEffect(() => {
        let cancelled = false;
        fetch(`${API_URL}/api/auth/me`, { credentials: "include" })
            .then(async (res) => {
                if (!res.ok) throw new Error();
                const data = await res.json();
                console.log(data)
                if (cancelled) return;
                setRole(data.user.role);
                setStatus("ok");
            })
            .catch(() => {
                if (cancelled) return;
                clearSession();
                setStatus("denied");
            });
        return () => { cancelled = true; };
    }, []);

    if (status === "loading") return null; // or a spinner
    if (status === "denied") return <Navigate to="/" replace />;
    if (adminOnly && role !== 1) return <Navigate to="/invoiceList" replace />;
    return <>{children}</>;
};

export default ProtectedRoute;