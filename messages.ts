// The texts people read.

import { yourMovePlugin } from "./plugin.ts";

export const messages = yourMovePlugin.messages({
	en: {
		title: "Your move",
		titleCount: (count: string) => `Your move (${count})`,
		tickRead: "See the list",
		hiddenLine: "Disabled here: chats here and below show no list.",
		needYou: (count: number) => `${count} ${count === 1 ? "needs" : "need"} you`,
		questions: (count: number) => `${count} ${count === 1 ? "question" : "questions"}`,
		failedCount: (count: number) => `${count} failed`,
		longCount: (count: number) => `${count} at it for long`,
		workingCount: (count: number) => `${count} working`,
		finishedCount: (count: number) => `${count} finished`,
		nothing: "Nothing needs you",
		theirMove: "Their move",
		finished: "Finished",
		failed: "Failed. Open it to see why.",
		long: "At one job for a long time. It may be stuck.",
		working: "Working",
		atRest: "At rest",
		asks: (who: string) => `${who} asks`,
		openInChat: "Open in chat",
		openInChatNamed: (question: string) => `Open in chat: ${question}`,
		notInChat: "The question itself isn't in it.",
		settle: "Settle",
		settleThread: (name: string) => `Settle ${name}`,
		settleAll: "Settle all",
		loading: "Loading…",
		unknown: "Can't read your questions",
		inboxRefused: "your Inbox isn't available here",
		retry: "Try again",
		notHere: "This chat's workspace has no Your move. Add it there with + New.",
	},
});
