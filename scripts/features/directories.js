/* Cairo health offices and hospitals directories. */
function renderHospitalsIntro() {
    const areaButtons = cairoHealthOffices.map(({ area }, index) =>
        `<button class="option-btn area-choice" type="button" data-medical-area="${escapeHtml(area)}" data-hospital-area-choice="${escapeHtml(area)}" style="--reveal-delay:${index * 34}ms">${escapeHtml(area)}</button>`
    ).join("");
    const areaCount = cairoHealthOffices.length;
    const hospitalCount = Object.values(cairoHospitals).reduce((total, hospitals) => total + hospitals.length, 0);
    return `
        <span class="response-title">📍 مستشفيات وجهات علاجية حسب المنطقة</span>
        <p class="office-directory-intro">اكتب اسم مستشفى أو منطقة، أو افتح المنطقة لعرض الجهات المتاحة. البيانات المنشورة لا تعني بالضرورة تبعية المستشفى لمكتب صحة بعينه.</p>
        <label class="office-search-label" for="hospitalSearch">ابحث عن مستشفى أو منطقة</label>
        <input id="hospitalSearch" class="office-search-input" type="search" placeholder="مثال: مستشفى دار الشفاء أو الوايلي" autocomplete="off">
        <p id="hospitalSearchStatus" class="office-search-status">${areaCount} منطقة · ${hospitalCount} جهة علاجية في الدليل</p>
        <div class="hospital-area-grid">${areaButtons}</div>
    `;
}

function filterHospitalsBySearch(query) {
    const normalizedQuery = normalize(query);
    let visibleAreaCount = 0;
    let matchingHospitalCount = 0;

    document.querySelectorAll("[data-hospital-area-choice]").forEach(button => {
        const area = button.dataset.hospitalAreaChoice;
        const hospitals = cairoHospitals[area] || [];
        const areaMatches = normalize(area).includes(normalizedQuery);
        const matchingHospitals = hospitals.filter(hospital => normalize(`${hospital.name} ${hospital.address} ${hospital.category || ""}`).includes(normalizedQuery));
        const isMatch = !normalizedQuery || areaMatches || matchingHospitals.length > 0;
        button.classList.toggle("hidden", !isMatch);
        if (isMatch) {
            visibleAreaCount++;
            matchingHospitalCount += normalizedQuery && !areaMatches ? matchingHospitals.length : hospitals.length;
        }
    });

    const status = document.getElementById("hospitalSearchStatus");
    if (status) {
        status.textContent = normalizedQuery
            ? visibleAreaCount
                ? `${visibleAreaCount} منطقة · ${matchingHospitalCount} جهة مطابقة`
                : "مفيش نتيجة مطابقة؛ جرّب اسم مستشفى أو منطقة تانية."
            : `${visibleAreaCount} منطقة · ${Object.values(cairoHospitals).reduce((total, hospitals) => total + hospitals.length, 0)} جهة علاجية في الدليل`;
    }
}

function renderCairoHealthOffices() {
    cairoHealthOfficeById.clear();
    let officeId = 0;
    const areas = cairoHealthOffices.map(area => {
        const officeButtons = area.offices.map(([name, address]) => {
            const id = String(officeId++);
            cairoHealthOfficeById.set(id, { name, address, area: area.area });
            return `<button class="office-name-button" type="button" data-office-id="${id}">${name}</button>`;
        }).join("");

        return `
            <details class="office-area" data-office-area>
                <summary>${area.area}<span>${area.offices.length} مكاتب</span></summary>
                <div class="office-name-list">${officeButtons}</div>
            </details>
        `;
    }).join("");

    const officeCount = cairoHealthOffices.reduce((total, area) => total + area.offices.length, 0);
    return `
        <span class="response-title">🏢 جميع مكاتب الصحة بالقاهرة</span>
        <p class="office-directory-intro">اكتب اسم المكتب أو المنطقة، أو افتح المنطقة ثم اضغط على اسم المكتب لعرض عنوانه وموقعه.</p>
        <label class="office-search-label" for="officeSearch">ابحث عن مكتب أو منطقة</label>
        <input id="officeSearch" class="office-search-input" type="search" placeholder="مثال: العباسية أو مدينة نصر" autocomplete="off">
        <p id="officeSearchStatus" class="office-search-status">${officeCount} مكتبًا في ${cairoHealthOffices.length} منطقة</p>
        <div id="officeDirectory" class="office-directory">${areas}</div>
        <p class="office-source-note">العناوين مرجعية؛ يُفضّل التأكد من المكتب قبل التوجه إليه.</p>
    `;
}

