 import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";

function AdminConfig() {
  const navigate = useNavigate();
  const [config, setConfig] = useState({
    startTime: "",
    durationMinutes: 30,
    positiveMarks: 1,
    negativeMarks: 0,
    quizName: "Trivia Quiz",
    registrationFields: {},
  });
  const [fields, setFields] = useState([]);
  const [newFieldName, setNewFieldName] = useState("");
  const [newFieldRequired, setNewFieldRequired] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState("");
  const [message, setMessage] = useState("");
  const [serverTime, setServerTime] = useState(null);
  const [quizStatus, setQuizStatus] = useState(null);
  const [resetting, setResetting] = useState(false);
  const [saving, setSaving] = useState(false);

  // Store original quiz name loaded from server
  const originalQuizNameRef = useRef("");

  // Load config
  useEffect(() => {
    fetch("https://quizappbackend-xngu.onrender.com/admin/config")
      .then((r) => r.json())
      .then((data) => {
        if (data.success) {
          const c = data.config;
          const name = c.quizName || "Trivia Quiz";
          originalQuizNameRef.current = name;
          setConfig({
            startTime: new Date(c.startTime).toISOString().slice(0, 16),
            durationMinutes: c.durationMinutes,
            positiveMarks: c.positiveMarks ?? 1,
            negativeMarks: c.negativeMarks ?? 0,
            quizName: name,
            registrationFields: c.registrationFields || {},
          });
          const fieldArray = Object.entries(c.registrationFields || {}).map(
            ([name, { enabled, required }]) => ({
              id: name,
              name,
              enabled: enabled ?? true,
              required: required ?? false,
            })
          );
          setFields(fieldArray);
        }
      });
  }, []);

  // Fetch server time and quiz status every 5 seconds
  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const [timeRes, statusRes] = await Promise.all([
          fetch("https://quizappbackend-xngu.onrender.com/servertime"),
          fetch("https://quizappbackend-xngu.onrender.com/quiz-status"),
        ]);
        const timeData = await timeRes.json();
        const statusData = await statusRes.json();
        setServerTime(timeData);
        setQuizStatus(statusData);
      } catch (err) {
        // ignore
      }
    };
    fetchStatus();
    const interval = setInterval(fetchStatus, 5000);
    return () => clearInterval(interval);
  }, []);

  // ---------- Field handlers ----------
  const toggleEnabled = (id) => {
    setFields((prev) =>
      prev.map((f) => (f.id === id ? { ...f, enabled: !f.enabled } : f))
    );
  };

  const changeRequired = (id, value) => {
    setFields((prev) =>
      prev.map((f) => (f.id === id ? { ...f, required: value === "required" } : f))
    );
  };

  const deleteField = (id) => {
    if (window.confirm(`Delete field "${id}"?`)) {
      setFields((prev) => prev.filter((f) => f.id !== id));
    }
  };

  const startEdit = (id) => {
    const f = fields.find((f) => f.id === id);
    if (f) {
      setEditingId(id);
      setEditingName(f.name);
    }
  };

  const saveEdit = () => {
    const trimmed = editingName.trim();
    if (!trimmed) {
      alert("Field name cannot be empty.");
      return;
    }
    if (fields.some((f) => f.id !== editingId && f.name.toLowerCase() === trimmed.toLowerCase())) {
      alert(`Field "${trimmed}" already exists.`);
      return;
    }
    setFields((prev) =>
      prev.map((f) =>
        f.id === editingId ? { ...f, name: trimmed, id: trimmed } : f
      )
    );
    setEditingId(null);
    setEditingName("");
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditingName("");
  };

  const addField = () => {
    const trimmed = newFieldName.trim();
    if (!trimmed) {
      alert("Please enter a field name.");
      return;
    }
    if (fields.some((f) => f.name.toLowerCase() === trimmed.toLowerCase())) {
      alert(`Field "${trimmed}" already exists.`);
      return;
    }
    setFields((prev) => [
      ...prev,
      {
        id: trimmed,
        name: trimmed,
        enabled: true,
        required: newFieldRequired,
      },
    ]);
    setNewFieldName("");
    setNewFieldRequired(false);
  };

  // ---------- Download helper ----------
  const downloadZip = async (url, filename = "backup.zip") => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const blob = await response.blob();
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(link.href);
  };

  // ---------- Submit config with auto backup on name change ----------
  const handleSubmit = async (e) => {
    e.preventDefault();
    const currentName = config.quizName.trim();
    const originalName = originalQuizNameRef.current.trim();

    // If quiz name changed, download backup ZIP first
    if (currentName !== originalName) {
      if (!window.confirm(`Quiz name changed from "${originalName}" to "${currentName}".\nA backup ZIP of the current data will be downloaded before saving.`)) {
        return;
      }
      try {
        setSaving(true);
        // Get backup ZIP (backend endpoint /admin/backup-zip)
        await downloadZip("https://quizappbackend-xngu.onrender.com/admin/backup-zip", `backup_${originalName.replace(/[^a-zA-Z0-9-_]/g, '_')}.zip`);
        // Wait a moment for the download to start, then proceed
        await new Promise(resolve => setTimeout(resolve, 500));
      } catch (err) {
        alert("Failed to download backup: " + err.message);
        setSaving(false);
        return;
      } finally {
        setSaving(false);
      }
    }

    // Now proceed with normal config save
    setSaving(true);
    const registrationFields = {};
    fields.forEach(({ name, enabled, required }) => {
      registrationFields[name] = { enabled, required };
    });

    const payload = {
      startTime: new Date(config.startTime).toISOString(),
      durationMinutes: parseInt(config.durationMinutes),
      positiveMarks: parseFloat(config.positiveMarks),
      negativeMarks: parseFloat(config.negativeMarks),
      quizName: currentName,
      registrationFields,
    };

    try {
      const res = await fetch("https://quizappbackend-xngu.onrender.com/admin/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success) {
        setMessage("✅ Configuration updated! All questions have been reset.");
        // Update original name to new one to avoid re‑prompt
        originalQuizNameRef.current = currentName;
        setTimeout(() => navigate("/manage-questions"), 1500);
      } else {
        setMessage("❌ Update failed: " + data.message);
      }
    } catch (err) {
      setMessage("❌ Error: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  // ---------- Reset Exam (with ZIP) ----------
  const handleResetExam = async () => {
    if (!window.confirm("Reset exam? This will clear all data and download a backup ZIP.")) return;
    setResetting(true);
    try {
      const response = await fetch("https://quizappbackend-xngu.onrender.com/admin/reset-exam", {
        method: "POST",
      });
      if (!response.ok) {
        const text = await response.text();
        throw new Error(text || `HTTP ${response.status}`);
      }
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      const disposition = response.headers.get("Content-Disposition");
      let filename = "backup.zip";
      if (disposition && disposition.indexOf("filename=") !== -1) {
        filename = disposition.split("filename=")[1].replace(/["']/g, "");
      }
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      alert("Exam reset successfully. Backup ZIP downloaded.");
      navigate("/manage-questions");
    } catch (err) {
      alert("Reset failed: " + err.message);
      console.error("Reset error:", err);
    } finally {
      setResetting(false);
    }
  };

  // ---------- Manual Clear CSV ----------
  const handleClearCsv = async () => {
    if (!window.confirm("Delete the current results CSV file? This cannot be undone.")) return;
    try {
      const res = await fetch("https://quizappbackend-xngu.onrender.com/admin/clear-csv", { method: "DELETE" });
      const data = await res.json();
      alert(data.message);
    } catch (err) {
      alert("Clear CSV failed: " + err.message);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("adminAuth");
    navigate("/admin-login");
  };

  // ---------- Render ----------
  return (
    <div style={{ maxWidth: 900, margin: "30px auto", padding: 20 }}>
      {/* Navigation */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, flexWrap: "wrap", gap: 10 }}>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button className="btn btn-secondary" onClick={() => window.open("https://quizappbackend-xngu.onrender.com/results-csv", "_blank")}>
            📊 Download Results
          </button>
          <button className="btn btn-secondary" onClick={() => window.open("https://quizappbackend-xngu.onrender.com/registrations-csv", "_blank")}>
            📋 Download Registrations
          </button>
          <button className="btn btn-secondary" onClick={() => window.open("https://quizappbackend-xngu.onrender.com/questions-csv", "_blank")}>
            📋 Download Questions
          </button>
        </div>
        <button className="btn btn-danger" onClick={handleLogout}>
          🚪 Logout
        </button>
      </div>

      {/* Server Time & Quiz Status */}
      <div style={{ background: "#f8f9fa", padding: "1rem", borderRadius: "var(--radius)", marginBottom: "1.5rem" }}>
        <h4 style={{ marginTop: 0 }}>🕒 Server Status</h4>
        {serverTime && (
          <div>
            <strong>Server Time (IST):</strong> {serverTime.serverTimeIST}
          </div>
        )}
        {quizStatus && (
          <div>
            <div>
              <strong>Quiz Status:</strong>{" "}
              <span style={{ color: quizStatus.isQuizOpen ? "green" : quizStatus.hasEnded ? "red" : "orange" }}>
                {quizStatus.isQuizOpen ? "🟢 Open" : quizStatus.hasEnded ? "🔴 Ended" : "🟡 Waiting"}
              </span>
            </div>
            <div>
              <strong>Start:</strong> {quizStatus.startTime ? new Date(quizStatus.startTime).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) : "N/A"}
            </div>
            <div>
              <strong>End:</strong> {quizStatus.endTime ? new Date(quizStatus.endTime).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) : "N/A"}
            </div>
            <div>
              <strong>Duration:</strong> {quizStatus.durationMinutes} min
            </div>
            <div>
              <strong>Ranks Finalised:</strong> {serverTime?.ranksFinalised ? "✅ Yes" : "❌ No"}
            </div>
          </div>
        )}
      </div>

      <h2 style={{ color: "#000000" }}>⚙️ Master Exam Configuration</h2>

      <form onSubmit={handleSubmit}>
        {/* Quiz Name */}
        <div className="form-group">
          <label className="form-label">Quiz Name</label>
          <input
            type="text"
            name="quizName"
            value={config.quizName}
            onChange={(e) => setConfig((prev) => ({ ...prev, quizName: e.target.value }))}
            required
            className="form-control"
          />
          <small className="form-hint" style={{ color: "#ffff" }}>
            {config.quizName !== originalQuizNameRef.current ? "⚠️ Changing this will download a backup ZIP before saving." : ""}
          </small>
        </div>

        {/* Start Time */}
        <div className="form-group">
          <label className="form-label">Start Time (IST)</label>
          <input
            type="datetime-local"
            name="startTime"
            value={config.startTime}
            onChange={(e) => setConfig((prev) => ({ ...prev, startTime: e.target.value }))}
            required
            className="form-control"
          />
        </div>

        {/* Duration */}
        <div className="form-group">
          <label className="form-label">Duration (minutes)</label>
          <input
            type="number"
            name="durationMinutes"
            value={config.durationMinutes}
            onChange={(e) => setConfig((prev) => ({ ...prev, durationMinutes: parseFloat(e.target.value) }))}
            required
            min="1"
            className="form-control"
          />
        </div>

        {/* Positive Marks */}
        <div className="form-group">
          <label className="form-label">Positive Marks per Question</label>
          <input
            type="number"
            name="positiveMarks"
            value={config.positiveMarks}
            onChange={(e) => setConfig((prev) => ({ ...prev, positiveMarks: parseFloat(e.target.value) }))}
            required
            min="0"
            step="0.5"
            className="form-control"
          />
          <small className="form-hint" style={{ color: "#ffff" }}>Marks for correct answer</small>
        </div>

        {/* Negative Marks */}
        <div className="form-group">
          <label className="form-label">Negative Marks per Question</label>
          <input
            type="number"
            name="negativeMarks"
            value={config.negativeMarks}
            onChange={(e) => setConfig((prev) => ({ ...prev, negativeMarks: parseFloat(e.target.value) }))}
            required
            min="0"
            step="0.5"
            className="form-control"
          />
          <small className="form-hint" style={{ color: "#ffff" }}>Penalty for wrong answer</small>
        </div>

        <h3 style={{ color: "#ffff" }}>Extra Registration Fields</h3>

        {/* Fixed fields */}
        <div style={{ marginBottom: "1rem" }}>
          <div style={{ fontWeight: "bold", marginBottom: "0.5rem" }}>Fixed Fields (always present)</div>
          <ul style={{ listStyle: "none", paddingLeft: 0 }}>
            <li style={{ display: "flex", alignItems: "center", gap: "12px", padding: "8px 0", borderBottom: "1px solid #eee" }}>
              <span style={{ color: "#ffff", minWidth: "120px", fontWeight: "bold" }}>Name</span>
              <span style={{ color: "#ffff" }}>✅ Enabled</span>
              <span style={{ color: "#ffff" }}>🔒 Required</span>
            </li>
            <li style={{ display: "flex", alignItems: "center", gap: "12px", padding: "8px 0", borderBottom: "1px solid #eee" }}>
              <span style={{ color: "#ffff", minWidth: "120px", fontWeight: "bold" }}>Email</span>
              <span style={{ color: "#ffff" }}>✅ Enabled</span>
              <span style={{ color: "#ffff" }}>🔒 Required</span>
            </li>
          </ul>
        </div>

        {/* Extra fields */}
        {fields.length === 0 ? (
          <p style={{ color: "#888" }}>No extra fields defined.</p>
        ) : (
          <ul style={{ listStyle: "none", paddingLeft: 0 }}>
            {fields.map((field) => (
              <li
                key={field.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                  padding: "8px 0",
                  borderBottom: "1px solid #eee",
                  flexWrap: "wrap",
                }}
              >
                {editingId === field.id ? (
                  <>
                    <input
                      type="text"
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      style={{ flex: "1", minWidth: "120px" }}
                      className="form-control"
                    />
                    <button type="button" className="btn btn-success btn-sm" onClick={saveEdit}>
                      Save
                    </button>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={cancelEdit}>
                      Cancel
                    </button>
                  </>
                ) : (
                  <>
                    <span style={{ minWidth: "120px", fontWeight: "bold" }}>{field.name}</span>
                    <label>
                      <input
                        type="checkbox"
                        checked={field.enabled}
                        onChange={() => toggleEnabled(field.id)}
                      />
                      Enabled
                    </label>
                    <select
                      value={field.required ? "required" : "optional"}
                      onChange={(e) => changeRequired(field.id, e.target.value)}
                      disabled={!field.enabled}
                      style={{ padding: "2px 6px" }}
                      className="form-control"
                    >
                      <option value="required">Required</option>
                      <option value="optional">Optional</option>
                    </select>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => startEdit(field.id)}
                    >
                      ✎ Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => deleteField(field.id)}
                    >
                      ✕
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}

        {/* Add new field */}
        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginTop: "10px", flexWrap: "wrap" }}>
          <input
            type="text"
            placeholder="New field name (e.g., city, school)"
            value={newFieldName}
            onChange={(e) => setNewFieldName(e.target.value)}
            className="form-control"
            style={{ flex: "1", minWidth: "150px" }}
          />
          <select
            value={newFieldRequired ? "required" : "optional"}
            onChange={(e) => setNewFieldRequired(e.target.value === "required")}
            className="form-control"
            style={{ padding: "4px 6px" }}
          >
            <option value="optional">Optional</option>
            <option value="required">Required</option>
          </select>
          <button type="button" className="btn btn-primary" onClick={addField}>
            Add Field
          </button>
        </div>
        <br />

        <button type="submit" className="btn btn-success" style={{ marginRight: 10 }} disabled={saving}>
          {saving ? "Processing..." : "💾 Save Configuration"}
        </button>
        <button type="button" className="btn btn-warning" onClick={handleResetExam} disabled={resetting}>
          {resetting ? "Resetting..." : "🔄 Reset Exam"}
        </button>
      </form>

      {message && <p style={{ marginTop: 15, color: message.includes("✅") ? "green" : "red" }}>{message}</p>}
    </div>
  );
}

export default AdminConfig;
