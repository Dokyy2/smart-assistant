/* Assistant conversation, service rendering, audio, splash, and install flow. */
function enterAssistantMode() {
    const wasOpen = document.body.classList.contains("assistant-open");
    document.body.classList.add("assistant-open");
    menuPanel.classList.add("hidden");
    assistantPanel.classList.remove("hidden");
    if (!wasOpen && !assistantHistoryActive) {
        history.pushState({ assistant: true }, "", location.href);
        assistantHistoryActive = true;
    }
    assistantPanel.scrollIntoView({ behavior: "smooth", block: "start" });
}

function backToServices(fromHistory = false) {
    window.speechSynthesis?.cancel();
    stopCurrentAudio();
    window.clearTimeout(backTransitionTimer);
    assistantPanel.classList.add("is-leaving");
    backTransitionTimer = window.setTimeout(() => {
        document.body.classList.remove("assistant-open");
        assistantPanel.classList.remove("is-leaving");
        assistantPanel.classList.add("hidden");
        menuPanel.classList.remove("hidden");
        menuPanel.classList.add("is-returning");
        chatArea.innerHTML = "";
        inputGroup.classList.add("hidden");
        assistantInputGroup.classList.add("hidden");
        userInput.value = "";
        assistantUserInput.value = "";
        menuPanel.scrollIntoView({ behavior: "smooth", block: "start" });
        window.setTimeout(() => menuPanel.classList.remove("is-returning"), 720);
        if (assistantHistoryActive) {
            assistantHistoryActive = false;
            if (!fromHistory) history.back();
        }
    }, 180);
}

function navigateHome() {
    let historySteps = 0;
    if (assistantToolModal && !assistantToolModal.classList.contains("hidden")) { closeAssistantTool(true); historySteps++; }
    if (vaccineModal && !vaccineModal.classList.contains("hidden")) { closeVaccineModal(true); historySteps++; }
    if (officeModal && !officeModal.classList.contains("hidden")) { closeOfficeModal(true); historySteps++; }
    if (!imageModal.classList.contains("hidden")) { closeImageModal(true); historySteps++; }
    if (document.body.classList.contains("assistant-open")) {
        const hadAssistantHistory = assistantHistoryActive;
        backToServices(true);
        if (hadAssistantHistory) historySteps++;
        assistantHistoryActive = false;
    }
    if (historySteps) history.go(-historySteps);
    else window.scrollTo({ top: 0, behavior: "smooth" });
}

function selectService(serviceName, originalText = "", addUserChoice = true, resetChat = true) {
    const service = serviceByName.get(serviceName);
    if (!service) return;
    trackServiceUse(service.name);

    enterAssistantMode();
    if (resetChat) {
        chatArea.innerHTML = "";
        assistantInputGroup.classList.add("hidden");
    }

    if (addUserChoice) addMessage(service.name, "user");

    showTyping();
    setTimeout(() => {
        removeTyping();

        if (service.customView === "hospitals") {
            addMessage(renderHospitalsIntro(), "bot", "service-response response-hospitals", { hideSpeak: true });
            return;
        }

        if (service.customView === "offices") {
            addMessage(renderCairoHealthOffices(), "bot", "service-response response-offices", { hideSpeak: true });
            return;
        }

        if (service.customView === "emergency") {
            addMessage(renderEmergencyGuide(), "bot", "service-response response-emergency", {
                audio: service.media?.audio || "",
                typewriter: true
            });
            return;
        }

        let response = `<span class="response-title">${service.icon} ${service.name}</span>`;
        response += `${getExtraIntro(service.name, originalText)}${service.msg}`;

        if (service.interactiveGuide === "vaccines") {
            response += '<button class="btn-link interactive-guide-btn" type="button" data-action="vaccines-guide" aria-label="عرض المزيد: جدول تطعيمات الطفل">عرض المزيد</button>';
        } else if (service.showMore !== false && service.tutorial) {
            response += `<a href="${service.tutorial}" target="_blank" rel="noopener noreferrer" class="btn-link">عرض المزيد</a>`;
        } else if (service.link) {
            response += `<a href="${service.link}" target="_blank" rel="noopener noreferrer" class="btn-link">عرض المزيد</a>`;
        }

        response += `<button class="journey-start-button" type="button" data-action="open-journey" data-journey-service="${service.name}">🧭 ابدأ رحلتك خطوة بخطوة</button><div class="service-utility-actions"><button type="button" data-action="share-service" data-service-name="${service.name}">↗ مشاركة الخدمة</button><button type="button" data-action="service-feedback" data-service-name="${service.name}" data-helpful="yes">✓ أفادني</button><button type="button" data-action="service-feedback" data-service-name="${service.name}" data-helpful="no">أحتاج توضيحًا</button></div>`;

        addMessage(response, "bot", `service-response ${service.special ? `response-${service.special}` : ""}`, {
            audio: service.media?.audio || "",
            typewriter: true
        });
    }, 250);
}

