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
// Move these into your interfaces folder if you prefer (e.g. interfaces/driver.ts)
interface ToastItem {
    id: number;
    message: string;
    type: "success" | "error";
}

interface DriverRow {
    id: number;
    name: string;
    phoneNumber: string;
    transportFirmIds: number[];
    createdAt?: string;
}

interface DriverListResponse {
    data: DriverRow[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
}

// Adjust to match your router / API mounts

const DRIVERS_API = "/api/drivers";
const TRANSPORT_FIRMS_API = "/api/transport-firms";

const LIMIT = 10;

// Set to false if a driver may be saved without any transport firm
const REQUIRE_TRANSPORT_FIRM = true;

// Same rule as the backend: optional +, then 7-20 digits, spaces, - ( ) or .
const PHONE_REGEX = /^\+?[0-9\s\-().]{7,20}$/;

const DriverListComponent: React.FC = () => {
    const navigate = useNavigate();

    const [drivers, setDrivers] = useState<DriverRow[]>([]);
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

    const [editDriver, setEditDriver] = useState<DriverRow | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<DriverRow | null>(null);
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

    // Fetch drivers
    useEffect(() => {
        let cancelled = false;

        const loadDrivers = async () => {
            setLoading(true);
            setError(null);
            try {
                const params = new URLSearchParams({ page: String(page), limit: String(LIMIT) });
                if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
                if (transportFirmId) params.set("transportFirmId", transportFirmId);

                const res = await authFetch(`${import.meta.env.VITE_APP_API_URL}${DRIVERS_API}?${params.toString()}`);
                const data = await res.json();
                if (!res.ok) throw new Error(data.message || "Failed to load drivers.");

                if (!cancelled) {
                    const result = data as DriverListResponse;
                    setDrivers(result.data);
                    setTotal(result.total);
                    setTotalPages(result.totalPages);
                }
            } catch (err) {
                if (!cancelled) setError((err as Error).message || "Failed to load drivers.");
            } finally {
                if (!cancelled) setLoading(false);
            }
        };

        loadDrivers();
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

    const openDelete = (driver: DriverRow) => {
        setDeleteError("");
        setDeleteTarget(driver);
    };

    const handleConfirmDelete = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        setDeleteError("");
        try {
            const res = await fetch(`${import.meta.env.VITE_APP_API_URL}${DRIVERS_API}/${deleteTarget.id}`, {
                method: "DELETE",
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.message || "Failed to delete driver.");

            addToast(`Driver ${deleteTarget.name} deleted`);
            setDeleteTarget(null);
            // If that was the last row on this page, step back a page
            if (drivers.length === 1 && page > 1) setPage((p) => p - 1);
            else setReloadKey((k) => k + 1);
        } catch (err) {
            setDeleteError((err as Error).message || "Failed to delete driver.");
        } finally {
            setDeleting(false);
        }
    };

    const handleEdited = (name: string) => {
        setEditDriver(null);
        addToast(`Driver ${name} updated`);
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
        { label: "Create Driver", path: ROUTES.createDriver },
        { label: "Create Trailer", path: ROUTES.createTrailer },
        { label: "Create User", path: ROUTES.createUser },
    ];

    return (
        <div className="il-root">

            {/* Header */}
            <div className="il-header">
                <div>
                    <div className="il-eyebrow">Logic Bill</div>
                    <h1 className="il-title">Driver<span>s</span></h1>
                </div>
                <div className="il-search-wrap">
                    <span className="il-search-icon"><IconSearch /></span>
                    <input
                        className="il-search"
                        type="text"
                        placeholder="Search by name or phone…"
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
                                <th>Name</th>
                                <th>Phone</th>
                                <th>Transport Firms</th>
                                <th>Created</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr><td colSpan={6}><div className="il-state"><div className="il-spinner" />Loading drivers…</div></td></tr>
                            ) : drivers.length === 0 ? (
                                <tr><td colSpan={6}><div className="il-state">
                                    <div className="il-state-icon">◻</div>
                                    {activeFilterCount > 0 || debouncedSearch ? "No drivers match the current filters" : "No drivers found"}
                                </div></td></tr>
                            ) : (
                                drivers.map((driver) => (
                                    <tr key={driver.id}>
                                        <td className="id-cell">{driver.id}</td>
                                        <td>{driver.name ? <span className="il-id-badge driver">{driver.name}</span> : "—"}</td>
                                        <td>{driver.phoneNumber ?? "—"}</td>
                                        <td>
                                            {driver.transportFirmIds.length > 0 ? (
                                                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                                                    {driver.transportFirmIds.map((id) => (
                                                        <span key={id} className="il-id-badge client">{firmLabel(id)}</span>
                                                    ))}
                                                </div>
                                            ) : "—"}
                                        </td>
                                        <td>{driver.createdAt ? new Date(driver.createdAt).toLocaleDateString() : "—"}</td>
                                        <td>
                                            <div className="il-actions">
                                                <button className="il-btn-icon" title="Edit" onClick={() => setEditDriver(driver)}><IconEdit /></button>
                                                <button className="il-btn-icon" title="Delete" onClick={() => openDelete(driver)}><IconTrash /></button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {!loading && drivers.length > 0 && (
                    <div className="il-pagination">
                        <span>Showing {(page - 1) * LIMIT + 1}–{Math.min(page * LIMIT, total)} of {total} drivers</span>
                        <div className="il-page-btns">
                            <button className="il-page-btn" onClick={() => setPage((p) => p - 1)} disabled={page === 1}><IconChevLeft /></button>
                            {renderPageButtons()}
                            <button className="il-page-btn" onClick={() => setPage((p) => p + 1)} disabled={page === totalPages}><IconChevRight /></button>
                        </div>
                    </div>
                )}
            </div>

            {editDriver && (
                <EditDriverModal
                    driver={editDriver}
                    firms={firms}
                    onClose={() => setEditDriver(null)}
                    onSaved={handleEdited}
                />
            )}

            {deleteTarget && (
                <ConfirmDeleteModal
                    title="Delete driver"
                    message={`Delete driver ${deleteTarget.name}? This can't be undone.`}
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

export default DriverListComponent;

function EditDriverModal({
    driver,
    firms,
    onClose,
    onSaved,
}: {
    driver: DriverRow;
    firms: TransportFirm[];
    onClose: () => void;
    onSaved: (name: string) => void;
}) {
    const [name, setName] = useState(driver.name ?? "");
    const [phoneNumber, setPhoneNumber] = useState(driver.phoneNumber ?? "");
    const [firmIds, setFirmIds] = useState<number[]>(driver.transportFirmIds);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    const toggleFirm = (id: number) => {
        setFirmIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
        setError("");
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();

        const trimmedName = name.trim();
        const trimmedPhone = phoneNumber.trim();

        if (!trimmedName) {
            setError("Driver name is required.");
            return;
        }
        if (!trimmedPhone) {
            setError("Phone number is required.");
            return;
        }
        if (!PHONE_REGEX.test(trimmedPhone)) {
            setError("Enter a valid phone number, e.g. 9876543210 or +91 98765 43210.");
            return;
        }
        if (REQUIRE_TRANSPORT_FIRM && firmIds.length === 0) {
            setError("Select at least one transport firm.");
            return;
        }

        setSaving(true);
        setError("");
        try {
            const res = await fetch(`${import.meta.env.VITE_APP_API_URL}${DRIVERS_API}/${driver.id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: trimmedName, phoneNumber: trimmedPhone, transportFirmIds: firmIds }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.message || "Failed to update driver.");
            onSaved(trimmedName);
        } catch (err) {
            setError((err as Error).message || "Failed to update driver.");
        } finally {
            setSaving(false);
        }
    };

    return (
        <ModalShell title={`Edit driver #${driver.id}`} onClose={onClose}>
            <form onSubmit={handleSave} noValidate>
                {error && <div style={modalStyles.error}>{error}</div>}

                <div style={modalStyles.field}>
                    <label style={modalStyles.label}>Full Name</label>
                    <input
                        style={modalStyles.input}
                        value={name}
                        onChange={(e) => {
                            setName(e.target.value);
                            setError("");
                        }}
                        placeholder="John Doe"
                        autoComplete="off"
                        autoFocus
                    />
                </div>

                <div style={modalStyles.field}>
                    <label style={modalStyles.label}>Phone Number</label>
                    <input
                        style={modalStyles.input}
                        type="tel"
                        value={phoneNumber}
                        onChange={(e) => {
                            setPhoneNumber(e.target.value);
                            setError("");
                        }}
                        placeholder="9876543210"
                        autoComplete="off"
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