// Public browser configuration only. Never put an API key in this file.
// Keep this disabled until the assistant API proxy is deployed with rate
// limiting and ALLOWED_ORIGIN set to the production site origin. While it is
// disabled, the assistant answers from the verified local service data.
window.healthAssistantApiConfig = {
    enabled: false,
    endpoint: "/api/assistant",
    requestTimeoutMs: 30000
};
