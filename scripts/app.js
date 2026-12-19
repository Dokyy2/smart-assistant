/* Application event wiring and startup. Feature code lives in scripts/features. */
document.getElementById("showSearchBtn").addEventListener("click", startTextAssistant);
document.getElementById("heroAssistantBtn")?.addEventListener("click", startTextAssistant);
document.getElementById("sendBtn").addEventListener("click", handleSend);
assistantSendBtn.addEventListener("click", handleSend);
assistantFab.addEventListener("click", startTextAssistant);
document.getElementById("backToServicesBtn").addEventListener("click", backToServices);
document.getElementById("floatingBackBtn").addEventListener("click", backToServices);
servicesGrid.addEventListener("click", event => {
    const serviceButton = event.target.closest("[data-service]");
    if (!serviceButton) return;

    event.preventDefault();
    event.stopPropagation();
    selectService(serviceButton.dataset.service);
});

document.querySelectorAll(".modal-nav, .image-tools button").forEach(button => {
    button.addEventListener("pointerdown", event => {
        event.stopPropagation();
    });
});

window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    deferredInstallPrompt = event;
});

window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    try {
        localStorage.setItem(INSTALL_CONFIRMED_KEY, "true");
    } catch {}
    markInstallButtonAsInstalled();
    showInstallSuccess();
});

window.addEventListener("popstate", () => {
    if (ignoreNextPopState) {
        ignoreNextPopState = false;
        return;
    }

    if (!imageModal.classList.contains("hidden")) {
        closeImageModal(true);
        return;
    }
    if (vaccineModal && !vaccineModal.classList.contains("hidden")) { closeVaccineModal(true); return; }
    if (officeModal && !officeModal.classList.contains("hidden")) { closeOfficeModal(true); return; }
    if (assistantToolModal && !assistantToolModal.classList.contains("hidden")) { closeAssistantTool(true); return; }

    if (document.body.classList.contains("assistant-open")) {
        backToServices(true);
    }
});

function showInstallFallback() {
    installPrompt.dataset.state = "fallback";
    installCard?.classList.remove("is-installed");
    installPromptIcon.textContent = "📱";
    installPromptTitle.textContent = "إضافة المساعد من قائمة المتصفح";
    installPromptDescription.textContent = "افتح قائمة Chrome ⋮ ثم اختار «إضافة إلى الشاشة الرئيسية» أو «تثبيت التطبيق». على الكمبيوتر، اختار «تثبيت المساعد» من قائمة المتصفح أو رمز التثبيت بجانب شريط العنوان.";
    installNowBtn.textContent = "تمام";
    installNowBtn.classList.remove("hidden");
    installLaterBtn.classList.add("hidden");
    showInstallPrompt();
}

installNowBtn?.addEventListener("click", () => {
    hideInstallPrompt();
    installPrompt.dataset.state = "";
    installCard?.classList.remove("is-installed");
    installPromptIcon.textContent = "📱";
    installPromptTitle.textContent = "تحب تضيف المساعد لتطبيقاتك؟";
    installPromptDescription.textContent = "هيبقى ليه أيقونة على جهازك، وتقدر تفتحه بسرعة زي أي تطبيق.";
    installNowBtn.textContent = "نعم، أضِفه";
    installLaterBtn.classList.remove("hidden");
});

installLaterBtn?.addEventListener("click", () => {
    hideInstallPrompt();
});

introAudioFab?.addEventListener("click", playIntroAudio);

homeButton.addEventListener("click", navigateHome);

seniorModeToggle?.addEventListener("click", () => {
    const next = !document.documentElement.classList.contains("senior-mode");
    localStorage.setItem(STORAGE_KEYS.seniorMode, String(next));
    applySeniorMode(next);
});

userInput.addEventListener("keydown", event => {
    if (event.key === "Enter") handleSend();
});

assistantUserInput.addEventListener("keydown", event => {
    if (event.key === "Enter") handleSend();
});

