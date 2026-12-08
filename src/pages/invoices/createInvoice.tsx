import { useState, useEffect } from "react";
import type { Drivers, Trailers, Clients, InvoiceRow } from "../../interfaces/interfaces";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import Spinner from "../../components/spinner";
import { AddAddressModal } from "../../components/invoices";
import "./createInvoice/createInvoice.css"
import { validateInvoiceForm, getFirstErrorMessage } from "../invoices/createInvoice/invoiceValidation";
import type { ValidationErrors, RowErrors } from "../invoices/createInvoice/invoiceValidation.ts";
import { authFetch } from "../../utils/api.ts";

// ── Helpers ────────────────────────────────────────────────────────────────
function toWords(num: number): string {
    if (!num || isNaN(num)) return "";
    const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
        "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
    const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
    function convert(n: number): string {
        if (n < 20) return ones[n];
        if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? " " + ones[n % 10] : "");
        if (n < 1000) return ones[Math.floor(n / 100)] + " Hundred" + (n % 100 ? " " + convert(n % 100) : "");
        if (n < 100000) return convert(Math.floor(n / 1000)) + " Thousand" + (n % 1000 ? " " + convert(n % 1000) : "");
        if (n < 10000000) return convert(Math.floor(n / 100000)) + " Lakh" + (n % 100000 ? " " + convert(n % 100000) : "");
        return convert(Math.floor(n / 10000000)) + " Crore" + (n % 10000000 ? " " + convert(n % 10000000) : "");
    }
    return "Rupees " + convert(Math.floor(num)) + " Only";
}

function fmt(n: string | number): string {
    const num = parseFloat(String(n)) || 0;
    return num.toLocaleString("en-IN");
}

// ── Prabha client IDs ──────────────────────────────────────────────────────
const PRABHA_CLIENT_IDS = [6, 7];

const defaultRow = (): InvoiceRow => ({
    id: Date.now(),
    description: "Being the Transportation Charges",
    emptyPickup: "",
    stuffing: "",
    unload: "",
    containerSize: "1x20FT",
    vehNo: "",
    conNo: "",
    qty20: "",
    qty40: "",
    amt20: "",
    amt40: "",
    fromAddress: "",
    toAddress: "",
    trailerNo: "",
    lrNo: "",
    invoiceNo: "",
    docNo: "",
    shipmentNo: "",
    others: "",
    weight: 0,
    trailers: 0,
    rate: 0,
    amount: 0,
    prorate: 0,
    loadingCharge: 0,
    cgst: 0,
    sgst: 0,
    fromToId: 1,
    // Prabha-specific fields
    productDescription: "",
    hsn: "",
    uom: "",
    noOfLoads: 0,
    discount: 0,
    cgstRate: 0,
    sgstRate: 0,
});

// ── Sub-components ─────────────────────────────────────────────────────────
interface LabeledInputProps {
    label: string;
    value: any;
    onChange: (v: string) => void;
    placeholder?: string;
    type?: string;
    error?: string;
    maxLength?: number;
}

