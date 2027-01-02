// The quiet button that puts off what needs the reader, and the times to choose from.

import { Button, Menu } from "@earendil-works/elanor-react";
import type { EpochMs } from "@earendil-works/pi-roam/v1";
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import { messages } from "./messages.ts";
import { snoozeTimes } from "./snooze.ts";

/** See the file's head. */
export function SnoozeMenu({ onPick }: { readonly onPick: (until: EpochMs) => void }) {
	const { t } = useMessages(messages);
	// As the menu opens: a page that stands open for hours would offer times that are past.
	const [now, setNow] = useState(Date.now);
	return (
		<Menu.Root onOpenChange={(isOpen) => isOpen && setNow(Date.now())}>
			<Menu.Trigger render={<Button data-your-move-snooze="" hierarchy="tertiary" />}>{t("later")}</Menu.Trigger>
			<Menu.Portal>
				<Menu.Positioner align="end" sideOffset={4}>
					<Menu.Popup data-your-move-snooze-menu="">
						{snoozeTimes(now).map((time) => (
							<Menu.Item data-your-move-snooze-time={time.name} key={time.name} onClick={() => onPick(time.at)}>
								{t("snoozeTime", time)}
							</Menu.Item>
						))}
					</Menu.Popup>
				</Menu.Positioner>
			</Menu.Portal>
		</Menu.Root>
	);
}
