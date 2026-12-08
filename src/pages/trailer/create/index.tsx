import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import styles from "../../signin/styles";
import { authFetch } from "../../../utils/api";

// Move these into your interfaces folder if you prefer (e.g. interfaces/trailer.ts)
interface TrailerFormData {
    regNo: string;
    transportFirmIds: number[];
}

interface Trailer {
    id: number;
    regNo: string;
    transportFirmIds?: number[];
    createdAt?: string;
    updatedAt?: string;
}

interface TransportFirm {
    id: number;
    name: string | null;
}

interface ApiError {
    message: string;
}

const EMPTY_FORM: TrailerFormData = { regNo: "", transportFirmIds: [] };

// Set to false if a trailer may be saved without any transport firm
const REQUIRE_TRANSPORT_FIRM = true;

// Adjust to match where your routers are mounted
const TRAILERS_PATH = "/api/trailers";
const TRANSPORT_FIRMS_PATH = "/api/transport-firms";

// Indian registration formats, checked after removing spaces/hyphens and uppercasing:
//  - Standard: TN01AB1234 (state, 2-digit RTO, 1-3 series letters, 4 digits)
//  - Bharat series: 22BH1234AA
const STANDARD_REG_NO = /^[A-Z]{2}\d{2}[A-Z]{1,3}\d{4}$/;
const BH_SERIES_REG_NO = /^\d{2}BH\d{4}[A-Z]{1,2}$/;

const normalizeRegNo = (value: string) => value.replace(/[\s-]/g, "").toUpperCase();

const isValidRegNo = (value: string) =>
    STANDARD_REG_NO.test(value) || BH_SERIES_REG_NO.test(value);

export default function CreateTrailer() {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string>("");
    const [success, setSuccess] = useState<string>("");
    const [form, setForm] = useState<TrailerFormData>(EMPTY_FORM);

    const [firms, setFirms] = useState<TransportFirm[]>([]);
    const [firmsLoading, setFirmsLoading] = useState(true);
    const [firmsError, setFirmsError] = useState<string>("");
    const [reloadKey, setReloadKey] = useState(0);

    // Load transport firms for the picker
    useEffect(() => {
        let cancelled = false;

        const loadFirms = async () => {
            setFirmsLoading(true);
            setFirmsError("");
            try {
                const res = await authFetch(`${import.meta.env.VITE_APP_API_URL}${TRANSPORT_FIRMS_PATH}`);
                const data = await res.json();
                if (!res.ok) throw new Error((data as ApiError).message || "Failed to load transport firms.");
                if (!cancelled) setFirms(data as TransportFirm[]);
            } catch (err) {
                if (!cancelled) setFirmsError((err as ApiError).message || "Failed to load transport firms.");
            } finally {
                if (!cancelled) setFirmsLoading(false);
            }
        };

        loadFirms();
        return () => {
            cancelled = true;
        };
    }, [reloadKey]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setForm((prev) => ({ ...prev, [name]: name === "regNo" ? value.toUpperCase() : value }));
        setError("");
        setSuccess("");
    };

    const toggleFirm = (id: number) => {
        setForm((prev) => ({
            ...prev,
            transportFirmIds: prev.transportFirmIds.includes(id)
                ? prev.transportFirmIds.filter((firmId) => firmId !== id)
                : [...prev.transportFirmIds, id],
        }));
        setError("");
        setSuccess("");
    };

    const handleCreateTrailer = async (e?: React.FormEvent) => {
        e?.preventDefault();

        const regNo = normalizeRegNo(form.regNo);
        if (!regNo) {
            setError("Registration number is required.");
            return;
        }
        if (!isValidRegNo(regNo)) {
            setError("Enter a valid registration number, e.g. TN01AB1234 or 22BH1234AA.");
            return;
        }
        if (REQUIRE_TRANSPORT_FIRM && form.transportFirmIds.length === 0) {
            setError("Select at least one transport firm.");
            return;
        }

        setLoading(true);
        setError("");
        setSuccess("");
        try {
            const res = await fetch(`${import.meta.env.VITE_APP_API_URL}${TRAILERS_PATH}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({ regNo, transportFirmIds: form.transportFirmIds }),
            });
            const data: Trailer | ApiError = await res.json();
            if (!res.ok) throw new Error((data as ApiError).message || "Failed to create trailer.");

            const created = data as Trailer;
            const msg = `Trailer ${created.regNo} created successfully.`;
            setSuccess(msg);
            toast.success(msg);
            setForm(EMPTY_FORM);
        } catch (err) {
            const message = (err as ApiError).message;
            setError(message);
            toast.error(message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div style={styles.page}>
            <div style={styles.card}>
                {/* Logo/Brand */}
                <div style={styles.brand}>
                    <div style={styles.logoMark}>
                        <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
                            <rect width="28" height="28" rx="8" fill="#1a1a2e" />
                            <path d="M8 20L14 8L20 20" stroke="#e8c547" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                            <path d="M10 16H18" stroke="#e8c547" strokeWidth="2" strokeLinecap="round" />
                        </svg>
                    </div>
                    <span style={styles.brandName}>Logic Bill</span>
                </div>

                {/* Tab */}
                <div style={styles.tabs}>
                    <button type="button" style={{ ...styles.tab, ...styles.tabActive }}>
                        Add trailer
                    </button>
                </div>

                {/* Heading */}
                <div style={styles.heading}>
                    <h1 style={styles.title}>Create trailer</h1>
                    <p style={styles.subtitle}>Enter the trailer details to add it to your fleet</p>
                </div>

                {/* Alerts */}
                {error && (
                    <div style={styles.alertError}>
                        <span style={styles.alertIcon}>!</span>
                        {error}
                    </div>
                )}
                {success && (
                    <div style={styles.alertSuccess}>
                        <span style={styles.alertIcon}>✓</span>
                        {success}
                    </div>
                )}

                <form onSubmit={handleCreateTrailer} noValidate>
                    {/* Form Fields */}
                    <div style={styles.fields}>
                        <Field
                            label="Registration Number"
                            name="regNo"
                            type="text"
                            value={form.regNo}
                            onChange={handleChange}
                            placeholder="TN01AB1234"
                        />
                        <TransportFirmPicker
                            firms={firms}
                            selectedIds={form.transportFirmIds}
                            loading={firmsLoading}
                            error={firmsError}
                            onToggle={toggleFirm}
                            onRetry={() => setReloadKey((key) => key + 1)}
                        />
                    </div>

                    {/* Submit */}
                    <button
                        type="submit"
                        style={{ ...styles.submitBtn, ...(loading ? styles.submitBtnDisabled : {}) }}
                        disabled={loading}
                    >
                        {loading ? <span style={styles.spinner} /> : "Create Trailer"}
                    </button>
                </form>
            </div>
        </div>
    );
}

function Field({
    label, name, type, value, onChange, placeholder,
}: {
    label: string;
    name: string;
    type: string;
    value: string;
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    placeholder: string;
}) {
    return (
        <div style={styles.fieldGroup}>
            <label style={styles.label}>{label}</label>
            <input
                style={styles.input}
                name={name}
                type={type}
                value={value}
                onChange={onChange}
                placeholder={placeholder}
                autoComplete="off"
            />
        </div>
    );
}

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
        color: "black"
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

function TransportFirmPicker({
    firms, selectedIds, loading, error, onToggle, onRetry,
}: {
    firms: TransportFirm[];
    selectedIds: number[];
    loading: boolean;
    error: string;
    onToggle: (id: number) => void;
    onRetry: () => void;
}) {
    const [search, setSearch] = useState("");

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
