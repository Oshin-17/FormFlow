
const form = document.getElementById("submission-form");
const submitButton = document.getElementById("submit-button");
const statusMessage = document.getElementById("status-message");
const submissionsList = document.getElementById("submissions-list");
const refreshButton = document.getElementById("refresh-button");

// Submit form data to the backend
form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const formData = {
        name: document.getElementById("name").value.trim(),
        email: document.getElementById("email").value.trim(),
        message: document.getElementById("message").value.trim()
    };

    submitButton.disabled = true;
    statusMessage.textContent = "Submitting...";
    
    try {
        const response = await fetch("/api/submissions", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(formData)
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || "Submission failed.");
        }

        statusMessage.textContent = result.message;
        statusMessage.style.color = "green";

        form.reset();

        await loadSubmissions();

    } catch (error) {
        statusMessage.textContent = error.message;
        statusMessage.style.color = "red";
    } finally {
        submitButton.disabled = false;
    }
});

// Retrieve submissions from the backend
async function loadSubmissions() {
    submissionsList.textContent = "Loading submissions...";

    try {
        const response = await fetch("/api/submissions");

        if (!response.ok) {
            throw new Error("Could not retrieve submissions.");
        }

        const submissions = await response.json();

        submissionsList.replaceChildren();

        if (submissions.length === 0) {
            submissionsList.textContent = "No submissions yet.";
            return;
        }

        submissions.forEach((submission) => {
            const card = document.createElement("article");
            card.className = "submission-card";

            const name = document.createElement("h3");
            name.textContent = submission.name;

            const email = document.createElement("p");
            email.textContent = submission.email;

            const message = document.createElement("p");
            message.textContent = submission.message;

            const date = document.createElement("p");
            date.className = "submission-date";
            date.textContent = new Date(
                submission.created_at
            ).toLocaleString();

            card.append(name, email, message, date);
            submissionsList.appendChild(card);
        });

    } catch (error) {
        submissionsList.textContent = error.message;
    }
}

// Refresh submissions
refreshButton.addEventListener("click", loadSubmissions);

// Load submissions when the page opens
loadSubmissions();