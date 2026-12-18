const SERVICE_NAMES = new Set([
    "المساعد الذكي",
    "تسجيل المواليد",
    "التطعيمات",
    "تسجيل الوفيات",
    "التأمين الصحي",
    "تنمية الأسرة",
    "جميع مكاتب الصحة بالقاهرة",
    "المستشفيات التابعة لمكاتب الصحة",
    "خدمات الطوارئ",
    "دليل الخدمات الكامل",
    "اعرفني"
]);

function responseHeaders(origin, env) {
    const headers = new Headers({
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "Vary": "Origin"
    });
    if (origin === env.ALLOWED_ORIGIN) {
        headers.set("Access-Control-Allow-Origin", origin);
        headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
        headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
        headers.set("Access-Control-Max-Age", "86400");
    }
    return headers;
}

function jsonResponse(body, status, origin, env) {
    return new Response(JSON.stringify(body), { status, headers: responseHeaders(origin, env) });
}

function getCairoDateParts(date = new Date()) {
    const values = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
        timeZone: "Africa/Cairo",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        hourCycle: "h23"
    }).formatToParts(date).map(part => [part.type, part.value]));
    return { day: `${values.year}-${values.month}-${values.day}`, hour: Number(values.hour) };
}

function getRetentionStart(day) {
    const [year, month, date] = day.split("-").map(Number);
    return new Date(Date.UTC(year, month - 1, date - 364)).toISOString().slice(0, 10);
}

function tokenMatches(provided, expected) {
    if (!provided || !expected) return false;
    const maxLength = Math.max(provided.length, expected.length);
    let difference = provided.length ^ expected.length;
    for (let index = 0; index < maxLength; index++) {
        difference |= (provided.charCodeAt(index) || 0) ^ (expected.charCodeAt(index) || 0);
    }
    return difference === 0;
}

