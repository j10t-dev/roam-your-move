## [0.20.2]

### Fixed

- An agent looking just as you answer sees the result, not a question that is over and work that still looks untried.
- When a question moves as you answer, your words stand with the work that got the verdict, also if Roam stops in that moment.
- An older answer that is taken in late no longer takes the place of a newer one.

## [0.20.1]

### Fixed

- An answer also reaches work that its question is given to in the very moment the answer is taken in. That work stood as in use, its
  answer unheard, until something else on the list changed.

## [0.20.0]

### Added

- A row that asks you something says roughly how much: one to three of three small squares are filled, under the name of its workspace. The agent
  that asks says it, with `size`. Where none did, there are no squares.

## [0.19.1]

### Fixed

- What an agent says of its work, as "3 of 4: testing", stays in its row through an update of Your move and a restart of Roam, until
  the chat rests. It was gone after each, and after a reload of the page also where a message had come since.
- On a light page both dots that jump about a workspace's droid can be seen. One of them was nearly as light as the page.

## [0.19.0]

### Added

- In the sidebar the small droid of a thread that failed stays for as long as its red "!" does, broken as its machine breaks.
- In the list each thread at work has a droid with a small thing of its own, the same one as in the sidebar, and they no longer
  all move in step.

### Changed

- The droid of work that waits is awake now and looks up at what it waits for. It looked like one that sleeps.

## [0.18.2]

### Changed

- What agents are told is a third shorter. How a row's widget has to be stands at `change`'s `shows`, and what a coordinator does with
  added work or a new order in the message that tells it.

## [0.18.1]

### Fixed

- A chat that wants others at work (`want_at_work`) is also woken where too few are and no open work is left: once, with where new
  work comes from and what waits for what, and again only after the list or the number at work changed. It heard nothing then, so
  all could lie still.

## [0.18.0]

### Added

- Work made for one other workspace says so under its row: **↳ For 3D printing**, with that workspace's creature. An agent says it
  with `for`. Who may not see that workspace sees no such line.

### Fixed

- When a change of work is refused because its widget isn't there, none of it is made.
- A piece of work whose chat failed shows what waits for it, as every other row does.
- Removed work leaves nothing behind that other work of the same name would take over.

## [0.17.0]

### Added

- In the sidebar the small droid of a thread that asks you stays beside its workspace's, its face lit and its arm up, for
  as long as the yellow "!" for its question stands. It no longer leaves as if the thread had finished.

### Changed

- The droids' faces are a dark shade of their own colour, no longer as black as the page behind them.

## [0.16.1]

### Fixed

- A widget in an opened row is as high as it says: its last line was cut off.
- An opened row comes wholly into sight also once its widget has found its height.
- What a piece of work waits for stands there by its name.

## [0.16.0]

### Added

- An opened row says what the work is, in a sentence, and **Where it stands**, which the list reads from its chats: who is at
  it, what they say, how far they are.
- A piece of work that is a thing can show it there: a widget of its makers, a short film or something to press (`shows`). It is
  loaded only once the row is opened.

### Changed

- In an opened row each part is set apart. The way into the chat is a button; all that is used rarely is behind **•••**.

## [0.15.1]

### Added

- After **Move to On hold** the row says where it went, with **Take back**.

### Changed

- **Put off** is called **Move to On hold** now, and on hold stands **Move to Next up**.
- **Move up** and **Move down** are there for the keyboard and screen readers only. By hand a row is dragged.

### Fixed

- Work that comes back after an answer stands below what you placed, no longer between. Once you have an order of your own, new
  work goes to its end, unless its workspace has it before other work.
- While you edit a row, Escape closes the boxes, and the lower one says what goes in it.
- On a phone the grey words in the box for adding are no longer cut.

## [0.15.0]

### Added

- **One list over all workspaces.** It stands once, at the top of the sidebar, and each row says whose it is. The number in
  the title bar counts all of it and is on every page, also in Coordinator's own view.
- **Next up** takes turns: the first of each workspace, then the second of each. Drag a row to move it, on a phone after
  holding it a moment. Each person's order is their own; a workspace's agents follow the order of its own work.
- The box for adding says which workspace it adds to, and then where the work stands, with **Show** to go there.
- A workspace's coordinator is told of work you add at once, and of a new order once you have moved nothing for a minute. The
  row says who has it.

### Changed

- Under a name stands what the work is for, in at most eight words. What an agent says it is doing stands there only if it
  is that short. Agents can't write a longer first line.