document.addEventListener("click", event => {
    const globalSearchResult = event.target.closest("[data-global-search-target]");
    if (globalSearchResult) {
        const target = globalSearchTargets.get(globalSearchResult.dataset.globalSearchTarget);
        globalServiceSearch.value = "";
        globalSearchClear.classList.add("hidden");
        hideGlobalSearchResults();
        if (target?.kind === "hospital" || target?.kind === "office") openOfficeModal(target);
        else if (target) selectService(target.name);
        return;
    }
    const hospitalDetailButton = event.target.closest("[data-hospital-id]");
    if (hospitalDetailButton) {
        openOfficeModal(cairoHospitalById.get(hospitalDetailButton.dataset.hospitalId));
        return;
    }
    const smartTool = event.target.closest("[data-tool]");
    if (smartTool) {
        const tool = smartTool.dataset.tool;
        if (tool === "nearby") renderNearbyTool();
        if (tool === "documents") renderDocumentsTool();
        if (tool === "reminder") renderVaccineReminder();
        if (tool === "emergency") selectService("خدمات الطوارئ");
        if (tool === "favorite-office") { const favorite = getFavoriteOffice(); if (favorite) openOfficeModal(favorite); }
        return;
    }
    if (event.target.closest("[data-tool-close]")) { closeAssistantTool(); return; }
    if (event.target.closest("[data-action='find-nearby']")) { findNearbyOffice(); return; }
    if (event.target.closest("[data-action='open-office-directory']")) { closeAssistantTool(); selectService("جميع مكاتب الصحة بالقاهرة"); return; }
    const journeyButton = event.target.closest("[data-action='open-journey']");
    if (journeyButton) { startJourney(journeyButton.dataset.journeyService); return; }
    const resumeJourneyButton = event.target.closest("[data-action='resume-journey']");
    if (resumeJourneyButton) { renderJourneyTool(resumeJourneyButton.dataset.journeyService); return; }
    const quickService = event.target.closest("[data-quick-service]");
    if (quickService) { selectService(quickService.dataset.quickService); return; }
    if (event.target.closest("[data-action='show-text-input']")) { assistantInputGroup.classList.remove("hidden"); assistantUserInput.focus(); return; }
    if (event.target.closest("[data-action='clear-journey']")) { clearJourney(); return; }
    if (event.target.closest("[data-action='clear-local-data']")) { clearLocalHealthData(); return; }
    const shareJourneyButton = event.target.closest("[data-action='share-journey']");
    if (shareJourneyButton) {
        const journeys = readJourneys();
        const serviceName = shareJourneyButton.closest(".assistant-tool-content")?.querySelector("[data-journey-step]")?.dataset.journeyService;
        const journey = journeys[serviceName];
        const items = journey ? getJourneyItems(journey.service) : [];
        const done = new Set(journey?.done || []);
        shareText(`رحلة ${journey?.service || "الخدمة الصحية"}`, items.map((item, index) => `${done.has(index) ? "✓" : "□"} ${item}`).join("\n")).then(result => { shareJourneyButton.textContent = result; });
        return;
    }
    if (event.target.closest("[data-action='print-checklist']")) { printAssistantTool(); return; }
    const documentService = event.target.closest("[data-doc-service]");
    if (documentService) { renderDocumentsTool(documentService.dataset.docService); return; }
    if (event.target.closest("[data-action='save-vaccine-date']")) { saveVaccineReminder(); return; }
    if (event.target.closest("[data-action='toggle-office-favorite']")) { toggleOfficeFavorite(); return; }
    const shareChecklistButton = event.target.closest("[data-action='share-checklist']");
    if (shareChecklistButton) {
        const service = shareChecklistButton.dataset.checklistService;
        const checked = readStoredJson(STORAGE_KEYS.documentChecklist, {})[service] || [];
        const checklistText = documentChecklists[service].map((item, index) => `${checked[index] ? "✓" : "□"} ${item}`).join("\n");
        shareText(`مستندات ${service}`, `المستندات الإرشادية لخدمة ${service}:\n${checklistText}`).then(result => { shareChecklistButton.textContent = result; });
        return;
    }
    const shareServiceButton = event.target.closest("[data-action='share-service']");
    if (shareServiceButton) {
        const service = serviceByName.get(shareServiceButton.dataset.serviceName);
        shareText(service?.name || "الخدمة الصحية", `${service?.name || "خدمة صحية"}\n${service?.msg || ""}\n${location.href}`).then(result => { shareServiceButton.textContent = result; });
        return;
    }
    const feedbackButton = event.target.closest("[data-action='service-feedback']");
    if (feedbackButton) {
        rememberFeedback(feedbackButton.dataset.serviceName, feedbackButton.dataset.helpful === "yes");
        const actions = feedbackButton.closest(".service-utility-actions");
        if (actions) actions.innerHTML = `<span class="service-feedback-thanks">${feedbackButton.dataset.helpful === "yes" ? "شكرًا، سعداء أنها أفادتك." : "شكرًا، سنعمل على توضيحها بصورة أفضل."}</span>`;
        return;
    }

    const vaccineAgeCard = event.target.closest("[data-vaccine-age]");
    if (vaccineAgeCard) {
        openVaccineModal(vaccinationSchedule[Number(vaccineAgeCard.dataset.vaccineAge)]);
        return;
    }

    if (event.target.closest("[data-vaccine-modal-close]")) {
        closeVaccineModal();
        return;
    }

    const officeButton = event.target.closest("[data-office-id]");
    if (officeButton) {
        openOfficeModal(cairoHealthOfficeById.get(officeButton.dataset.officeId));
        return;
    }

    if (event.target.closest("[data-office-modal-close]")) {
        closeOfficeModal();
        return;
    }

    const serviceButton = event.target.closest("[data-service]");
    if (serviceButton) {
        const fromChat = Boolean(event.target.closest("#chatArea"));
        selectService(serviceButton.dataset.service, "", true, !fromChat);
        return;
    }

    const quickButton = event.target.closest("[data-quick-send]");
    if (quickButton) {
        quickSend(quickButton.dataset.quickSend);
        return;
    }

    const actionButton = event.target.closest("[data-action='contact']");
    if (actionButton) {
        showContact();
        return;
    }

    const medicalAreaButton = event.target.closest("[data-medical-area]");
    if (medicalAreaButton) {
        addMessage(medicalAreaButton.textContent.trim(), "user");
        window.selectedHospitalArea = medicalAreaButton.dataset.medicalArea;
        showTyping();
        setTimeout(() => {
            removeTyping();
            addMessage(renderWailyHospitals(), "bot", "service-response response-hospitals", { hideSpeak: true });
        }, 800);
        return;
    }

    if (event.target.closest("[data-action='vaccines-guide']")) {
        showVaccinationGuide();
        return;
    }

    const message = event.target.closest(".msg.bot-msg");
    if (event.target.closest(".copy-action") && message) {
        copyMessage(message);
        return;
    }

    if (event.target.closest(".speak-action") && message) {
        speakMessage(message);
        return;
    }
    const imageTool = event.target.closest("[data-image-tool]");
    if (imageTool) {
        const tool = imageTool.dataset.imageTool;
        if (tool === "zoom-in") changeZoom(0.25);
        if (tool === "zoom-out") changeZoom(-0.25);
        if (tool === "reset") {
            imageScale = 1;
            imageRotation = 0;
            imageOffset = { x: 0, y: 0 };
            updateModalImage();
        }
        if (tool === "rotate-left") { imageRotation -= 90; updateModalImage(); }
        if (tool === "rotate-right") { imageRotation += 90; updateModalImage(); }
        if (tool === "previous") openGalleryIndex(currentGalleryIndex - 1);
        if (tool === "next") openGalleryIndex(currentGalleryIndex + 1);
        if (tool === "close") closeImageModal();
    }
});

