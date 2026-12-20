import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { authFetch, API_URL } from "../../../utils/api";
import { ROUTES } from "../../../utils/routes";
import styles from "../../signin/styles";

const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

interface ClientOpt { id: number; name?: string; clientName?: string }

const empty = {
  from: "", to: "", fromFullAddress: "", toFullAddress: "",
  gstin: "", State: "", code: "", clientId: "",
};

const Field = ({ label, name, children, error }: {
  label: string; name: string; children: React.ReactNode; error?: string;
}) => (
  <div style={styles.fieldGroup}>
    <label htmlFor={name} style={styles.label}>{label}</label>
    {children}
    {error && <span style={{ color: "#c0392b", fontSize: "12px" }}>{error}</span>}
  </div>
);

const CreateAddress = () => {
  const navigate = useNavigate();
  const [form, setForm] = useState(empty);
  const [clients, setClients] = useState<ClientOpt[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await authFetch(`${API_URL}/api/clients?limit=100`);
        const json = await res.json();
        setClients(json.data ?? []);
      } catch {
        /* client is optional, ignore */
      }
    })();
  }, []);

  const set = (k: keyof typeof empty) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      const v = k === "gstin" ? e.target.value.toUpperCase() : e.target.value;
      setForm((f) => ({ ...f, [k]: v }));
      setErrors((er) => ({ ...er, [k]: "" }));
    };

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.from.trim()) e.from = "From is required";
    if (!form.to.trim()) e.to = "To is required";
    if (!form.fromFullAddress.trim()) e.fromFullAddress = "From full address is required";
    if (!form.toFullAddress.trim()) e.toFullAddress = "To full address is required";
    if (form.gstin && !GSTIN_RE.test(form.gstin)) e.gstin = "Enter a valid 15-character GSTIN";
    if (form.code.length > 10) e.code = "Max 10 characters";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setServerError("");
    if (!validate()) return;
    setLoading(true);
    try {
      const body = {
        ...form,
        from: form.from.trim(),
        to: form.to.trim(),
        clientId: form.clientId ? Number(form.clientId) : null,
      };
      const res = await authFetch(`${API_URL}/api/addresses/create`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || data.message || "Failed to create address");
      toast.success("Address created");
      setForm(empty);
      navigate(ROUTES.addressList);
    } catch (err: any) {
      setServerError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.card}>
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
        <div style={styles.heading}>
          <h1 style={styles.title}>Create address</h1>
          <p style={styles.subtitle}>Enter the address details to add it to your records</p>
        </div>

        {serverError && (
          <div style={styles.alertError}>
            <span style={styles.alertIcon}>!</span>
            {serverError}
          </div>
        )}

        <form onSubmit={submit} noValidate>
          <div style={styles.fields}>
            <Field label="Client (optional)" name="clientId">
              <select id="clientId" style={{ ...styles.input, width: "100%", boxSizing: "border-box" }} value={form.clientId} onChange={set("clientId")}>
                <option value="">— None —</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>{c.name ?? c.clientName ?? `Client #${c.id}`}</option>
                ))}
              </select>
            </Field>

            <Field label="From (short name / city)" name="from" error={errors.from}>
              <input id="from" style={{ ...styles.input, width: "100%", boxSizing: "border-box" }} value={form.from} onChange={set("from")} maxLength={255} />
            </Field>

            <Field label="From full address" name="fromFullAddress" error={errors.fromFullAddress}>
              <textarea id="fromFullAddress" style={{ ...styles.input, width: "100%", minHeight: 80, boxSizing: "border-box", resize: "vertical" }}
                value={form.fromFullAddress} onChange={set("fromFullAddress")} />
            </Field>

            <Field label="To (short name / city)" name="to" error={errors.to}>
              <input id="to" style={{ ...styles.input, width: "100%", boxSizing: "border-box" }} value={form.to} onChange={set("to")} maxLength={255} />
            </Field>

            <Field label="To full address" name="toFullAddress" error={errors.toFullAddress}>
              <textarea id="toFullAddress" style={{ ...styles.input, width: "100%", minHeight: 80, boxSizing: "border-box", resize: "vertical" }}
                value={form.toFullAddress} onChange={set("toFullAddress")} />
            </Field>

            <Field label="GSTIN" name="gstin" error={errors.gstin}>
              <input id="gstin" style={{ ...styles.input, width: "100%", boxSizing: "border-box" }} value={form.gstin} onChange={set("gstin")} maxLength={15} />
            </Field>

            <Field label="State" name="State">
              <input id="State" style={{ ...styles.input, width: "100%", boxSizing: "border-box" }} value={form.State} onChange={set("State")} maxLength={100} />
            </Field>

            <Field label="State code" name="code" error={errors.code}>
              <input id="code" style={{ ...styles.input, width: "100%", boxSizing: "border-box" }} value={form.code} onChange={set("code")} maxLength={10} />
            </Field>
          </div>

          <button
            type="submit"
            style={{ ...styles.submitBtn, ...(loading ? styles.submitBtnDisabled : {}) }}
            disabled={loading}
          >
            {loading ? <span style={styles.spinner} /> : "Create Address"}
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
};

export default CreateAddress;