- One row is open at a time, and an opened row no longer repeats its purpose.
- A thread that may have hung needs its coordinator, no longer you. A coordinator's own chat, and one in a workspace without a
  coordinator, still do.

### Removed

- The lists' own rows inside the workspaces, and "Next" at the end of each row.

## [0.14.0]

### Added

- Droids at work use a part of their own: the crane its hook, the printer its head, the drop its tip, the mailbox its flag. And
  they blink now and then.

### Changed

- The children have square eyes, as their parent has, and one dot each.
- All droids that move, in the sidebar and in the list, are short films now, in place of style
  rules. It takes next to nothing of the computer, about a tenth of before.

### Fixed

- No dot lands inside a droid's own outline any more, as in the printer's frame.
- The list and the sidebar's Settled agree on a chat that failed: both keep one that was settled as it is, and both bring back
  one that fails later. Needs Settled 0.2.

## [0.13.3]

### Added

- A chat that gives out the work can ask to be woken while too few others are at it: `want_at_work({ threads: 6 })`. It hears
  how many work and which open work has nobody on it, once that has held for ten minutes, then every 15 minutes for as long as it
  holds. No model looks. It is quiet while Claude's five hours are used up, as far as Plan usage says.

## [0.13.2]

### Changed

- Two dots jump about each droid at work in the sidebar, two or three times a second. The bubbles are gone.
- A chat that failed has a red "!" in the sidebar, as in the list, and so has a folded workspace where only failures need you.

## [0.13.1]

### Removed

- **Since you last looked,** with its **Seen** button. What agents finished stands under what is in use or done, as before.
- The clock at the end of a row. A question is snoozed with **Later** on its card.

## [0.13.0]

### Added

- **Later,** for other plugins to show on a question: the times to snooze it, and where it is snoozed until when, with
  **Wake now** (`Later` in `contract.web.ts`).

## [0.12.1]

### Added

- Small squares bubble off the droids' heads in the sidebar while threads work.

## [0.12.0]

### Added

- **Since you last looked:** what agents finished stands in one block, with a green tick and its time, until you press **Seen**.
- Under a piece of work stands what waits for it.
- A thread at work says what it is doing, and how far it has got, where its agent says so: "3 of 5: testing at phone size".
- What is coming up can be snoozed too.

### Changed

- A thread that failed has a red "!", with what happened.
- If a thread does several pieces of work, only one of them shows it at work.
- An answer such as "It didn't work" stands as "You said: it didn't work".

## [0.11.1]

### Added

- Other plugins can show the droid of a workspace's main chat alone (`CoordinatorDroid` in `contract.web.ts`).

## [0.11.0]

### Added

- **Snooze:** put off what needs you, for 1 hour, for 3, until 18:00, tomorrow or Monday at 9:00. It stands under **Coming up**
  until then and calls nowhere, also not with what its thread asks next. **Wake now** brings it back.
- Other plugins can show a workspace's droid (`Droid` in `contract.web.ts`).

### Changed

- The number of a piece of work stands in the margin. While a thread is at it, its creature stands there instead.

## [0.10.1]

### Changed

- Droids that fill their box, such as the printer, stand one square further from each other. So every kind looks equally close.

### Fixed

- On a phone the arrow beside a workspace's name stands on the name's line.

## [0.10.0]

### Changed

- A press on what needs you leads to its chat, at the question, and no longer unfolds it in the list. On a wide screen the list
  goes along and stands beside that chat.
- Once answered, a piece of work stands in the build order with what you chose, while its thread is at it.
- Threads at something else say what they are doing at the end of their row, as the others do.
- The line under a name is never cut off, and the number of what is done ends where the rows below it do.
- Agents say in a line of its own why they would pick a choice, and leave out steps the answer doesn't need.

## [0.9.1]

### Changed

- The sidebar's names are all the same step apart, and an open workspace's row is only higher while threads work in it.
- Workspace names are white and bold, so that they can be told from chats.

## [0.9.0]

### Added

- Scrolled down, the list keeps the number of what needs you at its top, with **Show**, which leads back to it.
- Agents see which of their "Try it" questions the list holds back, as `asked later`.

### Changed

- A thread counts as stuck only if it has been at one job for 90 minutes and took no step in the last 30. It then says how long
  ago its last step was, and what it was.
- Questions about the same piece of work stand together.
- **Settle** also marks the thread resolved in Coordinator.

### Fixed

- Rows that pass under the line at the top no longer show beside it.

## [0.8.2]

### Changed

- All text in the list begins at one line. The "!" and the creature stand in the margin left of it.
- A question stands with the one piece of work its thread still does, also where its agent didn't say so. That piece no longer
  stands a second time further down.