function LabeledInput({ label, value, onChange, placeholder = "", type = "text", error, maxLength = 50 }: LabeledInputProps) {
    const borderColor = error ? "#dc2626" : "#e0e8f5";
    return (
        <div>
            {label ? (
                <label style={{ display: "block", fontSize: 10, fontWeight: 700, color: "#7c8db0", marginBottom: 4, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                    {label}
                </label>
            ) : null}
            <input
                type={type}
                value={value}
                min={type === "number" ? 0 : undefined}
                placeholder={placeholder}
                onChange={(e) => onChange(e.target.value)}
                style={{ width: "90%", border: `1.5px solid ${borderColor}`, borderRadius: 7, padding: "6px 10px", fontSize: 13, outline: "none", background: "#fff", color: "#1a2340", transition: "border 0.15s" }}
                onFocus={(e) => (e.currentTarget.style.borderColor = "#3b82f6")}
                onBlur={(e) => (e.currentTarget.style.borderColor = borderColor)}
                maxLength={maxLength}
            />
            {error ? (
                <span style={{ display: "block", fontSize: 11, color: "#dc2626", marginTop: 4 }}>
                    {error}
                </span>
            ) : null}
        </div>
    );
}

interface RowEditorProps {
    row: InvoiceRow;
    index: number;
    canRemove: boolean;
    onChange: (field: keyof InvoiceRow, value: string | number) => void;
    onRemove: () => void;
    errors?: RowErrors;
    isPrabha?: boolean;
}

function RowEditor({ row, index, canRemove, onChange, onRemove, errors, isPrabha = false }: RowEditorProps) {
    return (
        <div style={{ background: "#f5f8ff", border: "1.5px solid #dde6f8", borderRadius: 10, padding: 16, marginBottom: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: "#3b82f6" }}>Row {index + 1}</span>
                {canRemove && (
                    <button
                        onClick={onRemove}
                        style={{ background: "#fee2e2", color: "#dc2626", border: "none", borderRadius: 6, padding: "3px 10px", fontSize: 12, cursor: "pointer", fontWeight: 700 }}
                    >
                        ✕ Remove
                    </button>
                )}
            </div>

            {errors?.qty ? (
                <div style={{ background: "#fee2e2", color: "#dc2626", borderRadius: 6, padding: "6px 10px", fontSize: 12, marginBottom: 10, fontWeight: 600 }}>
                    {errors.qty}
                </div>
            ) : null}

            {isPrabha ? (
                // ── Prabha template fields ─────────────────────────────────
                <>
                    <div style={{ marginBottom: 10 }}>
                        <LabeledInput
                            label="Product Description"
                            value={row.productDescription}
                            onChange={(v) => onChange("productDescription", v)}
                            placeholder="e.g. Being the transportation charge"
                            error={errors?.productDescription}
                            maxLength={255}
                        />
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }}>
                        <LabeledInput label="HSN" value={row.hsn} onChange={(v) => onChange("hsn", v)} placeholder="e.g. 996511" />
                        <LabeledInput label="UOM" value={row.uom} onChange={(v) => onChange("uom", v)} placeholder="e.g. NOS" />
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }}>
                        <LabeledInput label="No. of Loads" value={row.noOfLoads} onChange={(v) => onChange("noOfLoads", v)} placeholder="0" type="number" error={errors?.noOfLoads} />
                        <LabeledInput label="Rate (Rs.)" value={row.rate} onChange={(v) => onChange("rate", v)} placeholder="0" type="number" error={errors?.rate} />
                        <LabeledInput label="Discount" value={row.discount} onChange={(v) => onChange("discount", v)} placeholder="0" type="number" />
                    </div>
                    <h2 className="form-section-title">GST Rates:</h2>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }}>
                        <LabeledInput label="CGST Rate (%)" value={row.cgstRate} onChange={(v) => onChange("cgstRate", v)} placeholder="e.g. 9" type="number" error={errors?.cgstRate} />
                        <LabeledInput label="SGST Rate (%)" value={row.sgstRate} onChange={(v) => onChange("sgstRate", v)} placeholder="e.g. 9" type="number" error={errors?.sgstRate} />
                    </div>
                </>
            ) : (
                // ── Standard template fields ───────────────────────────────
                <>
                    <div style={{ marginBottom: 10 }}>
                        <LabeledInput label="Description" value={row.description} onChange={(v) => onChange("description", v)} error={errors?.description} />
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }}>
                        <LabeledInput label="Lr No:" value={row.lrNo} onChange={(v) => onChange("lrNo", v)} placeholder="e.g. 2876 / 13.06.2025" />
                        <LabeledInput label="Doc No:" value={row.docNo} onChange={(v) => onChange("docNo", v)} placeholder="e.g. 74861410" />
                        <LabeledInput label="Shipment No:" value={row.shipmentNo} onChange={(v) => onChange("shipmentNo", v)} placeholder="e.g. 6100197528" />
                        <LabeledInput label="Others:" value={row.others} onChange={(v) => onChange("others", v)} placeholder="e.g. By 40 FT Trailers — Details Attached" />
                    </div>

                    <h2 className="form-section-title">Other columns:</h2>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }}>
                        <LabeledInput label="Weight:" value={row.weight} onChange={(v) => onChange("weight", v)} placeholder="e.g. 20" error={errors?.weight} />
                        <LabeledInput label="No. of Trailers:" value={row.trailers} onChange={(v) => onChange("trailers", v)} placeholder="0" type="number" error={errors?.trailers} />
                        <LabeledInput label="Rate:" value={row.rate} onChange={(v) => onChange("rate", v)} placeholder="0" type="number" error={errors?.rate} />
                        <LabeledInput label="Amount (Rs.):" value={row.amount} onChange={(v) => onChange("amount", v)} placeholder="0" type="number" error={errors?.amount} />
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }}>
                        <LabeledInput label="Invoice No:" value={row.invoiceNo} onChange={(v) => onChange("invoiceNo", v)} placeholder="e.g. 74817294" />
                    </div>
                    <h2 className="form-section-title">Addon Rows:</h2>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 10 }}>
                        <LabeledInput label="prorate:" value={row.prorate} onChange={(v) => onChange("prorate", v)} placeholder="0" type="number" error={errors?.prorate} />
                        <LabeledInput label="sgst:" value={row.sgst} onChange={(v) => onChange("sgst", v)} placeholder="0" type="number" error={errors?.sgst} />
                        <LabeledInput label="cgst:" value={row.cgst} onChange={(v) => onChange("cgst", v)} placeholder="0" type="number" error={errors?.cgst} />
                        <LabeledInput label="loading charges:" value={row.loadingCharge} onChange={(v) => onChange("loadingCharge", v)} placeholder="0" type="number" error={errors?.loadingCharge} />
                    </div>
                </>
            )}
        </div>
    );
}

