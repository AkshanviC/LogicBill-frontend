import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { authFetch, API_URL } from "../../../utils/api";
import { ROUTES } from "../../../utils/routes";
import style from "../../signin/styles";

const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const empty = { name: "", displayName: "", gstNo: "", address: "" };

const Field = ({ label, name, error, children }: {
  label: string; name: string; error?: string; children: React.ReactNode;
}) => (
  <div style={style.fieldWrap}>
    <label htmlFor={name} style={style.label}>{label}</label>
    {children}
    {error && <span style={style.fieldError}>{error}</span>}
  </div>
);

const CreateClient = () => {
  const navigate = useNavigate();
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");
  const [loading, setLoading] = useState(false);

  const set = (k: keyof typeof empty) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const v = k === "gstNo" ? e.target.value.toUpperCase() : e.target.value;
      setForm((f) => ({ ...f, [k]: v }));
      setErrors((er) => ({ ...er, [k]: "" }));
    };

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.name.trim()) e.name = "Client name is required";
    if (form.gstNo && !GSTIN_RE.test(form.gstNo)) e.gstNo = "Enter a valid 15-character GSTIN";
    setErrors(e);
    return !Object.keys(e).length;
  };

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setServerError("");
    if (!validate()) return;
    setLoading(true);
    try {
      const res = await authFetch(`${API_URL}/api/clients`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Failed to create client");
      toast.success("Client created");
      navigate(ROUTES.clientList);
    } catch (err: any) {
      setServerError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={style.page}>
      <form style={style.card} onSubmit={submit} noValidate>
        <h2 style={style.title}>Create Client</h2>
        {serverError && <div style={style.alertError}>{serverError}</div>}

        <Field label="Client name" name="name" error={errors.name}>
          <input id="name" style={style.input} value={form.name} onChange={set("name")} />
        </Field>
        <Field label="Display name" name="displayName">
          <input id="displayName" style={style.input} value={form.displayName} onChange={set("displayName")} />
        </Field>
        <Field label="GSTIN" name="gstNo" error={errors.gstNo}>
          <input id="gstNo" style={style.input} value={form.gstNo} onChange={set("gstNo")} maxLength={15} />
        </Field>
        <Field label="Address" name="address">
          <textarea id="address" style={{ ...style.input, minHeight: 80 }} value={form.address} onChange={set("address")} />
        </Field>

        <button type="submit" style={style.submitButton} disabled={loading}>
          {loading ? "Saving…" : "Create Client"}
        </button>
      </form>
    </div>
  );
};

export default CreateClient;