document.addEventListener("input", event => {
    if (event.target.id === "officeSearch") filterCairoHealthOffices(event.target.value);
    if (event.target.id === "hospitalSearch") filterHospitalsBySearch(event.target.value);
    if (event.target === globalServiceSearch) {
        if (globalServiceSearch.value.trim()) showGlobalSearchResults(globalServiceSearch.value);
        else { hideGlobalSearchResults(); globalSearchClear.classList.add("hidden"); }
    }
});

globalServiceSearch.addEventListener("keydown", event => {
    if (event.key === "Enter") globalSearchResults.querySelector("[data-global-search-target]")?.click();
    if (event.key === "Escape") { globalServiceSearch.value = ""; hideGlobalSearchResults(); globalServiceSearch.blur(); }
});
globalSearchClear.addEventListener("click", () => { globalServiceSearch.value = ""; hideGlobalSearchResults(); globalSearchClear.classList.add("hidden"); globalServiceSearch.focus(); });
installAppButton?.addEventListener("click", async () => {
    if (isAppInstalled()) {
        markInstallButtonAsInstalled();
        showInstallSuccess();
        return;
    }

    if (!deferredInstallPrompt) {
        showInstallFallback();
        return;
    }

    const promptEvent = deferredInstallPrompt;
    deferredInstallPrompt = null;
    try {
        promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice?.outcome === "accepted") {
            try {
                localStorage.setItem(INSTALL_CONFIRMED_KEY, "true");
            } catch {}
            markInstallButtonAsInstalled();
            showInstallSuccess();
        }
    } catch {
        showInstallFallback();
    }
});

