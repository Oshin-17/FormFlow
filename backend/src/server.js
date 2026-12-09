
const express = require("express");
const pool = require("./db");

const app = express();
const PORT = process.env.PORT || 5000;

app.use(express.json());

// Health check
app.get("/api/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");

    res.status(200).json({
      status: "healthy",
      service: "FormFlow API",
      database: "connected",
    });
   } catch (error) {
    console.error("Database health check failed:", error);

    res.status(503).json({
      status: "unhealthy",
      database: "disconnected",
    });
  }
});

// Create a form submission
app.post("/api/submissions", async (req, res) => {
  const { name, email, message } = req.body;

  if (
    typeof name !== "string" ||
    typeof email !== "string" ||
    typeof message !== "string" ||
    !name.trim() ||
    !email.trim() ||
    !message.trim()
  ) {
    return res.status(400).json({
      error: "Name, email and message are required.",
    });
  }

  try {
    const result = await pool.query(
      `INSERT INTO submissions (name, email, message)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [name.trim(), email.trim(), message.trim()]
    );

    res.status(201).json({
      message: "Form submitted successfully.",
      submission: result.rows[0],
    });
  } catch (error) {
    console.error("Submission error:", error);

    res.status(500).json({
      error: "Unable to save submission.",
    });
  }
});

// Retrieve form submissions
app.get("/api/submissions", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM submissions ORDER BY created_at DESC"
    );

    res.status(200).json(result.rows);
  } catch (error) {
    console.error("Retrieval error:", error);

    res.status(500).json({
      error: "Unable to retrieve submissions.",
    });
  }
});

// Start server
app.listen(PORT, "0.0.0.0", () => {
  console.log(`FormFlow API running on port ${PORT}`);
});