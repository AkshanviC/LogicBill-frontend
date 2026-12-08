import React, { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { IconChevLeft, IconChevRight, IconEdit, IconFilter, IconSearch, IconX } from "../../../assets/Icons.tsx";
import {
    ConfirmDeleteModal,
    IconTrash,
    ModalShell,
    TransportFirmCheckboxList,
    modalStyles,
} from "../../../components/listModals.tsx";
import type { TransportFirm } from "../../../components/listModals.tsx";
import { ROUTES } from "../../../utils/routes.ts";
import { authFetch } from "../../../utils/api.ts";

// Move these into your interfaces folder if you prefer (e.g. interfaces/trailer.ts)
interface ToastItem {
    id: number;
    message: string;
    type: "success" | "error";
}

interface TrailerRow {
    id: number;
    regNo: string;
    transportFirmIds: number[];
    createdAt?: string;
}

interface TrailerListResponse {
    data: TrailerRow[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
}

// Adjust to match your router / API mounts

const TRAILERS_API = "/api/trailers";
const TRANSPORT_FIRMS_API = "/api/transport-firms";

const LIMIT = 10;

// Set to false if a trailer may be saved without any transport firm
const REQUIRE_TRANSPORT_FIRM = true;

// Same registration rules as the create screen (spaces/hyphens stripped, uppercased)
const STANDARD_REG_NO = /^[A-Z]{2}\d{2}[A-Z]{1,3}\d{4}$/;
const BH_SERIES_REG_NO = /^\d{2}BH\d{4}[A-Z]{1,2}$/;
const normalizeRegNo = (value: string) => value.replace(/[\s-]/g, "").toUpperCase();
const isValidRegNo = (value: string) => STANDARD_REG_NO.test(value) || BH_SERIES_REG_NO.test(value);

const TrailerListComponent: React.FC = () => {
    const navigate = useNavigate();

    const [trailers, setTrailers] = useState<TrailerRow[]>([]);
    const [total, setTotal] = useState(0);
    const [totalPages, setTotalPages] = useState(0);
    const [page, setPage] = useState(1);

    const [search, setSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [transportFirmId, setTransportFirmId] = useState("");

    const [firms, setFirms] = useState<TransportFirm[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [dropdownOpen, setDropdownOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    const [editTrailer, setEditTrailer] = useState<TrailerRow | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<TrailerRow | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState("");
    const [reloadKey, setReloadKey] = useState(0);
    const [toasts, setToasts] = useState<ToastItem[]>([]);
    const toastId = useRef(0);

    const addToast = (message: string, type: "success" | "error" = "success") => {
        const id = ++toastId.current;
        setToasts((t) => [...t, { id, message, type }]);
        setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3000);
    };

    // id -> name lookup for the table and filter chip
    const firmNames = useMemo(() => {
        const map = new Map<number, string>();
        firms.forEach((firm) => map.set(firm.id, firm.name || `Firm #${firm.id}`));
        return map;
    }, [firms]);

    const firmLabel = (id: number) => firmNames.get(id) ?? `Firm #${id}`;

    // close dropdown on outside click
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
                setDropdownOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    // Debounce search
    useEffect(() => {
        const t = setTimeout(() => {
            setDebouncedSearch(search);
            setPage(1);
        }, 350);
        return () => clearTimeout(t);
    }, [search]);

    // Load transport firms for the filter
    useEffect(() => {
        authFetch(`${import.meta.env.VITE_APP_API_URL}${TRANSPORT_FIRMS_API}`)
            .then((res) => res.json())
            .then((res) => setFirms(Array.isArray(res) ? res : []))
            .catch((err) => console.error(err));
    }, []);

    // Fetch trailers
    useEffect(() => {
        let cancelled = false;

        const loadTrailers = async () => {
            setLoading(true);
            setError(null);
            try {
                const params = new URLSearchParams({ page: String(page), limit: String(LIMIT) });
                if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
                if (transportFirmId) params.set("transportFirmId", transportFirmId);

                const res = await authFetch(`${import.meta.env.VITE_APP_API_URL}${TRAILERS_API}?${params.toString()}`);
                const data = await res.json();
                if (!res.ok) throw new Error(data.message || "Failed to load trailers.");

                if (!cancelled) {
                    const result = data as TrailerListResponse;
                    setTrailers(result.data);
                    setTotal(result.total);
                    setTotalPages(result.totalPages);
                }
            } catch (err) {
                if (!cancelled) setError((err as Error).message || "Failed to load trailers.");
            } finally {
                if (!cancelled) setLoading(false);
            }
        };

        loadTrailers();
        return () => {
            cancelled = true;
        };
    }, [page, debouncedSearch, transportFirmId, reloadKey]);

    const handleFirmFilter = (value: string) => {
        setTransportFirmId(value);
        setPage(1);
    };

    const clearFilters = () => {
        setTransportFirmId("");
        setPage(1);
    };

    const activeFilterCount = transportFirmId ? 1 : 0;

    const openDelete = (trailer: TrailerRow) => {
        setDeleteError("");
        setDeleteTarget(trailer);
    };

    const handleConfirmDelete = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        setDeleteError("");
        try {
            const res = await fetch(`${import.meta.env.VITE_APP_API_URL}${TRAILERS_API}/${deleteTarget.id}`, {
                method: "DELETE",
                credentials: "include"
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.message || "Failed to delete trailer.");

            addToast(`Trailer ${deleteTarget.regNo} deleted`);
            setDeleteTarget(null);
            // If that was the last row on this page, step back a page
            if (trailers.length === 1 && page > 1) setPage((p) => p - 1);
            else setReloadKey((k) => k + 1);
        } catch (err) {
            setDeleteError((err as Error).message || "Failed to delete trailer.");
        } finally {
            setDeleting(false);
        }
    };

    const handleEdited = (regNo: string) => {
        setEditTrailer(null);
        addToast(`Trailer ${regNo} updated`);
        setReloadKey((k) => k + 1);
    };

    const renderPageButtons = () => {
        const pages: (number | "…")[] = [];
        if (totalPages <= 7) {
            for (let i = 1; i <= totalPages; i++) pages.push(i);
        } else {
            pages.push(1);
            if (page > 3) pages.push("…");
            for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) pages.push(i);
            if (page < totalPages - 2) pages.push("…");
            pages.push(totalPages);
        }
        return pages.map((p, i) =>
            p === "…" ? (
                <span key={`e${i}`} style={{ color: "var(--text-muted)", padding: "0 4px", fontFamily: "var(--font-mono)", fontSize: 12 }}>…</span>
            ) : (
                <button key={p} className={`il-page-btn${page === p ? " active" : ""}`} onClick={() => setPage(p as number)}>{p}</button>
            )
        );
    };

    const createMenu = [
        { label: "Create Invoice", path: ROUTES.createInvoice },
        { label: "Create Trailer", path: ROUTES.createTrailer },
        { label: "Create User", path: ROUTES.createUser },
    ];

    return (
        <div className="il-root">

            {/* Header */}
            <div className="il-header">
                <div>
                    <div className="il-eyebrow">Logic Bill</div>
                    <h1 className="il-title">Trailer<span>s</span></h1>
                </div>
                <div className="il-search-wrap">
                    <span className="il-search-icon"><IconSearch /></span>
                    <input
                        className="il-search"
                        type="text"
                        placeholder="Search by registration number…"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>
                <div>
                    <button className="il-btn il-btn-primary" onClick={() => navigate(ROUTES.invoiceList)}>
                        Invoices
                    </button>
                </div>
                <div ref={dropdownRef} style={{ position: "relative", display: "inline-block" }}>
                    <button className="il-btn il-btn-primary" onClick={() => setDropdownOpen((prev) => !prev)}>
                        Create ▾
                    </button>

                    {dropdownOpen && (
                        <div
                            style={{
                                position: "absolute",
                                top: "110%",
                                left: 0,
                                background: "#fff",
                                border: "1px solid #e0e0e0",
                                borderRadius: "8px",
                                boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                                minWidth: "160px",
                                zIndex: 1000,
                                overflow: "hidden",
                            }}
                        >
                            {createMenu.map((item) => (
                                <div
                                    key={item.path}
                                    onClick={() => {
                                        navigate(item.path);
                                        setDropdownOpen(false);
                                    }}
                                    style={{ padding: "10px 16px", cursor: "pointer", fontSize: "14px", color: "black" }}
                                    onMouseEnter={(e) => (e.currentTarget.style.background = "#3b81fa")}
                                    onMouseLeave={(e) => (e.currentTarget.style.background = "#fff")}
                                >
                                    {item.label}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Filter bar */}
            <div className="il-filterbar">
                <span className="il-filter-label"><IconFilter /> Filters</span>

                <select
                    className={`il-filter-select${transportFirmId ? " active" : ""}`}
                    value={transportFirmId}
                    onChange={(e) => handleFirmFilter(e.target.value)}
                >
                    <option value="">All Transport Firms</option>
                    {firms.map((firm) => (
                        <option key={firm.id} value={firm.id}>{firm.name || `Firm #${firm.id}`}</option>
                    ))}
                </select>

                {activeFilterCount > 0 && (
                    <button className="il-clear-all" onClick={clearFilters}>
                        Clear all ({activeFilterCount})
                    </button>
                )}
            </div>

            {/* Active filter chips */}
            {transportFirmId && (
                <div className="il-chips">
                    <span className="il-chip">
                        Transport Firm: {firmLabel(Number(transportFirmId))}
                        <button className="il-chip-remove" onClick={clearFilters}>
                            <IconX />
                        </button>
                    </span>
                </div>
            )}

            {error && <div className="il-error">⚠ {error}</div>}

            {/* Table */}
            <div className="il-card">
                <div className="il-table-wrap">
                    <table className="il-table">
                        <thead>
                            <tr>
                                <th>#ID</th>
                                <th>Reg No</th>
                                <th>Transport Firms</th>
                                <th>Created</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr><td colSpan={5}><div className="il-state"><div className="il-spinner" />Loading trailers…</div></td></tr>
                            ) : trailers.length === 0 ? (
                                <tr><td colSpan={5}><div className="il-state">
                                    <div className="il-state-icon">◻</div>
                                    {activeFilterCount > 0 || debouncedSearch ? "No trailers match the current filters" : "No trailers found"}
                                </div></td></tr>
                            ) : (
                                trailers.map((trailer) => (
                                    <tr key={trailer.id}>
                                        <td className="id-cell">{trailer.id}</td>
                                        <td className="bill-no">{trailer.regNo ?? "—"}</td>
                                        <td>
                                            {trailer.transportFirmIds.length > 0 ? (
                                                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                                                    {trailer.transportFirmIds.map((id) => (
                                                        <span key={id} className="il-id-badge client">{firmLabel(id)}</span>
                                                    ))}
                                                </div>
                                            ) : "—"}
                                        </td>
                                        <td>{trailer.createdAt ? new Date(trailer.createdAt).toLocaleDateString() : "—"}</td>
                                        <td>
                                            <div className="il-actions">
                                                <button className="il-btn-icon" title="Edit" onClick={() => setEditTrailer(trailer)}><IconEdit /></button>
                                                <button className="il-btn-icon" title="Delete" onClick={() => openDelete(trailer)}><IconTrash /></button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {!loading && trailers.length > 0 && (
                    <div className="il-pagination">
                        <span>Showing {(page - 1) * LIMIT + 1}–{Math.min(page * LIMIT, total)} of {total} trailers</span>
                        <div className="il-page-btns">
                            <button className="il-page-btn" onClick={() => setPage((p) => p - 1)} disabled={page === 1}><IconChevLeft /></button>
                            {renderPageButtons()}
                            <button className="il-page-btn" onClick={() => setPage((p) => p + 1)} disabled={page === totalPages}><IconChevRight /></button>
                        </div>
                    </div>
                )}
            </div>

            {editTrailer && (
                <EditTrailerModal
                    trailer={editTrailer}
                    firms={firms}
                    onClose={() => setEditTrailer(null)}
                    onSaved={handleEdited}
                />
            )}

            {deleteTarget && (
                <ConfirmDeleteModal
                    title="Delete trailer"
                    message={`Delete trailer ${deleteTarget.regNo}? This can't be undone.`}
                    loading={deleting}
                    error={deleteError}
                    onConfirm={handleConfirmDelete}
                    onCancel={() => setDeleteTarget(null)}
                />
            )}

            {toasts.map((t) => (
                <div key={t.id} className={`il-toast ${t.type}`}>
                    {t.type === "success" ? "✓" : "✗"} {t.message}
                </div>
            ))}
        </div>
    );
};

export default TrailerListComponent;

function EditTrailerModal({
    trailer,
    firms,
    onClose,
    onSaved,
}: {
    trailer: TrailerRow;
    firms: TransportFirm[];
    onClose: () => void;
    onSaved: (regNo: string) => void;
}) {
    const [regNo, setRegNo] = useState(trailer.regNo ?? "");
    const [firmIds, setFirmIds] = useState<number[]>(trailer.transportFirmIds);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    const toggleFirm = (id: number) => {
        setFirmIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
        setError("");
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();

        const normalized = normalizeRegNo(regNo);
        if (!normalized) {
            setError("Registration number is required.");
            return;
        }
        // Don't block saving an untouched legacy reg no that predates the format rule
        if (normalized !== trailer.regNo && !isValidRegNo(normalized)) {
            setError("Enter a valid registration number, e.g. TN01AB1234 or 22BH1234AA.");
            return;
        }
        if (REQUIRE_TRANSPORT_FIRM && firmIds.length === 0) {
            setError("Select at least one transport firm.");
            return;
        }

        setSaving(true);
        setError("");
        try {
            const res = await fetch(`${import.meta.env.VITE_APP_API_URL}${TRAILERS_API}/${trailer.id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ regNo: normalized, transportFirmIds: firmIds }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.message || "Failed to update trailer.");
            onSaved(normalized);
        } catch (err) {
            setError((err as Error).message || "Failed to update trailer.");
        } finally {
            setSaving(false);
        }
    };

    return (
        <ModalShell title={`Edit trailer #${trailer.id}`} onClose={onClose}>
            <form onSubmit={handleSave} noValidate>
                {error && <div style={modalStyles.error}>{error}</div>}

                <div style={modalStyles.field}>
                    <label style={modalStyles.label}>Registration Number</label>
                    <input
                        style={modalStyles.input}
                        value={regNo}
                        onChange={(e) => {
                            setRegNo(e.target.value.toUpperCase());
                            setError("");
                        }}
                        placeholder="TN01AB1234"
                        autoComplete="off"
                        autoFocus
                    />
                </div>

                <div style={modalStyles.field}>
                    <label style={modalStyles.label}>
                        Transport Firms{firmIds.length > 0 ? ` (${firmIds.length} selected)` : ""}
                    </label>
                    <TransportFirmCheckboxList firms={firms} selectedIds={firmIds} onToggle={toggleFirm} />
                </div>

                <div style={modalStyles.footer}>
                    <button type="button" style={modalStyles.btn} onClick={onClose} disabled={saving}>
                        Cancel
                    </button>
                    <button
                        type="submit"
                        style={{ ...modalStyles.btn, ...modalStyles.btnPrimary, ...(saving ? modalStyles.btnDisabled : {}) }}
                        disabled={saving}
                    >
                        {saving ? "Saving…" : "Save changes"}
                    </button>
                </div>
            </form>
        </ModalShell>
    );
}