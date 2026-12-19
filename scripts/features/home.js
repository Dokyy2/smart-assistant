/* Home services, global search, ticker, and gallery strip. */
function renderMainMenu() {
    servicesGrid.innerHTML = "";

    services
        .filter(service => service.main)
        .forEach((service, index) => {
            const button = document.createElement("button");
            button.type = "button";
            button.className = `service-btn ${service.special ? `service-${service.special}` : ""}`.trim();
            button.dataset.service = service.name;
            button.style.setProperty("--delay", `${index * 70}ms`);
            button.innerHTML = `
                ${service.special === "emergency" ? '<span class="badge">طوارئ</span>' : ""}
                ${service.special === "insurance" ? '<span class="badge soft">مهم</span>' : ""}
                <span class="service-icon" aria-hidden="true">${service.icon}</span>
                <span>
                    <span class="service-title">${service.name}</span>
                    <span class="service-desc">${service.desc}</span>
                </span>
            `;
            servicesGrid.appendChild(button);
        });
}

function showGlobalSearchResults(query = "") {
    const normalizedQuery = normalize(query);
    if (!normalizedQuery) {
        hideGlobalSearchResults();
        return;
    }

    const matchesQuery = value => normalize(value).includes(normalizedQuery);
    const serviceMatches = services.filter(service => matchesQuery(`${service.name} ${service.desc} ${(service.keywords || []).join(" ")} ${String(service.msg || "").replace(/<[^>]*>/g, " ")}`));
    const officeRecords = cairoHealthOffices.flatMap(area => area.offices.map(([name, address]) => ({ name, address, area: area.area, kind: "office" })));
    const officeMatches = officeRecords.filter(office => matchesQuery(`${office.name} ${office.address} ${office.area}`));
    const hospitalRecords = Object.entries(cairoHospitals).flatMap(([area, hospitals]) => hospitals.map(hospital => ({ ...hospital, area, kind: "hospital" })));
    const hospitalMatches = hospitalRecords.filter(hospital => matchesQuery(`${hospital.name} ${hospital.address} ${hospital.area} ${hospital.category || ""}`));
    const matchingOfficeKeys = new Set(officeMatches.map(office => `${office.area}|${office.name}`));
    const relatedOfficeKeys = new Set();
    const relatedOffices = hospitalMatches.flatMap(hospital => officeRecords.filter(office => {
        const key = `${office.area}|${office.name}`;
        if (office.area !== hospital.area || matchingOfficeKeys.has(key) || relatedOfficeKeys.has(key)) return false;
        relatedOfficeKeys.add(key);
        return true;
    }).map(office => ({ ...office, relatedToHospital: hospital.name })));
    const preferOffices = /مكتب|صحة|دمرداش/.test(normalizedQuery);
    const searchResults = [
        ...(preferOffices ? officeMatches : hospitalMatches),
        ...serviceMatches,
        ...(preferOffices ? hospitalMatches : officeMatches),
        ...relatedOffices
    ].slice(0, 14);

    globalSearchTargets.clear();
    const resultMarkup = searchResults.map((result, index) => {
        const id = `result-${index}`;
        globalSearchTargets.set(id, result);
        const icon = result.kind === "hospital" ? "🏥" : result.kind === "office" ? "🏢" : result.icon;
        const detail = result.kind === "hospital"
            ? `${result.category || "مستشفى"} · منطقة ${result.area}`
            : result.kind === "office"
                ? `${result.relatedToHospital ? `مكتب صحة بالمنطقة، وليس بالضرورة تابعًا إداريًا لـ${result.relatedToHospital} · ` : "مكتب صحة · "}${result.area}`
                : result.desc;
        return `<button class="global-search-result" type="button" data-global-search-target="${id}"><span aria-hidden="true">${icon}</span><span><strong>${escapeHtml(result.name)}</strong><small>${escapeHtml(detail)}</small></span><span class="global-search-result-arrow" aria-hidden="true">‹</span></button>`;
    }).join("");
    globalSearchResults.innerHTML = searchResults.length
        ? `<p class="global-search-heading">${searchResults.length} نتيجة من الموقع</p>${resultMarkup}`
        : `<p class="global-search-empty">مفيش نتيجة مطابقة. جرّب اسم خدمة أو مكتب أو مستشفى.</p>`;
    globalSearchResults.classList.remove("hidden");
    globalSearchClear.classList.toggle("hidden", !globalServiceSearch.value);
    requestAnimationFrame(() => globalSearchResults.classList.add("is-open"));
}

