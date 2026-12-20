import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import styles from "../../signin/styles";
import { authFetch } from "../../../utils/api";
import { Field } from "../../../components/field";
import TransportFirmPicker from "../../../components/transportFirmPicker";
import type { TransportFirm } from "./interface";
import { useNavigate } from "react-router-dom";

// Move these into your interfaces folder if you prefer (e.g. interfaces/driver.ts)
interface DriverFormData {
    name: string;
    phoneNumber: string;
    transportFirmIds: number[];
}

interface Driver {
    id: number;
    name: string;
    phoneNumber: string;
    transportFirmIds?: number[];
    createdAt?: string;
    updatedAt?: string;
}



interface ApiError {
    message: string;
}

const EMPTY_FORM: DriverFormData = { name: "", phoneNumber: "", transportFirmIds: [] };

// Set to false if a driver may be saved without any transport firm
const REQUIRE_TRANSPORT_FIRM = true;

// Adjust to match where your routers are mounted
const DRIVERS_PATH = "/api/drivers";
const TRANSPORT_FIRMS_PATH = "/api/transport-firms";

// Same rule as the backend: optional +, then 7-20 digits, spaces, - ( ) or .
const PHONE_REGEX = /^\+?[0-9\s\-().]{7,20}$/;

export default function CreateDriver() {
    const navigate=useNavigate();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string>("");
    const [success, setSuccess] = useState<string>("");
    const [form, setForm] = useState<DriverFormData>(EMPTY_FORM);
    const [search, setSearch] = useState("");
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
                const res = await authFetch(`${import.meta.env.VITE_APP_API_URL}${TRANSPORT_FIRMS_PATH}`)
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
        setForm((prev) => ({ ...prev, [name]: value }));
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

    const handleCreateDriver = async (e?: React.FormEvent) => {
        e?.preventDefault();

        const name = form.name.trim();
        const phoneNumber = form.phoneNumber.trim();

        if (!name) {
            setError("Driver name is required.");
            return;
        }
        if (!phoneNumber) {
            setError("Phone number is required.");
            return;
        }
        if (!PHONE_REGEX.test(phoneNumber)) {
            setError("Enter a valid phone number, e.g. 9876543210 or +91 98765 43210.");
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
            const res = await fetch(`${import.meta.env.VITE_APP_API_URL}${DRIVERS_PATH}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({ name, phoneNumber, transportFirmIds: form.transportFirmIds }),
            });
            const data: Driver | ApiError = await res.json();
            if (!res.ok) throw new Error((data as ApiError).message || "Failed to create driver.");

            const created = data as Driver;
            const msg = `Driver ${created.name} created successfully.`;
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
                        Add driver
                    </button>
                </div>

                {/* Heading */}
                <div style={styles.heading}>
                    <h1 style={styles.title}>Create driver</h1>
                    <p style={styles.subtitle}>Enter the driver details to add them to your team</p>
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

                <form onSubmit={handleCreateDriver} noValidate>
                    {/* Form Fields */}
                    <div style={styles.fields}>
                        <Field
                            label="Full Name"
                            name="name"
                            type="text"
                            value={form.name}
                            onChange={handleChange}
                            placeholder="John Doe"
                            styles={styles}
                        />
                        <Field
                            label="Phone Number"
                            name="phoneNumber"
                            type="tel"
                            value={form.phoneNumber}
                            onChange={handleChange}
                            placeholder="9876543210"
                            styles={styles}
                        />
                        <TransportFirmPicker
                            firms={firms}
                            selectedIds={form.transportFirmIds}
                            loading={firmsLoading}
                            error={firmsError}
                            onToggle={toggleFirm}
                            onRetry={() => setReloadKey((key) => key + 1)}
                            styles={styles}
                            search={search}
                            setSearch={setSearch}
                        />
                    </div>

                    {/* Submit */}
                    <button
                        type="submit"
                        style={{ ...styles.submitBtn, ...(loading ? styles.submitBtnDisabled : {}) }}
                        disabled={loading}
                    >
                        {loading ? <span style={styles.spinner} /> : "Create Driver"}
                    </button>
                    <button
            type="submit"
            style={{ ...styles.cancelBtn, ...styles.mt10 }}
            disabled={loading}
            onClick={()=>navigate(-1)}
          >
            {loading ? <span style={styles.spinner} /> : "Cancel"}
          </button>
                </form>
            </div>
        </div>
    );
}






