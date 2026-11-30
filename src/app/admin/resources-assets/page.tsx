"use client";

import { useEffect, useMemo, useState } from "react";
import styles from "./resources-assets.module.css";

type InventoryItem = {
  id: string; name: string; category: string; quantity: number; unit: string;
  purchasePrice: number; supplier: string; purchaseDate: string; condition: string;
  location: string; notes: string; createdAt: string;
};
type AssetItem = {
  id: string; assetCode: string; name: string; category: string; location: string;
  purchaseCost: number; purchaseDate: string; supplier: string; assignedTo: string;
  condition: string; status: string; warranty: string; notes: string; createdAt: string;
};
type Tab = "inventory" | "assets";

const INVENTORY_KEY = "study_arena_resources_inventory_v1";
const ASSETS_KEY = "study_arena_resources_assets_v1";
const money = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(n || 0));
const today = () => new Date().toISOString().slice(0, 10);
const makeId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const emptyInventory = {
  name: "", category: "Stationery", quantity: "1", unit: "Pieces", purchasePrice: "",
  supplier: "", purchaseDate: today(), condition: "New", location: "", notes: "",
};
const emptyAsset = {
  assetCode: "", name: "", category: "Computer & IT", location: "", purchaseCost: "",
  purchaseDate: today(), supplier: "", assignedTo: "", condition: "Good",
  status: "Available", warranty: "", notes: "",
};