if (isAppInstalled()) markInstallButtonAsInstalled();
document.addEventListener("pointerdown", event => {
    if (!event.target.closest(".global-search")) hideGlobalSearchResults();
});

document.addEventListener("change", event => {
    const journeyInput = event.target.closest("[data-journey-step]");
    if (journeyInput) { updateJourneyProgress(journeyInput); return; }
    const vaccineHistory = event.target.closest("[name='vaccineHistory']");
    if (vaccineHistory) {
        const birthDate = localStorage.getItem(STORAGE_KEYS.vaccineBirthDate);
        if (birthDate) {
            const history = readStoredJson(STORAGE_KEYS.vaccineHistory, {});
            history[birthDate] = vaccineHistory.value;
            localStorage.setItem(STORAGE_KEYS.vaccineHistory, JSON.stringify(history));
            renderVaccineReminder();
        }
        return;
    }
    const checklistInput = event.target.closest("[data-document-item]");
    if (checklistInput) saveDocumentChecklist(checklistInput);
});

window.addEventListener("afterprint", () => document.body.classList.remove("print-assistant-tool"));
window.addEventListener("online", renderPersonalAssistantStatus);
window.addEventListener("offline", renderPersonalAssistantStatus);

imageModal.addEventListener("click", event => {
    if (event.target === imageModal) closeImageModal();
});

imageStage.addEventListener("wheel", event => {
    event.preventDefault();
    changeZoom(event.deltaY < 0 ? 0.12 : -0.12);
}, { passive: false });

imageStage.addEventListener("pointerdown", event => {
    modalPointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (modalPointers.size === 2) {
        const points = [...modalPointers.values()];
        pinchStart = { distance: getDistance(points[0], points[1]), scale: imageScale };
        imageDrag = null;
        imageSwipe = null;
    } else if (imageScale > 1) {
        imageDrag = { x: event.clientX, y: event.clientY, offsetX: imageOffset.x, offsetY: imageOffset.y };
        imageSwipe = null;
    } else {
        imageSwipe = { x: event.clientX, y: event.clientY };
    }
    imageStage.setPointerCapture(event.pointerId);
});

