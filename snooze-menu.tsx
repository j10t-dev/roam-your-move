// The quiet button at the end of a row that needs the reader: until when it shall be quiet.

import { IconButton, Menu } from "@earendil-works/elanor-react";
import type { EpochMs } from "@earendil-works/pi-roam/v1";
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import { messages } from "./messages.ts";
import { snoozeTimes } from "./snooze.ts";

/** See the file's head. `name`: of the row. */
export function SnoozeMenu({ name, onPick }: { readonly name: string; readonly onPick: (until: EpochMs) => void }) {
	const { t } = useMessages(messages);
	// As the menu opens: a list that stands open for hours would offer times that are past.
	const [now, setNow] = useState(Date.now);
	return (
		<Menu.Root onOpenChange={(isOpen) => isOpen && setNow(Date.now())}>
			<Menu.Trigger
				render={
					<IconButton
						aria-label={t("snoozeNamed", name)}
						data-your-move-snooze=""
						density="compact"
						hierarchy="tertiary"
						title={t("snooze")}
					/>
				}
			>
				<svg
					aria-hidden="true"
					fill="none"
					height="20"
					stroke="currentColor"
					strokeWidth="1.8"
					viewBox="0 0 24 24"
					width="20"
				>
					<circle cx="12" cy="12" r="8" />
					<path d="M12 7.5V12l3 2" />
				</svg>
			</Menu.Trigger>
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