function filterCairoHealthOffices(query) {
    const normalizedQuery = normalize(query);
    let visibleCount = 0;

    document.querySelectorAll("[data-office-area]").forEach(areaElement => {
        let areaHasMatch = false;
        areaElement.querySelectorAll("[data-office-id]").forEach(button => {
            const office = cairoHealthOfficeById.get(button.dataset.officeId);
            const searchText = normalize(`${office?.name || ""} ${office?.address || ""} ${office?.area || ""}`);
            const isMatch = !normalizedQuery || searchText.includes(normalizedQuery);
            button.classList.toggle("hidden", !isMatch);
            if (isMatch) {
                areaHasMatch = true;
                visibleCount++;
            }
        });
        areaElement.classList.toggle("hidden", !areaHasMatch);
        areaElement.open = Boolean(normalizedQuery && areaHasMatch);
    });

    const status = document.getElementById("officeSearchStatus");
    if (status) {
        status.textContent = normalizedQuery
            ? `${visibleCount} نتيجة مطابقة`
            : `${visibleCount} مكتبًا في ${cairoHealthOffices.length} منطقة`;
    }
}

function getOfficeMapUrl(office) {
    const query = `${office.name}، ${office.address}، ${office.area}، القاهرة`;
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

function openOfficeModal(office) {
    if (!office || !officeModal) return;
    const isHospital = office.kind === "hospital";
    selectedOffice = isHospital ? null : office;
    officeModalHeading.textContent = isHospital ? "دليل الجهات العلاجية" : "دليل مكاتب الصحة";
    officeModalIcon.textContent = isHospital ? "🏥" : "🏢";
    officeModalKicker.textContent = isHospital ? office.category || "جهة علاجية" : "مكتب الصحة";
    officeModalName.textContent = office.name;
    officeModalArea.textContent = office.area;
    officeModalAddress.textContent = office.address;
    officeModalPhoneWrap.classList.toggle("hidden", !isHospital || !office.phone);
    if (isHospital && office.phone) {
        officeModalPhone.textContent = office.phone;
        officeModalPhone.href = `tel:${office.phone.split(/[–-]/)[0].replace(/[^0-9+]/g, "")}`;
    }
    officeModalMap.href = getOfficeMapUrl(office);
    officeFavoriteBtn.classList.toggle("hidden", isHospital);
    officeModalNote.textContent = isHospital ? "بيانات مرجعية من دليل وزارة الصحة؛ يُرجى التأكد من الجهة قبل التوجه." : "يُفضّل التأكد من المكتب قبل التوجه إليه.";
    const officeSource = document.getElementById("officeModalSource");
    officeSource.textContent = isHospital
        ? `مصدر القائمة: ${office.source || "دليل الجهات العلاجية"} · آخر تحديث لملف القائمة بالموقع: ١٢ أكتوبر ٢٠٢٦.`
        : "مصدر القائمة: صفحة الفروع المرسلة للمشروع · آخر تحديث لملف القائمة بالموقع: ٢٥ سبتمبر ٢٠٢٦.";
    document.getElementById("officeVisitPrepContact").textContent = isHospital && office.phone
        ? "اتصل بالرقم الظاهر للتأكد من الخدمة قبل التحرك؛ لا توجد مواعيد عمل منشورة في القائمة."
        : "لا يظهر رقم تواصل في القائمة؛ يُرجى التأكد من الجهة عبر مصدر رسمي قبل التحرك.";
    document.getElementById("officeFeedbackStatus").textContent = "تقييم مجهول لتحسين الدليل، بدون اسم أو تعليق.";
    officeModal.querySelectorAll("[data-content-feedback]").forEach(button => { button.disabled = false; });
    if (!isHospital) updateOfficeFavoriteButton();
    if (officeModal.classList.contains("hidden")) history.pushState({ appModal: "office" }, "", location.href);
    officeModal.classList.remove("hidden");
    document.body.classList.add("office-modal-open");
    officeModal.querySelector(".office-modal-close")?.focus();
}

function closeOfficeModal(fromHistory = false) {
    const wasOpen = officeModal && !officeModal.classList.contains("hidden");
    officeModal?.classList.add("hidden");
    document.body.classList.remove("office-modal-open");
    if (wasOpen && !fromHistory) { ignoreNextPopState = true; history.back(); }
}