officeModal?.addEventListener("click", event => {
    if (event.target === officeModal) closeOfficeModal();
    const feedbackButton = event.target.closest("[data-content-feedback]");
    if (!feedbackButton || !officeModal.contains(feedbackButton)) return;
    const isHospital = officeModalHeading.textContent === "دليل الجهات العلاجية";
    officeModal.querySelectorAll("[data-content-feedback]").forEach(button => { button.disabled = true; });
    const status = document.getElementById("officeFeedbackStatus");
    status.textContent = "جارٍ إرسال التقييم المجهول...";
    sendAnonymousAnalyticsEvent({
        type: "content-feedback",
        target: isHospital ? "hospital" : "office",
        answer: feedbackButton.dataset.contentFeedback
    }).then(sent => {
        status.textContent = sent ? "شكرًا، وصل تقييمك المجهول." : "تعذر إرسال التقييم الآن؛ حاول مرة أخرى لاحقًا.";
        if (!sent) officeModal.querySelectorAll("[data-content-feedback]").forEach(button => { button.disabled = false; });
    });
});

assistantToolModal?.addEventListener("click", event => {
    if (event.target === assistantToolModal) closeAssistantTool();
});

vaccineModal?.addEventListener("click", event => {
    if (event.target === vaccineModal) closeVaccineModal();
});

document.addEventListener("keydown", event => {
    if (!imageModal.classList.contains("hidden")) {
        if (event.ctrlKey && (event.key === "+" || event.key === "=" || event.key === "Add")) {
            event.preventDefault();
            changeZoom(0.25);
            return;
        }
        if (event.ctrlKey && (event.key === "-" || event.key === "_" || event.key === "Subtract")) {
            event.preventDefault();
            changeZoom(-0.25);
            return;
        }
        if (event.ctrlKey && event.key === "0") {
            event.preventDefault();
            imageScale = 1;
            imageOffset = { x: 0, y: 0 };
            updateModalImage();
            return;
        }
        if (event.key === "ArrowLeft") { event.preventDefault(); openGalleryIndex(currentGalleryIndex + 1); return; }
        if (event.key === "ArrowRight") { event.preventDefault(); openGalleryIndex(currentGalleryIndex - 1); return; }
    }
    if (event.key !== "Escape") return;
    if (!imageModal.classList.contains("hidden")) {
        closeImageModal();
        return;
    }
    if (vaccineModal && !vaccineModal.classList.contains("hidden")) {
        closeVaccineModal();
        return;
    }
    if (officeModal && !officeModal.classList.contains("hidden")) {
        closeOfficeModal();
        return;
    }
    if (assistantToolModal && !assistantToolModal.classList.contains("hidden")) {
        closeAssistantTool();
    }
});

imageStage.addEventListener("pointermove", event => {
    if (modalPointers.has(event.pointerId)) {
        modalPointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    }

    if (modalPointers.size === 2 && pinchStart) {
        const points = [...modalPointers.values()];
        const nextDistance = getDistance(points[0], points[1]);
        imageScale = Math.min(3.6, Math.max(0.7, pinchStart.scale * (nextDistance / pinchStart.distance)));
        updateModalImage();
        return;
    }

    if (!imageDrag) return;
    imageOffset = {
        x: imageDrag.offsetX + event.clientX - imageDrag.x,
        y: imageDrag.offsetY + event.clientY - imageDrag.y
    };
    updateModalImage();
});

imageStage.addEventListener("pointerup", event => {
    if (imageSwipe && imageScale <= 1 && modalPointers.size === 1) {
        const deltaX = event.clientX - imageSwipe.x;
        const deltaY = event.clientY - imageSwipe.y;
        if (Math.abs(deltaX) > 54 && Math.abs(deltaX) > Math.abs(deltaY) * 1.4) {
            openGalleryIndex(deltaX > 0 ? currentGalleryIndex + 1 : currentGalleryIndex - 1);
        }
    }
    modalPointers.delete(event.pointerId);
    pinchStart = null;
    imageDrag = null;
    imageSwipe = null;
});

imageStage.addEventListener("pointercancel", event => {
    modalPointers.delete(event.pointerId);
    pinchStart = null;
    imageDrag = null;
    imageSwipe = null;
});