function getAssistantWelcome() {
    const shortcuts = services.filter(service => service.main).slice(0, 8).map(service =>
        `<button class="assistant-shortcut" type="button" data-quick-service="${service.name}"><span aria-hidden="true">${service.icon}</span>${service.name}</button>`
    ).join("");
    return `<div class="assistant-welcome"><strong>أهلاً بيك 🤍</strong><p>اختار اللي محتاجه، وأنا هساعدك خطوة بخطوة:</p><div class="assistant-shortcuts">${shortcuts}</div><button class="assistant-test-input" type="button" data-action="show-text-input">✍️ اكتب سؤالك بنفسك (للتجربة)</button></div>`;
}

function addMessage(text, type, extraClass = "", options = {}) {
    const div = document.createElement("div");
    div.className = `msg ${type === "user" ? "user-msg" : "bot-msg"} ${extraClass}`.trim();
    if (type === "user") div.textContent = text;
    else div.innerHTML = text;
    if (options.audio) div.dataset.audio = options.audio;

    if (type === "bot") {
        const actions = document.createElement("div");
        actions.className = "message-actions";
        actions.innerHTML = `
            <button type="button" class="message-action copy-action" aria-label="نسخ الرد"><span class="copy-glyph" aria-hidden="true"></span></button>
            ${options.hideSpeak ? "" : '<button type="button" class="message-action speak-action" aria-label="سماع الرد">🔊</button>'}
        `;
        div.appendChild(actions);
    }

    chatArea.appendChild(div);
    if (options.typewriter) typeMessageContent(div);
    div.scrollIntoView({ behavior: "smooth", block: "end" });
}

function typeMessageContent(message) {
    const walker = document.createTreeWalker(message, NodeFilter.SHOW_TEXT, {
        acceptNode(node) { return node.parentElement?.closest(".message-actions") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; }
    });
    const entries = [];
    let totalCharacters = 0;
    while (walker.nextNode()) {
        const node = walker.currentNode;
        const characters = Array.from(node.nodeValue || "");
        if (!characters.length) continue;
        entries.push({ node, characters });
        totalCharacters += characters.length;
        node.nodeValue = "";
    }
    if (!totalCharacters) return;
    const delay = Math.max(2, Math.min(12, 900 / totalCharacters));
    let entryIndex = 0;
    let characterIndex = 0;
    const typeNext = () => {
        if (!message.isConnected) return;
        const entry = entries[entryIndex];
        entry.node.nodeValue += entry.characters[characterIndex++];
        if (characterIndex >= entry.characters.length) { entryIndex++; characterIndex = 0; }
        if (entryIndex < entries.length) window.setTimeout(typeNext, delay);
    };
    typeNext();
}

function showTyping() {
    removeTyping();
    const div = document.createElement("div");
    div.id = "typing";
    div.className = "msg bot-msg typing";
    div.innerHTML = '<span class="dot"></span><span class="dot"></span><span class="dot"></span>';
    chatArea.appendChild(div);
    div.scrollIntoView({ behavior: "smooth", block: "end" });
}

function removeTyping() {
    const typing = document.getElementById("typing");
    if (typing) typing.remove();
}

function showContact() {
    addMessage(`
        <span class="response-title">طرق التواصل</span>
        المطور: باســم<br>
        <a href="https://wa.me/201021708011" target="_blank" rel="noopener noreferrer" class="btn-link">WhatsApp: 01021708011</a>
        <a href="mailto:Dokyy2@gmail.com" class="btn-link">Email: Dokyy2@gmail.com</a>
    `, "bot", "notice-msg");
}

