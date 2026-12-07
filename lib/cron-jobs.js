import "server-only";
import { announceTelegram } from "@/lib/alerts";
import { sweepAutomations } from "@/lib/automations";
import { reconcileBillingPauses } from "@/lib/billing-pause";
import { refreshDomainLists } from "@/lib/domain-lists";
import { recheckDomains } from "@/lib/domains";
import { mendStalledImports } from "@/lib/import-jobs";
import { endLegacyPendingPlans } from "@/lib/legacy-pending-plans";
import { runListHygiene } from "@/lib/list-hygiene";
import { retryNewAccountRefunds } from "@/lib/new-account-refund";
import { remindRenewals } from "@/lib/plan-cancellation";
import { checkPostmaster } from "@/lib/postmaster";
import { checkPostshibaStatus } from "@/lib/postshiba-status";
import { queueDueSummaries } from "@/lib/summary-send";

// What the scheduled routes (app/api/cron) run, and the local job queue's recurring jobs with them (lib/jobs.js).

// Every hour: PostShiba's word on whether MailCheap can send, Telegram's first message once it's set up, the summary
// emails due this hour in their owners' timezones, the daily look at verified sending domains' DNS records, the
// imports nobody looked at since they stalled, blocked accounts' billing, plans blocked too long included, the
// new-account refunds Marc approved that Stripe didn't finish, the plans that never started, ended without a charge,
// the reminders before a renewal owners asked for, and the automations whose job didn't come.
export async function runHourly() {
	const [postshiba, telegram, summaries, domains, imports, billing, refunds, legacyPlans, renewals, automations] = await Promise.all([
		checkPostshibaStatus(),
		announceTelegram(),
		queueDueSummaries(),
		recheckDomains(),
		mendStalledImports(),
		reconcileBillingPauses(),
		retryNewAccountRefunds(),
		endLegacyPendingPlans(),
		remindRenewals(),
		sweepAutomations(),
	]);
	console.info(`[hourly] ${JSON.stringify({ postshiba, telegram, summaries, domains, imports, billing, refunds, legacyPlans, renewals, automations })}`);
	return { postshiba, telegram, summaries, domains, imports, billing, refunds, legacyPlans, renewals, automations };
}

// Every 6 hours: the domain lists, downloaded again once a day, then the list hygiene's run over subscribers' domains
// (lib/list-hygiene.js).
export async function runListHygieneCron() {
	const lists = await refreshDomainLists();
	const hygiene = await runListHygiene();
	console.info(`[list-hygiene] lists ${JSON.stringify(lists)}`);
	return { lists, hygiene };
}

// Every day: Gmail's spam rates from Google Postmaster Tools (lib/postmaster.js).
export async function runPostmasterCron() {
	const postmaster = await checkPostmaster();
	console.info(`[postmaster] ${JSON.stringify({ postmaster })}`);
	return { postmaster };
}
