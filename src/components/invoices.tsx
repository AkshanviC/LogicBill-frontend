import React, { useEffect, useState } from "react";
import { type InvoiceList, type Clients, type Drivers, type Trailers, type Address } from "../interfaces/interfaces.tsx";
import { IconX } from "../assets/Icons.tsx";
import { authFetch, API_URL } from "../utils/api";
import { isPrabhaClient } from "../utils/template.ts";

const DetailRow: React.FC<{ label: string; value?: string | number | null; accent?: boolean; full?: boolean }> = ({ label, value, accent, full }) => (
    <div className={`il-detail-item${full ? " full" : ""}`}>
        <div className="il-detail-label">{label}</div>
        <div className={`il-detail-value${accent ? " accent" : ""}${value === undefined || value === null || value === "" ? " empty" : ""}`}>
            {value !== undefined && value !== null && value !== "" ? String(value) : "—"}
        </div>
    </div>
);

export const ViewModal: React.FC<{ invoice: InvoiceList; onClose: () => void; onEdit: () => void }> = ({ invoice, onClose, onEdit }) => (
    <div className="il-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
        <div className="il-modal">
            <div className="il-modal-header">
                <div className="il-modal-title">Invoice Details <span className="il-modal-tag">#{invoice.id}</span></div>
                <button className="il-modal-close" onClick={onClose}><IconX /></button>
            </div>
            <div className="il-modal-body">
                <div className="il-detail-grid">
                    <DetailRow label="Bill No" value={invoice.billNo} accent />
                    <DetailRow label="PO No" value={invoice.pono} />
                    <DetailRow label="Vendor Code" value={invoice.vendorCode} />
                    <DetailRow label="SAC" value={invoice.sac} />
                    <DetailRow label="GST No" value={invoice.gstno} />
                    <DetailRow label="PAN" value={invoice.pan} />
                    <DetailRow label="Driver" value={invoice.driver?.name} />
                    <DetailRow label="Trailer" value={invoice.trailer?.regNo} />
                    <DetailRow label="Client" value={invoice.client?.name} />
                    <DetailRow label="Transport Firm" value={"Sreeji"} />
                    <DetailRow label="Diesel" value={invoice.diesel} />
                    <DetailRow label="Driver Beta" value={invoice.driverBeta} />
                    <DetailRow label="Advance" value={invoice.advance} />
                    <DetailRow label="Date" value={invoice.date ? new Date(invoice.date).toLocaleDateString() : undefined} />
                    <DetailRow label="Template ID" value={invoice.templateId} />
                    <DetailRow label="Created By" value={invoice.createdBy} />
                    {invoice.createdAt && <DetailRow label="Created At" value={new Date(invoice.createdAt).toLocaleString()} full />}
                </div>
            </div>
            <div className="il-modal-footer">
                <button className="il-btn il-btn-ghost" onClick={onClose}>Close</button>
                <button className="il-btn il-btn-primary" onClick={onEdit}>Edit Invoice</button>
            </div>
        </div>
    </div>
);

// ── Edit invoice ───────────────────────────────────────────────────────────
type RowDraft = { id: number; [key: string]: any }; // id < 0 means a row added in this modal
type FieldDef = [key: string, label: string, type?: "text" | "number", full?: boolean];

const STANDARD_ROW_FIELDS: FieldDef[] = [
  ["lrNo", "LR No"], ["docNo", "Doc No"], ["shipmentNo", "Shipment No"], ["invoiceNo", "Invoice No"],
  ["others", "Others", "text", true],
  ["weight", "Weight", "number"], ["trailers", "No. of Trailers", "number"],
  ["rate", "Rate", "number"], ["amount", "Amount (Rs.)", "number"],
  ["prorate", "Prorate", "number"], ["loadingCharge", "Loading Charge", "number"],
  ["cgst", "CGST", "number"], ["sgst", "SGST", "number"],
];
const PRABHA_ROW_FIELDS: FieldDef[] = [
  ["productDescription", "Product Description", "text", true],
  ["hsn", "HSN"], ["uom", "UOM"],
  ["noOfLoads", "No. of Loads", "number"], ["rate", "Rate (Rs.)", "number"],
  ["discount", "Discount", "number"],
  ["cgstRate", "CGST Rate (%)", "number"], ["sgstRate", "SGST Rate (%)", "number"],
];
const ROW_KEYS = [
  "fromAddress", "toAddress", "trailerNo", "lrNo", "invoiceNo", "docNo", "shipmentNo", "others",
  "weight", "trailers", "rate", "amount", "prorate", "loadingCharge", "cgst", "sgst", "fromToId",
  "hsn", "uom", "noOfLoads", "discount", "cgstRate", "sgstRate", "productDescription",
];
const NUMERIC_ROW = new Set([
  "weight", "trailers", "rate", "amount", "prorate", "loadingCharge", "cgst", "sgst",
  "fromToId", "noOfLoads", "discount", "cgstRate", "sgstRate",
]);

