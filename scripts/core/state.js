/* Shared data, DOM references, storage keys, and small utilities. */
const services = window.services || [];
const announcements = window.announcements || [];
const fixedAnnouncements = window.fixedAnnouncements || [];
const galleryItems = window.galleryItems || [];
const cairoHealthOffices = window.cairoHealthOffices || [];
const cairoHospitals = window.cairoHospitals || {};
const vaccinationSchedule = window.vaccinationSchedule || [];

const serviceByName = new Map(services.map(service => [service.name, service]));
const cairoHealthOfficeById = new Map();
const cairoHospitalById = new Map();
const globalSearchTargets = new Map();
const splash = document.getElementById("splash");
const readerApp = document.getElementById("readerApp");
const menuPanel = document.getElementById("menuPanel");
const assistantPanel = document.getElementById("assistantPanel");
const servicesGrid = document.getElementById("servicesGrid");
const globalServiceSearch = document.getElementById("globalServiceSearch");
const installAppButton = document.getElementById("installAppButton");
const globalSearchResults = document.getElementById("globalSearchResults");
const globalSearchClear = document.getElementById("globalSearchClear");
const chatArea = document.getElementById("chatArea");
const inputGroup = document.getElementById("inputGroup");
const userInput = document.getElementById("userInput");
const assistantInputGroup = document.getElementById("assistantInputGroup");
const assistantUserInput = document.getElementById("assistantUserInput");
const assistantSendBtn = document.getElementById("assistantSendBtn");
const assistantFab = document.getElementById("assistantFab");
const ticker = document.getElementById("ticker");
const galleryStrip = document.getElementById("galleryStrip");
const galleryTrack = document.getElementById("galleryTrack");
const onlineNowCount = document.getElementById("onlineNowCount");
const todayUsersCount = document.getElementById("todayUsersCount");
const totalUsersCount = document.getElementById("totalUsersCount");
const homeButton = document.getElementById("homeButton");
const seniorModeToggle = document.getElementById("seniorModeToggle");
const imageModal = document.getElementById("imageModal");
const modalImage = document.getElementById("modalImage");
const imageStage = document.getElementById("imageStage");
const installPrompt = document.getElementById("installPrompt");
const installCard = installPrompt?.querySelector(".install-card");
const installPromptIcon = document.getElementById("installPromptIcon");
const installPromptTitle = document.getElementById("installPromptTitle");
const installPromptDescription = document.getElementById("installPromptDescription");
const installNowBtn = document.getElementById("installNowBtn");
const installLaterBtn = document.getElementById("installLaterBtn");
const introAudioFab = document.getElementById("introAudioFab");
const introAudioFabIcon = introAudioFab?.querySelector(".intro-audio-fab-icon");
const introAudioFabLabel = introAudioFab?.querySelector(".intro-audio-fab-label");
const pageFooter = document.querySelector(".footer");
if (pageFooter && "IntersectionObserver" in window) {
    const footerVisibilityObserver = new IntersectionObserver(([entry]) => {
        document.body.classList.toggle("page-footer-visible", entry.isIntersecting);
    }, { threshold: 0, rootMargin: "0px 0px -24px 0px" });
    footerVisibilityObserver.observe(pageFooter);
}
const officeModal = document.getElementById("officeModal");
const officeModalName = document.getElementById("officeModalName");
const officeModalArea = document.getElementById("officeModalArea");
const officeModalAddress = document.getElementById("officeModalAddress");
const officeModalMap = document.getElementById("officeModalMap");
const officeModalHeading = document.getElementById("officeModalHeading");
const officeModalIcon = document.getElementById("officeModalIcon");
const officeModalKicker = document.getElementById("officeModalKicker");
const officeModalPhoneWrap = document.getElementById("officeModalPhoneWrap");
const officeModalPhone = document.getElementById("officeModalPhone");
const officeModalNote = document.querySelector(".office-modal-note");
const officeFavoriteBtn = document.getElementById("officeFavoriteBtn");
const vaccineModal = document.getElementById("vaccineModal");
const vaccineModalIcon = document.getElementById("vaccineModalIcon");
const vaccineModalLabel = document.getElementById("vaccineModalLabel");
const vaccineModalAge = document.getElementById("vaccineModalAge");
const vaccineModalList = document.getElementById("vaccineModalList");
const assistantToolModal = document.getElementById("assistantToolModal");
const assistantToolContent = document.getElementById("assistantToolContent");
const personalAssistantStatus = document.getElementById("personalAssistantStatus");
const voiceInputButtons = [...document.querySelectorAll("[data-voice-input]")];
const anonymousAnalyticsConfig = window.healthAssistantAnalyticsConfig || {};
const anonymousAnalyticsUrl = anonymousAnalyticsConfig.baseUrl ? new URL("/api/analytics/event", anonymousAnalyticsConfig.baseUrl).href : "";
const anonymousAnalyticsSummaryUrl = anonymousAnalyticsConfig.baseUrl ? new URL("/api/analytics/public-summary", anonymousAnalyticsConfig.baseUrl).href : "";