async function recordEvent(request, env, origin) {
    const body = await request.text();
    if (body.length > 1024) return jsonResponse({ error: "Invalid analytics event." }, 400, origin, env);

    let event;
    try {
        event = JSON.parse(body);
    } catch {
        return jsonResponse({ error: "Invalid analytics event." }, 400, origin, env);
    }
    if (!event || typeof event !== "object" || Array.isArray(event)) {
        return jsonResponse({ error: "Invalid analytics event." }, 400, origin, env);
    }

    const { day, hour } = getCairoDateParts();
    const retentionStart = getRetentionStart(day);
    const database = env.ANALYTICS_DB;

    if (event.type === "visit") {
        await database.batch([
            database.prepare("INSERT INTO daily_stats (day, visits, duration_seconds, duration_sessions) VALUES (?, 1, 0, 0) ON CONFLICT(day) DO UPDATE SET visits = visits + 1").bind(day),
            database.prepare("INSERT INTO hourly_stats (day, hour, visits) VALUES (?, ?, 1) ON CONFLICT(day, hour) DO UPDATE SET visits = visits + 1").bind(day, hour),
            database.prepare("UPDATE lifetime_stats SET visits = visits + 1 WHERE id = 1"),
            database.prepare("DELETE FROM service_stats WHERE day < ?").bind(retentionStart),
            database.prepare("DELETE FROM content_feedback WHERE day < ?").bind(retentionStart),
            database.prepare("DELETE FROM hourly_stats WHERE day < ?").bind(retentionStart),
            database.prepare("DELETE FROM daily_stats WHERE day < ?").bind(retentionStart)
        ]);
        return jsonResponse({ accepted: true }, 202, origin, env);
    }

    if ((event.type === "presence" || event.type === "leave") && typeof event.sessionId === "string" && /^[a-f0-9]{32}$/i.test(event.sessionId)) {
        const sessionId = event.sessionId.toLowerCase();
        if (event.type === "leave") {
            await database.prepare("DELETE FROM active_sessions WHERE session_id = ?").bind(sessionId).run();
        } else {
            const now = Math.floor(Date.now() / 1000);
            await database.batch([
                database.prepare("INSERT INTO active_sessions (session_id, last_seen) VALUES (?, ?) ON CONFLICT(session_id) DO UPDATE SET last_seen = excluded.last_seen").bind(sessionId, now),
                database.prepare("DELETE FROM active_sessions WHERE last_seen < ?").bind(now - 120)
            ]);
        }
        return jsonResponse({ accepted: true }, 202, origin, env);
    }

    if (event.type === "service" && SERVICE_NAMES.has(event.service)) {
        await database.batch([
            database.prepare("INSERT INTO daily_stats (day, visits, duration_seconds, duration_sessions) VALUES (?, 0, 0, 0) ON CONFLICT(day) DO NOTHING").bind(day),
            database.prepare("INSERT INTO service_stats (day, hour, service_name, count) VALUES (?, ?, ?, 1) ON CONFLICT(day, hour, service_name) DO UPDATE SET count = count + 1").bind(day, hour, event.service)
        ]);
        return jsonResponse({ accepted: true }, 202, origin, env);
    }

    if (event.type === "duration" && Number.isInteger(event.seconds) && event.seconds >= 10 && event.seconds <= 43200) {
        await database.prepare("INSERT INTO daily_stats (day, visits, duration_seconds, duration_sessions) VALUES (?, 0, ?, 1) ON CONFLICT(day) DO UPDATE SET duration_seconds = duration_seconds + excluded.duration_seconds, duration_sessions = duration_sessions + 1").bind(day, event.seconds).run();
        return jsonResponse({ accepted: true }, 202, origin, env);
    }

    if (event.type === "content-feedback" && ["office", "hospital"].includes(event.target) && ["helpful", "needs_update"].includes(event.answer)) {
        await database.prepare("INSERT INTO content_feedback (day, target, answer, count) VALUES (?, ?, ?, 1) ON CONFLICT(day, target, answer) DO UPDATE SET count = count + 1").bind(day, event.target, event.answer).run();
        return jsonResponse({ accepted: true }, 202, origin, env);
    }

    return jsonResponse({ error: "Invalid analytics event." }, 400, origin, env);
}

async function getSummary(request, env, origin) {
    if (!tokenMatches(request.headers.get("Authorization")?.replace(/^Bearer\s+/i, ""), env.ANALYTICS_ADMIN_TOKEN)) {
        return jsonResponse({ error: "Unauthorized." }, 401, origin, env);
    }

    const requestedDays = Number(new URL(request.url).searchParams.get("days")) || 30;
    const days = Math.max(1, Math.min(365, requestedDays));
    const { day: today } = getCairoDateParts();
    const fromDay = getRetentionStartForRange(today, days);
    const database = env.ANALYTICS_DB;
    const [dailyResult, serviceResult, hourResult, feedbackResult] = await Promise.all([
        database.prepare("SELECT day, visits, duration_seconds AS durationSeconds, duration_sessions AS durationSessions FROM daily_stats WHERE day BETWEEN ? AND ? ORDER BY day").bind(fromDay, today).all(),
        database.prepare("SELECT service_name AS name, SUM(count) AS count FROM service_stats WHERE day BETWEEN ? AND ? GROUP BY service_name ORDER BY count DESC").bind(fromDay, today).all(),
        database.prepare("SELECT hour, SUM(visits) AS visits FROM hourly_stats WHERE day BETWEEN ? AND ? GROUP BY hour ORDER BY hour").bind(fromDay, today).all(),
        database.prepare("SELECT target, answer, SUM(count) AS count FROM content_feedback WHERE day BETWEEN ? AND ? GROUP BY target, answer").bind(fromDay, today).all()
    ]);

    const daily = dailyResult.results || [];
    const topServices = serviceResult.results || [];
    const feedbackCounts = new Map((feedbackResult.results || []).map(item => [`${item.target}:${item.answer}`, Number(item.count)]));
    const hourCounts = new Map((hourResult.results || []).map(item => [Number(item.hour), Number(item.visits)]));
    const summary = {
        days,
        visits: daily.reduce((sum, item) => sum + Number(item.visits || 0), 0),
        durationSeconds: daily.reduce((sum, item) => sum + Number(item.durationSeconds || 0), 0),
        durationSessions: daily.reduce((sum, item) => sum + Number(item.durationSessions || 0), 0),
        services: Object.fromEntries(topServices.map(item => [item.name, Number(item.count)])),
        topServices: topServices.map(item => ({ name: item.name, count: Number(item.count) })),
        contentFeedback: ["office", "hospital"].map(target => ({
            target,
            helpful: feedbackCounts.get(`${target}:helpful`) || 0,
            needsUpdate: feedbackCounts.get(`${target}:needs_update`) || 0
        })),
        daily: daily.map(item => ({
            date: item.day,
            visits: Number(item.visits || 0),
            durationSeconds: Number(item.durationSeconds || 0),
            durationSessions: Number(item.durationSessions || 0)
        })),
        hours: Array.from({ length: 24 }, (_, hour) => ({ hour, visits: hourCounts.get(hour) || 0 }))
    };
    summary.averageDurationSeconds = summary.durationSessions ? Math.round(summary.durationSeconds / summary.durationSessions) : 0;
    return jsonResponse(summary, 200, origin, env);
}

