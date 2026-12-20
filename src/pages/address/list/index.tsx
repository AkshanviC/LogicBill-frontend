import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { authFetch, API_URL } from "../../../utils/api";
import { ROUTES } from "../../../utils/routes";
import { ConfirmDeleteModal, IconTrash, ModalShell, modalStyles } from "../../../components/listModals";

interface AddressRow {
  id: number;
  from: string;
  to: string;
  fromFullAddress?: string;
  toFullAddress?: string;
  gstin?: string;
  State?: string;
  code?: string;
  clientId?: number | null;
}

const PAGE_SIZE = 10;

interface ClientOpt { id: number; name?: string }

const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

/* ---------- Edit modal ---------- */
const EditAddressModal = ({ address, onClose, onSaved }: {
  address: AddressRow; onClose: () => void; onSaved: (updated: AddressRow) => void;
}) => {
  const [form, setForm] = useState({
    from: address.from ?? "",
    to: address.to ?? "",
    fromFullAddress: address.fromFullAddress ?? "",
    toFullAddress: address.toFullAddress ?? "",
    gstin: address.gstin ?? "",
    State: address.State ?? "",
    code: address.code ?? "",
    clientId: address.clientId ? String(address.clientId) : "",
  });
  const [clients, setClients] = useState<ClientOpt[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await authFetch(`${API_URL}/api/clients?limit=100`);
        const json = await res.json();
        setClients(json.data ?? []);
      } catch { /* client is optional */ }
    })();
  }, []);

  const set = (k: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      const v = k === "gstin" ? e.target.value.toUpperCase() : e.target.value;
      setForm((f) => ({ ...f, [k]: v }));
      setErrors((er) => ({ ...er, [k]: "" }));
    };

  const save = async () => {
    const e: Record<string, string> = {};
    if (!form.from.trim()) e.from = "From is required";
    if (!form.to.trim()) e.to = "To is required";
    if (!form.fromFullAddress.trim()) e.fromFullAddress = "From full address is required";
    if (!form.toFullAddress.trim()) e.toFullAddress = "To full address is required";
    if (form.gstin && !GSTIN_RE.test(form.gstin)) e.gstin = "Enter a valid 15-character GSTIN";
    if (form.code.length > 10) e.code = "Max 10 characters";
    setErrors(e);
    if (Object.keys(e).length) return;

    setSaving(true);
    try {
      const res = await authFetch(`${API_URL}/api/addresses/${address.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          from: form.from.trim(),
          to: form.to.trim(),
          clientId: form.clientId ? Number(form.clientId) : null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const detail = Array.isArray(data.errors) ? `: ${data.errors.join(", ")}` : "";
        throw new Error((data.message || "Failed to update address") + detail);
      }
      toast.success("Address updated");
      onSaved(data);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const err = (k: string) =>
    errors[k] ? <span style={{ color: "#c0392b", fontSize: 12 }}>{errors[k]}</span> : null;

  return (
    <ModalShell title="Edit address" onClose={onClose}>
      <div style={modalStyles.body}>
        <label>Client (optional)</label>
        <select style={modalStyles.input} value={form.clientId} onChange={set("clientId")}>
          <option value="">— None —</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>{c.name ?? `Client #${c.id}`}</option>
          ))}
        </select>

        <label>From</label>
        <input style={modalStyles.input} value={form.from} onChange={set("from")} maxLength={255} />
        {err("from")}

        <label>From full address</label>
        <textarea style={{ ...modalStyles.input, minHeight: 70 }}
          value={form.fromFullAddress} onChange={set("fromFullAddress")} />
        {err("fromFullAddress")}

        <label>To</label>
        <input style={modalStyles.input} value={form.to} onChange={set("to")} maxLength={255} />
        {err("to")}

        <label>To full address</label>
        <textarea style={{ ...modalStyles.input, minHeight: 70 }}
          value={form.toFullAddress} onChange={set("toFullAddress")} />
        {err("toFullAddress")}

        <label>GSTIN</label>
        <input style={modalStyles.input} value={form.gstin} onChange={set("gstin")} maxLength={15} />
        {err("gstin")}

        <label>State</label>
        <input style={modalStyles.input} value={form.State} onChange={set("State")} maxLength={100} />

        <label>State code</label>
        <input style={modalStyles.input} value={form.code} onChange={set("code")} maxLength={10} />
        {err("code")}
      </div>
      <div style={modalStyles.footer}>
        <button className="il-btn" onClick={onClose} disabled={saving}>Cancel</button>
        <button className="il-btn il-btn-primary" onClick={save} disabled={saving}>
          {saving ? "Saving…" : "Save changes"}
        </button>
      </div>
    </ModalShell>
  );
};