async function copyMessage(message) {
    const clone = message.cloneNode(true);
    clone.querySelector(".message-actions")?.remove();
    const text = clone.innerText.trim();

    try {
        await navigator.clipboard.writeText(text);
        const copyButton = message.querySelector(".copy-action");
        copyButton?.classList.add("is-copied");
        setTimeout(() => copyButton?.classList.remove("is-copied"), 1500);
        showTinyFeedback(message, "تم النسخ");
    } catch {
        showTinyFeedback(message, "تعذر النسخ");
    }
}

function speakMessage(message) {
    const audioSrc = message.dataset.audio;
    if (audioSrc) {
        if (currentAudioTarget === message && currentAudio && !currentAudio.paused) { stopCurrentAudio(); return; }
        playAudioFile(audioSrc, message);
        return;
    }

    if (!("speechSynthesis" in window)) {
        showTinyFeedback(message, "الصوت غير مدعوم");
        return;
    }

    const clone = message.cloneNode(true);
    clone.querySelector(".message-actions")?.remove();
    const text = cleanSpeechText(clone.innerText.trim());
    if (!text) {
        showTinyFeedback(message, "لا يوجد نص للقراءة");
        return;
    }
    if (currentSpeechTarget === message && window.speechSynthesis.speaking) { stopCurrentAudio(); return; }
    stopCurrentAudio();

    const utterance = new SpeechSynthesisUtterance(text);
    const egyptianVoice = getArabicVoice();
    if (egyptianVoice) utterance.voice = egyptianVoice;
    else showTinyFeedback(message, "ثبّت صوت عربي من إعدادات ويندوز");
    utterance.lang = egyptianVoice?.lang || "ar-EG";
    utterance.rate = 0.9;
    currentSpeechTarget = message;
    setSpeakButtonState(message, true);
    utterance.onend = () => { currentSpeechTarget = null; setSpeakButtonState(message, false); };
    utterance.onerror = () => { currentSpeechTarget = null; setSpeakButtonState(message, false); };
    window.speechSynthesis.speak(utterance);
    showTinyFeedback(message, "جاري القراءة");
}

function playAudioFile(source, feedbackTarget = null) {
    stopCurrentAudio();

    currentAudio = new Audio(source);
    currentAudioTarget = feedbackTarget;
    if (feedbackTarget) setSpeakButtonState(feedbackTarget, true);
    currentAudio.preload = "auto";
    currentAudio.onended = () => {
        currentAudio = null;
        currentAudioTarget = null;
        if (feedbackTarget) setSpeakButtonState(feedbackTarget, false);
    };
    currentAudio.onerror = () => {
        if (feedbackTarget) showTinyFeedback(feedbackTarget, "تعذر تشغيل الصوت");
        currentAudio = null;
        currentAudioTarget = null;
        if (feedbackTarget) setSpeakButtonState(feedbackTarget, false);
    };

    const playPromise = currentAudio.play();
    if (playPromise?.catch) {
        playPromise
            .then(() => {
                if (feedbackTarget) showTinyFeedback(feedbackTarget, "جاري تشغيل الصوت");
            })
            .catch(() => {
                if (feedbackTarget) showTinyFeedback(feedbackTarget, "اضغط مرة أخرى لتشغيل الصوت");
            });
    } else if (feedbackTarget) {
        showTinyFeedback(feedbackTarget, "جاري تشغيل الصوت");
    }
}

function stopCurrentAudio() {
    const previousAudioTarget = currentAudioTarget;
    const previousSpeechTarget = currentSpeechTarget;
    if (currentAudio) {
        currentAudio.pause();
        currentAudio.currentTime = 0;
        currentAudio = null;
    }
    currentAudioTarget = null;
    currentSpeechTarget = null;
    if (previousAudioTarget) setSpeakButtonState(previousAudioTarget, false);
    if (previousSpeechTarget) setSpeakButtonState(previousSpeechTarget, false);
    if (introAudioPlaying) setIntroAudioFabState(false);
    window.speechSynthesis?.cancel();
}

function setSpeakButtonState(message, isPlaying) {
    const button = message?.querySelector(".speak-action");
    if (!button) return;
    button.textContent = isPlaying ? "■" : "🔊";
    button.setAttribute("aria-label", isPlaying ? "إيقاف الرد الصوتي" : "سماع الرد");
    button.classList.toggle("is-playing", isPlaying);
}

function getArabicVoice() {
    if (!("speechSynthesis" in window)) return null;

    const voices = window.speechSynthesis.getVoices();
    return voices.find(voice => voice.lang.toLowerCase() === "ar-eg")
        || voices.find(voice => voice.lang.toLowerCase().startsWith("ar"));
}

