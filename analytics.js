const API_BASE = "http://127.0.0.1:8000";
const $ = (id) => document.getElementById(id);
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
}[character]));

function queryString() {
    const params = new URLSearchParams();
    for (const id of ["start-date", "end-date"]) {
        const value = $(id).value;
        if (value) params.set(id.replace("-", "_"), value);
    }
    const cost = $("operating-cost").value;
    const currency = $("currency").value.trim().toUpperCase();
    if (cost) params.set("operating_cost", cost);
    if (currency) params.set("currency", currency);
    return params.toString();
}

async function get(path, adminId) {
    const response = await fetch(`${API_BASE}${path}`, {
        headers: { "X-Admin-User-Id": adminId }
    });
    const body = await response.json();
    if (!response.ok) throw new Error(body.detail || `Request failed (${response.status})`);
    return body;
}

function renderKpis(overview) {
    const values = [
        ["Total enquiries", overview.total_enquiries],
        ["Conversations", overview.total_conversations],
        ["Automation rate", overview.automation_rate == null ? "Unavailable" : `${overview.automation_rate}%`],
        ["Avg response", overview.response_time.average_seconds == null ? "Unavailable" : `${overview.response_time.average_seconds}s`],
        ["Escalation rate", overview.escalation_rate == null ? "Unavailable" : `${overview.escalation_rate}%`],
        ["Satisfaction", overview.satisfaction_percentage == null ? "Unavailable" : `${overview.satisfaction_percentage}%`],
        ["Cost / resolution", overview.cost_per_resolution == null ? "Unavailable" : `${overview.currency || ""} ${overview.cost_per_resolution}`]
    ];
    $("kpis").innerHTML = values.map(([label, value]) => `<div class="kpi"><span>${label}</span><strong>${value}</strong></div>`).join("");
}

function renderBars(target, rows, labelKey = "category") {
    if (!rows.length) { $(target).innerHTML = '<p class="empty">No data for this period.</p>'; return; }
    const max = Math.max(...rows.map((row) => row.count), 1);
    $(target).innerHTML = rows.map((row) => `<div class="bar-row"><span>${escapeHtml(row[labelKey] || "Unclassified")}</span><div class="bar"><i style="width:${(row.count / max) * 100}%"></i></div><b>${row.count}</b></div>`).join("");
}

function renderFaqUsage(rows) {
    if (!rows.length) { $("faq-usage").innerHTML = '<p class="empty">No approved FAQ usage recorded.</p>'; return; }
    $("faq-usage").innerHTML = `<table><thead><tr><th>Question</th><th>Uses</th></tr></thead><tbody>${rows.map((row) => `<tr><td>${escapeHtml(row.question)}</td><td>${row.usage_count}</td></tr>`).join("")}</tbody></table>`;
}

async function refresh() {
    const status = $("dashboard-status");
    const adminId = $("admin-id").value.trim();
    if (!adminId) { status.textContent = "Enter an active administrator UUID."; status.className = "status error"; return; }
    status.textContent = "Loading analytics...";
    status.className = "status";
    try {
        const query = queryString();
        const [overview, enquiries, faq, trends, satisfaction] = await Promise.all([
            get(`/api/v1/analytics/overview?${query}`, adminId),
            get(`/api/v1/analytics/enquiries?${query}`, adminId),
            get(`/api/v1/analytics/faq-performance?${query}`, adminId),
            get(`/api/v1/analytics/trends?granularity=day&${query}`, adminId),
            get(`/api/v1/analytics/satisfaction?${query}`, adminId)
        ]);
        overview.satisfaction_percentage = satisfaction.satisfaction_percentage;
        renderKpis(overview);
        renderBars("categories", enquiries.categories);
        renderBars("unanswered", faq.unanswered);
        renderBars("trends", trends.points.map((row) => ({ category: row.period.slice(0, 10), count: row.count })));
        renderFaqUsage(faq.usage);
        status.textContent = "Analytics loaded.";
    } catch (error) {
        status.textContent = error.message;
        status.className = "status error";
    }
}

$("refresh").addEventListener("click", refresh);
