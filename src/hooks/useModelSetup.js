import { useCallback, useEffect, useRef, useState } from "react";
import { downloadModels, getModelAvailability } from "../services/ai";

const POLL_MS = 3000;
const STALL_MS = 20000;

/**
 * Owns the on-device model lifecycle for first use.
 * status: "checking" | "unsupported" | "unavailable" | "downloadable" | "downloading" | "ready" | "error"
 */
export const useModelSetup = () => {
	const [status, setStatus] = useState("checking");
	const [progress, setProgress] = useState(null); // 0..1, null = unknown
	const [error, setError] = useState("");
	const [needsGesture, setNeedsGesture] = useState(false); // download running in Chrome but we can't observe it yet
	const [stalled, setStalled] = useState(false);
	const [eta, setEta] = useState(null); // seconds

	const availabilityRef = useRef(null);
	const busyRef = useRef(false);
	const summarizerFailedRef = useRef(false);
	const rateRef = useRef(null); // { t0, p0, lastChange }

	const check = useCallback(async () => {
		const result = await getModelAvailability({ ignoreSummarizer: summarizerFailedRef.current });
		availabilityRef.current = result;
		if (busyRef.current) return result;

		if (result.overall === "available") {
			setStatus("ready");
			setProgress(1);
			setNeedsGesture(false);
		} else {
			setStatus(result.overall);
		}
		return result;
	}, []);

	const onProgress = useCallback((value) => {
		const now = Date.now();
		const rate = rateRef.current;
		if (!rate) {
			rateRef.current = { t0: now, p0: value, lastChange: now, last: value };
		} else if (value > rate.last) {
			rate.lastChange = now;
			rate.last = value;
			const elapsed = (now - rate.t0) / 1000;
			const done = value - rate.p0;
			if (elapsed > 5 && done > 0.01 && value < 1) setEta(Math.round((elapsed / done) * (1 - value)));
		}
		setStalled(false);
		setProgress(value);
	}, []);

	// Call from a click handler (or speculatively when a download is already in flight).
	const startDownload = useCallback(async () => {
		if (busyRef.current) return;
		const availability = availabilityRef.current;
		if (!availability) return;

		busyRef.current = true;
		rateRef.current = null;
		setEta(null);
		setError("");
		setStalled(false);
		setStatus("downloading");
		setProgress((p) => p ?? 0);

		let failure = null;
		try {
			// No awaits before this call — it must run inside the user activation window.
			await downloadModels({
				languageModel: availability.languageModel !== "available",
				summarizer:
					!summarizerFailedRef.current &&
					availability.summarizer !== "available" &&
					availability.summarizer !== "unavailable",
				onProgress,
			});
			setNeedsGesture(false);
		} catch (err) {
			failure = err;
			// NotAllowedError: Chrome wants a click before it will start/attach to the download.
			setNeedsGesture(err?.name === "NotAllowedError");
		} finally {
			busyRef.current = false;
		}

		if (!failure) {
			const after = await getModelAvailability();
			if (after.languageModel === "available" && after.summarizer !== "available") {
				// Summarizer didn't come up — don't block the whole app on it.
				summarizerFailedRef.current = true;
			}
		}

		const result = await check();
		if (failure && failure.name !== "NotAllowedError" && result.overall !== "available") {
			setError(failure.message || String(failure));
			setStatus("error");
		}
	}, [check, onProgress]);

	// Initial check; if Chrome is already downloading (e.g. the panel was closed mid-download), reattach.
	useEffect(() => {
		let cancelled = false;
		check().then((result) => {
			if (!cancelled && result.overall === "downloading") startDownload();
		});
		return () => { cancelled = true; };
	}, [check, startDownload]);

	// Poll while not ready, so completion is picked up even when progress events aren't observable.
	useEffect(() => {
		if (status !== "downloading" && status !== "downloadable") return;
		const id = setInterval(() => {
			if (!busyRef.current) check();
			const rate = rateRef.current;
			const since = rate ? rate.lastChange : null;
			if (status === "downloading" && since && Date.now() - since > STALL_MS) setStalled(true);
		}, POLL_MS);
		return () => clearInterval(id);
	}, [status, check]);

	// Without any progress events at all, flag as stalled after a while too.
	useEffect(() => {
		if (status !== "downloading") return;
		const id = setTimeout(() => { if (!rateRef.current) setStalled(true); }, STALL_MS);
		return () => clearTimeout(id);
	}, [status]);

	const retry = useCallback(() => {
		setError("");
		setStalled(false);
		setStatus("checking");
		check();
	}, [check]);

	return { status, progress, error, needsGesture, stalled, eta, startDownload, retry };
};
