
import { useState, useEffect } from "react";
import Invoices from "./pages/Invoices";
import Clients from "./pages/Clients";
import TimeTracker from "./pages/TimeTracker";
import Login from "./pages/login";
import { isValidProjectTitle } from "./utils/projectUtils";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth } from "./firebase";
import {
  safeGetJSON,
  safeSetJSON,
} from "./utils/storageUtils";

const getUserStorageKey = (uid, section) => `freelanceos_${uid}_${section}`;
const isValidDate = (value) => typeof value === "string" && !Number.isNaN(Date.parse(value));
const normalizeProjects = (value) =>
  !Array.isArray(value)
    ? []
    : value
        .filter(
          (item) =>
            item &&
            (typeof item.id === "string" ||
              Number.isFinite(item.id)) &&
            typeof item.name === "string" &&
            item.name.trim() &&
            typeof item.client === "string" &&
            item.client.trim() &&
            Number.isFinite(Number(item.amount)) &&
            Number(item.amount) >= 0 &&
            Number.isFinite(Number(item.progress)) &&
            Number(item.progress) >= 0 &&
            Number(item.progress) <= 100 &&
            isValidDate(item.due)
        )
        .map((item) => ({
          ...item,
          name: item.name.trim(),
          client: item.client.trim(),
          amount: Number(item.amount),
          progress: Number(item.progress),
          tasks: Array.isArray(item.tasks)
            ? item.tasks
                .filter(
                  (task) =>
                    task &&
                    (typeof task.id === "string" ||
                      Number.isFinite(task.id)) &&
                    typeof task.title === "string" &&
                    task.title.trim()
                )
                .map((task) => ({
                  ...task,
                  title: task.title.trim(),
                  completed: Boolean(task.completed),
                }))
            : [],
          status: ["active", "completed", "paused"].includes(item.status)
            ? item.status
            : "active",
        }));
const normalizeInvoices = (value) => !Array.isArray(value) ? [] : value.filter((item) => item && (typeof item.id === "string" || Number.isFinite(item.id)) && typeof item.client === "string" && item.client.trim() && typeof item.items === "string" && item.items.trim() && Number.isFinite(Number(item.amount)) && Number(item.amount) >= 0 && ["pending", "overdue", "paid"].includes(item.status) && isValidDate(item.date)).map((item) => ({ ...item, client: item.client.trim(), items: item.items.trim(), amount: Number(item.amount) }));
const normalizeTimeLogs = (value) => !Array.isArray(value) ? [] : value.filter((item) => item && (typeof item.id === "string" || Number.isFinite(item.id)) && typeof item.project === "string" && item.project.trim() && Number.isFinite(Number(item.seconds)) && Number(item.seconds) > 0 && Number.isFinite(Number(item.rate)) && Number(item.rate) >= 0 && Number.isFinite(Number(item.earned)) && Number(item.earned) >= 0 && typeof item.date === "string" && item.date.trim()).map((item) => ({ ...item, project: item.project.trim(), seconds: Number(item.seconds), rate: Number(item.rate), earned: Number(item.earned) }));

