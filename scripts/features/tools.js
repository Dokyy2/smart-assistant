/* Personal tools, journeys, checklists, senior mode, and voice input. */
function readStoredJson(key, fallback) { try { const value = localStorage.getItem(key); return value ? JSON.parse(value) : fallback; } catch { return fallback; } }
function readJourneys() {
    const journeys = readStoredJson(STORAGE_KEYS.journeys, null);
    if (journeys && typeof journeys === "object" && !Array.isArray(journeys)) return journeys;
    const legacy = readStoredJson(STORAGE_KEYS.legacyJourney, null);
    if (legacy?.service) {
        const migrated = { [legacy.service]: legacy };
        localStorage.setItem(STORAGE_KEYS.journeys, JSON.stringify(migrated));
        localStorage.removeItem(STORAGE_KEYS.legacyJourney);
        return migrated;
    }
    return {};
}
function getFavoriteOffice() { return readStoredJson(STORAGE_KEYS.favoriteOffice, null); }
function sameOffice(first, second) { return Boolean(first && second && first.name === second.name && first.address === second.address); }
function updateOfficeFavoriteButton() {
    if (!officeFavoriteBtn) return;
    const isFavorite = sameOffice(getFavoriteOffice(), selectedOffice);
    officeFavoriteBtn.classList.toggle("is-favorite", isFavorite);
    officeFavoriteBtn.innerHTML = isFavorite ? '<span aria-hidden="true">★</span> مكتبك المعتاد' : '<span aria-hidden="true">☆</span> حفظ كمكتبي المعتاد';
}
function toggleOfficeFavorite() {
    if (!selectedOffice) return;
    if (sameOffice(getFavoriteOffice(), selectedOffice)) localStorage.removeItem(STORAGE_KEYS.favoriteOffice);
    else localStorage.setItem(STORAGE_KEYS.favoriteOffice, JSON.stringify(selectedOffice));
    updateOfficeFavoriteButton(); renderPersonalAssistantStatus();
}