function getDistance(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
}

galleryStrip.addEventListener("pointerdown", event => {
    pauseGalleryAutoScroll();
    galleryStrip.classList.add("is-dragging");
    galleryDrag = {
        x: event.clientX,
        y: event.clientY,
        scrollLeft: galleryStrip.scrollLeft,
        card: event.target.closest("[data-gallery-src]"),
        moved: false
    };
    galleryStrip.setPointerCapture(event.pointerId);
});

galleryStrip.addEventListener("pointermove", event => {
    if (!galleryDrag) return;
    pauseGalleryAutoScroll();
    const deltaX = event.clientX - galleryDrag.x;
    const deltaY = event.clientY - galleryDrag.y;
    if (Math.abs(deltaX) > 6 || Math.abs(deltaY) > 6) galleryDrag.moved = true;
    galleryStrip.scrollLeft = galleryDrag.scrollLeft - deltaX;
});

galleryStrip.addEventListener("pointerup", event => {
    pauseGalleryAutoScroll();
    const tappedCard = galleryDrag?.card && !galleryDrag.moved ? galleryDrag.card : null;
    galleryDrag = null;
    galleryStrip.classList.remove("is-dragging");
    if (galleryStrip.hasPointerCapture?.(event.pointerId)) {
        galleryStrip.releasePointerCapture(event.pointerId);
    }
    if (tappedCard) {
        openImageModal(
            tappedCard.dataset.gallerySrc,
            tappedCard.dataset.galleryTitle,
            tappedCard.dataset.galleryAlt,
            Number(tappedCard.dataset.galleryIndex || 0)
        );
    }
});

galleryStrip.addEventListener("pointercancel", event => {
    pauseGalleryAutoScroll();
    galleryDrag = null;
    galleryStrip.classList.remove("is-dragging");
    if (galleryStrip.hasPointerCapture?.(event.pointerId)) {
        galleryStrip.releasePointerCapture(event.pointerId);
    }
});

galleryStrip.addEventListener("pointerenter", () => pauseGalleryAutoScroll());
galleryStrip.addEventListener("pointerleave", () => pauseGalleryAutoScroll());

