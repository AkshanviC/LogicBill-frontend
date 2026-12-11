import { useMemo } from "react";
import type { TransportFirm } from "../pages/driver/create/interface";
const pickerStyles = {
    list: {
        maxHeight: 180,
        overflowY: "auto",
        border: "1px solid #e5e7eb",
        borderRadius: 8,
        marginTop: 8,
    } as React.CSSProperties,
    row: {
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "8px 12px",
        cursor: "pointer",
        fontSize: 14,
        color: "black",
    } as React.CSSProperties,
    hint: {
        fontSize: 13,
        color: "#6b7280",
        marginTop: 8,
    } as React.CSSProperties,
    retryBtn: {
        marginLeft: 8,
        background: "none",
        border: "none",
        color: "#1a1a2e",
        textDecoration: "underline",
        cursor: "pointer",
        fontSize: 13,
        padding: 0,
    } as React.CSSProperties,
};

export default function TransportFirmPicker({
    firms, selectedIds, loading, error, onToggle, onRetry, styles, search, setSearch,
}: {
    firms: TransportFirm[];
    selectedIds: number[];
    loading: boolean;
    error: string;
    onToggle: (id: number) => void;
    onRetry: () => void;
    styles:any,
    search: string,
    setSearch: (value: string)=>void
}) {
    

    const visibleFirms = useMemo(() => {
        const term = search.trim().toLowerCase();
        return [...firms]
            .sort((a, b) => (a.name ?? "").localeCompare(b.name ?? ""))
            .filter((firm) => !term || (firm.name ?? "").toLowerCase().includes(term));
    }, [firms, search]);

    return (
        <div style={styles.fieldGroup}>
            <label style={styles.label}>
                Transport Firms{selectedIds.length > 0 ? ` (${selectedIds.length} selected)` : ""}
            </label>

            {loading && <div style={pickerStyles.hint}>Loading transport firms...</div>}

            {!loading && error && (
                <div style={pickerStyles.hint}>
                    {error}
                    <button type="button" style={pickerStyles.retryBtn} onClick={onRetry}>
                        Retry
                    </button>
                </div>
            )}

            {!loading && !error && firms.length === 0 && (
                <div style={pickerStyles.hint}>No transport firms found. Add a transport firm first.</div>
            )}

            {!loading && !error && firms.length > 0 && (
                <>
                    <input
                        style={styles.input}
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search transport firms"
                        autoComplete="off"
                    />
                    <div style={pickerStyles.list}>
                        {visibleFirms.length === 0 ? (
                            <div style={{ ...pickerStyles.row, color: "#6b7280", cursor: "default" }}>
                                No matches
                            </div>
                        ) : (
                            visibleFirms.map((firm) => (
                                <label key={firm.id} style={pickerStyles.row}>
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
            )}
        </div>
    );
}