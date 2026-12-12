import { LOW_VARIANCE_OPTIONS } from "../constants/modes";

const INPUT_LANG = ["en"];
const OUTPUT_LANG = ["en"];
const INPUT_OUTPUT_OPTIONS = {
	expectedInputs: [{ type: "text", languages: INPUT_LANG }],
	expectedOutputs: [{ type: "text", languages: OUTPUT_LANG }],
}

const modelMonitor = (showBanner) => (monitor) => {
	monitor.addEventListener("downloadprogress", (event) => {
		showBanner(`Downloading the on-device model — one-time setup (${Math.round(event.loaded * 100)}%).`);
	});
};

export const supportsOnDeviceAI = () => "Summarizer" in self && "LanguageModel" in self;

export const getSummarizerAvailability = async (options = {}) => Summarizer.availability({
	expectedInputLanguages: INPUT_LANG,
	outputLanguage: OUTPUT_LANG,
	...options,
});

export const createSummarizer = async (mode, showBanner, options = {}) => Summarizer.create({
	type: mode.type,
	format: "plain-text",
	length: mode.length,
	sharedContext:
		"Summarizing an article extracted from a web page for someone skimming while reading.",
	expectedInputLanguages: INPUT_LANG,
	outputLanguage: OUTPUT_LANG,
	monitor: modelMonitor(showBanner),
	...options,
});

export const getLanguageModelAvailability = async (options = {}) => LanguageModel.availability({
	...INPUT_OUTPUT_OPTIONS,
	...LOW_VARIANCE_OPTIONS,
	...options,
});

export const createLanguageModel = async (options = {}) => LanguageModel.create({
	...INPUT_OUTPUT_OPTIONS,
	...LOW_VARIANCE_OPTIONS,
	...options,
});

const safeAvailability = (fn) => fn().catch(() => "unavailable");

/**
 * Combined readiness of both on-device models.
 * The LanguageModel is required (classify / ask / quiz); the Summarizer is optional —
 * if it's unavailable only the summarizer-backed modes are affected.
 * overall: "unsupported" | "unavailable" | "downloadable" | "downloading" | "available"
 */
export const getModelAvailability = async ({ ignoreSummarizer = false } = {}) => {
	if (!supportsOnDeviceAI()) {
		return { overall: "unsupported", languageModel: "unavailable", summarizer: "unavailable" };
	}

	const [languageModel, summarizer] = await Promise.all([
		safeAvailability(getLanguageModelAvailability),
		safeAvailability(getSummarizerAvailability),
	]);

	if (languageModel === "unavailable") return { overall: "unavailable", languageModel, summarizer };

	const states = (ignoreSummarizer ? [languageModel] : [languageModel, summarizer]).filter((s) => s !== "unavailable");
	const overall = states.includes("downloadable")
		? "downloadable"
		: states.includes("downloading")
			? "downloading"
			: "available";

	return { overall, languageModel, summarizer };
};

/**
 * Download (or attach to an in-flight download of) every model that isn't ready yet.
 * Must be invoked directly from a user gesture: create() calls are issued synchronously,
 * before any await, so Chrome sees the transient user activation.
 */
export const downloadModels = async ({ languageModel = true, summarizer = true, onProgress } = {}) => {
	const progress = {};
	const report = () => {
		const values = Object.values(progress);
		onProgress?.(values.reduce((sum, v) => sum + v, 0) / values.length);
	};
	const monitorFor = (key) => (monitor) => {
		monitor.addEventListener("downloadprogress", (event) => {
			progress[key] = Math.min(1, event.loaded ?? 0);
			report();
		});
	};
	const track = (key, promise) => {
		progress[key] = 0;
		return promise.then((instance) => {
			progress[key] = 1;
			report();
			return instance;
		});
	};

	const tasks = [];
	if (languageModel) tasks.push(track("languageModel", createLanguageModel({ monitor: monitorFor("languageModel") })));
	if (summarizer) {
		tasks.push(track("summarizer", Summarizer.create({
			expectedInputLanguages: INPUT_LANG,
			outputLanguage: OUTPUT_LANG,
			monitor: monitorFor("summarizer"),
		})));
	}

	const results = await Promise.allSettled(tasks);
	results.forEach((r) => r.status === "fulfilled" && r.value?.destroy?.());

	// The LanguageModel is required; a Summarizer failure only degrades summarizer modes.
	const required = languageModel ? results[0] : null;
	if (required?.status === "rejected") throw required.reason;
	const optional = results.find((r) => r !== required && r.status === "rejected");
	if (optional) console.warn("Saar AI: Summarizer setup failed:", optional.reason);
};