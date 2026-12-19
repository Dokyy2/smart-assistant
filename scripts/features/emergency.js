/* Hospitals intro/list and duty-office emergency guide. */
function renderWailyHospitals() {
    const area = window.selectedHospitalArea || "الوايلي";
    const hospitals = cairoHospitals[area] || [];
    return `<span class="response-title">📍 ${area}</span>
        ${hospitals.length ? `<div class="hospital-scope-note">بيانات منشورة من أدلة وزارة الصحة، والمستشفى ليس بالضرورة تابعًا إداريًا لمكتب صحة المنطقة.</div>${renderHospitalList(hospitals, area)}<div class="hospital-source-links"><a href="https://www.mohp.gov.eg/DynamicPages.aspx?page_id=63" target="_blank" rel="noopener noreferrer">دليل المستشفيات العامة</a><a href="https://www.mohp.gov.eg/DynamicPages.aspx?page_id=61" target="_blank" rel="noopener noreferrer">دليل المستشفيات التخصصية</a><a href="https://www.mohp.gov.eg/DynamicPages.aspx?page_id=59" target="_blank" rel="noopener noreferrer">دليل المستشفيات التعليمية</a><a href="https://www.mohp.gov.eg/DynamicPages.aspx?page_id=66" target="_blank" rel="noopener noreferrer">دليل مستشفيات الحميات</a></div>` : `<div class="hospital-update-note"><strong>تحديث بيانات المنطقة</strong><span>لم تتوفر لدينا حاليًا بيانات مستشفيات موثقة لهذه المنطقة. سنضيفها بعد مراجعة مصدر رسمي.</span></div>`}`;
}

function renderHospitalList(items, area) {
    cairoHospitalById.clear();
    return `
        <div class="hospital-list">
            ${items.map((hospital, index) => {
                const id = String(index);
                cairoHospitalById.set(id, { ...hospital, area, kind: "hospital" });
                const { name, address, category, source } = hospital;
                return `
                <article class="hospital-item" style="--reveal-delay:${index * 90}ms">
                    <div class="hospital-item-heading"><span aria-hidden="true">🏥</span><div><strong>${name}</strong><small>${category} · ${source}</small></div></div>
                    <div class="hospital-detail-field"><small>العنوان</small><span>${address}</span></div>
                    <button class="office-map-button hospital-detail-button" type="button" data-hospital-id="${id}">عرض التفاصيل <span aria-hidden="true">↗</span></button>
                </article>
            `;
            }).join("")}
        </div>
    `;
}

function renderEmergencyGuide() {
    const cards = [
        {
            title: "مكتب صحة النزهة - ميدان المحكمة",
            area: "منطقة النزهة",
            time: "المواعيد من 6 مساءا حتى 6 صباحا",
            map: "https://maps.app.goo.gl/dBLANWrF7vWqJsvB7"
        },
        {
            title: "مكتب صحة الخبيري - المعادي",
            area: "منطقة المعادي",
            time: "المواعيد من 6 مساءا حتى 6 صباحا",
            map: "https://maps.app.goo.gl/THU14A1hNoa1q3nJ8"
        },
        {
            title: "مكتب صحة التجمع الخامس - القاهرة الجديدة",
            area: "القاهرة الجديدة",
            time: "المواعيد من 6 مساءا حتى 6 صباحا",
            map: "https://maps.app.goo.gl/JmGRnm5rnVYYD7787"
        }
    ];

    return `
        <span class="response-title">🚨 دليلك في الإجازات والطوارئ</span>
        في أوقات الإجازات والعطلات الرسمية، ممكن تحتاج خدمة صحية مهمة ومش عارف تروح فين.<br><br>
        علشان كده وفرنالك دليل بسيط وواضح يساعدك توصل لأقرب مكان يقدم لك الخدمة بدون تعب أو تأخير.<br><br>
        كل مكتب يخدم منطقته في ساعات العمل الرسمية طوال أيام الأسبوع، وبعد مواعيد العمل الرسمية يعمل كمكتب طوارئ حسب المواعيد الموضحة.<br><br>
        اختار المكان المناسب من الكروت اللي تحت واضغط على زر الاتجاهات.

        <div class="emergency-card-grid">
            ${cards.map((card, index) => `
                <article class="emergency-card" style="--delay:${index * 90}ms">
                    <span class="emergency-card-badge">طوارئ</span>
                    <strong>${card.title}</strong>
                    <small>${card.area}</small>
                    <p>يخدم منطقته في ساعات العمل الرسمية جميع أيام الأسبوع.</p>
                    <p>بعد مواعيد العمل الرسمية يعمل كمكتب طوارئ.</p>
                    <b>${card.time}</b>
                    <a class="map-action" href="${card.map}" target="_blank" rel="noopener noreferrer">افتح الاتجاهات</a>
                </article>
            `).join("")}
        </div>
    `;
}

