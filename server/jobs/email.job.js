import { backoffStrategies } from "agenda";
import { getAgenda } from "../config/agenda.js";
import { SEND_EMAIL_JOB } from "../constants/jobs.js";
import { sendEmailDirect } from "../services/emaiService.js";

export const registerEmailJobs = () => {
	const agenda = getAgenda();

	if (agenda.definitions[SEND_EMAIL_JOB]) {
		return;
	}

	agenda.define(
		SEND_EMAIL_JOB,
		async job => {
			const { to, subject, html } = job.attrs.data ?? {};

			if (!to || !subject || !html) {
				throw new Error("send-email job received incomplete payload");
			}

			await sendEmailDirect({
				to,
				subject,
				html,
			});
		},
		{
			concurrency: 10,
			lockLifetime: 5 * 60 * 1000,
			backoff: context => {
				const exponentialDelay = backoffStrategies.exponential({
					delay: 5000,
					factor: 2,
					maxDelay: 15 * 60 * 1000,
					maxRetries: 10,
				})(context);

				return exponentialDelay ?? 15 * 60 * 1000;
			},
			removeOnComplete: true,
		}
	);

	agenda.on(`retry:${SEND_EMAIL_JOB}`, (job, details) => {
		console.warn(
			`Retrying email job ${job.attrs._id} attempt ${details.attempt} at ${details.nextRunAt.toISOString()}`
		);
	});

	agenda.on(`retry exhausted:${SEND_EMAIL_JOB}`, (_error, job) => {
		console.error(`Email job ${job.attrs._id} exhausted all retries`);
	});

	agenda.on(`success:${SEND_EMAIL_JOB}`, job => {
		console.log(`Email job ${job.attrs._id} completed successfully`);
	});
};