function getChildAgeInMonths(value) {
    const birth = new Date(`${value}T00:00:00`);
    if (Number.isNaN(birth.getTime()) || birth > new Date()) return null;
    const now = new Date(); let months = (now.getFullYear() - birth.getFullYear()) * 12 + now.getMonth() - birth.getMonth();
    if (now.getDate() < birth.getDate()) months--; return Math.max(0, months);
}
function formatArabicDate(value) { return new Intl.DateTimeFormat("ar-EG", { weekday: "long", year: "numeric", month: "long", day: "numeric" }).format(value); }
function getNextVaccineGroup(value) {
    if (getChildAgeInMonths(value) === null) return null;
    const birth = new Date(`${value}T00:00:00`), today = new Date(); today.setHours(0,0,0,0);
    const milestones = [0,2,4,6,9,12,18];
    const index = milestones.findIndex(month => { const due = new Date(birth); due.setMonth(due.getMonth() + month); return due >= today; });
    if (index === -1) return { group: vaccinationSchedule[vaccinationSchedule.length - 1], complete: true, dueDate: null };
    const dueDate = new Date(birth); dueDate.setMonth(dueDate.getMonth() + milestones[index]);
    return { group: vaccinationSchedule[index], complete: false, dueDate };
}
function renderPersonalAssistantStatus() {
    if (!personalAssistantStatus) return;
    const favorite = getFavoriteOffice(), birthDate = localStorage.getItem(STORAGE_KEYS.vaccineBirthDate), next = birthDate ? getNextVaccineGroup(birthDate) : null;
    const parts = [];
    if (favorite) parts.push(`<button type="button" data-tool="favorite-office">★ مكتبك: ${escapeHtml(favorite.name)}</button>`);
    if (next?.group) parts.push(`<button type="button" data-tool="reminder">🛡️ ${next.complete ? "آخر جرعة مسجلة" : `التطعيم التالي: ${next.group.age}`}</button>`);
    Object.values(readJourneys()).forEach(journey => {
        if (journey?.service) parts.push(`<button type="button" data-action="resume-journey" data-journey-service="${escapeHtml(journey.service)}">🧭 استكمل: ${escapeHtml(journey.service)}</button>`);
    });
    if (!navigator.onLine) parts.push('<span class="offline-status" role="status">أنت غير متصل؛ الخدمات الأساسية المحفوظة متاحة، وقد تحتاج الروابط الخارجية للإنترنت.</span>');
    personalAssistantStatus.innerHTML = parts.join(""); personalAssistantStatus.classList.toggle("hidden", !parts.length);
}
function openAssistantTool(content) { if (!assistantToolModal || !assistantToolContent) return; if (assistantToolModal.classList.contains("hidden")) history.pushState({ appModal: "assistantTool" }, "", location.href); assistantToolContent.innerHTML = content; assistantToolModal.classList.remove("hidden"); document.body.classList.add("assistant-tool-open"); assistantToolModal.querySelector("button, input")?.focus(); }
function closeAssistantTool(fromHistory = false) { const wasOpen = assistantToolModal && !assistantToolModal.classList.contains("hidden"); assistantToolModal?.classList.add("hidden"); document.body.classList.remove("assistant-tool-open"); if (wasOpen && !fromHistory) { ignoreNextPopState = true; history.back(); } }
function getJourneyItems(serviceName) {
    const documents = documentChecklists[serviceName] || [];
    return [
        `راجعت معلومات خدمة ${serviceName}`,
        ...documents.map(document => `جهّزت: ${document}`),
        "حددت مكتب الصحة المختص بمنطقتك",
        "تأكدت من المستندات والمواعيد قبل التوجه"
    ];
}
function renderJourneyTool(serviceName) {
    const journeys = readJourneys();
    const journey = journeys[serviceName] || (!serviceName ? Object.values(journeys)[0] : null);
    if (!journey?.service) return;
    const items = getJourneyItems(journey.service), done = new Set(journey.done || []);
    const completed = items.filter((_, index) => done.has(index)).length;
    const checklist = items.map((item, index) => `<label class="journey-step"><input type="checkbox" data-journey-step="${index}" data-journey-service="${journey.service}" ${done.has(index) ? "checked" : ""}><span>${item}</span></label>`).join("");
    openAssistantTool(`<div class="tool-hero"><span>🧭</span><h2 id="assistantToolModalTitle">رحلتك: ${journey.service}</h2></div><p>كمّل الخطوات براحتك؛ تقدمك محفوظ على هذا الجهاز.</p><div class="journey-progress"><div><span>إنجاز الرحلة</span><strong id="journeyProgressCount" aria-live="polite">${completed} من ${items.length}</strong></div><div class="journey-progress-track"><span id="journeyProgressBar" style="width:${Math.round(completed / items.length * 100)}%"></span></div></div><div class="journey-checklist">${checklist}</div><p class="tool-privacy-note">المعلومات إرشادية وقد تتغير الإجراءات؛ تأكد من المكتب المختص قبل التوجه. تقدمك محفوظ على جهازك فقط.</p><button class="tool-primary-button" type="button" data-action="find-nearby">اعرف أقرب مكتب صحة</button><button class="tool-secondary-button" type="button" data-action="open-office-directory">افتح دليل مكاتب الصحة</button><button class="tool-secondary-button" type="button" data-action="share-journey">مشاركة خطوات الرحلة</button><button class="tool-secondary-button" type="button" data-action="print-checklist">طباعة الخطوات</button><button class="tool-secondary-button journey-clear-button" type="button" data-action="clear-journey">مسح الرحلة المحفوظة</button><button class="tool-secondary-button" type="button" data-action="clear-local-data">مسح البيانات المحفوظة على الجهاز</button>`);
}
function startJourney(serviceName) {
    const journeys = readJourneys();
    const journey = journeys[serviceName] || { service: serviceName, done: [], updatedAt: new Date().toISOString() };
    journeys[serviceName] = journey;
    localStorage.setItem(STORAGE_KEYS.journeys, JSON.stringify(journeys));
    renderPersonalAssistantStatus();
    renderJourneyTool(serviceName);
}
function updateJourneyProgress(input) {
    const journeys = readJourneys();
    const journey = journeys[input.dataset.journeyService];
    if (!journey?.service) return;
    const done = new Set(journey.done || []), index = Number(input.dataset.journeyStep);
    if (input.checked) done.add(index); else done.delete(index);
    journey.done = [...done];
    journey.updatedAt = new Date().toISOString();
    journeys[journey.service] = journey;
    localStorage.setItem(STORAGE_KEYS.journeys, JSON.stringify(journeys));
    const total = getJourneyItems(journey.service).length;
    const completed = journey.done.length;
    const count = document.getElementById("journeyProgressCount"), bar = document.getElementById("journeyProgressBar");
    if (count) count.textContent = `${completed} من ${total}`;
    if (bar) bar.style.width = `${Math.round(completed / total * 100)}%`;
    renderPersonalAssistantStatus();
}
function clearJourney() {
    if (!window.confirm("هل تريد مسح تقدم الرحلة المحفوظ؟")) return;
    const journeys = readJourneys();
    const serviceName = assistantToolContent.querySelector("[data-journey-step]")?.dataset.journeyService;
    if (serviceName) delete journeys[serviceName];
    localStorage.setItem(STORAGE_KEYS.journeys, JSON.stringify(journeys));
    renderPersonalAssistantStatus();
    closeAssistantTool();
}
function clearLocalHealthData() {
    if (!window.confirm("سيتم حذف رحلتك وقوائمك المحفوظة والمكتب المفضل وتذكير التطعيم والطلبات المسجلة على هذا الجهاز. هل تريد المتابعة؟")) return;
    [STORAGE_KEYS.journeys, STORAGE_KEYS.legacyJourney, STORAGE_KEYS.documentChecklist, STORAGE_KEYS.favoriteOffice, STORAGE_KEYS.vaccineBirthDate, STORAGE_KEYS.vaccineHistory, STORAGE_KEYS.feedback, STORAGE_KEYS.missingRequests].forEach(key => localStorage.removeItem(key));
    renderPersonalAssistantStatus();
    openAssistantTool('<div class="tool-hero"><span>✓</span><h2 id="assistantToolModalTitle">تم مسح البيانات المحفوظة</h2></div><p>تم حذف المعلومات المحلية التي حددتها. تفضيلات المظهر ووضع كبار السن لم تتغير.</p><button class="tool-primary-button" type="button" data-tool-close>حسنًا</button>');
}
function saveDocumentChecklist(input) {
    const serviceName = input.dataset.checklistService;
    const saved = readStoredJson(STORAGE_KEYS.documentChecklist, {});
    saved[serviceName] ||= [];
    saved[serviceName][Number(input.dataset.documentItem)] = input.checked;
    localStorage.setItem(STORAGE_KEYS.documentChecklist, JSON.stringify(saved));
}
function printAssistantTool() {
    document.body.classList.add("print-assistant-tool");
    window.print();
}
function renderNearbyTool(message = "") { openAssistantTool(`<div class="tool-hero"><span>📍</span><h2 id="assistantToolModalTitle">ابحث عن أقرب مكتب</h2></div><p>اسمح للموقع باستخدام موقعك لمرة واحدة فقط، وسنفتح بحث الخريطة حولك. لا يتم حفظ موقعك.</p><button class="tool-primary-button" type="button" data-action="find-nearby">تحديد موقعي والبحث</button><p class="tool-privacy-note">يمكنك أيضًا استخدام دليل جميع مكاتب الصحة واختيار منطقتك يدويًا.</p>${message ? `<p class="tool-inline-note">${message}</p>` : ""}`); }
function findNearbyOffice() {
    if (!navigator.geolocation) return renderNearbyTool("الموقع الجغرافي غير متاح على هذا الجهاز.");
    navigator.geolocation.getCurrentPosition(position => {
        const mapUrl = `https://www.google.com/maps/search/مكتب+صحة/@${position.coords.latitude},${position.coords.longitude},14z`;
        openAssistantTool(`<div class="tool-hero"><span>✓</span><h2 id="assistantToolModalTitle">تم تحديد المنطقة</h2></div><p>افتح الخريطة الآن لعرض مكاتب الصحة القريبة من موقعك واختيار الأنسب.</p><a class="tool-primary-button" href="${mapUrl}" target="_blank" rel="noopener noreferrer">فتح المكاتب القريبة على الخريطة</a><button class="tool-secondary-button" type="button" data-action="open-office-directory">تصفح الدليل داخل المنصة</button><p class="tool-privacy-note">لم يتم حفظ موقعك.</p>`);
    }, () => renderNearbyTool("لم يتم السماح بالموقع. يمكنك استخدام الدليل اليدوي بسهولة."), { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
}
function renderDocumentsTool(serviceName = "") {
    const selected = documentChecklists[serviceName] ? serviceName : "", choices = Object.keys(documentChecklists).map(name => `<button type="button" class="tool-choice ${name === selected ? "is-selected" : ""}" data-doc-service="${name}">${name}</button>`).join("");
    const savedChecks = readStoredJson(STORAGE_KEYS.documentChecklist, {})[selected] || [];
    const checklist = selected ? `<div class="document-checklist"><h3>المستندات المعتادة لخدمة ${selected}</h3>${documentChecklists[selected].map((item, index) => `<label><input type="checkbox" data-document-item="${index}" data-checklist-service="${selected}" ${savedChecks[index] ? "checked" : ""}><span>${item}</span></label>`).join("")}</div><button class="tool-secondary-button" type="button" data-action="share-checklist" data-checklist-service="${selected}">مشاركة القائمة</button><button class="tool-secondary-button" type="button" data-action="print-checklist">طباعة القائمة</button><p class="tool-privacy-note">قائمة إرشادية؛ قد تختلف بعض المستندات حسب الحالة، فاستفسر من المكتب قبل التوجه. علاماتك محفوظة على هذا الجهاز فقط.</p>` : '<p class="tool-privacy-note">اختر الخدمة لتظهر لك قائمة مختصرة بما تحتاج إليه.</p>';
    openAssistantTool(`<div class="tool-hero"><span>📄</span><h2 id="assistantToolModalTitle">ماذا أحتاج؟</h2></div><p>جهّز أوراقك قبل التوجه للمكتب.</p><div class="tool-choices">${choices}</div>${checklist}<button class="tool-secondary-button" type="button" data-action="clear-local-data">مسح البيانات المحفوظة على الجهاز</button>`);
}
function renderVaccineReminder(message = "") {
    const birth = localStorage.getItem(STORAGE_KEYS.vaccineBirthDate) || "", next = birth ? getNextVaccineGroup(birth) : null;
    const history = readStoredJson(STORAGE_KEYS.vaccineHistory, {});
    const previous = birth ? history[birth] : "";
    const result = next?.group && previous === "yes" ? `<div class="vaccine-reminder-result"><span>${next.group.icon}</span><div><strong>${next.complete ? "آخر مرحلة في الجدول" : "التطعيم التالي"}</strong><p>${next.group.age} — ${next.group.label}</p>${next.dueDate ? `<p class="vaccine-due-date">التاريخ المتوقع: ${formatArabicDate(next.dueDate)}</p>` : ""}</div></div>` : birth && previous === "no" ? '<p class="tool-inline-note">خد شهادة التطعيم لأقرب مكتب صحة علشان يراجع الجرعات ويحدد المناسب لطفلك.</p>' : birth ? '<p class="tool-inline-note">جاوب على السؤال علشان نعرض لك التذكير المناسب.</p>' : "";
    const historyQuestion = birth ? `<fieldset class="vaccine-history"><legend>هل أخد طفلك كل التطعيمات اللي فاتت؟</legend><label><input type="radio" name="vaccineHistory" value="yes" ${previous === "yes" ? "checked" : ""}> أيوه، أخدها كلها</label><label><input type="radio" name="vaccineHistory" value="no" ${previous === "no" ? "checked" : ""}> لأ / مش متأكد</label></fieldset>` : "";
    openAssistantTool(`<div class="tool-hero"><span>🛡️</span><h2 id="assistantToolModalTitle">تذكير تطعيم طفلي</h2></div><p>أدخل تاريخ ميلاد الطفل علشان نعرض لك التطعيم المتوقع.</p><label class="tool-input-label" for="vaccineBirthDate">تاريخ الميلاد</label><input id="vaccineBirthDate" class="tool-date-input" type="date" max="${new Date().toISOString().slice(0,10)}" value="${birth}"><button class="tool-primary-button" type="button" data-action="save-vaccine-date">عرض التذكير</button>${historyQuestion}${result}${message ? `<p class="tool-inline-note">${message}</p>` : ""}<p class="tool-privacy-note">مواعيد التطعيمات بتختلف من مكتب للتاني. أما عينة فحص الغدة الدرقية لحديثي الولادة فتُسحب عادةً يومي السبت والثلاثاء من كل أسبوع في الوحدات الصحية بجميع المحافظات، من اليوم الثالث للسابع بعد الولادة. اتأكد من المكتب قبل ما تروح. بياناتك محفوظة على جهازك فقط.</p>`);
}
function saveVaccineReminder() { const value = document.getElementById("vaccineBirthDate")?.value; if (!value || getChildAgeInMonths(value) === null) return renderVaccineReminder("من فضلك أدخل تاريخ ميلاد صحيح."); localStorage.setItem(STORAGE_KEYS.vaccineBirthDate, value); renderPersonalAssistantStatus(); renderVaccineReminder("تم حفظ التذكير على هذا الجهاز."); }
async function shareText(title, text) { try { if (navigator.share) await navigator.share({ title, text }); else if (navigator.clipboard) { await navigator.clipboard.writeText(text); return "تم نسخ النص للمشاركة."; } return "تم فتح خيارات المشاركة."; } catch { return "لم تتم المشاركة الآن."; } }
function rememberFeedback(service, helpful) { const items = readStoredJson(STORAGE_KEYS.feedback, []); items.push({service, helpful, date:new Date().toISOString()}); localStorage.setItem(STORAGE_KEYS.feedback, JSON.stringify(items.slice(-100))); }
function rememberMissingRequest(text) { const items = readStoredJson(STORAGE_KEYS.missingRequests, []); items.push({text:text.slice(0,180), date:new Date().toISOString()}); localStorage.setItem(STORAGE_KEYS.missingRequests, JSON.stringify(items.slice(-100))); }
function applySeniorMode(enabled) { document.documentElement.classList.toggle("senior-mode", enabled); seniorModeToggle?.classList.toggle("is-active", enabled); seniorModeToggle?.setAttribute("aria-pressed", String(enabled)); seniorModeToggle?.setAttribute("aria-label", enabled ? "إيقاف تكبير الخط" : "تكبير الخط"); }
function initSeniorMode() { applySeniorMode(localStorage.getItem(STORAGE_KEYS.seniorMode) === "true"); }
function initVoiceInput() {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) return;
    const recognition = new Recognition();
    recognition.lang = "ar-EG";
    recognition.continuous = false;
    recognition.interimResults = false;
    let activeInputId = "";
    voiceInputButtons.forEach(button => {
        button.classList.remove("hidden");
        button.addEventListener("click", () => {
            if (button.classList.contains("is-listening")) {
                recognition.stop();
                return;
            }
            activeInputId = button.dataset.voiceInput;
            try {
                recognition.start();
            } catch {
                button.title = "انتظر لحظة ثم حاول استخدام الميكروفون مرة أخرى.";
            }
        });
    });
    recognition.onstart = () => voiceInputButtons.forEach(button => button.classList.toggle("is-listening", button.dataset.voiceInput === activeInputId));
    recognition.onresult = event => {
        const input = document.getElementById(activeInputId);
        if (!input) return;
        input.value = event.results[0][0].transcript;
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.focus();
    };
    recognition.onerror = event => {
        const button = voiceInputButtons.find(item => item.dataset.voiceInput === activeInputId);
        if (button && event.error !== "aborted" && event.error !== "no-speech") button.title = "تعذر استخدام الميكروفون؛ تحقق من الإذن أو اكتب سؤالك.";
    };
    recognition.onend = () => voiceInputButtons.forEach(button => button.classList.remove("is-listening"));
}

