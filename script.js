const API_BASE_URL = "http://127.0.0.1:8000";
const HISTORY_KEY = "medlabs-chat-history";
const SESSION_KEY = "medlabs-chat-session";

const chatMessages = document.getElementById("chat-messages");
const emptyState = document.getElementById("empty-state");
const chatForm = document.getElementById("chat-form");
const messageInput = document.getElementById("message-input");
const sendButton = document.getElementById("send-button");
const escalationNotice = document.getElementById("escalation-notice");
const sessionLabel = document.getElementById("session-label");

const sessionId = localStorage.getItem(SESSION_KEY) || `local-${crypto.randomUUID()}`;
localStorage.setItem(SESSION_KEY, sessionId);
sessionLabel.textContent = sessionId.slice(0, 18);

function formatTime(date = new Date()) {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function loadHistory() {
    try {
        const history = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
        return Array.isArray(history) ? history : [];
    } catch {
        return [];
    }
}

function saveMessage(sender, text, time) {
    const history = loadHistory();
    history.push({ sender, text, time });
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(-100)));
}

function renderMessage(sender, text, time, persist = true) {
    emptyState.hidden = true;
    const row = document.createElement("div");
    row.className = `message-row ${sender}`;
    const bubble = document.createElement("div");
    bubble.className = "bubble";
    bubble.textContent = text;
    const meta = document.createElement("div");
    meta.className = "message-meta";
    meta.textContent = time;
    row.append(bubble, meta);
    chatMessages.appendChild(row);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    if (persist) saveMessage(sender, text, time);
}

function restoreHistory() {
    loadHistory().forEach(({ sender, text, time }) => renderMessage(sender, text, time, false));
}

function showTyping() {
    const row = document.createElement("div");
    row.id = "typing-indicator";
    row.className = "message-row assistant";
    row.innerHTML = '<div class="typing" aria-label="Assistant is typing"><span></span><span></span><span></span></div>';
    chatMessages.appendChild(row);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function hideTyping() {
    document.getElementById("typing-indicator")?.remove();
}

async function sendMessage(rawMessage) {
    const message = rawMessage.trim();
    if (!message || sendButton.disabled) return;

    renderMessage("customer", message, formatTime());
    messageInput.value = "";
    messageInput.style.height = "auto";
    sendButton.disabled = true;
    showTyping();

    try {
        const response = await fetch(`${API_BASE_URL}/api/v1/chat`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ message, session_id: sessionId }),
        });
        if (!response.ok) throw new Error(`Chat request failed with status ${response.status}`);
        const data = await response.json();
        hideTyping();
        renderMessage("assistant", data.reply, formatTime());
        escalationNotice.hidden = !data.escalated;
    } catch (error) {
        hideTyping();
        renderMessage("assistant", "The backend could not be reached. Check that the FastAPI server is running.", formatTime());
        escalationNotice.hidden = true;
        console.error(error);
    } finally {
        sendButton.disabled = false;
        messageInput.focus();
    }
}

chatForm.addEventListener("submit", (event) => {
    event.preventDefault();
    sendMessage(messageInput.value);
});

messageInput.addEventListener("input", () => {
    messageInput.style.height = "auto";
    messageInput.style.height = `${Math.min(messageInput.scrollHeight, 120)}px`;
});

document.querySelectorAll("[data-message]").forEach((button) => {
    button.addEventListener("click", () => sendMessage(button.dataset.message));
});

document.getElementById("clear-history").addEventListener("click", () => {
    localStorage.removeItem(HISTORY_KEY);
    chatMessages.querySelectorAll(".message-row").forEach((message) => message.remove());
    emptyState.hidden = false;
    escalationNotice.hidden = true;
    messageInput.focus();
});

restoreHistory();
