 ```jsx
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./FormCss.css";
import { apiFetch } from "./api.js";

function PostQuestionForm() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    question: "",
    options: {
      A: "",
      B: "",
      C: "",
      D: "",
    },
    correctAnswer: "A",
  });

  const [responseMessage, setResponseMessage] =
    useState("");

  // =========================
  // QUESTION CHANGE
  // =========================

  const handleQuestionChange = (e) => {
    setFormData({
      ...formData,
      question: e.target.value,
    });
  };

  // =========================
  // OPTION CHANGE
  // =========================

  const handleOptionChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      options: {
        ...prev.options,
        [name]: value,
      },
    }));
  };

  // =========================
  // CORRECT ANSWER
  // =========================

  const handleCorrectAnswerChange = (e) => {
    setFormData({
      ...formData,
      correctAnswer: e.target.value,
    });
  };

  // =========================
  // SUBMIT QUESTION
  // =========================

  const handleSubmit = async (e) => {
    e.preventDefault();

    setResponseMessage("");

    try {
      // apiFetch automatically adds:
      // ngrok-skip-browser-warning: true

      const data = await apiFetch("/post-question", {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          ...formData,
          topic: "General",
        }),
      });

      if (data.success) {
        setResponseMessage(
          "✅ MCQ posted successfully!"
        );

        setFormData({
          question: "",
          options: {
            A: "",
            B: "",
            C: "",
            D: "",
          },
          correctAnswer: "A",
        });
      } else {
        setResponseMessage(
          `❌ Error: ${
            data.message || "Failed to post MCQ"
          }`
        );
      }
    } catch (err) {
      console.error(
        "Post question error:",
        err
      );

      setResponseMessage(
        "❌ Server error: " + err.message
      );
    }
  };

  // =========================
  // LOGOUT
  // =========================

  const handleLogout = () => {
    localStorage.removeItem("adminAuth");
    navigate("/");
  };

  // =========================
  // RENDER
  // =========================

  return (
    <div>
      {/* Navigation */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          marginBottom: 10,
          gap: 10,
          flexWrap: "wrap",
        }}
      >
        <button
          type="button"
          onClick={() =>
            navigate("/manage-questions")
          }
        >
          📋 Manage Questions
        </button>

        <button
          type="button"
          onClick={() =>
            navigate("/admin")
          }
        >
          ⚙️ Exam Settings
        </button>

        <button
          type="button"
          onClick={handleLogout}
          style={{
            backgroundColor: "#dc3545",
            color: "#fff",
          }}
        >
          🚪 Logout
        </button>
      </div>

      <h2>Submit MCQ Question</h2>

      <form onSubmit={handleSubmit}>
        {/* Question */}
        <div>
          <label>
            Question:
          </label>

          <textarea
            value={formData.question}
            onChange={
              handleQuestionChange
            }
            required
            rows={4}
            style={{
              width: "100%",
              marginTop: 5,
              marginBottom: 15,
            }}
          />
        </div>

        {/* Options */}
        {["A", "B", "C", "D"].map(
          (opt) => (
            <div key={opt}>
              <label>
                Option {opt}:
              </label>

              <input
                type="text"
                name={opt}
                value={
                  formData.options[opt]
                }
                onChange={
                  handleOptionChange
                }
                required
                style={{
                  width: "100%",
                  marginTop: 5,
                  marginBottom: 10,
                }}
              />
            </div>
          )
        )}

        {/* Correct Answer */}
        <div
          style={{
            marginTop: 10,
          }}
        >
          <strong>
            Correct Answer:
          </strong>

          <div
            style={{
              marginTop: 8,
            }}
          >
            {["A", "B", "C", "D"].map(
              (opt) => (
                <label
                  key={opt}
                  style={{
                    marginRight: 15,
                  }}
                >
                  <input
                    type="radio"
                    name="correctAnswer"
                    value={opt}
                    checked={
                      formData.correctAnswer ===
                      opt
                    }
                    onChange={
                      handleCorrectAnswerChange
                    }
                  />

                  {" "}

                  {opt}
                </label>
              )
            )}
          </div>
        </div>

        {/* Submit */}
        <button
          type="submit"
          style={{
            marginTop: 12,
          }}
        >
          Submit MCQ
        </button>
      </form>

      {/* Response */}
      {responseMessage && (
        <div
          style={{
            marginTop: 15,
          }}
        >
          {responseMessage}
        </div>
      )}
    </div>
  );
}

export default PostQuestionForm;
```
