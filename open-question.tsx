import { ButtonLink } from "@earendil-works/elanor-react";
import { RequestSheet, useMessages, useRequest } from "@earendil-works/pi-roam/v1/web";
import styles from "./list.module.css";
import { messages } from "./messages.ts";
import type { Asked } from "./threads.ts";
import { ToChat } from "./to-chat.tsx";

/** The question whole, in Roam's own form, answered right there; above it who asks, and the way to their chat. */
export function OpenQuestion({ asked: { request, session, asker, message } }: { readonly asked: Asked }) {
	const { t } = useMessages(messages);
	const state = useRequest(request);
	return (
		<div className={styles.question} data-your-move-question={request}>
			<RequestSheet
				requester={
					<div className={styles.asker}>
						<span>{t("asks", asker)}</span>
						{session === undefined ? null : (
							<ToChat at={message} session={session}>
								{(href, exact) => (
									<>
										<ButtonLink data-your-move-to-chat="" density="compact" hierarchy="secondary" href={href}>
											{t("openInChat")}
										</ButtonLink>
										{exact ? null : <span>{t("notInChat")}</span>}
									</>
								)}
							</ToChat>
						)}
					</div>
				}
				state={state}
			/>
		</div>
	);
}
