const analyticsConfig = window.healthAssistantAnalyticsConfig || {};
const number = value => new Intl.NumberFormat("ar-EG").format(value || 0);
const duration = seconds => {
    if (!seconds) return "أقل من ١٠ ثوانٍ";
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return minutes ? `${number(minutes)} د ${number(remainingSeconds)} ث` : `${number(remainingSeconds)} ث`;
};

function appendText(parent, tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    element.textContent = text;
    parent.append(element);
    return element;
}

function renderSummary(summary) {
    document.getElementById("visitsTotal").textContent = number(summary.visits);
    document.getElementById("averageDuration").textContent = duration(summary.averageDurationSeconds);
    document.getElementById("durationSamples").textContent = number(summary.durationSessions);

    const servicesList = document.getElementById("servicesList");
    servicesList.replaceChildren();
    if (summary.topServices.length) {
        for (const service of summary.topServices) {
            const row = document.createElement("div");
            row.className = "service-row";
            appendText(row, "span", "", service.name);
            appendText(row, "strong", "", number(service.count));
            servicesList.append(row);
        }
    } else appendText(servicesList, "p", "empty", "لا توجد استخدامات مسجلة في الفترة المختارة.");

    const feedbackList = document.getElementById("contentFeedbackList");
    feedbackList.replaceChildren();
    const feedbackRows = summary.contentFeedback || [];
    for (const item of feedbackRows) {
        const row = document.createElement("div");
        row.className = "service-row feedback-row";
        const name = item.target === "hospital" ? "المستشفيات" : "مكاتب الصحة";
        appendText(row, "span", "", name);
        appendText(row, "strong", "", `👍 ${number(item.helpful)}  ·  مراجعة ${number(item.needsUpdate)}`);
        feedbackList.append(row);
    }
    if (!feedbackRows.length) appendText(feedbackList, "p", "empty", "لا توجد تقييمات في الفترة المختارة.");

    const hourChart = document.getElementById("hourChart");
    hourChart.replaceChildren();
    const maximumVisits = Math.max(1, ...summary.hours.map(hour => hour.visits));
    for (const hour of summary.hours) {
        const column = document.createElement("div");
        column.className = "hour-item";
        column.title = `${number(hour.hour)}:00 — ${number(hour.visits)} زيارة`;
        const bar = document.createElement("span");
        bar.className = "hour-bar";
        bar.style.height = `${Math.max(2, hour.visits / maximumVisits * 100)}%`;
        column.append(bar);
        appendText(column, "small", "", number(hour.hour));
        hourChart.append(column);
    }

    const dailyRows = document.getElementById("dailyRows");
    dailyRows.replaceChildren();
    for (const day of [...summary.daily].reverse()) {
        const row = document.createElement("tr");
        appendText(row, "td", "", day.date);
        appendText(row, "td", "", number(day.visits));
        const average = day.durationSessions ? Math.round(day.durationSeconds / day.durationSessions) : 0;
        appendText(row, "td", "", duration(average));
        dailyRows.append(row);
    }
}

document.getElementById("loadAnalytics").addEventListener("click", async () => {
    const status = document.getElementById("analyticsStatus");
    const dashboard = document.getElementById("analyticsDashboard");
    const token = document.getElementById("adminToken").value.trim();
    if (!analyticsConfig.enabled || !analyticsConfig.baseUrl) {
        status.textContent = "الخدمة لسه محتاجة نشر الخادم وتحديد عنوانه في إعدادات الإحصاءات.";
        return;
    }
    if (!token) {
        status.textContent = "اكتب رمز الدخول الموجود على إعدادات الخادم.";
        return;
    }
    status.textContent = "جارٍ تحميل الملخص...";
    dashboard.classList.add("hidden");
    try {
        const days = document.getElementById("rangeDays").value;
        const url = new URL("/api/analytics/summary", analyticsConfig.baseUrl);
        url.searchParams.set("days", days);
        const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, credentials: "omit", referrerPolicy: "no-referrer" });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(response.status === 401 ? "رمز الدخول غير صحيح." : result.error || "تعذر تحميل الإحصاءات.");
        renderSummary(result);
        dashboard.classList.remove("hidden");
        status.textContent = `تم تحديث ملخص آخر ${number(result.days)} يومًا.`;
    } catch (error) {
        status.textContent = error.message || "تعذر الاتصال بالخادم.";
    }
});

