import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { authFetch, API_URL } from "../../../utils/api";
import { ROUTES } from "../../../utils/routes";
import { ModalShell, ConfirmDeleteModal, IconTrash, modalStyles } from "../../../components/listModals.tsx";

interface ClientRow {
  id: number;
  name: string;
  displayName?: string | null;
  gstNo?: string | null;
  address?: string | null;
}

const PAGE_SIZE = 10;
const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

/* ---------- Edit modal ---------- */
const EditClientModal = ({ client, onClose, onSaved }: {
  client: ClientRow; onClose: () => void; onSaved: () => void;
}) => {
  const [form, setForm] = useState({
    name: client.name ?? "",
    displayName: client.displayName ?? "",
    gstNo: client.gstNo ?? "",
    address: client.address ?? "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const set = (k: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const v = k === "gstNo" ? e.target.value.toUpperCase() : e.target.value;
      setForm((f) => ({ ...f, [k]: v }));
      setErrors((er) => ({ ...er, [k]: "" }));
    };

  const save = async () => {
    const e: Record<string, string> = {};
    if (!form.name.trim()) e.name = "Client name is required";
    if (form.gstNo && !GSTIN_RE.test(form.gstNo)) e.gstNo = "Enter a valid 15-character GSTIN";
    setErrors(e);
    if (Object.keys(e).length) return;

    setSaving(true);
    try {
      const res = await authFetch(`${API_URL}/api/clients/${client.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Failed to update client");
      toast.success("Client updated");
      onSaved();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell title="Edit client" onClose={onClose}>
      <div style={modalStyles.body}>
        <label>Client name</label>
        <input style={modalStyles.input} value={form.name} onChange={set("name")} />
        {errors.name && <span style={{ color: "#c0392b", fontSize: 12 }}>{errors.name}</span>}

        <label>Display name</label>
        <input style={modalStyles.input} value={form.displayName} onChange={set("displayName")} />

        <label>GSTIN</label>
        <input style={modalStyles.input} value={form.gstNo} onChange={set("gstNo")} maxLength={15} />
        {errors.gstNo && <span style={{ color: "#c0392b", fontSize: 12 }}>{errors.gstNo}</span>}

        <label>Address</label>
        <textarea style={{ ...modalStyles.input, minHeight: 80 }} value={form.address} onChange={set("address")} />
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

/* ---------- List ---------- */
const ClientList = () => {
  const navigate = useNavigate();
  const [rows, setRows] = useState<ClientRow[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<ClientRow | null>(null);
  const [toDelete, setToDelete] = useState<ClientRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => { setDebounced(search.trim()); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
      if (debounced) qs.set("search", debounced);
      const res = await authFetch(`${API_URL}/api/clients?${qs}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to load clients");
      setRows(json.data ?? []);
      setTotal(json.total ?? 0);
      setTotalPages(Math.max(1, json.totalPages ?? 1));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [page, debounced]);

  useEffect(() => { load(); }, [load]);

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      const res = await authFetch(`${API_URL}/api/clients/${toDelete.id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Failed to delete client");
      toast.success("Client deleted");
      setToDelete(null);
      // step back if we removed the last row on this page
      if (rows.length === 1 && page > 1) setPage(page - 1);
      else load();
    } catch (e: any) {
      toast.error(e.message);
      setToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="il-root">
      <div className="il-header">
        <h1 className="il-title">Clients</h1>
        <button className="il-btn il-btn-primary" onClick={() => navigate(ROUTES.createClient)}>
          + Create Client
        </button>
      </div>

      <div className="il-search">
        <input
          className="il-search-input"
          placeholder="Search by name, display name or GSTIN"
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
              <th>Name</th>
              <th>Display name</th>
              <th>GSTIN</th>
              <th>Address</th>
              <th style={{ width: 100 }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="il-empty">Loading…</td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={6} className="il-empty">No clients found</td></tr>
            ) : (
              rows.map((r, i) => (
                <tr key={r.id}>
                  <td>{(page - 1) * PAGE_SIZE + i + 1}</td>
                  <td><strong>{r.name}</strong></td>
                  <td>{r.displayName || "—"}</td>
                  <td>{r.gstNo || "—"}</td>
                  <td style={{ whiteSpace: "pre-line", maxWidth: 320 }}>{r.address || "—"}</td>
                  <td>
                    <button className="il-icon-btn" title="Edit" onClick={() => setEditing(r)}>✎</button>
                    <button className="il-icon-btn" title="Delete" onClick={() => setToDelete(r)}>
                      <IconTrash />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="il-pagination">
        <button disabled={page <= 1} onClick={() => setPage(page - 1)}>‹ Prev</button>
        <span>Page {page} of {totalPages} · {total} total</span>
        <button disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Next ›</button>
      </div>

      {editing && (
        <EditClientModal
          client={editing}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); load(); }}
        />
      )}

      {toDelete && (
        <ConfirmDeleteModal
          title="Delete client"
          message={`Delete "${toDelete.name}"? This cannot be undone.`}
          loading={deleting}
          onCancel={() => setToDelete(null)}
          onConfirm={confirmDelete}
          error={error}
        />
      )}
    </div>
  );
};

export default ClientList;