export default function App() {
 const [user, setUser] = useState(null);
const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });

    return unsubscribe;
  }, []);

  
  const [tab, setTab] = useState("Dashboard");
  const [invoiceFilter, setInvoiceFilter] = useState("all");
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [isTracking, setIsTracking] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [trackedProject, setTrackedProject] = useState("");
  const [taskDrafts, setTaskDrafts] = useState({});
  const [timeLogs, setTimeLogs] = useState([]);
  const [projects, setProjects] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [workspaceReady, setWorkspaceReady] = useState(false);
  const [dataUserId, setDataUserId] = useState(null);
  const [form, setForm] = useState({ name: "", client: "", amount: "" });
  const [formError, setFormError] = useState("");

  const todayDate = new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  const greeting = new Date().getHours() < 12 ? "Good morning" : new Date().getHours() < 18 ? "Good afternoon" : "Good evening";
  
  useEffect(() => {
    let interval;
    if (isTracking) interval = setInterval(() => setSeconds((current) => current + 1), 1000);
    return () => clearInterval(interval);
  }, [isTracking]);

  // Each Firebase account has separate browser storage, keyed by its Firebase UID.
  useEffect(() => {
    if (!user?.uid) {
      setWorkspaceReady(false); setDataUserId(null); setProjects([]); setInvoices([]); setTimeLogs([]);
      return;
    }
    setWorkspaceReady(false); setDataUserId(null); setProjects([]); setInvoices([]); setTimeLogs([]);
    setSelectedInvoice(null); setTab("Dashboard"); setSeconds(0); setIsTracking(false); setTrackedProject("");
    const uid = user.uid;
    setProjects(normalizeProjects(safeGetJSON(getUserStorageKey(uid, "projects"), [])));
    setInvoices(normalizeInvoices(safeGetJSON(getUserStorageKey(uid, "invoices"), [])));
    setTimeLogs(normalizeTimeLogs(safeGetJSON(getUserStorageKey(uid, "time_logs"), [])));
    setDataUserId(uid); setWorkspaceReady(true);
  }, [user?.uid]);

  useEffect(() => { if (workspaceReady && user?.uid && dataUserId === user.uid) safeSetJSON(getUserStorageKey(user.uid, "projects"), normalizeProjects(projects)); }, [projects, user?.uid, dataUserId, workspaceReady]);
  useEffect(() => { if (workspaceReady && user?.uid && dataUserId === user.uid) safeSetJSON(getUserStorageKey(user.uid, "invoices"), normalizeInvoices(invoices)); }, [invoices, user?.uid, dataUserId, workspaceReady]);
  useEffect(() => { if (workspaceReady && user?.uid && dataUserId === user.uid) safeSetJSON(getUserStorageKey(user.uid, "time_logs"), normalizeTimeLogs(timeLogs)); }, [timeLogs, user?.uid, dataUserId, workspaceReady]);

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      alert(error.message);
    }
  };

  const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);

  const generatePDF = (inv) => {
    if (!inv || !inv.client?.trim() || !inv.items?.trim() || !Number.isFinite(Number(inv.amount)) || Number(inv.amount) < 0 || !isValidDate(inv.date) || !["pending", "overdue", "paid"].includes(inv.status)) {
      alert("This invoice contains invalid information and cannot be printed."); return;
    }
    const win = window.open("", "_blank");
    if (!win) { alert("Please allow pop-ups to generate the invoice PDF."); return; }
    win.document.write(`<html><head><title>Invoice #${escapeHTML(inv.id)}</title><style>body{font-family:sans-serif;padding:40px}.header{display:flex;justify-content:space-between}table{width:100%;border-collapse:collapse;margin-top:20px}td,th{border:1px solid #ddd;padding:10px}</style></head><body><div class="header"><div><h2>FreelanceOS</h2><p>Invoice #${escapeHTML(inv.id)}</p></div><div><p><b>From:</b> ${escapeHTML(user.displayName || user.email)} (${escapeHTML(user.email)})</p><p><b>To:</b> ${escapeHTML(inv.client)}</p><p><b>Date:</b> ${escapeHTML(inv.date)}</p></div></div><table><tr><th>Description</th><th>Amount</th></tr><tr><td>${escapeHTML(inv.items)}</td><td>$${Number(inv.amount).toFixed(2)}</td></tr></table><h2>Total: $${Number(inv.amount).toFixed(2)} - ${escapeHTML(inv.status.toUpperCase())}</h2><script>window.print()</script></body></html>`);
    win.document.close();
  };

  const addProject = () => {
const addProject = () => {
  const name = form.name.trim();
  const client = form.client.trim();
  const amountText = String(form.amount).trim();
  const amount = Number(amountText);

  if (!isValidProjectTitle(name) || !client) {
    setFormError("Please enter a valid project name and client.");
    return;
  }

  if (!amountText || !Number.isFinite(amount) || amount <= 0) {
    setFormError("Enter a valid amount greater than 0.");
    return;
  }

  if (name.length > 80 || client.length > 80) {
    setFormError("Project and client names must be 80 characters or fewer.");
    return;
  }

  const id = Date.now();
  const today = new Date().toISOString().split("T")[0];

  setProjects((current) => [
    ...current,
    {
      id,
      name,
      client,
      amount,
      due: today,
      progress: 0,
      tasks: [],
      status: "active",
    },
  ]);

  setInvoices((current) => [
    ...current,
    {
      id: id + 1,
      client,
      amount,
      status: "pending",
      date: today,
      items: name,
    },
  ]);

  setForm({ name: "", client: "", amount: "" });
  setFormError("");
};
  


  // === YEH 4 BOXES AB 100% WORKING HAIN ===
  const filteredInvoices = invoiceFilter === "all" ? invoices : invoices.filter(i => i.status === invoiceFilter);
  const totalEarned = invoices.filter(i => i.status === "paid").reduce((a, b) => a + b.amount, 0);
  const invoicesDue = invoices.filter(i => i.status !== "paid").reduce((a, b) => a + b.amount, 0);
  const avgDailyRate = projects.length > 0 ? Math.round(projects.reduce((total, project) => total + Number(project.amount), 0) / projects.length) : 0;
  const hourlyRate = 65;
  const earnedNow = ((seconds / 3600) * hourlyRate).toFixed(2);
  const calculateProgress = (tasks) => {
  if (!tasks.length) return 0;
  const completedTasks = tasks.filter((task) => task.completed).length;
  return Math.round((completedTasks / tasks.length) * 100);
};

const addTask = (projectId) => {
  const title = (taskDrafts[projectId] || "").trim();

  if (!title) {
    alert("Please enter a task name.");
    return;
  }

  if (title.length > 100) {
    alert("Task name must be 100 characters or fewer.");
    return;
  }

  setProjects((current) =>
    current.map((project) => {
      if (project.id !== projectId) return project;

      const tasks = [
        ...(project.tasks || []),
        { id: Date.now(), title, completed: false },
      ];

      return {
        ...project,
        tasks,
        progress: calculateProgress(tasks),
        status: "active",
      };
    })
  );

  setTaskDrafts((current) => ({ ...current, [projectId]: "" }));
};

const toggleTask = (projectId, taskId) => {
  setProjects((current) =>
    current.map((project) => {
      if (project.id !== projectId) return project;

      const tasks = (project.tasks || []).map((task) =>
        task.id === taskId
          ? { ...task, completed: !task.completed }
          : task
      );

      const progress = calculateProgress(tasks);

      return {
        ...project,
        tasks,
        progress,
        status: progress === 100 ? "completed" : "active",
      };
    })
  );
};

const deleteTask = (projectId, taskId) => {
  setProjects((current) =>
    current.map((project) => {
      if (project.id !== projectId) return project;

      const tasks = (project.tasks || []).filter(
        (task) => task.id !== taskId
      );

      const progress = calculateProgress(tasks);

      return {
        ...project,
        tasks,
        progress,
        status: progress === 100 ? "completed" : "active",
      };
    })
  );
};


  if (authLoading || (user && (!workspaceReady || dataUserId !== user.uid))) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "Outfit, sans-serif", background: "#FDF5ED" }}>
        Loading...
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  return (
    <div style={{ display: 'flex', minHeight: '100vh', fontFamily: 'Outfit, sans-serif', background: '#FDF5ED' }}>
      <link href="https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Outfit:wght@400;600;700&display=swap" rel="stylesheet" />
      <div style={{ width: '240px', background: '#121214', color: 'white', padding: '20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <div>
          <div style={{ marginBottom: '40px' }}><h2 style={{ margin: 0, fontSize: '18px' }}>Freelance<span style={{ color: '#E85D2A' }}>OS</span></h2><p style={{ fontSize: '10px', color: '#888', fontFamily: 'DM Mono' }}>V2.4 · WORKSPACE</p></div>
          {[
            { label: 'Dashboard' }, { label: 'Projects' }, { label: 'Invoices', badge: invoices.filter(i => i.status !== 'paid').length }, { label: 'Clients' }, { label: 'Time' }
          ].map(item => (
            <div key={item.label} onClick={() => setTab(item.label)} style={{ padding: '10px 12px', borderRadius: '8px', marginBottom: '6px', background: tab === item.label ? 'white' : 'transparent', color: tab === item.label ? 'black' : '#888', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', fontSize: '14px', fontWeight: tab === item.label ? 600 : 400 }}>
              <span>{item.label}</span>
              {item.badge > 0 && <span style={{ background: '#E85D2A', color: 'white', borderRadius: '50%', width: '18px', height: '18px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px' }}>{item.badge}</span>}
            </div>
          ))}
          <div style={{ background: '#1E1E20', padding: '12px', borderRadius: '8px', marginTop: '20px' }}>
            <p style={{ fontSize: '12px', margin: 0 }}>New Project</p>
            <input maxLength={80} value={form.name} onChange={e => { setForm({ ...form, name: e.target.value }); setFormError(""); }} placeholder="Project name" style={{ width: '100%', padding: '6px', marginTop: '6px', borderRadius: '6px', border: 'none', fontSize: '11px' }} />
            <input maxLength={80} value={form.client} onChange={e => { setForm({ ...form, client: e.target.value }); setFormError(""); }} placeholder="Client" style={{ width: '100%', padding: '6px', marginTop: '6px', borderRadius: '6px', border: 'none', fontSize: '11px' }} />
            <input type="number" min="0.01" step="0.01" value={form.amount} onChange={e => { setForm({ ...form, amount: e.target.value }); setFormError(""); }} placeholder="$ Amount" style={{ width: '100%', padding: '6px', marginTop: '6px', borderRadius: '6px', border: 'none', fontSize: '11px' }} />
            {formError && <p role="alert" style={{ color: "#ffb199", fontSize: "10px", margin: "6px 0 0" }}>{formError}</p>}
            <button onClick={addProject} style={{ width: '100%', padding: '8px', background: '#E85D2A', color: 'white', border: 'none', borderRadius: '6px', marginTop: '8px', cursor: 'pointer', fontSize: '12px' }}>+ Add Project</button>
          </div>
        </div>
        <div style={{ borderTop: '1px solid #222', paddingTop: '16px' }}>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '12px' }}>
            <div style={{ width: '32px', height: '32px', flexShrink: 0, background: '#E85D2A', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>{(user.displayName || user.email || "U").charAt(0).toUpperCase()}</div>
            <div style={{ minWidth: 0, overflow: 'hidden' }}><div style={{ fontSize: '13px', fontWeight: 600, overflowWrap: 'anywhere' }}>{user.displayName || user.email}</div><div style={{ fontSize: '10px', color: '#888', overflowWrap: 'anywhere' }}>{user.email}</div></div>
          </div>
          <button type="button" onClick={handleLogout} style={{ width: '100%', padding: '9px 12px', background: '#2A2A2D', color: 'white', border: '1px solid #444', borderRadius: '7px', cursor: 'pointer', fontSize: '12px', fontWeight: 600 }}>Log Out</button>
        </div>
      </div>

      <div style={{ flex: 1, padding: '30px 36px', overflowY: 'auto' }}>
        {tab === "Dashboard" && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '30px' }}>
              <div>
                <h1 style={{ margin: 0, fontSize: '22px', lineHeight: '1.2' }}>{greeting}, {user.displayName || user.email}</h1>
                <p style={{ fontSize: '12px', color: '#888', fontFamily: 'DM Mono', marginTop: '6px' }}>{todayDate}</p>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', border: '1px solid #EAE0D5', background: '#FFFDF9', marginBottom: '24px' }}>
              <div style={{ padding: '20px', borderRight: '1px solid #EAE0D5', borderBottom: '1px solid #EAE0D5' }}><div style={{ fontSize: '10px', color: '#999', fontFamily: 'DM Mono' }}>TOTAL EARNED</div><div style={{ fontSize: '32px', fontWeight: 700 }}>${totalEarned.toLocaleString()}</div></div>
              <div style={{ padding: '20px', borderBottom: '1px solid #EAE0D5' }}><div style={{ fontSize: '10px', color: '#999', fontFamily: 'DM Mono' }}>ACTIVE PROJECTS</div><div style={{ fontSize: '32px', fontWeight: 700 }}>{projects.filter((project) => project.status === "active").length}</div></div>
              <div style={{ padding: '20px', borderRight: '1px solid #EAE0D5' }}><div style={{ fontSize: '10px', color: '#999', fontFamily: 'DM Mono' }}>INVOICES DUE</div><div style={{ fontSize: '32px', fontWeight: 700 }}>${invoicesDue.toLocaleString()}</div></div>
              <div style={{ padding: '20px' }}><div style={{ fontSize: '10px', color: '#999', fontFamily: 'DM Mono' }}>AVG. PROJECT VALUE</div><div style={{ fontSize: '32px', fontWeight: 700 }}>${avgDailyRate.toLocaleString()}</div></div>
            </div>
            <div style={{ background: '#FFFDF9', border: '1px solid #EAE0D5' }}>
              <div style={{ padding: '16px 20px', borderBottom: '1px solid #EAE0D5', fontWeight: 600, fontSize: '13px' }}>Active Projects</div>
              {projects.filter((project) => project.status === "active").length === 0 && <p style={{ padding: "18px", color: "#888" }}>No active projects yet.</p>}
              {projects.filter((project) => project.status === "active").map(p => (
                <div key={p.id} style={{ padding: '18px 20px', borderBottom: '1px solid #F0E6D9', display: 'flex', justifyContent: 'space-between' }}>
                  <div style={{ flex: 1 }}><div style={{ fontWeight: 600, fontSize: '14px' }}>{p.name}</div><div style={{ fontSize: '11px', color: '#999', fontFamily: 'DM Mono' }}>{p.client}</div><div style={{ marginTop: '10px', height: '4px', background: '#F0E6D9', width: '90%' }}><div style={{ width: `${p.progress}%`, height: '100%', background: p.progress > 70 ? '#E85D2A' : '#121212' }}></div></div></div>
                  <div style={{ textAlign: 'right' }}><div style={{ fontFamily: 'DM Mono', fontWeight: 600, fontSize: '13px' }}>${p.amount.toLocaleString()}</div><div style={{ fontSize: '10px', color: '#999', fontFamily: 'DM Mono' }}>{p.progress}%</div></div>
                </div>
              ))}
            </div>
          </>
        )}
        {tab === "Projects" && (
  <div>
    <h2>Projects - {projects.length}</h2>
    <p style={{ fontSize: "12px", color: "#888", fontFamily: "DM Mono" }}>
      Manage project tasks and track progress automatically.
    </p>

    <div style={{ background: "#FFFDF9", border: "1px solid #EAE0D5", marginTop: "16px" }}>
      {projects.length === 0 && (
        <p style={{ padding: "18px", color: "#888" }}>
          No projects yet. Use New Project to add one.
        </p>
      )}

      {projects.map((p) => (
        <div
          key={p.id}
          style={{ padding: "20px", borderBottom: "1px solid #eee" }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", gap: "12px" }}>
            <div>
              <strong>{p.name}</strong>
              <div style={{ fontSize: "12px", color: "#888", marginTop: "4px" }}>
                Client: {p.client}
              </div>
            </div>

            <div style={{ textAlign: "right" }}>
              <strong>${p.amount}</strong>
              <div style={{ fontSize: "11px", color: "#888" }}>
                {p.status === "completed" ? "Completed" : "Active"}
              </div>
            </div>
          </div>

          <div style={{ marginTop: "16px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", marginBottom: "6px" }}>
              <strong>Project Progress</strong>
              <strong>{p.progress}%</strong>
            </div>

            <div style={{ height: "8px", background: "#EAE0D5", borderRadius: "10px", overflow: "hidden" }}>
              <div
                style={{
                  width: `${p.progress}%`,
                  height: "100%",
                  background: p.progress === 100 ? "#26965B" : "#E85D2A",
                  transition: "width 0.3s",
                }}
              />
            </div>
          </div>

          <div style={{ marginTop: "18px" }}>
            <strong>Project Tasks ({(p.tasks || []).filter(t => t.completed).length}/{(p.tasks || []).length})</strong>

            {(p.tasks || []).length === 0 && (
              <p style={{ color: "#888", fontSize: "12px" }}>
                No tasks added yet.
              </p>
            )}

            {(p.tasks || []).map((task) => (
              <div
                key={task.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  padding: "9px 0",
                  borderBottom: "1px solid #eee",
                }}
              >
                <input
                  type="checkbox"
                  checked={task.completed}
                  onChange={() => toggleTask(p.id, task.id)}
                />

                <span
                  style={{
                    flex: 1,
                    textDecoration: task.completed ? "line-through" : "none",
                    color: task.completed ? "#999" : "#333",
                  }}
                >
                  {task.title}
                </span>

                <button
                  onClick={() => deleteTask(p.id, task.id)}
                  style={{
                    border: "none",
                    background: "transparent",
                    color: "#E85D2A",
                    cursor: "pointer",
                  }}
                >
                  Remove
                </button>
              </div>
            ))}

            <div style={{ display: "flex", gap: "8px", marginTop: "12px" }}>
              <input
                maxLength={100}
                value={taskDrafts[p.id] || ""}
                onChange={(e) =>
                  setTaskDrafts((current) => ({
                    ...current,
                    [p.id]: e.target.value,
                  }))
                }
                placeholder="Enter a new task..."
                style={{
                  flex: 1,
                  padding: "9px",
                  border: "1px solid #ddd",
                  borderRadius: "6px",
                }}
              />

              <button
                onClick={() => addTask(p.id)}
                style={{
                  background: "#E85D2A",
                  color: "white",
                  border: "none",
                  borderRadius: "6px",
                  padding: "8px 14px",
                  cursor: "pointer",
                }}
              >
                + Add Task
              </button>
            </div>
          </div>

          <button
            onClick={() => {
              if (window.confirm(`Delete project "${p.name}"?`)) {
                setProjects((current) =>
                  current.filter((project) => project.id !== p.id)
                );

                setInvoices((current) =>
                  current.filter(
                    (invoice) =>
                      invoice.items !== p.name ||
                      invoice.client !== p.client
                  )
                );

                setSelectedInvoice(null);
              }
            }}
            style={{
              marginTop: "16px",
              background: "#ff4444",
              color: "white",
              border: "none",
              borderRadius: "5px",
              padding: "7px 12px",
              cursor: "pointer",
            }}
          >
            Delete Project
          </button>
        </div>
      ))}
    </div>
  </div>
)}
        {tab === "Invoices" && (
          <div>
            <h2 style={{ margin: 0 }}>Invoices</h2>
            <p style={{ fontSize: '12px', color: '#888', fontFamily: 'DM Mono', marginTop: '4px' }}>Manage and download client invoices</p>
            <div style={{ display: 'flex', gap: '8px', margin: '16px 0' }}>
              {['all', 'pending', 'overdue', 'paid'].map(f => (
                <button key={f} onClick={() => setInvoiceFilter(f)} style={{ padding: '6px 14px', borderRadius: '20px', border: '1px solid #ddd', background: invoiceFilter === f ? '#121214' : 'white', color: invoiceFilter === f ? 'white' : '#333', textTransform: 'capitalize', cursor: 'pointer', fontSize: '12px' }}>{f} ({f === 'all' ? invoices.length : invoices.filter(i => i.status === f).length})</button>
              ))}
            </div>
            <div style={{ background: '#FFFDF9', border: '1px solid #EAE0D5' }}>
              {filteredInvoices.length === 0 ? <div style={{ padding: '20px', textAlign: 'center', color: '#999' }}>No invoices found</div> :
                filteredInvoices.map(inv => (
                  <div key={inv.id} onClick={() => setSelectedInvoice(inv)} style={{ padding: '16px', borderBottom: '1px solid #eee', display: 'flex', justifyContent: 'space-between', cursor: 'pointer', background: selectedInvoice?.id === inv.id ? '#FFF0E8' : 'transparent' }}>
                    <span style={{ flex: 1 }}>{inv.client} - {inv.items}</span><span style={{ fontFamily: 'DM Mono' }}>${inv.amount}</span>
                    <span style={{ marginLeft: '12px', padding: '4px 10px', borderRadius: '12px', fontSize: '11px', background: inv.status === 'paid' ? '#d4edda' : inv.status === 'overdue' ? '#f8d7da' : '#fff3cd' }}>{inv.status}</span>
                  </div>
                ))}
            </div>
            {selectedInvoice && (
              <div style={{ marginTop: '20px', padding: '20px', background: 'white', border: '2px solid #E85D2A', borderRadius: '12px' }}>
                <h3 style={{ margin: 0 }}>Invoice #{selectedInvoice.id}</h3>
                <p style={{ fontSize: '13px' }}>Client: {selectedInvoice.client} | Amount: ${selectedInvoice.amount} | Status: {selectedInvoice.status}</p>
                <div style={{ display: 'flex', gap: '10px', marginTop: '12px' }}>
                  <button onClick={() => generatePDF(selectedInvoice)} style={{ padding: '10px 20px', background: '#E85D2A', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 600 }}>Download PDF</button>
                  <button onClick={() => {
                    if (!invoices.some((invoice) => invoice.id === selectedInvoice.id)) { alert("This invoice is no longer available."); setSelectedInvoice(null); return; }
                    setInvoices((current) => current.map((invoice) => invoice.id === selectedInvoice.id ? { ...invoice, status: invoice.status === "paid" ? "pending" : "paid" } : invoice));
                    setSelectedInvoice(null);
                  }} style={{ padding: '10px 20px', background: '#121214', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer' }}>Toggle Paid/Pending</button>
                  <button onClick={() => setSelectedInvoice(null)} style={{ padding: '10px 20px', background: 'white', border: '1px solid #ddd', borderRadius: '8px', cursor: 'pointer' }}>Close</button>
                </div>
              </div>
            )}
          </div>
        )}
       {tab === "Time" && (
  <TimeTracker
    projects={projects}
    timeLogs={timeLogs}
    setTimeLogs={setTimeLogs}
    userId={user.uid}
  />
)}
        {tab === "Clients" && <div><h2>Clients</h2>{[...new Set(projects.map(p => p.client))].length === 0 ? <p style={{ color: "#888" }}>No clients yet. Add a project to create your first client record.</p> : [...new Set(projects.map(p => p.client))].map(c => <div key={c} style={{ padding: '12px', background: 'white', border: '1px solid #eee', marginBottom: '8px' }}>{c} - Total Billed: ${projects.filter(p => p.client === c).reduce((a, b) => a + Number(b.amount), 0).toLocaleString()}</div>)}</div>}
      </div>
    </div>
  );
}