function setIntroAudioFabState(playing) {
    introAudioPlaying = playing;
    introAudioFab?.classList.toggle("is-playing", playing);
    introAudioFab?.setAttribute("aria-label", playing ? "إيقاف الشرح الصوتي" : "اسمعني أشرحلك");
    if (introAudioFabIcon) introAudioFabIcon.textContent = playing ? "■" : "🔊";
    if (introAudioFabLabel) introAudioFabLabel.textContent = playing ? "إيقاف الشرح" : "اسمعني أشرحلك";
}

function playIntroAudio() {
    if (introAudioPlaying) { stopCurrentAudio(); return; }
    stopCurrentAudio();
    currentAudio = new Audio(INTRO_AUDIO_SRC);
    currentAudio.preload = "auto";
    currentAudio.onended = () => { currentAudio = null; setIntroAudioFabState(false); };
    currentAudio.onerror = () => { currentAudio = null; setIntroAudioFabState(false); };
    setIntroAudioFabState(true);
    currentAudio.play().catch(() => setIntroAudioFabState(false));
}

function cleanSpeechText(text) {
    return text
        .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "")
        .replace(/https?:\/\/\S+/g, "")
        .replace(/WhatsApp|Email/gi, "")
        .replace(/\s+/g, " ")
        .trim();
}

function showTinyFeedback(message, text) {
    const old = message.querySelector(".tiny-feedback");
    if (old) old.remove();

    const feedback = document.createElement("span");
    feedback.className = "tiny-feedback";
    feedback.textContent = text;
    message.appendChild(feedback);
    setTimeout(() => feedback.remove(), 1400);
}

function finishSplash() {
    splash.classList.add("is-closing");
    readerApp.classList.remove("is-loading");
    window.setTimeout(() => splash.classList.add("is-hidden"), 450);
}

function registerServiceWorker() {
    if (!("serviceWorker" in navigator)) return;
    if (location.protocol !== "https:" && location.hostname !== "localhost" && location.hostname !== "127.0.0.1") return;

    navigator.serviceWorker.register("./sw.js").catch(() => {
        // The app still works normally if offline caching is unavailable.
    });
}

function initScrollMotion() {
    const targets = document.querySelectorAll([
        ".hero",
        ".global-search",
        ".news-panel",
        ".audience-stats",
        ".calm-separator",
        ".menu-panel",
        ".service-btn",
        ".smart-tool",
        ".gallery-divider",
        ".gallery-strip"
    ].join(","));

    if (!targets.length) return;

    targets.forEach(target => target.classList.add("scroll-motion"));

    if (!("IntersectionObserver" in window)) {
        targets.forEach(target => target.classList.add("is-visible"));
        return;
    }

    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (entry.isIntersecting) entry.target.classList.add("is-visible");
            else if (entry.target.matches(".service-btn, .smart-tool")) entry.target.classList.remove("is-visible");
        });
    }, {
        rootMargin: "0px 0px -8% 0px",
        threshold: 0.12
    });

    targets.forEach(target => observer.observe(target));
}

function isAppInstalled() {
    const isStandalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
    try {
        return isStandalone || localStorage.getItem(INSTALL_CONFIRMED_KEY) === "true";
    } catch {
        return isStandalone;
    }
}

function markInstallButtonAsInstalled() {
    const copy = installAppButton?.querySelector(".app-install-copy");
    if (!copy) return;
    copy.querySelector("small").textContent = "🎉 موجود على جهازك";
    copy.querySelector("strong").textContent = "المساعد اتضاف للتطبيقات";
    copy.querySelector("span").textContent = "اضغط للاحتفال";
    installAppButton.setAttribute("aria-label", "المساعد موجود بالفعل على الجهاز");
}

function showInstallSuccess() {
    if (installPrompt?.dataset.state === "installed" && !installPrompt.classList.contains("hidden")) return;
    installPrompt.dataset.state = "installed";
    installCard?.classList.remove("is-installed");
    installPromptIcon.textContent = "🎉";
    installPromptTitle.textContent = "المساعد موجود بالفعل!";
    installPromptDescription.textContent = "هتلاقي أيقونته وسط تطبيقاتك، وتقدر تفتحه بسهولة في أي وقت.";
    installNowBtn.classList.add("hidden");
    installLaterBtn.textContent = "حلو! 🎉";
    installLaterBtn.classList.remove("hidden");
    requestAnimationFrame(() => installCard?.classList.add("is-installed"));
    showInstallPrompt();
}