// ── Invoice Preview ────────────────────────────────────────────────────────
interface InvoicePreviewProps {
    date: string;
    billNo: string;
    rows: InvoiceRow[];
    totalAmount: number;
    previewRef: React.RefObject<HTMLDivElement | null>;
}
interface TransportFirm {
    id: string,
    name: string,
}

interface HeaderDetails {
    sac: string,
    date: Date | string,
    billNo: string,
    pono: string,
    vendorCode: string,
    gst: string,
    pan: string
    diesel: string,
    driverBeta: string,
    advance: string,
    ewayBillNo?: string,
}

const headerDetailsValue: HeaderDetails = {
    sac: "996511",
    date: "",
    billNo: "",
    pono: "",
    vendorCode: "7400668",
    gst: "33AACPJ1154C2ZH",
    pan: "",
    diesel: "",
    driverBeta: "",
    advance: "",
}

export const InvoicePreview: React.FC<InvoicePreviewProps> = ({ date, billNo, rows, totalAmount, previewRef }) => {
    const thStyle: React.CSSProperties = { border: "1px solid #ccc", padding: "6px 8px", background: "#f0f0f0", fontWeight: "bold", fontSize: 11, textAlign: "center" };
    const tdStyle: React.CSSProperties = { border: "1px solid #ccc", padding: "6px 8px", fontSize: 11 };

    return (
        <div ref={previewRef} style={{ background: "#fff", borderRadius: 14, boxShadow: "0 2px 16px rgba(30,50,100,0.07)", overflow: "hidden", fontFamily: "Arial, sans-serif", fontSize: 12, color: "#222" }}>
            <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 16px", borderBottom: "1px solid #ccc" }}>
                <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: "bold", fontSize: 12 }}>AVB CARGO SERVICES</div>
                    <div style={{ fontSize: 11, color: "#444" }}>No:17, KAMARAJAR STREET (Govt School Opp), MEENAMBAKKAM, CHENNAI-600027</div>
                    <div style={{ fontSize: 11, color: "#444" }}>GST NO: 33ARRPB2281L1ZN | <em>Bill of Supply</em></div>
                </div>
                <div style={{ textAlign: "right", minWidth: 180 }}>
                    <table style={{ marginLeft: "auto", borderCollapse: "collapse" }}>
                        <tbody>
                            <tr>
                                <td style={{ padding: "2px 6px", fontSize: 11, color: "#555" }}>Date:</td>
                                <td style={{ padding: "2px 6px", fontSize: 11, fontWeight: "bold" }}>{date || "—"}</td>
                            </tr>
                            <tr>
                                <td style={{ padding: "2px 6px", fontSize: 11, color: "#555" }}>Bill No:</td>
                                <td style={{ padding: "2px 6px", fontSize: 11, fontWeight: "bold" }}>{billNo || "—"}</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>

            <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                    <tr>
                        <th rowSpan={2} style={thStyle}>S.No</th>
                        <th rowSpan={2} style={{ ...thStyle, textAlign: "left" }}>Particulars</th>
                        <th colSpan={2} style={thStyle}>Qty</th>
                        <th colSpan={2} style={thStyle}>Amount (Rs.)</th>
                        <th rowSpan={2} style={thStyle}>Total (Rs.)</th>
                    </tr>
                    <tr>
                        {["20'", "40'", "20'", "40'"].map((h, i) => (
                            <th key={i} style={thStyle}>{h}</th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.map((row, idx) => {
                        const total =
                            (parseFloat(row.amt20) || 0) * (parseFloat(row.qty20) || 0) +
                            (parseFloat(row.amt40) || 0) * (parseFloat(row.qty40) || 0);
                        const lines = [
                            row.description,
                            row.emptyPickup ? `Empty Pickup: ${row.emptyPickup}` : null,
                            row.stuffing ? `Stuffing & Print Out: ${row.stuffing}` : null,
                            row.unload ? `Unload: ${row.unload}` : null,
                            [row.containerSize, row.vehNo ? `Veh: ${row.vehNo}` : null, row.conNo ? `Con: ${row.conNo}` : null]
                                .filter(Boolean).join(" | ") || null,
                        ].filter((l): l is string => Boolean(l));

                        return (
                            <tr key={row.id}>
                                <td style={{ ...tdStyle, textAlign: "center", verticalAlign: "top" }}>{idx + 1}</td>
                                <td style={{ ...tdStyle, verticalAlign: "top" }}>
                                    {lines.map((line, i) => <div key={i}>{line}</div>)}
                                </td>
                                <td style={{ ...tdStyle, textAlign: "right" }}>{row.qty20 || 0}</td>
                                <td style={{ ...tdStyle, textAlign: "right" }}>{row.qty40 || 0}</td>
                                <td style={{ ...tdStyle, textAlign: "right" }}>{row.amt20 ? fmt(row.amt20) : 0}</td>
                                <td style={{ ...tdStyle, textAlign: "right" }}>{row.amt40 ? fmt(row.amt40) : 0}</td>
                                <td style={{ ...tdStyle, textAlign: "right", fontWeight: total > 0 ? "bold" : "normal" }}>
                                    {total > 0 ? fmt(total) : 0}
                                </td>
                            </tr>
                        );
                    })}
                    <tr style={{ background: "#f9f9f9" }}>
                        <td colSpan={6} style={{ ...tdStyle, fontWeight: "bold" }}>
                            Total: {totalAmount > 0 ? toWords(totalAmount) : "—"}
                        </td>
                        <td style={{ ...tdStyle, textAlign: "right", fontWeight: "bold" }}>
                            {totalAmount > 0 ? fmt(totalAmount) : "—"}
                        </td>
                    </tr>
                </tbody>
            </table>

            <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 16px", borderTop: "1px solid #ccc" }}>
                <div style={{ fontSize: 11 }}>
                    <strong>Bank Details</strong><br />
                    AXIS BANK<br />
                    Jayalakshmi Roadlines<br />
                    A/C No: 912020026510622<br />
                    Branch: Thiruvottiyur<br />
                    IFSC Code: UTIB0001619
                </div>
                <div style={{ fontSize: 11, textAlign: "right" }}>
                    For JAYALAKSHMI ROAD LINES<br /><br /><br />
                    Authorized Signatory
                </div>
            </div>
        </div>
    );
}

