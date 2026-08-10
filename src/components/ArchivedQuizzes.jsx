import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch } from "../api.js";

function ArchivedQuizzes() {
  const navigate = useNavigate();

  const [quizzes, setQuizzes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchQuizzes();
  }, []);

  // =========================
  // LOAD ARCHIVED QUIZZES
  // =========================
  const fetchQuizzes = async () => {
    setLoading(true);
    setError("");

    try {
      // apiFetch() already returns JSON
      const data = await apiFetch("/admin/archived-quizzes");

      if (data.success) {
        setQuizzes(data.quizzes || []);
      } else {
        setError(data.message || "Failed to load archived quizzes.");
      }
    } catch (err) {
      console.error("Archived quizzes error:", err);
      setError("Network error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  // =========================
  // DOWNLOAD CSV
  // =========================
  const downloadCsv = async (quizName, type) => {
    let url;

    switch (type) {
      case "results":
        url = `/admin/archived-csv/${encodeURIComponent(quizName)}`;
        break;

      case "registrations":
        url = `/admin/archived-registrations-csv/${encodeURIComponent(
          quizName
        )}`;
        break;

      case "questions":
        url = `/admin/archived-questions-csv/${encodeURIComponent(
          quizName
        )}`;
        break;

      default:
        return;
    }

    try {
      /*
       * IMPORTANT:
       * We use apiFetch so the ngrok bypass header is included.
       *
       * Since these endpoints return CSV instead of JSON,
       * we cannot use apiFetch() if your apiFetch() always
       * parses JSON.
       *
       * Therefore we fetch with the ngrok header directly.
       */
      const response = await fetch(
        `https://ascent-halt-glorify.ngrok-free.dev${url}`,
        {
          method: "GET",
          headers: {
            "ngrok-skip-browser-warning": "true",
          },
        }
      );

      if (!response.ok) {
        throw new Error(`Download failed: HTTP ${response.status}`);
      }

      const blob = await response.blob();

      const blobUrl = window.URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = blobUrl;

      link.download = `${quizName}-${type}.csv`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      console.error("CSV download error:", err);
      setError("Download failed: " + err.message);
    }
  };

  // =========================
  // DELETE SINGLE QUIZ
  // =========================
  const deleteQuiz = async (quizName) => {
    if (
      !window.confirm(
        `Are you sure you want to delete the archived quiz "${quizName}"? This action cannot be undone.`
      )
    ) {
      return;
    }

    setDeleting(true);
    setError("");

    try {
      // apiFetch already adds ngrok-skip-browser-warning
      // and already parses JSON.
      const data = await apiFetch(
        `/admin/archived-quizzes/${encodeURIComponent(quizName)}`,
        {
          method: "DELETE",
        }
      );

      if (data.success) {
        setQuizzes((prev) =>
          prev.filter((q) => q.quizName !== quizName)
        );
      } else {
        setError(data.message || "Failed to delete quiz.");
      }
    } catch (err) {
      console.error("Delete quiz error:", err);
      setError("Network error: " + err.message);
    } finally {
      setDeleting(false);
    }
  };

  // =========================
  // DELETE ALL QUIZZES
  // =========================
  const deleteAllQuizzes = async () => {
    if (
      !window.confirm(
        "Are you sure you want to delete ALL archived quizzes? This action cannot be undone."
      )
    ) {
      return;
    }

    setDeleting(true);
    setError("");

    try {
      const data = await apiFetch("/admin/archived-quizzes", {
        method: "DELETE",
      });

      if (data.success) {
        setQuizzes([]);
      } else {
        setError(data.message || "Failed to delete all quizzes.");
      }
    } catch (err) {
      console.error("Delete all quizzes error:", err);
      setError("Network error: " + err.message);
    } finally {
      setDeleting(false);
    }
  };

  // =========================
  // SEARCH
  // =========================
  const filteredQuizzes = quizzes.filter((q) =>
    q.quizName
      .toLowerCase()
      .includes(searchTerm.toLowerCase())
  );

  return (
    <div
      style={{
        maxWidth: 1100,
        margin: "30px auto",
        padding: 20,
      }}
    >
      <h2>📜 Past Quizzes (Archived)</h2>

      {/* HEADER */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 20,
        }}
      >
        <button
          className="btn btn-secondary"
          onClick={() => navigate(-1)}
        >
          ← Back to Admin
        </button>

        {quizzes.length > 0 && (
          <button
            className="btn btn-danger"
            onClick={deleteAllQuizzes}
            disabled={deleting}
            style={{ marginLeft: 10 }}
          >
            🗑️ Delete All
          </button>
        )}
      </div>

      {/* SEARCH */}
      <div
        style={{
          marginBottom: 20,
          display: "flex",
          gap: 10,
          alignItems: "center",
        }}
      >
        <input
          type="text"
          placeholder="🔍 Search by quiz name..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          style={{
            flex: 1,
            padding: "8px 12px",
            borderRadius: "4px",
            border: "1px solid #ccc",
            fontSize: "16px",
          }}
        />

        {searchTerm && (
          <button
            className="btn btn-secondary"
            onClick={() => setSearchTerm("")}
          >
            Clear
          </button>
        )}
      </div>

      {/* LOADING */}
      {loading && <p>Loading...</p>}

      {/* ERROR */}
      {error && (
        <p style={{ color: "red" }}>
          {error}
        </p>
      )}

      {/* CONTENT */}
      {!loading && !error && (
        <>
          {filteredQuizzes.length === 0 ? (
            <p>
              {quizzes.length === 0
                ? "No archived quizzes found."
                : `No quiz matches "${searchTerm}".`}
            </p>
          ) : (
            <table
              className="table"
              style={{
                width: "100%",
                borderCollapse: "collapse",
              }}
            >
              <thead>
                <tr style={{ background: "#f0f0f0" }}>
                  <th
                    style={{
                      padding: 10,
                      border: "1px solid #ddd",
                      textAlign: "left",
                    }}
                  >
                    Quiz Name
                  </th>

                  <th
                    style={{
                      padding: 10,
                      border: "1px solid #ddd",
                      textAlign: "left",
                    }}
                  >
                    Start Time (IST)
                  </th>

                  <th
                    style={{
                      padding: 10,
                      border: "1px solid #ddd",
                      textAlign: "left",
                    }}
                  >
                    End Time (IST)
                  </th>

                  <th
                    style={{
                      padding: 10,
                      border: "1px solid #ddd",
                      textAlign: "left",
                    }}
                  >
                    Duration (min)
                  </th>

                  <th
                    style={{
                      padding: 10,
                      border: "1px solid #ddd",
                      textAlign: "center",
                    }}
                  >
                    Attempts
                  </th>

                  <th
                    style={{
                      padding: 10,
                      border: "1px solid #ddd",
                      textAlign: "center",
                    }}
                  >
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody>
                {filteredQuizzes.map((q) => {
                  const start = new Date(q.startTime);
                  const end = new Date(q.endTime);

                  return (
                    <tr key={q.quizName}>
                      <td
                        style={{
                          padding: 10,
                          border: "1px solid #ddd",
                        }}
                      >
                        {q.quizName}
                      </td>

                      <td
                        style={{
                          padding: 10,
                          border: "1px solid #ddd",
                        }}
                      >
                        {start.toLocaleString("en-IN", {
                          timeZone: "Asia/Kolkata",
                        })}
                      </td>

                      <td
                        style={{
                          padding: 10,
                          border: "1px solid #ddd",
                        }}
                      >
                        {end.toLocaleString("en-IN", {
                          timeZone: "Asia/Kolkata",
                        })}
                      </td>

                      <td
                        style={{
                          padding: 10,
                          border: "1px solid #ddd",
                        }}
                      >
                        {q.durationMinutes}
                      </td>

                      <td
                        style={{
                          padding: 10,
                          border: "1px solid #ddd",
                          textAlign: "center",
                        }}
                      >
                        {q.count}
                      </td>

                      <td
                        style={{
                          padding: 10,
                          border: "1px solid #ddd",
                          textAlign: "center",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            gap: "6px",
                            flexWrap: "wrap",
                            justifyContent: "center",
                          }}
                        >
                          {/* RESULTS */}
                          <button
                            className="btn btn-primary btn-sm"
                            onClick={() =>
                              downloadCsv(q.quizName, "results")
                            }
                            disabled={deleting}
                          >
                            📊 Results
                          </button>

                          {/* REGISTRATIONS */}
                          <button
                            className="btn btn-success btn-sm"
                            onClick={() =>
                              downloadCsv(
                                q.quizName,
                                "registrations"
                              )
                            }
                            disabled={deleting}
                          >
                            📋 Registrations
                          </button>

                          {/* QUESTIONS */}
                          <button
                            className="btn btn-info btn-sm"
                            onClick={() =>
                              downloadCsv(
                                q.quizName,
                                "questions"
                              )
                            }
                            disabled={deleting}
                          >
                            📝 Questions
                          </button>

                          {/* DELETE */}
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={() =>
                              deleteQuiz(q.quizName)
                            }
                            disabled={deleting}
                            style={{
                              background: "#dc3545",
                              borderColor: "#dc3545",
                            }}
                          >
                            🗑️ Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {/* COUNT */}
          {filteredQuizzes.length > 0 && (
            <div
              style={{
                marginTop: 10,
                color: "#666",
              }}
            >
              Showing {filteredQuizzes.length} of{" "}
              {quizzes.length} quizzes
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default ArchivedQuizzes;
