/* Anonymous aggregate analytics. No names, phone numbers, or search text. */
function sendAnonymousAnalyticsEvent(event) {
    if (!anonymousAnalyticsConfig.enabled || !anonymousAnalyticsUrl) return Promise.resolve(false);
    return fetch(anonymousAnalyticsUrl, {
        method: "POST",
        mode: "cors",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(event),
        keepalive: true
    }).then(response => response.ok).catch(() => false);
}

function getAnalyticsSessionId() {
    if (analyticsSessionId) return analyticsSessionId;
    try {
        analyticsSessionId = sessionStorage.getItem("healthAssistantAnalyticsSession") || "";
    } catch {}
    if (!analyticsSessionId) {
        try {
            const bytes = crypto.getRandomValues(new Uint8Array(16));
            analyticsSessionId = Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
        } catch {
            return "";
        }
        try {
            sessionStorage.setItem("healthAssistantAnalyticsSession", analyticsSessionId);
        } catch {}
    }
    return analyticsSessionId;
}

function sendAnalyticsBeacon(event) {
    if (!anonymousAnalyticsUrl || !navigator.sendBeacon) return false;
    return navigator.sendBeacon(anonymousAnalyticsUrl, new Blob([JSON.stringify(event)], { type: "text/plain" }));
}

function updateAudienceStat(id, value) {
    const element = document.getElementById(id);
    if (element && Number.isFinite(Number(value))) element.textContent = arabicNumberFormatter.format(Number(value));
}

async function refreshAudienceStats() {
    if (!anonymousAnalyticsConfig.enabled || !anonymousAnalyticsSummaryUrl) return;
    try {
        const response = await fetch(anonymousAnalyticsSummaryUrl, {
            mode: "cors",
            credentials: "omit",
            referrerPolicy: "no-referrer",
            cache: "no-store"
        });
        if (!response.ok) return;
        const stats = await response.json();
        updateAudienceStat("onlineNowCount", stats.activeNow);
        updateAudienceStat("todayUsersCount", stats.todayVisits);
        updateAudienceStat("totalUsersCount", stats.totalVisits);
    } catch {}
}

function updateAnalyticsPresence(active) {
    if (!anonymousAnalyticsConfig.enabled || !anonymousAnalyticsUrl) return;
    if (active) {
        const sessionId = getAnalyticsSessionId();
        if (!sessionId) return;
        analyticsPresenceActive = true;
        sendAnonymousAnalyticsEvent({ type: "presence", sessionId });
    } else if (analyticsPresenceActive && analyticsSessionId) {
        analyticsPresenceActive = false;
        if (!sendAnalyticsBeacon({ type: "leave", sessionId: analyticsSessionId })) {
            sendAnonymousAnalyticsEvent({ type: "leave", sessionId: analyticsSessionId });
        }
    }
}

function trackServiceUse(serviceName) {
    if (serviceName === "المساعد الذكي" || serviceByName.has(serviceName)) {
        sendAnonymousAnalyticsEvent({ type: "service", service: serviceName });
    }
}

function initAnonymousAnalytics() {
    if (!anonymousAnalyticsConfig.enabled || !anonymousAnalyticsUrl) return;
    sendAnonymousAnalyticsEvent({ type: "visit" });
    updateAnalyticsPresence(document.visibilityState === "visible");
    refreshAudienceStats();
    window.setInterval(() => {
        if (!document.hidden) updateAnalyticsPresence(true);
    }, 45000);
    window.setInterval(() => {
        if (!document.hidden) refreshAudienceStats();
    }, 30000);
    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden" && analyticsActiveStartedAt) {
            analyticsActiveMs += performance.now() - analyticsActiveStartedAt;
            analyticsActiveStartedAt = 0;
        } else if (document.visibilityState === "visible" && !analyticsActiveStartedAt) {
            analyticsActiveStartedAt = performance.now();
        }
        updateAnalyticsPresence(document.visibilityState === "visible");
    });
    window.addEventListener("pagehide", () => {
        updateAnalyticsPresence(false);
        if (analyticsDurationSent) return;
        if (analyticsActiveStartedAt) analyticsActiveMs += performance.now() - analyticsActiveStartedAt;
        analyticsDurationSent = true;
        const seconds = Math.min(43200, Math.floor(analyticsActiveMs / 1000));
        if (seconds < 10) return;
        if (!sendAnalyticsBeacon({ type: "duration", seconds })) sendAnonymousAnalyticsEvent({ type: "duration", seconds });
    }, { once: true });
    window.addEventListener("pageshow", event => {
        if (event.persisted && !document.hidden) updateAnalyticsPresence(true);
    });
}