window.addEventListener("load", () => {
    initSeniorMode();
    initVoiceInput();
    renderMainMenu();
    renderPersonalAssistantStatus();
    renderTicker();
    renderGallery();
    initScrollMotion();
    const heroServiceText = document.getElementById("heroServiceText");
    const heroServiceDescription = document.getElementById("heroServiceDescription");
    const spotlightServices = [
        { title: "تسجيل المواليد", description: "جهّز إخطار الولادة وبطاقتي الأب والأم وقسيمة الزواج وصور المستندات." },
        { title: "قبل ما تروح تسجل مولودك", description: "راجع أصول الأوراق وصورها؛ تجهيزها من البداية يساعدك تخلّص الإجراءات بسهولة." },
        { title: "تسجيل الوفيات", description: "جهّز إخطار الوفاة ومستند هوية المتوفى وبطاقة المُبلّغ قبل التوجه للمكتب." },
        { title: "استلام شهادة الوفاة", description: "اسأل عن المستندات المطلوبة لإثبات صلة القرابة عند استلام الشهادة الأصلية." },
        { title: "تطعيمات طفلك", description: "خلي بطاقة التطعيم معاك واسأل مكتب الصحة عن مواعيد الجرعات المتاحة." },
        { title: "حافظ على جرعات طفلك", description: "تسجيل الجرعات في بطاقة التطعيم بيسهّل عليك متابعة الجرعات اللي فاتت والجاية." },
        { title: "بطاقة التطعيم ضاعت؟", description: "اسأل مكتب الصحة عن المستندات البديلة وخطوات استكمال سجل التطعيمات." },
        { title: "فحص الغدة لحديثي الولادة", description: "اسأل مكتبك عن ميعاد سحب العينة قبل ما تروح؛ المواعيد قد تختلف في التطبيق العملي." },
        { title: "تنظيم الأسرة", description: "استشارة طبية تساعدك تختار الوسيلة الأنسب لحالتك وتتابع استخدامها بأمان." },
        { title: "خصوصيتك مهمة", description: "خدمات تنظيم الأسرة بتُقدَّم بسرية واحترام، والاختيار يكون مع الطبيبة المختصة." },
        { title: "وسائل تنظيم الأسرة", description: "اسأل الطبيبة عن الوسائل المتاحة ومميزاتها ومواعيد المتابعة المناسبة ليك." },
        { title: "متابعة صحة الأم", description: "مراكز الرعاية بتقدم متابعة للأم بعد الولادة وتوعية صحية عن التغذية والرضاعة." },
        { title: "رعاية الطفل", description: "اسأل مركز الرعاية عن خدمات متابعة الطفل والتطعيمات المتوفرة في منطقتك." },
        { title: "رسوم الخدمات", description: "الرسوم بتختلف حسب نوع الخدمة؛ اتأكد من المكتب المختص قبل التوجه." },
        { title: "التأمين الصحي", description: "جهّز بطاقة الرقم القومي واسأل فرع التأمين عن الإجراء المناسب لخدمتك." },
        { title: "أقرب مكتب صحة", description: "اختار منطقتك من الدليل عشان تشوف عناوين المكاتب وموقعها على الخريطة." },
        { title: "خدمات مكاتب الصحة", description: "المواليد والوفيات والتطعيمات وتنظيم الأسرة؛ اختار الخدمة وشوف المطلوب خطوة بخطوة." },
        { title: "قبل زيارة المكتب", description: "راجع العنوان والمستندات، واسأل عن المواعيد لتوفّر وقتك ومجهودك." },
        { title: "مش متأكد من الورق؟", description: "افتح الخدمة المطلوبة، وهتلاقي قائمة مختصرة تساعدك تجهّز قبل الزيارة." },
        { title: "مراكز الرعاية الصحية", description: "اعرف أقرب مركز من دليل المنطقة، واستفسر منه عن الخدمة والرسوم المتاحة." },
        { title: "جرعة فائتة؟", description: "ما تبدأش جدول من نفسك؛ خُد بطاقة التطعيم للمكتب عشان يراجع الجرعات ويحدد الخطوة." },
        { title: "خدمة أوضح وأسهل", description: "المساعد بيرتب لك الخطوات والعناوين، والقرار النهائي حسب تعليمات المكتب المختص." }
    ];
    let spotlightQueue = [];
    let previousSpotlight = null;
    const showNextSpotlight = () => {
        if (!heroServiceText || !heroServiceDescription) return;
        if (!spotlightQueue.length) {
            spotlightQueue = [...spotlightServices];
            for (let index = spotlightQueue.length - 1; index > 0; index--) {
                const randomIndex = Math.floor(Math.random() * (index + 1));
                [spotlightQueue[index], spotlightQueue[randomIndex]] = [spotlightQueue[randomIndex], spotlightQueue[index]];
            }
            if (previousSpotlight && spotlightQueue[0] === previousSpotlight) spotlightQueue.push(spotlightQueue.shift());
        }
        const nextSpotlight = spotlightQueue.shift();
        heroServiceText.parentElement.classList.add("is-changing");
        setTimeout(() => {
            heroServiceText.textContent = nextSpotlight.title;
            heroServiceDescription.textContent = nextSpotlight.description;
            previousSpotlight = nextSpotlight;
            heroServiceText.parentElement.classList.remove("is-changing");
            const readingTime = Math.min(14000, Math.max(8500, 5000 + nextSpotlight.description.length * 65));
            setTimeout(showNextSpotlight, readingTime);
        }, 460);
    };
    setTimeout(showNextSpotlight, 9500);
    if (!history.state?.healthAssistantBase) history.pushState({ healthAssistantBase: true }, "", location.href);
    registerServiceWorker();
    initAnonymousAnalytics();
    setTimeout(finishSplash, 700);
});