const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const EWAY_RE = /^\d{12}$/;
const nonNeg = (v: unknown) => v === "" || v == null || (!isNaN(Number(v)) && Number(v) >= 0);
const toNum = (v: string | number) => (v === "" ? null : Number(v));

const newRow = (): RowDraft => ({
  id: -Date.now(), lrNo: "", docNo: "", shipmentNo: "", invoiceNo: "", others: "",
  weight: "", trailers: "", rate: "", amount: "", prorate: "", loadingCharge: "", cgst: "", sgst: "",
});

const buildRowPayload = (r: RowDraft) => {
  const out: Record<string, unknown> = {};
  if (r.id > 0) out.id = r.id;
  for (const k of ROW_KEYS) {
    if (!(k in r)) continue;
    const v = r[k];
    out[k] = NUMERIC_ROW.has(k) ? (v === "" || v == null ? null : Number(v)) : v === "" ? null : v;
  }
  return out;
};

interface EditModalProps {
  invoice: InvoiceList;
  drivers: Drivers[];
  trailers: Trailers[];
  clients: Clients[];
  onClose: () => void;
  onSave: (updated: InvoiceList) => void;
}

export const EditModal: React.FC<EditModalProps> = ({ invoice, drivers, trailers, clients, onClose, onSave }) => {
  const isPrabha = isPrabhaClient(invoice.clientId);

  const [form, setForm] = useState({
    transportFirmId: invoice.transportFirmId != null ? String(invoice.transportFirmId) : "",
    clientId: invoice.clientId != null ? String(invoice.clientId) : "",
    driverId: invoice.driverId != null ? String(invoice.driverId) : "",
    trailerId: invoice.trailerId != null ? String(invoice.trailerId) : "",
    addressId: invoice.addressId != null ? String(invoice.addressId) : "",
    date: invoice.date ? String(invoice.date).slice(0, 10) : "",
    billNo: invoice.billNo ?? "",
    pono: invoice.pono ?? "",
    vendorCode: invoice.vendorCode ?? "",
    sac: invoice.sac ?? "",
    gstno: invoice.gstno ?? "",
    pan: invoice.pan ?? "",
    ewayBillNo: invoice.ewayBillNo ?? "",
    diesel: invoice.diesel ?? "",
    driverBeta: invoice.driverBeta ?? "",
    advance: invoice.advance ?? "",
  });
  type FormKey = keyof typeof form;

  const [rows, setRows] = useState<RowDraft[]>(() => (invoice.Rows ?? []).map((r) => ({ ...r })));
  const [firms, setFirms] = useState<{ id: number | string; name: string }[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");
  const [saving, setSaving] = useState(false);

  // transport firms (once)
  useEffect(() => {
    authFetch(`${API_URL}/api/transport-firms/`)
      .then((r) => r.json())
      .then((d) => setFirms(Array.isArray(d) ? d : []))
      .catch(() => { /* select falls back to the current value */ });
  }, []);

  // addresses belong to a client, so reload when the client changes
  useEffect(() => {
    if (!form.clientId) { setAddresses([]); return; }
    authFetch(`${API_URL}/api/addresses/all?clientId=${form.clientId}`)
      .then((r) => r.json())
      .then((d) => setAddresses(Array.isArray(d) ? d : []))
      .catch(() => setAddresses([]));
  }, [form.clientId]);

  // changing a Prabha invoice to a non-Prabha client (or vice versa) would change the row layout
  const clientOptions = clients.filter((c) => isPrabhaClient(c.id) === isPrabha);

  const setField = (key: FormKey, value: string) => {
    setForm((f) => ({
      ...f,
      [key]: key === "pan" ? value.toUpperCase() : value,
      ...(key === "clientId" ? { addressId: "" } : {}),
    }));
    setErrors((e) => ({ ...e, [key]: "" }));
  };

  const setRowField = (id: number, key: string, value: string) => {
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, [key]: value } : r)));
    setErrors((e) => ({ ...e, [`row-${id}-${key}`]: "" }));
  };

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.clientId) e.clientId = "Select a client";
    if (!form.driverId) e.driverId = "Select a driver";
    if (!form.trailerId) e.trailerId = "Select a trailer";
    if (!form.addressId) e.addressId = "Select an address";
    if (!form.date) e.date = "Date is required";

    if (form.transportFirmId === "2") { // same rule as the create form: Sreeji needs Bill No + PAN
      if (!form.billNo.trim()) e.billNo = "Bill No is required";
      if (!form.pan.trim()) e.pan = "PAN is required";
    }
    if (form.pan && !PAN_RE.test(form.pan.trim())) e.pan = "PAN must look like AAAAA9999A";
    if (form.ewayBillNo && !EWAY_RE.test(form.ewayBillNo.trim())) e.ewayBillNo = "E-way bill must be 12 digits";
    if (!nonNeg(form.diesel)) e.diesel = "Must be a non-negative number";
    if (!nonNeg(form.driverBeta)) e.driverBeta = "Must be a non-negative number";

    if (rows.length === 0) e.rows = "At least one line item is required";
    rows.forEach((r) =>
      NUMERIC_ROW.forEach((k) => {
        if (k in r && !nonNeg(r[k])) e[`row-${r.id}-${k}`] = "Must be a non-negative number";
      }),
    );
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSave = async () => {
    if (saving) return;
    setServerError("");
    if (!validate()) return;

    const text = (v: string) => (v.trim() === "" ? null : v.trim());
    setSaving(true);
    try {
      const res = await authFetch(`${API_URL}/api/invoices/${invoice.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoices: {
            transportFirmId: toNum(form.transportFirmId),
            clientId: toNum(form.clientId),
            driverId: toNum(form.driverId),
            trailerId: toNum(form.trailerId),
            addressId: toNum(form.addressId),
            date: form.date, // YYYY-MM-DD
            billNo: text(form.billNo),
            pono: text(form.pono),
            vendorCode: text(form.vendorCode),
            sac: text(form.sac),
            gstno: text(form.gstno),
            pan: text(form.pan),
            ewayBillNo: text(form.ewayBillNo),
            diesel: text(form.diesel),
            driverBeta: text(form.driverBeta),
            advance: text(form.advance),
          },
          invoiceRows: rows.map(buildRowPayload),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const detail = Array.isArray(data.errors) ? `: ${data.errors.join(", ")}` : "";
        throw new Error((data.message || "Failed to update invoice") + detail);
      }
      onSave(data as InvoiceList); // the API returns the invoice with driver/trailer/client/address/Rows
    } catch (err) {
      setServerError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  // ── small render helpers (plain functions, not components, so inputs keep focus) ──
  const err = (k: string) => (errors[k] ? <span style={{ color: "#dc2626", fontSize: 11 }}>{errors[k]}</span> : null);

  const field = (label: string, key: FormKey, type = "text", full = false) => (
    <div className={`il-form-group${full ? " full" : ""}`} key={key}>
      <label className="il-form-label">{label}</label>
      <input className="il-form-input" type={type} value={form[key]} onChange={(e) => setField(key, e.target.value)} />
      {err(key)}
    </div>
  );

  const select = (label: string, key: FormKey, options: { value: string | number; label: string }[]) => (
    <div className="il-form-group" key={key}>
      <label className="il-form-label">{label}</label>
      <select className="il-form-input" value={form[key]} onChange={(e) => setField(key, e.target.value)}>
        <option value="">— Select —</option>
        {options.map((o) => <option key={o.value} value={String(o.value)}>{o.label}</option>)}
      </select>
      {err(key)}
    </div>
  );

  const rowFields = isPrabha ? PRABHA_ROW_FIELDS : STANDARD_ROW_FIELDS;
  // keep the current address selectable even if it no longer appears in the client's list
  const addressOptions = [...addresses];
  if (invoice.address && !addressOptions.some((a) => a.id === invoice.address!.id)) addressOptions.push(invoice.address);

  return (
    <div className="il-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="il-modal" style={{ maxWidth: 860, width: "95vw" }}>
        <div className="il-modal-header">
          <div className="il-modal-title">Edit Invoice <span className="il-modal-tag">#{invoice.id}</span></div>
          <button className="il-modal-close" onClick={onClose}><IconX /></button>
        </div>

        <div className="il-modal-body" style={{ maxHeight: "68vh", overflowY: "auto" }}>
          {serverError && <div className="il-error">⚠ {serverError}</div>}
          {invoice.billId && (
            <div className="il-error" style={{ background: "#fffbeb", color: "#92400e", borderColor: "#fcd34d" }}>
              This invoice is already linked to bill #{invoice.billId}. Check that the bill still matches after saving.
            </div>
          )}

          <div className="il-form-grid">
            {select("Transport Firm", "transportFirmId", firms.map((f) => ({ value: f.id, label: f.name })))}
            {select("Client", "clientId", clientOptions.map((c) => ({ value: c.id, label: c.name })))}
            {select("Driver", "driverId", drivers.map((d) => ({ value: d.id, label: d.name })))}
            {select("Trailer", "trailerId", trailers.map((t) => ({ value: t.id, label: t.regNo })))}
            {select("Address", "addressId", addressOptions.map((a) => ({ value: a.id, label: `From: ${a.from} To: ${a.to}` })))}
            {field("Date", "date", "date")}
            {field("Bill No", "billNo")}
            {field("PO No", "pono")}
            {field("PAN", "pan")}
            {field("E-way Bill No", "ewayBillNo")}
            {field("Vendor Code", "vendorCode")}
            {field("SAC", "sac")}
            {field("GST No", "gstno")}
            {field("Diesel", "diesel")}
            {field("Driver Beta", "driverBeta")}
            {field("Advance", "advance")}
          </div>

          <h3 style={{ margin: "20px 0 10px", fontSize: 14 }}>Line items</h3>
          {err("rows")}
          {rows.map((r, idx) => (
            <div key={r.id} style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, marginBottom: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                <strong style={{ fontSize: 12 }}>Row {idx + 1}</strong>
                {!isPrabha && rows.length > 1 && (
                  <button className="il-btn il-btn-ghost" onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))}>
                    ✕ Remove
                  </button>
                )}
              </div>
              <div className="il-form-grid">
                {rowFields.map(([key, label, type = "text", full]) => (
                  <div className={`il-form-group${full ? " full" : ""}`} key={key}>
                    <label className="il-form-label">{label}</label>
                    <input
                      className="il-form-input"
                      type={type}
                      min={type === "number" ? 0 : undefined}
                      value={r[key] ?? ""}
                      onChange={(e) => setRowField(r.id, key, e.target.value)}
                    />
                    {err(`row-${r.id}-${key}`)}
                  </div>
                ))}
              </div>
            </div>
          ))}
          {!isPrabha && (
            <button className="il-btn il-btn-ghost" onClick={() => setRows((rs) => [...rs, newRow()])}>+ Add row</button>
          )}
        </div>

        <div className="il-modal-footer">
          <button className="il-btn il-btn-ghost" onClick={onClose} disabled={saving}>Cancel</button>
          <button className="il-btn il-btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? "Saving…" : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
};

export const AddAddressModal: React.FC<{ onClose: () => void; onSave: (from: string, to: string) => void; from: string; to: string; setFrom: (from: string) => void; setTo: (to: string) => void; clientList: Clients[]; setClientAddress: (clientId: number) => void; clientForAddress: number }> = ({ onClose, onSave, from, to, setFrom, setTo, clientList, setClientAddress, clientForAddress }) => {

    const handleSave = () => {
        if (from.trim() && to.trim()) {
            onSave(from, to);
        }
    };

    return (
        <div className="il-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
            <div className="il-modal">
                <div className="il-modal-header">
                    <div className="il-modal-title">Add Address</div>
                    <button className="il-modal-close" onClick={onClose}><IconX /></button>
                </div>
                <div className="il-modal-body">
                    <div className="il-form-group">
                        <label className="il-form-label">From</label>
                        <input className="il-form-input" type="text" value={from} onChange={(e) => setFrom(e.target.value)} placeholder="Enter from address" />
                    </div>
                    <div className="il-form-group">
                        <label className="il-form-label">To</label>
                        <input className="il-form-input" type="text" value={to} onChange={(e) => setTo(e.target.value)} placeholder="Enter to address" />
                    </div>
                </div>
                <div className="il-modal-body">
                    <div className="il-form-group">
                        <label className="il-form-label">Client</label>
                        <select className="il-form-input" value={clientForAddress} onChange={(e) => setClientAddress(Number(e.target.value))}>
                            {clientList.map((client) => (
                                <option key={client.id} value={client.id}>{client.name}</option>
                            ))}
                        </select>
                    </div>
                </div>
                <div className="il-modal-footer">
                    <button className="il-btn il-btn-ghost" onClick={onClose}>Cancel</button>
                    <button className="il-btn il-btn-primary" onClick={handleSave}>
                        Save Address
                    </button>
                </div>
            </div>
        </div>
    );
};