// ── Main Component ─────────────────────────────────────────────────────────
export default function CreateInvoice() {
    const navigate = useNavigate();
    const [rows, setRows] = useState<InvoiceRow[]>([defaultRow()]);
    const [selectedFirm, setSelectedFirm] = useState("2");
    const [transportFirm, setTransportFirm] = useState<TransportFirm[]>([{ id: "1", name: "Jayalakshmi" }, { id: "2", name: "Sreeji" }])
    const [headerDetails, setheaderDetails] = useState<HeaderDetails>(headerDetailsValue)
    const [driverList, setDriverList] = useState<Drivers[]>([]);
    const [trailerList, setTrailerList] = useState<Trailers[]>([]);
    const [client, setClient] = useState<number>(1);
    const [driver, setDriver] = useState<number>(1);
    const [trailer, setTrailer] = useState<number>(1);
    const [clientList, setClientList] = useState<Clients[]>([]);
    const [loading, setLoading] = useState(false);
    const [addressModalOpen, setAddressModalOpen] = useState(false);
    const [from, setFrom] = useState("");
    const [to, setTo] = useState("");
    const [address, setAddress] = useState<{ id: number, from: string, to: string, clientId: number, created_at: string, updated_at: string }[]>([]);
    const [clientForAddress, setClientForAddress] = useState<number>(1);
    const [selectedAddess, setSelectedAddress] = useState<number>(0);
    const [errors, setErrors] = useState<ValidationErrors>({});

    // Derived: is the currently selected client a Prabha client?
    const isPrabha = PRABHA_CLIENT_IDS.includes(client);

    const updateRow = (id: number, field: keyof InvoiceRow, value: string | number): void => {
        console.log("Updating row", id, field, value);
        if (field === "fromToId") {
            if (value === 0 || value === "0") {
                setAddressModalOpen(true);
                return;
            }
            const selectedAddress = address.find(a => a.id === value);
            if (selectedAddress) {
                setRows((prev) => prev.map((r) => r.id === id ? { ...r, fromToId: value } : r));
                return;
            }
        }
        setRows((prev) => prev.map((r) => (r.id === id ? { ...r, [field]: value } : r)));
    };

    useEffect(() => {
        authFetch(`${import.meta.env.VITE_APP_API_URL}/api/drivers/`).then(res => res.json()).then(res => setDriverList(res.data)).catch(err => console.error(err));
        authFetch(`${import.meta.env.VITE_APP_API_URL}/api/trailers/`).then(res => res.json()).then(res => setTrailerList(res.data)).catch(err => console.error(err));
        authFetch(`${import.meta.env.VITE_APP_API_URL}/api/clients/`).then(res => res.json()).then(res => setClientList(res.data)).catch(err => console.error(err));
        authFetch(`${import.meta.env.VITE_APP_API_URL}/api/transport-firms/`).then(res => res.json()).then(res => { setTransportFirm(res); setSelectedFirm(res[0]?.id || ""); }).catch(err => console.error(err));
    }, []);

    useEffect(() => {
        if (client) {
            authFetch(`${import.meta.env.VITE_APP_API_URL}/api/addresses/all?clientId=${client}`).then(res => res.json()).then(res => { setAddress(res); }).catch(err => console.error(err));
        }
    }, [client]);

    const addRow = (): void => setRows((prev) => [...prev, defaultRow()]);
    const listInvoice = () => navigate("/invoiceList");
    const removeRow = (id: number): void => setRows((prev) => prev.filter((r) => r.id !== id));

    const onSave = async (from: string, to: string): Promise<void> => {
        setLoading(true);
        try {
            await fetch(`${import.meta.env.VITE_APP_API_URL}/api/addresses/create`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ from, to, clientId: clientForAddress }),
                credentials: "include"
            });
        } finally {
            setLoading(false);
            setAddressModalOpen(false);
            setFrom("");
            setTo("");
        }
    }

    const onClose = () => {
        setAddressModalOpen(false);
        setFrom("");
        setTo("");
    }

    const handlePrint = async (): Promise<void> => {
        const { isValid, errors: validationErrors } = validateInvoiceForm({
            selectedFirm, client, driver, trailer, selectedAddess, headerDetails, rows,
        });
        setErrors(validationErrors);

        if (!isValid) {
            toast.error(getFirstErrorMessage(validationErrors) ?? "Please fix the errors in the form.");
            return;
        }

        if (loading) return;
        setLoading(true);

        try {
            // templateId: 2 for Prabha clients, 1 for standard
            const templateId = isPrabha ? 2 : 1;
            const storedUser = JSON.parse(localStorage.getItem("user") || "null");
            const response = await fetch(`${import.meta.env.VITE_APP_API_URL}/api/invoices/`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials:"include",
                body: JSON.stringify({
                    invoiceRows: rows,
                    invoices: {
                        createdBy: storedUser || 1,
                        templateId,
                        transportFirmId: 1,
                        driverId: driver,
                        trailerId: trailer,
                        clientId: client,
                        ...headerDetails,
                        addressId: selectedAddess,
                    }
                })
            });
            if (response.status === 201) {
                console.log("success", response);
                toast.success("Invoice created successfully!");
                setLoading(false);
                setheaderDetails(headerDetailsValue);
                setErrors({});
            }
        }
        catch (error) {
            console.log("failure");
            toast.error("Failed to create invoice. Please try again.");
        }
        finally {
            setLoading(false);
        }
    };

    return (
        <div className="page">
            <div className={'page-inner'}>

                {/* Top Bar */}
                <div className="topbar">
                    <div>
                        <h1 className="topbar-title">Create Record</h1>
                        <p className="topbar-subtitle">Sreeji · Export Movement</p>
                    </div>
                    <div className="topbar-actions">
                        <button onClick={listInvoice} className="btn btn-outline">
                            Invoice List
                        </button>
                        <button onClick={handlePrint} className="btn btn-primary" disabled={loading}>
                            {loading ? <Spinner /> : "Create"}
                        </button>
                    </div>
                </div>

                {/* Layout */}
                <div>
                    <div style={{ background: "#fff", borderRadius: 14, padding: 24, boxShadow: "0 2px 16px rgba(30,50,100,0.07)" }}>
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: "20px" }}>
                            <div>
                                <h2 className="form-section-title">Select Transport Firm:</h2>
                                <select
                                    value={selectedFirm}
                                    onChange={(e) => { setSelectedFirm(e.target.value) }}
                                    style={{ width: "90%", border: `1.5px solid ${errors.selectedFirm ? "#dc2626" : "#e0e8f5"}`, borderRadius: 7, padding: "6px 10px", fontSize: 13, background: "#fff", color: "#1a2340" }}
                                >
                                    {transportFirm ? transportFirm.map((data) => <option key={`${data.id}+${data.name}`} value={data.id}>{data.name}</option>) : ""}
                                </select>
                                {errors.selectedFirm ? <span style={{ display: "block", fontSize: 11, color: "#dc2626", marginTop: 4 }}>{errors.selectedFirm}</span> : null}
                            </div>
                            <div>
                                <h2 className="form-section-title">Select Client:</h2>
                                <select
                                    value={client}
                                    onChange={(e) => { setClient(+e.target.value) }}
                                    style={{ width: "90%", border: `1.5px solid ${errors.client ? "#dc2626" : "#e0e8f5"}`, borderRadius: 7, padding: "6px 10px", fontSize: 13, background: "#fff", color: "#1a2340" }}
                                >
                                    {clientList ? clientList.map((data) => <option key={`${data.id}+${data.name}`} value={data.id}>{data.name}</option>) : ""}
                                </select>
                                {errors.client ? <span style={{ display: "block", fontSize: 11, color: "#dc2626", marginTop: 4 }}>{errors.client}</span> : null}
                                {/* Badge shown when a Prabha client is selected */}
                                {isPrabha && (
                                    <span style={{ display: "inline-block", marginTop: 6, fontSize: 11, fontWeight: 700, background: "#eff6ff", color: "#2563eb", border: "1px solid #bfdbfe", borderRadius: 5, padding: "2px 8px" }}>
                                        Prabha Template
                                    </span>
                                )}
                            </div>
                        </div>
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: "20px" }}>
                            <div>
                                <h2 className="form-section-title">Select Driver:</h2>
                                <select
                                    value={driver}
                                    onChange={(e) => { setDriver(+e.target.value) }}
                                    style={{ width: "90%", border: `1.5px solid ${errors.driver ? "#dc2626" : "#e0e8f5"}`, borderRadius: 7, padding: "6px 10px", fontSize: 13, background: "#fff", color: "#1a2340" }}
                                >
                                    {driverList ? driverList.map((data) => <option key={`${data.id}+${data.name}`} value={data.id}>{data.name}</option>) : ""}
                                </select>
                                {errors.driver ? <span style={{ display: "block", fontSize: 11, color: "#dc2626", marginTop: 4 }}>{errors.driver}</span> : null}
                            </div>
                            <div>
                                <h2 className="form-section-title">Select Trailer:</h2>
                                <select
                                    value={trailer}
                                    onChange={(e) => { setTrailer(+e.target.value) }}
                                    style={{ width: "90%", border: `1.5px solid ${errors.trailer ? "#dc2626" : "#e0e8f5"}`, borderRadius: 7, padding: "6px 10px", fontSize: 13, background: "#fff", color: "#1a2340" }}
                                >
                                    {trailerList ? trailerList.map((data) => <option key={`${data.id}+${data.regNo}`} value={data.id}>{data.regNo}</option>) : ""}
                                </select>
                                {errors.trailer ? <span style={{ display: "block", fontSize: 11, color: "#dc2626", marginTop: 4 }}>{errors.trailer}</span> : null}
                            </div>
                            <div>
                                <h2 className="form-section-title">Select Address:</h2>
                                <select id={`from-to-select`}
                                    name={`from-to-select-`} className="from-to-select" value={selectedAddess} onChange={(e) => setSelectedAddress(parseInt(e.target.value))}
                                    style={{ width: "90%", border: `1.5px solid ${errors.selectedAddress ? "#dc2626" : "#e0e8f5"}`, borderRadius: 7, padding: "6px 10px", fontSize: 13, background: "#fff", color: "#1a2340" }}>
                                    <option value={0}>--Select Address--</option>
                                    {address?.map((a) => (
                                        <option key={a.id} value={a.id}>
                                            From: {a.from} To: {a.to}
                                        </option>
                                    ))}
                                </select>
                                <button className="from-to-button" onClick={() => setAddressModalOpen(true)}>Add Address</button>
                                {errors.selectedAddress ? <span style={{ display: "block", fontSize: 11, color: "#dc2626", marginTop: 4 }}>{errors.selectedAddress}</span> : null}
                            </div>
                        </div>
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: "20px" }}>
                            <div>
                                <h2 className="form-section-title">Diesel:</h2>
                                <LabeledInput label="" value={headerDetails.diesel} onChange={(value) => { setheaderDetails({ ...headerDetails, diesel: value }) }} placeholder="eg:100" error={errors.headerDetails?.diesel} />
                            </div>
                            <div>
                                <h2 className="form-section-title">Driver Beta:</h2>
                                <LabeledInput label="" value={headerDetails.driverBeta} onChange={(value) => { setheaderDetails({ ...headerDetails, driverBeta: value }) }} placeholder="eg:1500" error={errors.headerDetails?.driverBeta} />
                            </div>
                        </div>
                        {selectedFirm === "2" ? <h2 className="form-section-title">Enter Header Details:</h2> : ""}
                        {selectedFirm === "2" ? <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 24 }}>
                            <LabeledInput label="PAN" value={headerDetails.pan} onChange={(value) => { setheaderDetails({ ...headerDetails, pan: value }) }} placeholder="e.g. 17" error={errors.headerDetails?.pan} />
                            <LabeledInput label="Bill No." value={headerDetails.billNo} onChange={(value) => { setheaderDetails({ ...headerDetails, billNo: value }) }} placeholder="e.g. 17" error={errors.headerDetails?.billNo} />
                        </div> : ""}
                        <LabeledInput label="Date" value={headerDetails.date} onChange={(value) => { setheaderDetails({ ...headerDetails, date: value }) }} placeholder="DD-MM-YYYY" error={errors.headerDetails?.date} maxLength={10} />
                        <LabeledInput label="Purchase Order No." value={headerDetails.pono} onChange={(value) => { setheaderDetails({ ...headerDetails, pono: value }) }} placeholder="e.g. 17" error={errors.headerDetails?.pono} type="number" />
                        <LabeledInput label="E-way Bill No." value={headerDetails.ewayBillNo} onChange={(value) => { setheaderDetails({ ...headerDetails, ewayBillNo: value }) }} placeholder="e.g. 17" error={errors.headerDetails?.ewayBillNo} type="number" maxLength={12} />
                        {!isPrabha && (
                            <div className="gstComp">
                                <h5>Is GST note required?:</h5><input type="checkbox" />
                                <span style={{ color: "black", fontWeight: 200, marginBottom: "20px" }}>(note looks: "GST is Payable under Reverse Charge Mechanism")</span>
                            </div>
                        )}

                        <h2 style={{ marginTop: 20, fontSize: 14, fontWeight: 700, color: "#1a2340", marginBottom: 14, borderBottom: "2px solid #e8ecf5", paddingBottom: 10 }}>
                            Line Items
                        </h2>

                        {rows.map((row, idx) => (
                            <RowEditor
                                key={row.id}
                                row={row}
                                index={idx}
                                canRemove={rows.length > 1}
                                onChange={(field, value) => updateRow(row.id, field, value)}
                                onRemove={() => removeRow(row.id)}
                                errors={errors.rows?.[row.id]}
                                isPrabha={isPrabha}
                            />
                        ))}

                        {/* Prabha is always single row — hide Add Row button */}
                        {!isPrabha && (
                            <button
                                onClick={addRow}
                                style={{ width: "100%", padding: 10, borderRadius: 8, border: "2px dashed #b8c8ee", background: "transparent", color: "#2563eb", fontSize: 13, fontWeight: 600, cursor: "pointer", marginTop: 4 }}
                            >
                                + Add Row
                            </button>
                        )}
                    </div>
                    {addressModalOpen && (
                        <AddAddressModal
                            onClose={onClose}
                            onSave={onSave}
                            from={from}
                            to={to}
                            setFrom={setFrom}
                            setTo={setTo}
                            clientList={clientList}
                            setClientAddress={setClientForAddress}
                            clientForAddress={clientForAddress}
                        />
                    )}
                </div>
            </div>
        </div>
    );
}