export default function ResourcesAssetsPage() {
  const [tab, setTab] = useState<Tab>("inventory");
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [ready, setReady] = useState(false);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [detail, setDetail] = useState<InventoryItem | AssetItem | null>(null);
  const [inventoryForm, setInventoryForm] = useState(emptyInventory);
  const [assetForm, setAssetForm] = useState(emptyAsset);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    try {
      const inv = localStorage.getItem(INVENTORY_KEY);
      const ast = localStorage.getItem(ASSETS_KEY);
      if (inv) setInventory(JSON.parse(inv));
      if (ast) setAssets(JSON.parse(ast));
    } catch { setNotice("Saved data could not be read. Please check browser storage."); }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem(INVENTORY_KEY, JSON.stringify(inventory));
  }, [inventory, ready]);
  useEffect(() => {
    if (ready) localStorage.setItem(ASSETS_KEY, JSON.stringify(assets));
  }, [assets, ready]);

  const categories = tab === "inventory"
    ? ["All", ...Array.from(new Set(inventory.map(x => x.category))).sort()]
    : ["All", ...Array.from(new Set(assets.map(x => x.category))).sort()];

  const filteredInventory = useMemo(() => inventory.filter(x =>
    (categoryFilter === "All" || x.category === categoryFilter) &&
    [x.name, x.category, x.supplier, x.location].join(" ").toLowerCase().includes(search.toLowerCase())
  ), [inventory, categoryFilter, search]);

  const filteredAssets = useMemo(() => assets.filter(x =>
    (categoryFilter === "All" || x.category === categoryFilter) &&
    [x.name, x.assetCode, x.category, x.supplier, x.location, x.assignedTo].join(" ").toLowerCase().includes(search.toLowerCase())
  ), [assets, categoryFilter, search]);

  const inventoryValue = inventory.reduce((sum, x) => sum + x.quantity * x.purchasePrice, 0);
  const assetValue = assets.reduce((sum, x) => sum + x.purchaseCost, 0);

  function openAdd() {
    setEditingId(null); setInventoryForm({ ...emptyInventory, purchaseDate: today() });
    setAssetForm({ ...emptyAsset, purchaseDate: today() }); setShowForm(true);
  }
  function openEdit(item: InventoryItem | AssetItem) {
    setEditingId(item.id);
    if (tab === "inventory") {
      const x = item as InventoryItem;
      setInventoryForm({ name:x.name, category:x.category, quantity:String(x.quantity), unit:x.unit,
        purchasePrice:String(x.purchasePrice), supplier:x.supplier, purchaseDate:x.purchaseDate,
        condition:x.condition, location:x.location, notes:x.notes });
    } else {
      const x = item as AssetItem;
      setAssetForm({ assetCode:x.assetCode, name:x.name, category:x.category, location:x.location,
        purchaseCost:String(x.purchaseCost), purchaseDate:x.purchaseDate, supplier:x.supplier,
        assignedTo:x.assignedTo, condition:x.condition, status:x.status, warranty:x.warranty, notes:x.notes });
    }
    setDetail(null); setShowForm(true);
  }
  function saveInventory(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const item: InventoryItem = { ...inventoryForm, id: editingId || makeId(),
      quantity: Math.max(0, Number(inventoryForm.quantity)), purchasePrice: Math.max(0, Number(inventoryForm.purchasePrice)),
      createdAt: editingId ? inventory.find(x => x.id === editingId)?.createdAt || new Date().toISOString() : new Date().toISOString() };
    setInventory(old => editingId ? old.map(x => x.id === editingId ? item : x) : [item, ...old]);
    setShowForm(false); setEditingId(null); setNotice("Inventory item saved successfully.");
  }
  function saveAsset(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const item: AssetItem = { ...assetForm, id: editingId || makeId(),
      purchaseCost: Math.max(0, Number(assetForm.purchaseCost)),
      createdAt: editingId ? assets.find(x => x.id === editingId)?.createdAt || new Date().toISOString() : new Date().toISOString() };
    setAssets(old => editingId ? old.map(x => x.id === editingId ? item : x) : [item, ...old]);
    setShowForm(false); setEditingId(null); setNotice("Asset saved successfully.");
  }
  function removeItem(id: string) {
    if (!window.confirm("Are you sure you want to delete this record?")) return;
    if (tab === "inventory") setInventory(old => old.filter(x => x.id !== id));
    else setAssets(old => old.filter(x => x.id !== id));
    setDetail(null); setNotice("Record deleted.");
  }
  function switchTab(next: Tab) {
    setTab(next); setSearch(""); setCategoryFilter("All"); setShowForm(false); setDetail(null);
  }

  return (
    <main className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <div className={styles.eyebrow}>ADMINISTRATION / RESOURCE CONTROL</div>
          <h1>Resources &amp; Assets</h1>
          <p>Manage consumable inventory and fixed institutional assets in one place.</p>
        </div>
        <button className={styles.primaryButton} onClick={openAdd}>＋ Add {tab === "inventory" ? "Inventory Item" : "Asset"}</button>
      </header>

      {notice && <div className={styles.notice}>{notice}<button onClick={() => setNotice("")}>×</button></div>}

      <section className={styles.tabs}>
        <button className={tab === "inventory" ? styles.activeTab : ""} onClick={() => switchTab("inventory")}>📦 Inventory <span>{inventory.length}</span></button>
        <button className={tab === "assets" ? styles.activeTab : ""} onClick={() => switchTab("assets")}>🏢 Assets <span>{assets.length}</span></button>
      </section>

      {tab === "inventory" ? (
        <>
          <section className={styles.stats}>
            <Stat label="Total Inventory Items" value={inventory.length.toString()} tone="blue" hint="Different item records" />
            <Stat label="Total Quantity" value={inventory.reduce((s,x)=>s+x.quantity,0).toLocaleString("en-IN")} tone="purple" hint="Across all inventory" />
            <Stat label="Inventory Value" value={money(inventoryValue)} tone="green" hint="Quantity × purchase price" />
            <Stat label="Low Stock Items" value={inventory.filter(x=>x.quantity <= 5).length.toString()} tone="orange" hint="Quantity of 5 or less" />
          </section>
          <SectionToolbar title="Inventory Records" count={filteredInventory.length} search={search} setSearch={setSearch} category={categoryFilter} setCategory={setCategoryFilter} categories={categories} />
          {filteredInventory.length ? <div className={styles.cardGrid}>{filteredInventory.map(item =>
            <article className={styles.recordCard} key={item.id}>
              <div className={styles.cardTop}><span className={`${styles.categoryPill} ${styles.bluePill}`}>{item.category}</span><span className={item.quantity <= 5 ? styles.warningPill : styles.goodPill}>{item.quantity <= 5 ? "Low Stock" : "In Stock"}</span></div>
              <h3>{item.name}</h3><p className={styles.cardSub}>{item.location || "Location not specified"} · {item.condition}</p>
              <div className={styles.cardMetrics}><div><small>Quantity</small><strong>{item.quantity} {item.unit}</strong></div><div><small>Unit Price</small><strong>{money(item.purchasePrice)}</strong></div><div><small>Total Value</small><strong>{money(item.quantity * item.purchasePrice)}</strong></div></div>
              <div className={styles.cardInfo}><span>Supplier</span><b>{item.supplier || "—"}</b><span>Purchase Date</span><b>{item.purchaseDate || "—"}</b></div>
              <div className={styles.cardActions}><button onClick={()=>setDetail(item)}>View Details</button><button onClick={()=>openEdit(item)}>Edit</button><button className={styles.deleteButton} onClick={()=>removeItem(item.id)}>Delete</button></div>
            </article>
          )}</div> : <EmptyState label="No inventory items found" hint="Add your first inventory item to start maintaining stock records." onAdd={openAdd} />}
        </>
      ) : (
        <>
          <section className={styles.stats}>
            <Stat label="Total Assets" value={assets.length.toString()} tone="blue" hint="Registered fixed assets" />
            <Stat label="Total Asset Value" value={money(assetValue)} tone="green" hint="Combined purchase cost" />
            <Stat label="Available Assets" value={assets.filter(x=>x.status==="Available").length.toString()} tone="purple" hint="Ready for allocation" />
            <Stat label="Under Maintenance" value={assets.filter(x=>x.status==="Maintenance").length.toString()} tone="orange" hint="Requires attention" />
          </section>
          <SectionToolbar title="Asset Register" count={filteredAssets.length} search={search} setSearch={setSearch} category={categoryFilter} setCategory={setCategoryFilter} categories={categories} />
          {filteredAssets.length ? <div className={styles.cardGrid}>{filteredAssets.map(item =>
            <article className={styles.recordCard} key={item.id}>
              <div className={styles.cardTop}><span className={`${styles.categoryPill} ${styles.purplePill}`}>{item.category}</span><span className={item.status==="Available" ? styles.goodPill : item.status==="Maintenance" ? styles.warningPill : styles.neutralPill}>{item.status}</span></div>
              <h3>{item.name}</h3><p className={styles.cardSub}>Asset ID: {item.assetCode || "Not assigned"} · {item.location || "Location not specified"}</p>
              <div className={styles.cardMetrics}><div><small>Purchase Cost</small><strong>{money(item.purchaseCost)}</strong></div><div><small>Condition</small><strong>{item.condition}</strong></div><div><small>Assigned To</small><strong>{item.assignedTo || "Unassigned"}</strong></div></div>
              <div className={styles.cardInfo}><span>Supplier</span><b>{item.supplier || "—"}</b><span>Purchase Date</span><b>{item.purchaseDate || "—"}</b><span>Warranty</span><b>{item.warranty || "—"}</b></div>
              <div className={styles.cardActions}><button onClick={()=>setDetail(item)}>View Details</button><button onClick={()=>openEdit(item)}>Edit</button><button className={styles.deleteButton} onClick={()=>removeItem(item.id)}>Delete</button></div>
            </article>
          )}</div> : <EmptyState label="No assets found" hint="Add your first institutional asset to build the asset register." onAdd={openAdd} />}
        </>
      )}

      {showForm && <div className={styles.modalBackdrop} onMouseDown={e=>{if(e.target===e.currentTarget)setShowForm(false);}}>
        <section className={styles.modal}>
          <div className={styles.modalHeader}><div><span className={styles.eyebrow}>{editingId ? "UPDATE RECORD" : "NEW RECORD"}</span><h2>{editingId ? "Edit" : "Add"} {tab === "inventory" ? "Inventory Item" : "Asset"}</h2></div><button className={styles.closeButton} onClick={()=>setShowForm(false)}>×</button></div>
          {tab === "inventory" ? <form onSubmit={saveInventory} className={styles.formGrid}>
            <Field label="Item Name *"><input required value={inventoryForm.name} onChange={e=>setInventoryForm({...inventoryForm,name:e.target.value})} placeholder="e.g. A4 Paper Ream" /></Field>
            <Field label="Category *"><select value={inventoryForm.category} onChange={e=>setInventoryForm({...inventoryForm,category:e.target.value})}>{["Stationery","Teaching Materials","Sports Equipment","Art & Craft","Cleaning Supplies","Electrical","Laboratory","Other"].map(x=><option key={x}>{x}</option>)}</select></Field>
            <Field label="Quantity *"><input required min="0" type="number" value={inventoryForm.quantity} onChange={e=>setInventoryForm({...inventoryForm,quantity:e.target.value})} /></Field>
            <Field label="Unit"><select value={inventoryForm.unit} onChange={e=>setInventoryForm({...inventoryForm,unit:e.target.value})}>{["Pieces","Packets","Boxes","Reams","Sets","Bottles","Kg","Litres","Other"].map(x=><option key={x}>{x}</option>)}</select></Field>
            <Field label="Purchase Price (₹) *"><input required min="0" type="number" value={inventoryForm.purchasePrice} onChange={e=>setInventoryForm({...inventoryForm,purchasePrice:e.target.value})} placeholder="0" /></Field>
            <Field label="Supplier"><input value={inventoryForm.supplier} onChange={e=>setInventoryForm({...inventoryForm,supplier:e.target.value})} placeholder="Supplier / vendor name" /></Field>
            <Field label="Purchase Date"><input type="date" value={inventoryForm.purchaseDate} onChange={e=>setInventoryForm({...inventoryForm,purchaseDate:e.target.value})} /></Field>
            <Field label="Condition"><select value={inventoryForm.condition} onChange={e=>setInventoryForm({...inventoryForm,condition:e.target.value})}>{["New","Good","Fair","Damaged"].map(x=><option key={x}>{x}</option>)}</select></Field>
            <Field label="Storage Location"><input value={inventoryForm.location} onChange={e=>setInventoryForm({...inventoryForm,location:e.target.value})} placeholder="e.g. Store Room 1" /></Field>
            <Field label="Additional Notes" wide><textarea value={inventoryForm.notes} onChange={e=>setInventoryForm({...inventoryForm,notes:e.target.value})} rows={3} placeholder="Any additional information..." /></Field>
            <div className={styles.formFooter}><button type="button" className={styles.secondaryButton} onClick={()=>setShowForm(false)}>Cancel</button><button className={styles.primaryButton} type="submit">Save Inventory</button></div>
          </form> : <form onSubmit={saveAsset} className={styles.formGrid}>
            <Field label="Asset Name *"><input required value={assetForm.name} onChange={e=>setAssetForm({...assetForm,name:e.target.value})} placeholder="e.g. Dell Desktop Computer" /></Field>
            <Field label="Asset ID / Code"><input value={assetForm.assetCode} onChange={e=>setAssetForm({...assetForm,assetCode:e.target.value})} placeholder="e.g. SA-IT-001" /></Field>
            <Field label="Category *"><select value={assetForm.category} onChange={e=>setAssetForm({...assetForm,category:e.target.value})}>{["Computer & IT","Furniture","Electrical Equipment","Classroom Equipment","Sports Equipment","Laboratory Equipment","Vehicle","Other"].map(x=><option key={x}>{x}</option>)}</select></Field>
            <Field label="Location"><input value={assetForm.location} onChange={e=>setAssetForm({...assetForm,location:e.target.value})} placeholder="e.g. Computer Lab" /></Field>
            <Field label="Purchase Cost (₹) *"><input required min="0" type="number" value={assetForm.purchaseCost} onChange={e=>setAssetForm({...assetForm,purchaseCost:e.target.value})} placeholder="0" /></Field>
            <Field label="Purchase Date"><input type="date" value={assetForm.purchaseDate} onChange={e=>setAssetForm({...assetForm,purchaseDate:e.target.value})} /></Field>
            <Field label="Supplier"><input value={assetForm.supplier} onChange={e=>setAssetForm({...assetForm,supplier:e.target.value})} placeholder="Supplier / vendor name" /></Field>
            <Field label="Assigned To"><input value={assetForm.assignedTo} onChange={e=>setAssetForm({...assetForm,assignedTo:e.target.value})} placeholder="Staff / department" /></Field>
            <Field label="Condition"><select value={assetForm.condition} onChange={e=>setAssetForm({...assetForm,condition:e.target.value})}>{["New","Good","Fair","Damaged"].map(x=><option key={x}>{x}</option>)}</select></Field>
            <Field label="Asset Status"><select value={assetForm.status} onChange={e=>setAssetForm({...assetForm,status:e.target.value})}>{["Available","In Use","Maintenance","Retired"].map(x=><option key={x}>{x}</option>)}</select></Field>
            <Field label="Warranty / Expiry"><input value={assetForm.warranty} onChange={e=>setAssetForm({...assetForm,warranty:e.target.value})} placeholder="e.g. 2 years / 2027-06-30" /></Field>
            <Field label="Additional Notes" wide><textarea value={assetForm.notes} onChange={e=>setAssetForm({...assetForm,notes:e.target.value})} rows={3} placeholder="Serial number, specifications, remarks..." /></Field>
            <div className={styles.formFooter}><button type="button" className={styles.secondaryButton} onClick={()=>setShowForm(false)}>Cancel</button><button className={styles.primaryButton} type="submit">Save Asset</button></div>
          </form>}
        </section>
      </div>}

      {detail && <div className={styles.modalBackdrop} onMouseDown={e=>{if(e.target===e.currentTarget)setDetail(null);}}>
        <section className={styles.modal}>
          <div className={styles.modalHeader}><div><span className={styles.eyebrow}>FULL RECORD INFORMATION</span><h2>{detail.name}</h2></div><button className={styles.closeButton} onClick={()=>setDetail(null)}>×</button></div>
          <div className={styles.detailGrid}>{Object.entries(detail).filter(([k])=>!["id","createdAt"].includes(k)).map(([key,value])=><div className={styles.detailCell} key={key}><span>{key.replace(/([A-Z])/g," $1").replace(/^./,s=>s.toUpperCase())}</span><strong>{String(value || "—")}</strong></div>)}</div>
          <div className={styles.formFooter}><button className={styles.secondaryButton} onClick={()=>setDetail(null)}>Close</button><button className={styles.primaryButton} onClick={()=>openEdit(detail)}>Edit Record</button></div>
        </section>
      </div>}
      {!ready && <div className={styles.loading}>Loading resource records…</div>}
    </main>
  );
}