function hideGlobalSearchResults() {
    globalSearchResults.classList.remove("is-open");
    window.setTimeout(() => {
        if (!globalSearchResults.classList.contains("is-open")) globalSearchResults.classList.add("hidden");
    }, 260);
}

function shuffleItems(items) {
    return [...items].sort(() => Math.random() - 0.5);
}

function renderTicker() {
    const customAnnouncements = readStoredJson(STORAGE_KEYS.customAnnouncements, []).map(item => item.text).filter(Boolean);
    const shuffled = shuffleItems(announcements);
    const selected = [...customAnnouncements, ...fixedAnnouncements, ...shuffled.slice(0, Math.min(7, shuffled.length))];
    const items = selected.map((text, index) => `<span class="ticker-item ${index < fixedAnnouncements.length ? "is-fixed" : ""}">${escapeHtml(text)}</span>`).join("");
    const duplicateItems = selected.map(text => `<span class="ticker-item" aria-hidden="true">${escapeHtml(text)}</span>`).join("");
    ticker.innerHTML = `<div class="ticker-track">${items}${duplicateItems}${duplicateItems}${duplicateItems}${duplicateItems}${duplicateItems}</div>`;
    startTickerAutoScroll();
}

function startTickerAutoScroll() {
    cancelAnimationFrame(tickerAutoFrame);
    const track = ticker.firstElementChild;
    const resetPoint = track ? track.scrollWidth / 2 : 0;
    ticker.scrollLeft = resetPoint;

    const move = () => {
        if (track) {
            ticker.scrollLeft -= 0.75;
            if (ticker.scrollLeft <= 0) ticker.scrollLeft = resetPoint;
        }
        tickerAutoFrame = requestAnimationFrame(move);
    };

    tickerAutoFrame = requestAnimationFrame(move);
}

function renderGallery() {
    if (!galleryItems.length) return;

    const makeCards = (duplicate = false) => galleryItems.map((item, index) => `
        <button class="gallery-card" type="button" data-gallery-index="${index}" data-gallery-src="${item.src}" data-gallery-title="${escapeHtml(item.title)}" data-gallery-alt="${escapeHtml(item.alt)}"${duplicate ? ' tabindex="-1" aria-hidden="true"' : ""}>
            <img src="${item.src}" alt="${duplicate ? "" : escapeHtml(item.alt)}" loading="lazy" decoding="async" width="760" height="1024">
            <span>${escapeHtml(item.title)}</span>
        </button>
    `).join("");
    galleryTrack.innerHTML = makeCards() + makeCards(true).repeat(5);
    startGalleryAutoScroll();
}

function startGalleryAutoScroll() {
    cancelAnimationFrame(galleryAutoFrame);
    const move = () => {
        if (!galleryStrip.classList.contains("is-dragging") && Date.now() >= galleryPausedUntil) {
            galleryStrip.scrollLeft += 0.55;
            const limit = galleryTrack.scrollWidth / 2;
            if (galleryStrip.scrollLeft >= limit) galleryStrip.scrollLeft = 0;
        }
        galleryAutoFrame = requestAnimationFrame(move);
    };
    galleryAutoFrame = requestAnimationFrame(move);
}

function pauseGalleryAutoScroll(delay = 3000) {
    galleryPausedUntil = Date.now() + delay;
}