let imageScale = 1;
let imageRotation = 0;
let imageOffset = { x: 0, y: 0 };
let imageDrag = null;
let imageSwipe = null;
let currentGalleryIndex = 0;
let modalPointers = new Map();
let pinchStart = null;
let galleryDrag = null;
let galleryAutoFrame = null;
let galleryPausedUntil = 0;
let tickerAutoFrame = null;
let deferredInstallPrompt = null;
let analyticsActiveMs = 0;
let analyticsActiveStartedAt = document.visibilityState === "visible" ? performance.now() : 0;
let analyticsDurationSent = false;
let analyticsSessionId = "";
let analyticsPresenceActive = false;
let currentAudio = null;
let currentAudioTarget = null;
let currentSpeechTarget = null;
let assistantHistoryActive = false;
let imageHistoryActive = false;
let ignoreNextPopState = false;
let introAudioPlaying = false;
let selectedOffice = null;
let backTransitionTimer = 0;

const INTRO_AUDIO_SRC = "assets/audio/00 المقدمة.mp3";
const INSTALL_CONFIRMED_KEY = "healthAssistantAppInstalled";
const arabicNumberFormatter = new Intl.NumberFormat("ar-EG");
const STORAGE_KEYS = {
    favoriteOffice: "healthAssistantFavoriteOffice",
    vaccineBirthDate: "healthAssistantVaccineBirthDate",
    vaccineHistory: "healthAssistantVaccineHistory",
    feedback: "healthAssistantFeedback",
    missingRequests: "healthAssistantMissingRequests",
    seniorMode: "healthAssistantSeniorMode",
    customAnnouncements: "healthAssistantCustomAnnouncements",
    journeys: "healthAssistantJourneys",
    legacyJourney: "healthAssistantActiveJourney",
    documentChecklist: "healthAssistantDocumentChecklist"
};
const documentChecklists = {
    "تسجيل المواليد": ["أصل إخطار المولود", "بطاقة الرقم القومي للأب والأم", "قسيمة الزواج أو قسيمة كمبيوتر حديثة", "صورتان من كل بطاقة ومستند"],
    "تسجيل الوفيات": ["إخطار الوفاة من المستشفى أو الجهة الطبية", "بطاقة المتوفى أو شهادة ميلاد مميكنة", "بطاقة الرقم القومي للمُبلّغ", "ما يثبت صلة القرابة عند استلام الشهادة"],
    "التطعيمات": ["شهادة التطعيم أو شهادة الميلاد إن وُجدت", "معرفة عمر الطفل أو تاريخ ميلاده", "إحضار أي تقارير طبية مهمة عند الحاجة"],
    "تنمية الأسرة": ["بطاقة الرقم القومي", "استشارة الطبيبة لاختيار الوسيلة المناسبة", "أي تقارير أو وصفات طبية مرتبطة بالحالة إن وُجدت"]
};


function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
}

