import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { authFetch, API_URL } from "../../../utils/api";
import { ROUTES } from "../../../utils/routes";
import { ConfirmDeleteModal, IconTrash } from "../../../components/listModals";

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

const AddressList = () => {
  const navigate = useNavigate();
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
        <button disabled={current <= 1} onClick={() => setPage(current - 1)}>‹ Prev</button>
        <span>Page {current} of {totalPages} · {filtered.length} total</span>
        <button disabled={current >= totalPages} onClick={() => setPage(current + 1)}>Next ›</button>
      </div>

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