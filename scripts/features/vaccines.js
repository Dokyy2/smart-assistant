/* Vaccination guide and age-group modal. */
function renderVaccinationGuide() {
    const cards = vaccinationSchedule.map((group, index) => `
        <button class="vaccine-age-card vaccine-${group.accent}" type="button" data-vaccine-age="${index}" style="--vaccine-delay:${index * 70}ms">
            <span class="vaccine-age-icon" aria-hidden="true">${group.icon}</span>
            <span class="vaccine-age-content">
                <span class="vaccine-age-label">${group.label}</span>
                <strong>${group.age}</strong>
                <small>${group.vaccines.length} تطعيمات - اضغط للتفاصيل</small>
            </span>
            <span class="vaccine-age-arrow" aria-hidden="true">‹</span>
        </button>
    `).join("");

    return `
        <span class="response-title">💉 جدول تطعيمات الطفل</span>
        <p class="vaccines-guide-intro">اختار عمر طفلك لتعرف التطعيمات المستحقة في هذا العمر، وكل تطعيم يحمي من إيه، وطريقة إعطائه.</p>
        <div class="vaccines-office-note" role="note">
            <strong>⏰ مواعيد كل مكتب مختلفة</strong>
            <span>${vaccinationScheduleMeta.officeTimingNote}</span>
        </div>
        <div class="vaccines-timeline" aria-hidden="true"><span></span></div>
        <div class="vaccines-age-grid">${cards}</div>
        <p class="vaccines-guide-note">اضغط على الكارت ثم افتح اسم التطعيم الذي تريد معرفة تفاصيله. ${vaccinationScheduleMeta.vitaminANote}</p>
        <p class="vaccines-source-note">المصدر الموثق: <a href="${vaccinationScheduleMeta.sourceUrl}" target="_blank" rel="noopener noreferrer">${vaccinationScheduleMeta.sourceName}</a> — آخر مراجعة ${vaccinationScheduleMeta.reviewedAt}. المعلومات للمعرفة والإرشاد، وكارت الطفل وتعليمات مكتب الصحة هما المرجع عند التنفيذ.</p>
    `;
}

function showVaccinationGuide() {
    enterAssistantMode();
    chatArea.innerHTML = "";
    assistantInputGroup.classList.add("hidden");
    addMessage(renderVaccinationGuide(), "bot", "service-response response-vaccines", { hideSpeak: true });
}

function openVaccineModal(group) {
    if (!group || !vaccineModal) return;

    vaccineModalIcon.textContent = group.icon;
    vaccineModalLabel.textContent = group.label;
    vaccineModalAge.textContent = group.age;
    vaccineModalList.innerHTML = group.vaccines.map((vaccine, index) => `
        <details class="vaccine-detail" ${index === 0 ? "open" : ""}>
            <summary>
                <span class="vaccine-detail-mark">${index + 1}</span>
                <span><strong>${vaccine.short}</strong><small>${vaccine.name}</small></span>
                <span class="vaccine-detail-toggle" aria-hidden="true">⌄</span>
            </summary>
            <div class="vaccine-detail-body">
                <div><span>يحمي من</span><p>${vaccine.protects}</p></div>
                <div><span>الكمية</span><p>${vaccine.dose}</p></div>
                <div><span>طريقة الإعطاء</span><p>${vaccine.method}</p></div>
            </div>
        </details>
    `).join("");
    if (vaccineModal.classList.contains("hidden")) history.pushState({ appModal: "vaccine" }, "", location.href);
    vaccineModal.classList.remove("hidden");
    document.body.classList.add("vaccine-modal-open");
    vaccineModal.querySelector(".vaccine-modal-back")?.focus();
}

function closeVaccineModal(fromHistory = false) {
    const wasOpen = vaccineModal && !vaccineModal.classList.contains("hidden");
    vaccineModal?.classList.add("hidden");
    document.body.classList.remove("vaccine-modal-open");
    if (wasOpen && !fromHistory) { ignoreNextPopState = true; history.back(); }
}