async function getPublicSummary(env, origin) {
    const database = env.ANALYTICS_DB;
    const { day } = getCairoDateParts();
    const now = Math.floor(Date.now() / 1000);
    await database.prepare("DELETE FROM active_sessions WHERE last_seen < ?").bind(now - 120).run();
    const [todayResult, totalResult, activeResult] = await Promise.all([
        database.prepare("SELECT visits FROM daily_stats WHERE day = ?").bind(day).first(),
        database.prepare("SELECT visits FROM lifetime_stats WHERE id = 1").first(),
        database.prepare("SELECT COUNT(*) AS activeNow FROM active_sessions WHERE last_seen >= ?").bind(now - 120).first()
    ]);
    return jsonResponse({
        activeNow: Number(activeResult?.activeNow || 0),
        todayVisits: Number(todayResult?.visits || 0),
        totalVisits: Number(totalResult?.visits || 0)
    }, 200, origin, env);
}

function getRetentionStartForRange(day, days) {
    const [year, month, date] = day.split("-").map(Number);
    return new Date(Date.UTC(year, month - 1, date - days + 1)).toISOString().slice(0, 10);
}

export default {
    async fetch(request, env) {
        const origin = request.headers.get("Origin") || "";
        const url = new URL(request.url);
        if (!env.ANALYTICS_DB || !env.ANALYTICS_ADMIN_TOKEN || !env.ALLOWED_ORIGIN) {
            return jsonResponse({ error: "Analytics service is not configured." }, 503, origin, env);
        }
        if (origin !== env.ALLOWED_ORIGIN) return jsonResponse({ error: "Origin not allowed." }, 403, origin, env);
        if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: responseHeaders(origin, env) });
        if (url.pathname === "/api/analytics/event" && request.method === "POST") {
            try {
                return await recordEvent(request, env, origin);
            } catch {
                return jsonResponse({ error: "Analytics storage is unavailable." }, 503, origin, env);
            }
        }
        if (url.pathname === "/api/analytics/public-summary" && request.method === "GET") {
            try {
                return await getPublicSummary(env, origin);
            } catch {
                return jsonResponse({ error: "Unable to load public statistics." }, 503, origin, env);
            }
        }
        if (url.pathname === "/api/analytics/summary" && request.method === "GET") {
            try {
                return await getSummary(request, env, origin);
            } catch {
                return jsonResponse({ error: "Unable to load analytics." }, 503, origin, env);
            }
        }
        return jsonResponse({ error: "Not found." }, 404, origin, env);
    }
};