- An open question says each thing once: its name is in the row, and its sentence and the way to its chat are in the question.
- What needs you is never cut off: its line wraps.
- A thread that failed says why. It can't be settled from the list any more, where nobody has read it yet.
- The tab has no number any more: it stands at the top and in the list.

## [0.8.1]

### Changed

- No question opens by itself any more, also not where it is the only one. A press opens it.

## [0.8.0]

### Added

- **Coming up:** a question you can't act on yet, because something has to happen first, such as a print. It says when, and
  calls nobody until then, also not in the sidebar. You can read and answer it early. Agents put a question off and say when
  it is ready.

## [0.7.0]

### Added

- Creatures of their own for four kinds of workspace: a crane for a workshop, a printer for 3D printing, a drop for Blood and a
  mailbox for mail.
- A workspace's creature sleeps while nothing in it works.

### Changed

- The children stand right at their parent's side, under the workspace's name.
- All creatures are machines now, and drawn in squares of one size. A thread at work in the list shows its workspace's.

## [0.6.0]

### Changed

- A calmer list, in which the build order can be seen at once: numbered, each piece with what it is for and how it is going,
  and how much of all work is done.
- One yellow "!" marks what needs you. What it wants stands beside it in grey, without "Try it". No more yellow outline.
- Only a thread at work has its creature, with what it is doing and for how long.
- Work that waits for something stands in the build order. Things to try that wait their turn stand under **In use**.
- Finished chats are folded. Moving a piece of work up and down is under its row.
- Agents are told to begin with what to do, and a note with what the work is for.

## [0.5.1]

### Added

- A press on the "!" of a folded workspace opens the chat that has waited longest for you, at its question. The row's menu has
  it too, as **Open what needs you**.

### Changed

- No press in the sidebar leads to Coordinator's overview any more, also not with Ctrl or the middle button. It is in the row's
  menu: **Open Coordinator's overview**.

## [0.5.0]

### Changed

- A workspace and its main chat are one row in the sidebar. A press opens the chat, and the arrow beside the name folds the
  threads.
- A child stands beside the workspace's creature for each thread at work: up to four, else three and a number.

## [0.4.0]

### Changed

- The sidebar is calm: each row is one line, and a chat that needs you has a single yellow "!" at its end, in the place of
  Roam's sign. No more creatures, words or lines at threads.
- Each workspace has one creature. It stands at the main chat, which is now always the first row, and on the workspace's own
  row where there is no main chat or it is folded.

## [0.3.0]

### Added

- The sidebar shows how each thread stands: a small creature before its name, a word where it needs you or failed, and under
  the name its question, why it failed or what it is doing. A folded workspace says how many need you.

### Changed

- New creatures, also in the list: pixel ones with a screen for a face. Each stands the same in both.

## [0.2.4]

### Changed

- Work being built shows the first line of its note. What agents say to each other about a thread is no longer shown.
- Three questions that begin with "Try it" are asked at a time, those that waited longest first. The others wait behind a
  button under them, and don't count towards the number beside the chat.

## [0.2.3]

### Changed

- Agents are told how a question's step names a chat or workspace, so that it opens with a press.

## [0.2.2]

### Changed

- **+ New** no longer offers Your move in a chat. A chat that has one of its own from before shows the workspace's list in
  its place, and says so.

## [0.2.1]

### Fixed

- With a second list in a chat of its own, that chat's agent read and changed the second one, which nobody sees and which
  has no chats beside it. Agents now use the workspace's list, as the page does, and a list can't be added to a chat.

## [0.2.0]

### Added

- The work, in its order: people and agents add, rename, note, move and put off pieces of it. How each stands is read from
  the chats that do it and from the question asked about it. "It's good" makes a piece done, also with no page open.
- Agents read all work with how it stands, and change it, with `look`, `change` and `remove`.

### Changed

- A question opens right under its row, and by itself only when nothing else needs the person.

## [0.1.3]

### Added

- **Open in chat** on every question, and a sign at the end of its row: the chat that asked opens at the question itself,
  lit up, a subagent's too. Back returns to the list. Where the question isn't in the chat, the list says so.

## [0.1.2]

### Fixed

- Opened by its id, as agents, links and cards do, the list was an empty page. It now shows there too.
- Where the Inbox can't be read at all, the list says so instead of loading for good.

## [0.1.1]

### Changed

- Agents say under each choice what they do once it is picked.

## [0.1.0]

### Added

- First version: the number at the top of a chat, the list beside it, and how agents ask.
