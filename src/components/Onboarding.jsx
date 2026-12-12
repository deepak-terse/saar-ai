import { feedbackUrl, openUrl } from "../constants/feedback";

const FEATURES = [
	{ icon: "📖", title: "Read", text: "Summaries in eight formats — TL;DR, highlights, Q&A and more." },
	{ icon: "💬", title: "Ask", text: "Chat with the page. Answers stay grounded in what you're reading." },
	{ icon: "🧪", title: "Quiz", text: "Check what stuck with adaptive multiple-choice questions." },
];

const REQUIREMENTS = [
	"Chrome 138 or newer on Windows 10/11, macOS 13+, Linux or a Chromebook Plus",
	"At least 22 GB free on the drive holding your Chrome profile",
	"A GPU with more than 4 GB of VRAM, or 16 GB RAM and 4+ CPU cores",
	"An unmetered internet connection for the one-time download",
];

const openChromePage = openUrl;

const formatEta = (seconds) => {
	if (seconds == null) return null;
	if (seconds < 60) return "less than a minute left";
	const minutes = Math.round(seconds / 60);
	return `about ${minutes} min left`;
};

const ProgressBar = ({ value }) => {
	const indeterminate = value == null;
	const pct = indeterminate ? 0 : Math.round(value * 100);
	return (
		<div
			className={`setup-progress${indeterminate ? " is-indeterminate" : ""}`}
			role="progressbar"
			aria-valuemin={0}
			aria-valuemax={100}
			aria-valuenow={indeterminate ? undefined : pct}
		>
			<div className="setup-progress-fill" style={indeterminate ? undefined : { width: `${pct}%` }} />
		</div>
	);
};

const RequirementsHelp = () => (
	<details className="setup-help">
		<summary>What does Chrome need?</summary>
		<ul>
			{REQUIREMENTS.map((r) => <li key={r}>{r}</li>)}
		</ul>
		<button type="button" className="link-btn" onClick={() => openChromePage("chrome://on-device-internals")}>
			Open Chrome's model status page →
		</button>
	</details>
);

const SetupCard = ({ setup, onFinish }) => {
	const { status, progress, error, needsGesture, stalled, eta, startDownload, retry } = setup;

	switch (status) {
		case "checking":
			return (
				<div className="setup-card">
					<p className="setup-title">Checking your browser…</p>
					<ProgressBar value={null} />
				</div>
			);

		case "unsupported":
			return (
				<div className="setup-card is-error">
					<p className="setup-title">This version of Chrome can't run on-device AI</p>
					<p className="setup-text">Saar AI uses Chrome's built-in Gemini Nano, available from Chrome 138.</p>
					<div className="setup-actions">
						<button type="button" className="btn btn-primary" onClick={() => openChromePage("chrome://settings/help")}>
							Update Chrome
						</button>
					</div>
				</div>
			);

		case "unavailable":
			return (
				<div className="setup-card is-error">
					<p className="setup-title">On-device AI isn't available on this device</p>
					<p className="setup-text">Chrome reports that Gemini Nano can't run here. This is usually down to hardware, free disk space, or an enterprise policy.</p>
					<RequirementsHelp />
					<div className="setup-actions">
						<button type="button" className="btn btn-secondary" onClick={retry}>Check again</button>
					</div>
				</div>
			);

		case "error":
			return (
				<div className="setup-card is-error">
					<p className="setup-title">Setup didn't finish</p>
					<p className="setup-text">{error || "Something went wrong while preparing the model."}</p>
					<RequirementsHelp />
					<div className="setup-actions">
						<button type="button" className="btn btn-primary" onClick={startDownload}>Try again</button>
					</div>
				</div>
			);

		case "downloadable":
			return (
				<div className="setup-card">
					<p className="setup-title">One-time setup</p>
					<p className="setup-text">
						Saar AI runs on Gemini Nano, the AI model built into Chrome. Chrome needs to download it once — a few gigabytes —
						and after that everything works offline and stays on your device.
					</p>
					<div className="setup-actions">
						<button type="button" className="btn btn-primary btn-block" onClick={startDownload}>
							Download AI model
						</button>
					</div>
					<p className="setup-note">You can keep browsing while it downloads.</p>
				</div>
			);

		case "downloading": {
			const finishing = progress != null && progress >= 1;
			const pct = progress != null ? Math.round(progress * 100) : null;
			return (
				<div className="setup-card">
					<p className="setup-title">
						{finishing ? "Almost there — loading the model…" : "Downloading Gemini Nano"}
						{!finishing && pct != null && <span className="setup-pct">{pct}%</span>}
					</p>
					<ProgressBar value={finishing || needsGesture ? null : progress} />
					<p className="setup-note">
						{needsGesture
							? "Chrome is downloading the model in the background."
							: finishing
								? "Unpacking and warming up. This only happens once."
								: formatEta(eta) || "This only happens once. Feel free to keep browsing."}
					</p>
					{needsGesture && (
						<div className="setup-actions">
							<button type="button" className="btn btn-secondary" onClick={startDownload}>Show progress</button>
						</div>
					)}
					{stalled && !finishing && (
						<div className="setup-stalled">
							<p className="setup-text">
								Taking longer than expected? Chrome pauses the download on metered connections or when free disk space is low.
							</p>
							<RequirementsHelp />
						</div>
					)}
				</div>
			);
		}

		case "ready":
			return (
				<div className="setup-card is-ready">
					<p className="setup-title">✓ You're all set</p>
					<p className="setup-text">Open any article, doc or paper, then pick a summary mode to start.</p>
					<div className="setup-actions">
						<button type="button" className="btn btn-primary btn-block" onClick={onFinish}>Start reading</button>
					</div>
				</div>
			);

		default:
			return null;
	}
};

export const Onboarding = ({ setup, onFinish, returning = false }) => (
	<main className="onboarding">
		<div className="onboarding-hero">
			<img className="onboarding-logo" src="icons/icon48.png" alt="" width="40" height="40" />
			<h1 className="onboarding-title">{returning ? "Saar AI needs its model" : "Welcome to Saar AI"}</h1>
			<p className="onboarding-tagline">
				{returning
					? "Chrome removed the on-device model (this can happen when disk space runs low). Let's get it back."
					: "Read less, understand more — right beside the page you're on."}
			</p>
		</div>

		{!returning && (
			<ul className="onboarding-features">
				{FEATURES.map((f) => (
					<li key={f.title} className="onboarding-feature">
						<span className="onboarding-feature-icon" aria-hidden="true">{f.icon}</span>
						<span>
							<strong>{f.title}</strong> — {f.text}
						</span>
					</li>
				))}
			</ul>
		)}

		<SetupCard setup={setup} onFinish={onFinish} />

		<p className="onboarding-privacy">
			🔒 Runs entirely on your device. Nothing you read leaves your machine.
			<br />
			Stuck or something off?{" "}
			<button type="button" className="link-btn" onClick={() => openUrl(feedbackUrl())}>Send feedback</button>
		</p>
	</main>
);
