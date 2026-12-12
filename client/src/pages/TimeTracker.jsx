import { useEffect, useMemo, useState } from "react";
import "./TimeTracker.css";

const timerStorageKey = (uid) => `freelanceos_${uid}_active_timer`;
const ratesStorageKey = (uid) => `freelanceos_${uid}_project_rates`;

const readJSON = (key, fallback) => {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
};

const formatTime = (totalSeconds) => {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return [hours, minutes, seconds]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
};

const todayISO = () => new Date().toISOString().slice(0, 10);

export default function TimeTracker({ projects = [], timeLogs = [], setTimeLogs, userId }) {
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [rates, setRates] = useState({});
  const [timer, setTimer] = useState({
    projectId: "",
    elapsedSeconds: 0,
    startedAt: null,
    status: "idle",
  });
  const [now, setNow] = useState(Date.now());
  const [manualProjectId, setManualProjectId] = useState("");
  const [manualHours, setManualHours] = useState("");
  const [manualMinutes, setManualMinutes] = useState("");
  const [manualDate, setManualDate] = useState(todayISO());
  const [manualNote, setManualNote] = useState("");

  useEffect(() => {
    if (!userId) return;
    const savedRates = readJSON(ratesStorageKey(userId), {});
    setRates(savedRates && typeof savedRates === "object" ? savedRates : {});
    const savedTimer = readJSON(timerStorageKey(userId), null);
    if (
      savedTimer &&
      ["running", "paused"].includes(savedTimer.status) &&
      (typeof savedTimer.projectId === "string" || Number.isFinite(savedTimer.projectId))
    ) {
      setTimer({
        projectId: savedTimer.projectId,
        elapsedSeconds: Math.max(0, Number(savedTimer.elapsedSeconds) || 0),
        startedAt: savedTimer.status === "running" && Number.isFinite(savedTimer.startedAt)
          ? savedTimer.startedAt
          : null,
        status: savedTimer.status,
      });
      setSelectedProjectId(String(savedTimer.projectId));
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    try {
      localStorage.setItem(ratesStorageKey(userId), JSON.stringify(rates));
    } catch {
      // The tracker remains usable for this session if browser storage is unavailable.
    }
  }, [rates, userId]);

  useEffect(() => {
    if (!userId) return;
    try {
      if (timer.status === "idle") {
        localStorage.removeItem(timerStorageKey(userId));
      } else {
        localStorage.setItem(timerStorageKey(userId), JSON.stringify(timer));
      }
    } catch {
      // The timer continues in memory if browser storage is unavailable.
    }
  }, [timer, userId]);

  useEffect(() => {
    if (timer.status !== "running") return undefined;
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [timer.status]);

  const projectById = useMemo(
    () => new Map(projects.map((project) => [String(project.id), project])),
    [projects]
  );

  const currentSeconds =
    timer.status === "running" && timer.startedAt
      ? timer.elapsedSeconds + Math.max(0, Math.floor((now - timer.startedAt) / 1000))
      : timer.elapsedSeconds;

  const activeProject = projectById.get(String(timer.projectId));
  const selectedRate = Math.max(0, Number(rates[String(selectedProjectId)] ?? 65) || 0);
  const currentRate = Math.max(0, Number(rates[String(timer.projectId)] ?? 65) || 0);
  const currentEarned = (currentSeconds / 3600) * currentRate;

  const updateRate = (projectId, value) => {
    const parsed = value === "" ? "" : Number(value);
    if (parsed !== "" && (!Number.isFinite(parsed) || parsed < 0 || parsed > 100000)) return;
    setRates((previous) => ({ ...previous, [String(projectId)]: parsed }));
  };

  const startTimer = () => {
    if (!selectedProjectId || !projectById.has(String(selectedProjectId))) {
      alert("Please select an existing project first.");
      return;
    }
    if (timer.status === "paused" && String(timer.projectId) === String(selectedProjectId)) {
      setTimer((previous) => ({
        ...previous,
        startedAt: Date.now(),
        status: "running",
      }));
      return;
    }
    if (timer.status !== "idle") {
      alert("Save or reset the current timer before switching projects.");
      return;
    }
    setTimer({
      projectId: projects.find((project) => String(project.id) === String(selectedProjectId)).id,
      elapsedSeconds: 0,
      startedAt: Date.now(),
      status: "running",
    });
  };

  const pauseTimer = () => {
    if (timer.status !== "running") return;
    setTimer((previous) => ({
      ...previous,
      elapsedSeconds:
        previous.elapsedSeconds +
        Math.max(0, Math.floor((Date.now() - previous.startedAt) / 1000)),
      startedAt: null,
      status: "paused",
    }));
    setNow(Date.now());
  };

  const resetTimer = () => {
    if (timer.status !== "idle" && !window.confirm("Discard this unsaved time session?")) return;
    setTimer({ projectId: "", elapsedSeconds: 0, startedAt: null, status: "idle" });
  };

  const saveCurrentSession = () => {
    const seconds = currentSeconds;
    const project = projectById.get(String(timer.projectId));
    if (!project || seconds <= 0) {
      alert("Select a project and record some time before saving.");
      return;
    }
    if (timer.status === "running") {
      alert("Pause the timer before saving the session.");
      return;
    }
    const rate = currentRate;
    const log = {
      id: Date.now(),
      project: project.name,
      projectId: project.id,
      seconds,
      rate,
      earned: Number(((seconds / 3600) * rate).toFixed(2)),
      date: new Date().toLocaleDateString(),
      dateISO: todayISO(),
      note: "Tracked session",
    };
    setTimeLogs((previous) => [log, ...previous]);
    setTimer({ projectId: "", elapsedSeconds: 0, startedAt: null, status: "idle" });
    setSelectedProjectId("");
  };

  const addManualEntry = (event) => {
    event.preventDefault();
    const project = projectById.get(String(manualProjectId));
    const hours = Number(manualHours || 0);
    const minutes = Number(manualMinutes || 0);
    const seconds = Math.round(hours * 3600 + minutes * 60);
    if (!project) {
      alert("Please select a project for this entry.");
      return;
    }
    if (!Number.isFinite(hours) || !Number.isFinite(minutes) || hours < 0 || minutes < 0 || minutes > 59 || seconds <= 0) {
      alert("Enter valid hours and minutes. The total time must be greater than zero.");
      return;
    }
    const rate = Math.max(0, Number(rates[String(project.id)] ?? 65) || 0);
    const date = new Date(`${manualDate}T12:00:00`);
    const log = {
      id: Date.now(),
      project: project.name,
      projectId: project.id,
      seconds,
      rate,
      earned: Number(((seconds / 3600) * rate).toFixed(2)),
      date: date.toLocaleDateString(),
      dateISO: manualDate,
      note: manualNote.trim() || "Manual time entry",
    };
    setTimeLogs((previous) => [log, ...previous]);
    setManualHours("");
    setManualMinutes("");
    setManualNote("");
  };

  const editLog = (log) => {
    const newNote = window.prompt("Update the note for this time log:", log.note || "");
    if (newNote === null) return;
    setTimeLogs((previous) =>
      previous.map((item) => item.id === log.id ? { ...item, note: newNote.trim() } : item)
    );
  };

  const deleteLog = (id) => {
    if (!window.confirm("Delete this time log?")) return;
    setTimeLogs((previous) => previous.filter((log) => log.id !== id));
  };

  const totalSeconds = timeLogs.reduce((sum, log) => sum + Number(log.seconds || 0), 0);
  const totalEarnings = timeLogs.reduce((sum, log) => sum + Number(log.earned || 0), 0);
  const projectSummary = projects.map((project) => {
    const matching = timeLogs.filter((log) =>
      String(log.projectId ?? "") === String(project.id) ||
      (!log.projectId && log.project === project.name)
    );
    return {
      ...project,
      seconds: matching.reduce((sum, log) => sum + Number(log.seconds || 0), 0),
      earned: matching.reduce((sum, log) => sum + Number(log.earned || 0), 0),
    };
  });

  return (
    <main className="tracker-page">
      <header className="tracker-header">
        <div>
          <p className="tracker-eyebrow">WORKSPACE / TRACKING</p>
          <h1>Time Tracker</h1>
          <p className="tracker-subtitle">Track project hours, manage sessions and calculate billable earnings.</p>
        </div>
        <span className={`tracker-status ${timer.status === "running" ? "is-running" : ""}`}>
          <span className="status-dot" />
          {timer.status === "running" ? "Tracking active" : timer.status === "paused" ? "Timer paused" : "Ready to track"}
        </span>
      </header>

      <section className="tracker-card tracker-main-card">
        <div className="tracker-controls">
          <label className="tracker-field">
            <span>Choose project</span>
            <select
              value={selectedProjectId}
              onChange={(event) => setSelectedProjectId(event.target.value)}
              disabled={timer.status === "running"}
            >
              <option value="">Select an existing project</option>
              {projects.map((project) => (
                <option key={project.id} value={String(project.id)}>{project.name} — {project.client}</option>
              ))}
            </select>
          </label>
          <label className="tracker-field rate-field">
            <span>Hourly rate (USD)</span>
            <input
              type="number"
              min="0"
              max="100000"
              step="0.5"
              value={selectedProjectId ? (rates[String(selectedProjectId)] ?? 65) : 65}
              onChange={(event) => selectedProjectId && updateRate(selectedProjectId, event.target.value)}
              disabled={!selectedProjectId || timer.status === "running"}
            />
          </label>
        </div>

        {projects.length === 0 && <p className="tracker-hint">Create a project first from the sidebar to start tracking time.</p>}

        <p className="tracker-label">CURRENT SESSION</p>
        <div className="tracker-time">{formatTime(currentSeconds)}</div>
        <p className="tracker-session-name">{activeProject ? activeProject.name : "No project selected for tracking"}</p>
        <div className="tracker-session-meta">
          Rate: ${currentRate.toFixed(2)}/hr <span>·</span> Estimated earnings: ${currentEarned.toFixed(2)}
        </div>

        <div className="tracker-actions">
          {timer.status === "running" ? (
            <button className="tracker-button primary" onClick={pauseTimer}>Pause</button>
          ) : (
            <button className="tracker-button primary" onClick={startTimer} disabled={!selectedProjectId && timer.status === "idle"}>
              {timer.status === "paused" ? "Resume" : "Start timer"}
            </button>
          )}
          <button className="tracker-button secondary" onClick={saveCurrentSession} disabled={timer.status === "idle" || timer.status === "running" || currentSeconds === 0}>
            Stop & Save
          </button>
          <button className="tracker-button secondary" onClick={resetTimer} disabled={timer.status === "idle"}>Discard</button>
        </div>
        <p className="tracker-hint">The active session is saved in this browser for this signed-in account, so a refresh won't reset the timer.</p>
      </section>

      <section className="tracker-stats">
        <article className="tracker-stat"><p>Total tracked time</p><h2>{(totalSeconds / 3600).toFixed(2)} hrs</h2></article>
        <article className="tracker-stat"><p>Logged sessions</p><h2>{timeLogs.length}</h2></article>
        <article className="tracker-stat"><p>Total time earnings</p><h2>${totalEarnings.toFixed(2)}</h2></article>
      </section>

      <section className="tracker-card logs-card">
        <div className="logs-heading">
          <div><h2>Manual time entry</h2><p>Add work you completed without running the timer</p></div>
        </div>
        <form className="manual-entry-form" onSubmit={addManualEntry}>
          <label className="tracker-field">
            <span>Project</span>
            <select value={manualProjectId} onChange={(event) => setManualProjectId(event.target.value)} required>
              <option value="">Select project</option>
              {projects.map((project) => <option key={project.id} value={String(project.id)}>{project.name}</option>)}
            </select>
          </label>
          <label className="tracker-field"><span>Hours</span><input type="number" min="0" step="0.25" value={manualHours} onChange={(event) => setManualHours(event.target.value)} placeholder="e.g. 2" /></label>
          <label className="tracker-field"><span>Minutes</span><input type="number" min="0" max="59" step="1" value={manualMinutes} onChange={(event) => setManualMinutes(event.target.value)} placeholder="e.g. 30" /></label>
          <label className="tracker-field"><span>Date</span><input type="date" value={manualDate} onChange={(event) => setManualDate(event.target.value)} required /></label>
          <label className="tracker-field note-field"><span>Note (optional)</span><input maxLength="120" value={manualNote} onChange={(event) => setManualNote(event.target.value)} placeholder="What did you work on?" /></label>
          <button className="tracker-button primary manual-submit" type="submit" disabled={projects.length === 0}>Add time entry</button>
        </form>
      </section>

      <section className="tracker-card logs-card">
        <div className="logs-heading">
          <div><h2>Project summary</h2><p>Hours and earnings from saved time logs</p></div>
        </div>
        {projectSummary.length === 0 ? <p className="empty-logs">No projects available yet.</p> : (
          <div className="summary-list">
            {projectSummary.map((project) => (
              <div className="summary-row" key={project.id}>
                <div><strong>{project.name}</strong><p>{project.client}</p></div>
                <div className="summary-values"><strong>{(project.seconds / 3600).toFixed(2)} hrs</strong><span>${project.earned.toFixed(2)}</span></div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="tracker-card logs-card">
        <div className="logs-heading">
          <div><h2>Time logs</h2><p>Your saved work sessions and manual entries</p></div>
          <span className="logs-count">{timeLogs.length} entries</span>
        </div>
        {timeLogs.length === 0 ? (
          <div className="empty-logs"><h3>No time logs yet</h3><p>Start tracking or add a manual entry to create your first record.</p></div>
        ) : (
          <div className="logs-list">
            {timeLogs.map((log) => (
              <article className="log-row" key={log.id}>
                <div className="log-details">
                  <strong>{log.project}</strong>
                  <p>{log.date} · {formatTime(log.seconds)} · ${Number(log.rate || 0).toFixed(2)}/hr</p>
                  {log.note && <p className="log-note">{log.note}</p>}
                </div>
                <div className="log-actions">
                  <strong>${Number(log.earned || 0).toFixed(2)}</strong>
                  <button type="button" onClick={() => editLog(log)}>Edit note</button>
                  <button type="button" className="delete-log" onClick={() => deleteLog(log.id)}>Delete</button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
