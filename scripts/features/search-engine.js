/* Arabic service matching and urgent-medical routing. */
function normalize(text) {
    if (!text) return "";
    return String(text)
        .toLowerCase()
        .replace(/[٠-٩]/g, digit => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
        .replace(/[۰-۹]/g, digit => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
        .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
        .replace(/ة/g, "ه")
        .replace(/ى/g, "ي")
        .replace(/[أإآٱ]/g, "ا")
        .replace(/ؤ/g, "و")
        .replace(/ئ/g, "ي")
        .replace(/[^\u0600-\u06FFa-z0-9\s]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

function canonicalToken(token) {
    let value = token;
    if (value.length > 4 && value.startsWith("ال")) value = value.slice(2);
    if (value.length > 5 && /(ها|هم|هن|نا|كم|كن)$/.test(value)) value = value.slice(0, -2);
    else if (value.length > 4 && /[هي]$/.test(value)) value = value.slice(0, -1);
    return value;
}

function editDistance(a, b) {
    if (Math.abs(a.length - b.length) > 1) return 2;
    const previous = Array.from({ length: b.length + 1 }, (_, index) => index);
    for (let i = 1; i <= a.length; i++) {
        let diagonal = previous[0];
        previous[0] = i;
        for (let j = 1; j <= b.length; j++) {
            const above = previous[j];
            previous[j] = Math.min(
                previous[j] + 1,
                previous[j - 1] + 1,
                diagonal + (a[i - 1] === b[j - 1] ? 0 : 1)
            );
            diagonal = above;
        }
    }
    return previous[b.length];
}

function detectServices(text) {
    const normText = normalize(text);
    if (!normText) return [];
    const paddedText = ` ${normText} `;
    const tokens = normText.split(" ").filter(Boolean);
    const canonicalTokens = tokens.map(canonicalToken);
    const results = [];

    if (["جمعه", "عيد", "اجازه", "طوارئ", "نبطشيه"].some(word => paddedText.includes(` ${word} `))) {
        results.push({ name: "خدمات الطوارئ", score: 90 });
    }

    services.forEach(service => {
        let score = 0;
        const seenKeywords = new Set();
        (service.keywords || []).forEach(keyword => {
            const normKey = normalize(keyword);
            if (!normKey || seenKeywords.has(normKey)) return;
            seenKeywords.add(normKey);
            const keyTokens = normKey.split(" ").filter(Boolean);

            if (keyTokens.length > 1) {
                if (paddedText.includes(` ${normKey} `)) score += 120 + Math.min(30, normKey.length);
                return;
            }

            const key = canonicalToken(normKey);
            if (key.length < 3) return;
            let best = 0;
            canonicalTokens.forEach(token => {
                if (token === key) best = Math.max(best, 85);
                else if (key.length >= 4 && token.length >= 4 && (token.startsWith(key) || key.startsWith(token))) best = Math.max(best, 58);
                else if (key.length >= 5 && token.length >= 5 && editDistance(token, key) <= 1) best = Math.max(best, 38);
            });
            score += best;
        });

        if (score >= 55) {
            const existing = results.find(result => result.name === service.name);
            if (existing) existing.score = Math.max(existing.score, score);
            else results.push({ name: service.name, score });
        }
    });

    results.sort((a, b) => b.score - a.score);
    if (!results.length) return [];
    const cutoff = Math.max(55, results[0].score * 0.65);
    return results.filter(result => result.score >= cutoff);
}

function isUrgentMedicalText(text) {
    const normText = normalize(text);
    if (!normText) return false;
    const urgentPhrases = [
        "الم في الصدر", "وجع في الصدر", "وجع صدر", "مش قادر اتنفس",
        "صعوبه في التنفس", "صعوبه تنفس", "ضيق تنفس", "فقد الوعي",
        "فقدان الوعي", "اغماء", "نزيف شديد", "تشنجات", "تشنج",
        "جلطه", "شلل مفاجئ", "تسمم", "جرعه زائده", "حروق شديده",
        "حادث خطير", "انتحار", "اقتل نفسي", "اموت نفسي"
    ];
    if (urgentPhrases.some(phrase => normText.includes(phrase))) return true;
    return normText.includes("صدر") && (normText.includes("تنفس") || normText.includes("اتنفس"));
}

function urgentMedicalMessage() {
    return `<span class="response-title">🚨 دي علامة محتاجة مساعدة فورية</span>
        لو الأعراض دي موجودة دلوقتي، ما تستناش رد المساعد. اتصل بالإسعاف فورًا أو روح لأقرب قسم طوارئ، وخلي حد قريب منك يساعدك.<br><br>
        <a href="tel:123" class="btn-link">اتصل بالإسعاف 123</a>
        <button class="option-btn" type="button" data-service="المستشفيات التابعة لمكاتب الصحة">شوف أقرب مستشفى في الدليل</button>`;
}

function getExtraIntro(serviceName, originalText) {
    if (serviceName === "اعرفني" || !originalText) return "";

    const norm = normalize(originalText);
    if (norm.includes("ازاي") || norm.includes("ورق")) return "📄 <b>بخصوص الأوراق والخطوات:</b><br>";
    if (norm.includes("فين") || norm.includes("عنوان") || norm.includes("مكان")) return "📍 <b>بخصوص المكان والموقع:</b><br>";
    if (norm.includes("امتي") || norm.includes("مواعيد") || norm.includes("وقت")) return "⏰ <b>بخصوص المواعيد:</b><br>";
    return "";
}

