import { useStorage } from "../hooks/useStorage";
import {
	FEEDBACK_PROMPT_AFTER,
	FEEDBACK_PROMPT_SNOOZE,
	feedbackUrl,
	openUrl,
	reviewUrl,
} from "../constants/feedback";

export const FEEDBACK_PROMPT_KEY = "feedbackPrompt";
export const FEEDBACK_PROMPT_DEFAULT = { summaries: 0, showAt: FEEDBACK_PROMPT_AFTER, snoozed: false, done: false };

/** Call after each successful summary. */
export const countSummary = (prev) => ({ ...FEEDBACK_PROMPT_DEFAULT, ...prev, summaries: (prev?.summaries || 0) + 1 });

// Offers rating and feedback side by side — never routes only happy users to the store
// (review gating is against Chrome Web Store policy).
export const FeedbackPrompt = () => {
	const [state, setState] = useStorage(FEEDBACK_PROMPT_KEY, FEEDBACK_PROMPT_DEFAULT);
	if (!state || state.done || (state.summaries || 0) < (state.showAt ?? FEEDBACK_PROMPT_AFTER)) return null;

	const finish = (url) => {
		openUrl(url);
		setState((prev) => ({ ...prev, done: true }));
	};
	const dismiss = () =>
		setState((prev) =>
			prev.snoozed
				? { ...prev, done: true }
				: { ...prev, snoozed: true, showAt: (prev.summaries || 0) + FEEDBACK_PROMPT_SNOOZE }
		);
	const review = reviewUrl();

	return (
		<aside className="feedback-prompt" aria-label="Feedback">
			<p className="feedback-prompt-text">
				<strong>How's Saar AI working for you?</strong> A rating helps others find it — and if something's off,
				tell me directly so I can fix it.
			</p>
			<div className="feedback-prompt-actions">
				{review && (
					<button type="button" className="btn btn-primary" onClick={() => finish(review)}>⭐ Rate it</button>
				)}
				<button type="button" className="btn btn-secondary" onClick={() => finish(feedbackUrl())}>Send feedback</button>
				<button type="button" className="link-btn feedback-prompt-dismiss" onClick={dismiss}>Not now</button>
			</div>
		</aside>
	);
};
