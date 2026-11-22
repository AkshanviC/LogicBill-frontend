import React, { useEffect, useMemo, useState } from "react";

// Shared building blocks for the trailer and driver list screens:
// modal shell, delete confirmation, transport firm checkbox list, trash icon.
// Suggested location: src/components/ListModals.tsx

export interface TransportFirm {
    id: number;
    name: string | null;
}

export const IconTrash = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="3 6 5 6 21 6" />
        <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
        <path d="M10 11v6M14 11v6" />
        <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    </svg>
);

export const modalStyles: Record<string, React.CSSProperties> = {
    overlay: {
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.45)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 2000,
        padding: 16,
    },
    panel: {
        background: "#fff",
        color: "#111",
        borderRadius: 12,
        padding: 24,
        width: "min(440px, 100%)",
        maxHeight: "90vh",
        overflowY: "auto",
        boxShadow: "0 10px 30px rgba(0,0,0,0.25)",
    },
    header: {
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: 16,
    },
    title: { margin: 0, fontSize: 18, fontWeight: 600 },
    closeBtn: {
        background: "none",
        border: "none",
        fontSize: 22,
        lineHeight: 1,
        cursor: "pointer",
        color: "#6b7280",
    },
    field: { marginBottom: 16 },
    label: { display: "block", fontSize: 13, fontWeight: 600, marginBottom: 6, color: "#374151" },
    input: {
        width: "100%",
        padding: "10px 12px",
        border: "1px solid #d1d5db",
        borderRadius: 8,
        fontSize: 14,
        boxSizing: "border-box",
        background: "#fff",
        color: "#111",
    },
    error: {
        background: "#fef2f2",
        color: "#b91c1c",
        border: "1px solid #fecaca",
        borderRadius: 8,
        padding: "10px 12px",
        fontSize: 13,
        marginBottom: 16,
    },
    footer: { display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 20 },
    btn: {
        padding: "9px 16px",
        borderRadius: 8,
        fontSize: 14,
        cursor: "pointer",
        border: "1px solid #d1d5db",
        background: "#fff",
        color: "#111",
    },
    btnPrimary: { background: "#1a1a2e", color: "#fff", border: "1px solid #1a1a2e" },
    btnDanger: { background: "#dc2626", color: "#fff", border: "1px solid #dc2626" },
    btnDisabled: { opacity: 0.6, cursor: "not-allowed" },
    list: {
        maxHeight: 180,
        overflowY: "auto",
        border: "1px solid #e5e7eb",
        borderRadius: 8,
        marginTop: 8,
    },
    row: {
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "8px 12px",
        cursor: "pointer",
        fontSize: 14,
        color: "#111",
    },
    hint: { fontSize: 13, color: "#6b7280", marginTop: 8 },
};

export function ModalShell({
    title,
    onClose,
    children,
}: {
    title: string;
    onClose: () => void;
    children: React.ReactNode;
}) {
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
        };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [onClose]);

    return (
        <div
            style={modalStyles.overlay}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            onMouseDown={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div style={modalStyles.panel}>
                <div style={modalStyles.header}>
                    <h2 style={modalStyles.title}>{title}</h2>
                    <button type="button" style={modalStyles.closeBtn} onClick={onClose} aria-label="Close">
                        ×
                    </button>
                </div>
                {children}
            </div>
        </div>
    );
}

export function ConfirmDeleteModal({
    title,
    message,
    loading,
    error,
    onConfirm,
    onCancel,
}: {
    title: string;
    message: string;
    loading: boolean;
    error: string;
    onConfirm: () => void;
    onCancel: () => void;
}) {
    return (
        <ModalShell title={title} onClose={loading ? () => { } : onCancel}>
            <p style={{ fontSize: 14, color: "#374151", margin: 0 }}>{message}</p>
            {error && <div style={{ ...modalStyles.error, marginTop: 16, marginBottom: 0 }}>{error}</div>}
            <div style={modalStyles.footer}>
                <button type="button" style={modalStyles.btn} onClick={onCancel} disabled={loading}>
                    Cancel
                </button>
                <button
                    type="button"
                    style={{ ...modalStyles.btn, ...modalStyles.btnDanger, ...(loading ? modalStyles.btnDisabled : {}) }}
                    onClick={onConfirm}
                    disabled={loading}
                >
                    {loading ? "Deleting…" : "Delete"}
                </button>
            </div>
        </ModalShell>
    );
}

export function TransportFirmCheckboxList({
    firms,
    selectedIds,
    onToggle,
}: {
    firms: TransportFirm[];
    selectedIds: number[];
    onToggle: (id: number) => void;
}) {
    const [search, setSearch] = useState("");

    const visibleFirms = useMemo(() => {
        const term = search.trim().toLowerCase();
        return [...firms]
            .sort((a, b) => (a.name ?? "").localeCompare(b.name ?? ""))
            .filter((firm) => !term || (firm.name ?? "").toLowerCase().includes(term));
    }, [firms, search]);

    if (firms.length === 0) {
        return <div style={modalStyles.hint}>No transport firms available.</div>;
    }

    return (
        <>
            <input
                style={modalStyles.input}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search transport firms"
                autoComplete="off"
            />
            <div style={modalStyles.list}>
                {visibleFirms.length === 0 ? (
                    <div style={{ ...modalStyles.row, color: "#6b7280", cursor: "default" }}>No matches</div>
                ) : (
                    visibleFirms.map((firm) => (
                        <label key={firm.id} style={modalStyles.row}>
                            <input
                                type="checkbox"
                                checked={selectedIds.includes(firm.id)}
                                onChange={() => onToggle(firm.id)}
                            />
                            {firm.name || `Firm #${firm.id}`}
                        </label>
                    ))
                )}
            </div>
        </>
    );
}