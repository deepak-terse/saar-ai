// ── Configure these ──────────────────────────────────────────────────────────
// Google Form links. Tip: use the form's "Get pre-filled link" and put {version}
// where the extension version should go, e.g. ...viewform?entry.123456={version}
export const FEEDBACK_FORM_URL = "https://docs.google.com/forms/d/e/1FAIpQLSdoLwoVLIikPAEdaIxSqbtS6x5sOtelbrj0_K4lc2X5KCr2vg/viewform?usp=pp_url&entry.2146330525={version}";
// Shown by Chrome after the extension is uninstalled. Leave empty to disable.
export const UNINSTALL_FORM_URL = "https://docs.google.com/forms/d/e/1FAIpQLScDJK0ShokHnffmZlTv4xDz3Uo5i41aES2rRF6xiU6FgjjV8w/viewform?usp=pp_url&entry.1716701061={version}";

// Ask for a rating/feedback after this many successful summaries; "Not now" snoozes once.
export const FEEDBACK_PROMPT_AFTER = 5;
export const FEEDBACK_PROMPT_SNOOZE = 15;
// ─────────────────────────────────────────────────────────────────────────────

const FALLBACK_FEEDBACK_URL = "https://github.com/deepak-terse/saar-ai/issues";

const hasChrome = () => typeof chrome !== "undefined" && Boolean(chrome.runtime?.id);
const version = () => (hasChrome() ? chrome.runtime.getManifest().version : "");

// Only the extension version is ever put in the link — never page URLs or content.
const fill = (url) => url.replaceAll("{version}", encodeURIComponent(version()));

export const feedbackUrl = () => fill(FEEDBACK_FORM_URL || FALLBACK_FEEDBACK_URL);
export const uninstallUrl = () => (UNINSTALL_FORM_URL ? fill(UNINSTALL_FORM_URL) : "");
export const reviewUrl = () =>
	hasChrome() ? `https://chromewebstore.google.com/detail/${chrome.runtime.id}/reviews` : "";

export const openUrl = (url) => {
	if (!url) return;
	if (typeof chrome !== "undefined" && chrome.tabs?.create) chrome.tabs.create({ url });
	else window.open(url, "_blank", "noopener");
};