const AddressList = () => {
  const navigate = useNavigate();
  const [editing, setEditing] = useState<AddressRow | null>(null);
  const [rows, setRows] = useState<AddressRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [page, setPage] = useState(1);
  const [toDelete, setToDelete] = useState<AddressRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await authFetch(`${API_URL}/api/addresses/all`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || "Failed to load addresses");
      setRows(Array.isArray(data) ? data : []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const t = setTimeout(() => { setDebounced(search.trim().toLowerCase()); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const filtered = useMemo(() => {
    if (!debounced) return rows;
    return rows.filter((r) =>
      [r.from, r.to, r.fromFullAddress, r.toFullAddress, r.gstin, r.State, r.code]
        .some((v) => (v ?? "").toLowerCase().includes(debounced)),
    );
  }, [rows, debounced]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, totalPages);
  const pageRows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      const res = await authFetch(`${API_URL}/api/addresses/${toDelete.id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Failed to delete address");
      setRows((r) => r.filter((x) => x.id !== toDelete.id));
      toast.success("Address deleted");
      setToDelete(null);
      // step back if we just removed the last row on this page
      if (pageRows.length === 1 && current > 1) setPage(current - 1);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="il-root">
      <div className="il-header">
        <h1 className="il-title">Addresses</h1>
        <div>
          <button className="il-btn il-btn-primary" onClick={() => navigate(ROUTES.invoiceList)}>
            Invoices
          </button>
        </div>
        <button className="il-btn il-btn-primary" onClick={() => navigate(ROUTES.createAddress)}>
          + Create Address
        </button>
      </div>
      <div className="il-search">
        <input
          className="il-search-input"
          placeholder="Search by place, address, GSTIN, state or code"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {error && <div className="il-error">{error}</div>}

      <div className="il-table-wrap">
        <table className="il-table">
          <thead>
            <tr>
              <th>#</th>
              <th>From</th>
              <th>To</th>
              <th>GSTIN</th>
              <th>State</th>
              <th>Code</th>
              <th style={{ width: 60 }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="il-empty">Loading…</td></tr>
            ) : pageRows.length === 0 ? (
              <tr><td colSpan={7} className="il-empty">No addresses found</td></tr>
            ) : (
              pageRows.map((r, i) => (
                <tr key={r.id}>
                  <td>{(current - 1) * PAGE_SIZE + i + 1}</td>
                  <td>
                    <strong>{r.from}</strong>
                    <div style={{ fontSize: 12, opacity: 0.7, whiteSpace: "pre-line" }}>{r.fromFullAddress}</div>
                  </td>
                  <td>
                    <strong>{r.to}</strong>
                    <div style={{ fontSize: 12, opacity: 0.7, whiteSpace: "pre-line" }}>{r.toFullAddress}</div>
                  </td>
                  <td>{r.gstin || "—"}</td>
                  <td>{r.State || "—"}</td>
                  <td>{r.code || "—"}</td>
                  <td>
                    <button className="il-icon-btn" title="Edit" onClick={() => setEditing(r)}>✎</button>
                    <button className="il-icon-btn" title="Delete" onClick={() => setToDelete(r)}>
                      <IconTrash />
                    </button>
                  </td>
                  {/* <td>
                    <button className="il-icon-btn" title="Delete" onClick={() => setToDelete(r)}>
                      <IconTrash />
                    </button>
                  </td> */}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="il-pagination">
        <button disabled={current <= 1} onClick={() => setPage(current - 1)}>‹ Prev</button>
        <span>Page {current} of {totalPages} · {filtered.length} total</span>
        <button disabled={current >= totalPages} onClick={() => setPage(current + 1)}>Next ›</button>
      </div>
      {editing && (
        <EditAddressModal
          address={editing}
          onClose={() => setEditing(null)}
          onSaved={(updated) => {
            setRows((rs) => rs.map((x) => (x.id === editing.id ? { ...x, ...updated } : x)));
            setEditing(null);
          }}
        />
      )}
      {toDelete && (
        <ConfirmDeleteModal
          title="Delete address"
          message={`Delete the address ${toDelete.from} → ${toDelete.to}? This cannot be undone.`}
          loading={deleting}
          onCancel={() => setToDelete(null)}
          onConfirm={confirmDelete}
          error={error}
        />
      )}
    </div>
  );
};

export default AddressList;