function Stat({label,value,tone,hint}:{label:string;value:string;tone:string;hint:string}) {
  return <article className={styles.statCard}><span className={`${styles.statIcon} ${styles[tone]}`}>▦</span><div><small>{label}</small><strong>{value}</strong><p>{hint}</p></div></article>;
}
function Field({label,children,wide=false}:{label:string;children:React.ReactNode;wide?:boolean}) {
  return <label className={`${styles.field} ${wide?styles.wide:""}`}><span>{label}</span>{children}</label>;
}
function SectionToolbar({title,count,search,setSearch,category,setCategory,categories}:{title:string;count:number;search:string;setSearch:(v:string)=>void;category:string;setCategory:(v:string)=>void;categories:string[]}) {
  return <div className={styles.toolbar}><div><h2>{title}</h2><span>{count} records</span></div><div className={styles.filters}><input aria-label="Search records" placeholder="Search records..." value={search} onChange={e=>setSearch(e.target.value)} /><select aria-label="Filter category" value={category} onChange={e=>setCategory(e.target.value)}>{categories.map(x=><option key={x}>{x}</option>)}</select></div></div>;
}
function EmptyState({label,hint,onAdd}:{label:string;hint:string;onAdd:()=>void}) {
  return <div className={styles.empty}><div>▤</div><h3>{label}</h3><p>{hint}</p><button className={styles.primaryButton} onClick={onAdd}>＋ Add New Record</button></div>;
}