function showInstallPrompt() {
    installPrompt?.classList.remove("hidden");
    installNowBtn?.focus();
}

function hideInstallPrompt() {
    installPrompt?.classList.add("hidden");
}

// AI API integration. This intentionally keeps API calls outside the UI code and
// renders model output as plain text, never as HTML.
let aiConversation = [];

function startTextAssistant() {
    trackServiceUse("المساعد الذكي");
    enterAssistantMode();
    chatArea.innerHTML = "";
    aiConversation = [];
    assistantInputGroup.classList.add("hidden");

    showTyping();
    setTimeout(() => {
        removeTyping();
        addMessage(getAssistantWelcome(), "bot", "notice-msg");
    }, 300);
}

function quickSend(text) {
    addMessage(text, "user");
    respondToUser(text);
}

function handleSend() {
    const activeInput = assistantInputGroup.classList.contains("hidden") ? userInput : assistantUserInput;
    const text = activeInput.value.trim();
    if (!text) return;

    addMessage(text, "user");
    activeInput.value = "";
    respondToUser(text);
}

async function respondToUser(text) {
    if (isUrgentMedicalText(text)) {
        addMessage(urgentMedicalMessage(), "bot", "service-response response-emergency", { hideSpeak: true });
        return;
    }
    showTyping();

    try {
        const reply = await window.healthAssistantApi?.askAssistant(text, aiConversation);
        removeTyping();
        addPlainAssistantMessage(reply);
        aiConversation.push({ role: "user", content: text }, { role: "assistant", content: reply });
        aiConversation = aiConversation.slice(-10);
    } catch (error) {
        console.warn("AI assistant unavailable; using local service matching.", error);
        removeTyping();
        respondLocally(text);
    }
}

function respondLocally(text) {
    if (isUrgentMedicalText(text)) {
        addMessage(urgentMedicalMessage(), "bot", "service-response response-emergency", { hideSpeak: true });
        return;
    }
    const matches = detectServices(text);
    if (matches.length > 1) {
        let html = "لقيت أكتر من خدمة قريبة من طلبك. اختار الخدمة اللي تقصدها:<br>";
        matches.forEach(match => {
            const service = serviceByName.get(match.name);
            html += `<button class="option-btn" type="button" data-service="${match.name}">${service.icon} ${match.name}</button>`;
        });
        addMessage(html, "bot");
    } else if (matches.length === 1) {
        selectService(matches[0].name, text, false, false);
    } else {
        rememberMissingRequest(text);
        addMessage("لم أحدد الخدمة بدقة. تم تسجيل طلبك على هذا الجهاز ليساعدنا في تطوير الخدمات. جرّب وصف المطلوب بكلمات أبسط أو اختر من الخدمات الرئيسية.", "bot", "notice-msg");
    }
}

function addPlainAssistantMessage(text) {
    const div = document.createElement("div");
    div.className = "msg bot-msg ai-response";
    const responseText = document.createElement("span");
    responseText.className = "ai-response-text";
    responseText.setAttribute("aria-live", "off");
    div.appendChild(responseText);

    const caret = document.createElement("span");
    caret.className = "typing-caret";
    caret.setAttribute("aria-hidden", "true");
    div.appendChild(caret);

    const actions = document.createElement("div");
    actions.className = "message-actions";
    actions.innerHTML = `
        <button type="button" class="message-action copy-action" aria-label="Copy response"><span class="copy-glyph" aria-hidden="true"></span></button>
        <button type="button" class="message-action speak-action" aria-label="Read response">&#128266;</button>
    `;
    div.appendChild(actions);
    chatArea.appendChild(div);
    div.scrollIntoView({ behavior: "smooth", block: "end" });

    const characters = Array.from(String(text ?? ""));
    let position = 0;
    const typeNext = () => {
        if (!div.isConnected) return;
        position = Math.min(position + Math.max(1, Math.ceil(characters.length / 160)), characters.length);
        responseText.textContent = characters.slice(0, position).join("");
        if (position < characters.length) {
            window.setTimeout(typeNext, 8);
        } else {
            caret.remove();
        }
    };
    typeNext();
}

