import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";

function AdminConfig() {
  const navigate = useNavigate();
  const [showConfig, setShowConfig] = useState(false); // Toggle form visibility
  const [config, setConfig] = useState({
    startTime: "",
    durationMinutes: 0,
    positiveMarks: 0,
    negativeMarks: 0,
    quizName: "",
    registrationFields: {},
  });
  const [fields, setFields] = useState([]);
  const [newFieldName, setNewFieldName] = useState("");
  const [newFieldRequired, setNewFieldRequired] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState("");
  const [message, setMessage] = useState("");
  const [serverTime, setServerTime] = useState(null);
  const [quizStatus, setQuizStatus] = useState({
    isQuizOpen: false,
    hasEnded: false,
    startTime: null,
    endTime: null,
    durationMinutes: 0,
    ranksFinalised: false,
  });
  const [pollingActive, setPollingActive] = useState(true);
  const intervalRef = useRef(null);

  const [prevQuizName, setPrevQuizName] = useState("");

  useEffect(() => {
    fetch("https://quizappbackend-xngu.onrender.com/admin/config")
      .then((r) => r.json())
      .then((data) => {
        if (data.success) {
          const c = data.config;
          setConfig({
            startTime: c.startTime ? new Date(c.startTime).toISOString().slice(0, 16) : "",
            durationMinutes: c.durationMinutes ?? 0,
            positiveMarks: c.positiveMarks ?? 0,
            negativeMarks: c.negativeMarks ?? 0,
            quizName: c.quizName || "",
            registrationFields: c.registrationFields || {},
          });
          setPrevQuizName(c.quizName || "");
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

  // Poll server time and quiz status
  useEffect(() => {
    const fetchStatus = async () => {
      if (!pollingActive) return;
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
    if (pollingActive) {
      intervalRef.current = setInterval(fetchStatus, 5000);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [pollingActive]);

  // Field handlers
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

  const handleSubmit = async (e) => {
    e.preventDefault();

    const isQuizNameChanged = config.quizName !== prevQuizName;

    const registrationFields = {};
    fields.forEach(({ name, enabled, required }) => {
      registrationFields[name] = { enabled, required };
    });

    const payload = {
      startTime: new Date(config.startTime).toISOString(),
      durationMinutes: parseInt(config.durationMinutes),
      positiveMarks: parseFloat(config.positiveMarks),
      negativeMarks: parseFloat(config.negativeMarks),
      quizName: config.quizName,
      registrationFields,
      isQuizNameChanged,
    };

    const res = await fetch("https://quizappbackend-xngu.onrender.com/admin/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (data.success) {
      setPrevQuizName(config.quizName);
      setMessage("✅ Configuration updated!");
      setPollingActive(true);
      setTimeout(() => navigate("/manage-questions"), 1500);
    } else {
      setMessage("❌ Update failed: " + data.message);
    }
  };

  const handleResetConfig = () => {
    if (!window.confirm("Reset ALL configuration to blank/default values? This will clear the quiz name, start time, marks, and extra fields. (CSV files will NOT be touched.)")) return;

    setConfig({
      startTime: "",
      durationMinutes: 0,
      positiveMarks: 0,
      negativeMarks: 0,
      quizName: "",
      registrationFields: {},
    });
    setFields([]);
    setMessage("🔄 Configuration reset to blank.");

    setQuizStatus({
      isQuizOpen: false,
      hasEnded: false,
      startTime: null,
      endTime: null,
      durationMinutes: 0,
      ranksFinalised: false,
    });
    setPollingActive(false);
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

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

  return (
    <div style={{ maxWidth: 1000, margin: "30px auto", padding: "20px", backgroundColor: "#f5f7fa", borderRadius: "12px" }}>
      {/* Navigation Bar */}
      <div style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexWrap: "wrap",
        gap: "10px",
        marginBottom: "20px"
      }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
          <button className="btn btn-secondary" onClick={() => window.open("https://quizappbackend-xngu.onrender.com/results-csv", "_blank")}>
            📊 Download Results
          </button>
          <button className="btn btn-secondary" onClick={() => window.open("https://quizappbackend-xngu.onrender.com/registrations-csv", "_blank")}>
            📋 Download Registrations
          </button>
          <button className="btn btn-secondary" onClick={() => window.open("https://quizappbackend-xngu.onrender.com/questions-csv", "_blank")}>
            📋 Download Questions
          </button>
          <button className="btn btn-primary" onClick={() => navigate("/manage-questions")}>
            📝 Manage Questions
          </button>
          <button className="btn btn-info" onClick={() => navigate("/archived-quizzes")}>
            📜 View Past Quizzes
          </button>
        </div>
        <button className="btn btn-danger" onClick={handleLogout}>
          🚪 Logout
        </button>
      </div>

      {/* Server Status */}
      <div style={{
        backgroundColor: "#ffffff",
        padding: "1rem",
        borderRadius: "8px",
        boxShadow: "0 2px 6px rgba(0,0,0,0.05)",
        marginBottom: "1.5rem",
        color: "#000"
      }}>
        <h4 style={{ marginTop: 0, color: "#000" }}>🕒 Server Status</h4>
        {serverTime && (
          <div style={{ color: "#000" }}>
            <strong>Server Time (IST):</strong> {serverTime.serverTimeIST}
          </div>
        )}
        {quizStatus && (
          <div style={{ color: "#000" }}>
            <div>
              <strong>Quiz Status:</strong>{" "}
              <span style={{
                color: quizStatus.isQuizOpen ? "green" : quizStatus.hasEnded ? "red" : "orange",
                fontWeight: "bold"
              }}>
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
              <strong>Ranks Finalised:</strong> {quizStatus.ranksFinalised ? "✅ Yes" : "❌ No"}
            </div>
          </div>
        )}
      </div>

      {/* Manage Quiz Toggle Button */}
      <button
        onClick={() => setShowConfig(!showConfig)}
        style={{
          backgroundColor: "#007bff",
          color: "#fff",
          border: "none",
          padding: "10px 24px",
          borderRadius: "6px",
          fontSize: "1.1rem",
          cursor: "pointer",
          marginBottom: "20px",
          fontWeight: "bold"
        }}
      >
        {showConfig ? "🔽 Hide Exam Configuration" : "🔼 Manage Quiz Configuration"}
      </button>

      {/* Configuration Form – conditionally rendered */}
      {showConfig && (
        <div style={{
          backgroundColor: "#ffffff",
          padding: "24px",
          borderRadius: "10px",
          boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
          color: "#000"
        }}>
          <h2 style={{ color: "#000", marginTop: 0 }}>⚙️ Master Exam Configuration</h2>

          <form onSubmit={handleSubmit}>
            {/* Quiz Name */}
            <div className="form-group" style={{ marginBottom: "16px" }}>
              <label className="form-label" style={{ color: "#000", fontWeight: "600" }}>Quiz Name</label>
              <input
                type="text"
                name="quizName"
                value={config.quizName}
                onChange={(e) => setConfig((prev) => ({ ...prev, quizName: e.target.value }))}
                required
                className="form-control"
                style={{ color: "#000", borderColor: "#ccc" }}
              />
              <small style={{ color: "#555" }}>Changing this will delete all existing questions and reset CSVs.</small>
            </div>

            {/* Start Time */}
            <div className="form-group" style={{ marginBottom: "16px" }}>
              <label className="form-label" style={{ color: "#000", fontWeight: "600" }}>Start Time (IST)</label>
              <input
                type="datetime-local"
                name="startTime"
                value={config.startTime}
                onChange={(e) => setConfig((prev) => ({ ...prev, startTime: e.target.value }))}
                required
                className="form-control"
                style={{ color: "#000", borderColor: "#ccc" }}
              />
            </div>

            {/* Duration */}
            <div className="form-group" style={{ marginBottom: "16px" }}>
              <label className="form-label" style={{ color: "#000", fontWeight: "600" }}>Duration (minutes)</label>
              <input
                type="number"
                name="durationMinutes"
                value={config.durationMinutes}
                onChange={(e) => setConfig((prev) => ({ ...prev, durationMinutes: parseFloat(e.target.value) }))}
                required
                min="1"
                className="form-control"
                style={{ color: "#000", borderColor: "#ccc" }}
              />
            </div>

            {/* Positive Marks */}
            <div className="form-group" style={{ marginBottom: "16px" }}>
              <label className="form-label" style={{ color: "#000", fontWeight: "600" }}>Positive Marks per Question</label>
              <input
                type="number"
                name="positiveMarks"
                value={config.positiveMarks}
                onChange={(e) => setConfig((prev) => ({ ...prev, positiveMarks: parseFloat(e.target.value) }))}
                required
                min="0"
                step="0.5"
                className="form-control"
                style={{ color: "#000", borderColor: "#ccc" }}
              />
              <small style={{ color: "#555" }}>Marks for correct answer</small>
            </div>

            {/* Negative Marks */}
            <div className="form-group" style={{ marginBottom: "16px" }}>
              <label className="form-label" style={{ color: "#000", fontWeight: "600" }}>Negative Marks per Question</label>
              <input
                type="number"
                name="negativeMarks"
                value={config.negativeMarks}
                onChange={(e) => setConfig((prev) => ({ ...prev, negativeMarks: parseFloat(e.target.value) }))}
                required
                min="0"
                step="0.5"
                className="form-control"
                style={{ color: "#000", borderColor: "#ccc" }}
              />
              <small style={{ color: "#555" }}>Penalty for wrong answer</small>
            </div>

            <h3 style={{ color: "#000" }}>Extra Registration Fields</h3>

            {/* Fixed fields */}
            <div style={{ marginBottom: "1rem" }}>
              <div style={{ fontWeight: "bold", marginBottom: "0.5rem", color: "#000" }}>Fixed Fields (always present)</div>
              <ul style={{ listStyle: "none", paddingLeft: 0 }}>
                <li style={{ display: "flex", alignItems: "center", gap: "12px", padding: "8px 0", borderBottom: "1px solid #e0e0e0", color: "#000" }}>
                  <span style={{ minWidth: "120px", fontWeight: "bold", color: "#000" }}>Name</span>
                  <span style={{ color: "#000" }}>✅ Enabled</span>
                  <span style={{ color: "#000" }}>🔒 Required</span>
                </li>
                <li style={{ display: "flex", alignItems: "center", gap: "12px", padding: "8px 0", borderBottom: "1px solid #e0e0e0", color: "#000" }}>
                  <span style={{ minWidth: "120px", fontWeight: "bold", color: "#000" }}>Email</span>
                  <span style={{ color: "#000" }}>✅ Enabled</span>
                  <span style={{ color: "#000" }}>🔒 Required</span>
                </li>
              </ul>
            </div>

            {/* Extra fields list */}
            {fields.length === 0 ? (
              <p style={{ color: "#555" }}>No extra fields defined.</p>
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
                      borderBottom: "1px solid #e0e0e0",
                      flexWrap: "wrap",
                      color: "#000"
                    }}
                  >
                    {editingId === field.id ? (
                      <>
                        <input
                          type="text"
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          style={{ flex: "1", minWidth: "120px", color: "#000", borderColor: "#ccc" }}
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
                        <span style={{ minWidth: "120px", fontWeight: "bold", color: "#000" }}>{field.name}</span>
                        <label style={{ color: "#000" }}>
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
                          style={{ padding: "2px 6px", color: "#000", borderColor: "#ccc" }}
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
                style={{ flex: "1", minWidth: "150px", color: "#000", borderColor: "#ccc" }}
              />
              <select
                value={newFieldRequired ? "required" : "optional"}
                onChange={(e) => setNewFieldRequired(e.target.value === "required")}
                className="form-control"
                style={{ padding: "4px 6px", color: "#000", borderColor: "#ccc" }}
              >
                <option value="optional">Optional</option>
                <option value="required">Required</option>
              </select>
              <button type="button" className="btn btn-primary" onClick={addField}>
                Add Field
              </button>
            </div>
            <br />

            <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
              <button type="submit" className="btn btn-success">
                💾 Save Configuration
              </button>

              <button
                type="button"
                className="btn btn-danger"
                onClick={handleResetConfig}
              >
                🗑️ Reset All Config (blank)
              </button>

              <button
                type="button"
                className="btn btn-warning"
                onClick={handleClearCsv}
              >
                🗑️ Clear Current Results CSV
              </button>
            </div>
          </form>

          {message && <p style={{ marginTop: 15, color: message.includes("✅") ? "green" : "red", fontWeight: "bold" }}>{message}</p>}
        </div>
      )}
    </div>
  );
}

export default AdminConfig;
