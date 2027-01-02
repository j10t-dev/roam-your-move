# Your move

One list beside the chat: what needs you in a workspace, the work there in its order, and what its threads are doing. A press
leads to what waits, and a number at the top of every chat says how much waits. In the sidebar, a "!" stands at
each chat that needs you.

![The sidebar with a "!" at each chat that needs you, a chat, and the list beside it: questions, a failed thread and finished ones](docs/desktop.png)

## Install

```sh
pi-roam plugin install git:github.com/j10t-dev/roam-your-move
```

Needs Pi Roam 1.12 or a newer 1.x, and [Settled](https://github.com/j10t-dev/roam-settled). Then add it to a workspace with
**+ New → Your move**, or have an agent that is Admin there do it. It shows in that workspace's chats only.

It is made for a workspace of [Coordinator](https://github.com/badlogic/pi-roam-coordinator), and works in any place that has
sessions. With [Copy questions](https://github.com/j10t-dev/roam-copy-questions) a question can hold steps, commands to copy
and a picture.

## What is where

- **What needs you,** first, each with a yellow "!": every open question you may answer, each thread whose run failed, and each
  thread at one job for 90 minutes or more without a step in the last 30. The one that waited longest comes first. Under the name stands what it wants.
  A press leads to it in its chat. Three that begin with "Try it" are asked at a time.
- **Coming up:** questions you can't act on yet, as something has to happen first: "About 23:00, when Plate F is printed". They
  have no "!" and aren't counted. At that time, or as soon as the agent says that it is so, they need you like any other. If
  the agent said nothing by then, the line begins with "If Plate F is printed".
- **Later,** on a question's card: for 1 hour, for 3, until 18:00, tomorrow or Monday at 9:00. Nothing of that piece
  of work calls you until then, also not what its thread asks next, and no agent can change that. It stands under **Coming up**,
  where a press still opens it and **Wake now** brings it back.
- **Build order:** the work that is open or waits for something, numbered, with how much of all work is done. Each piece shows
  the first line of its note, which says what it is for, and at the end what its thread is doing and for how long, or "Next".
  Press one to read its note, move it, change it or put it off.
- **Also at work:** threads at something that isn't on the list.
- **In use:** work that is live, until you say that it's good. Things to try that wait their turn stand here.
- **On hold:** what you put off.
- **Finished chats:** folded, the other threads. Each stays until you press **Settle**, or until it works or asks again.
  Opening it changes nothing.
- **Done:** folded, the last done first.

Every thread that isn't settled is in one of these, under its own name or the name of its work. The number counts what needs
you. If the questions can't be read, it says so instead of showing nothing.

A press on a question leads to the chat that asked, at the question itself. On a wide screen the list goes along and stands
beside that chat; on a phone the button at the top leads back to it. Only a question that stands in no chat, as one asked by a
plugin's own code, opens in the list. Once answered, its work stands in the build order with what you chose, for as long as its
thread is at it.

## The sidebar

![The sidebar before, with names and Roam's own signs, and after, with one row for the workspace and its main chat, its creature with a child for each thread at work, and a "!" at each chat that needs you](docs/sidebar.png)

- **A yellow "!"** stands at the end of a chat's row when it asks you something, or seems stuck. **A red one** says that its run
  failed. It takes the place of Roam's own sign, so a row never has two. A folded workspace has it when anything in it needs
  you: red if only failures do. All other signs are Roam's: a blue dot for news, the swirl for work.
- **Each workspace has one creature,** in the place of its icon. It sleeps while nothing in the workspace works. In an open
  workspace a child stands at its side for each thread at work. Above four it is three and a number. While threads work, two dots
  jump about it and one under each child, they blink, and it uses a part of its own, such as a crane its hook. Folded, nothing moves.
- **Workspace names are headings,** white and bold. All names are the same step apart; only after one with children is it longer.
- **A workspace and its main chat,** which Coordinator makes, are one row. Press it to open the chat; the arrow beside the
  name folds the threads. The chat's own sign or time stands at the row's end.
- **On the "!" of a folded workspace** a press opens the chat that has waited longest for you, at its question; without a
  question, one that failed, then one that may be stuck. In the row's menu (⋯, a right click or Shift+F10) this is **Open what
  needs you**. **Open Coordinator's overview** is there too, and nowhere else in the sidebar.

In the list only a thread at work has a creature: its workspace's, and the squares round it say what it does. Nothing moves
if your system asks for less motion.

**A creature of its own** for a workspace is a drawing in text, in `creature-bodies.ts` (`DESIGNS`): an entry with a word of
the workspace's name, its colours, 12 by 11 squares for it and 8 by 7 for its child. It may have a part that moves (`part`). Ask an agent for one: a machine that is
what the workspace does. A workspace without one gets a machine by its id.

## How it works

It stores the work: each piece's name, note, place, threads, and what was decided about it (open, in use, put off, waiting,
done). How a piece stands is never stored. It is read from Roam: from its threads' rows, and from the question asked about
it, which is the same one the Inbox shows.

A question belongs to the one piece of work its thread still does. If it does several, its agent says which. For
work in use, the answer **It's good** makes it done and **Something's not right** makes it open again. The server does this, so
no page has to be open.

**Too few at work:** a chat that gives out the work, such as a coordinator, can say how many others it wants at work. The server
then looks once a minute, with no model. When fewer have worked for ten minutes, though open work has nobody on it, that chat is
woken with the count and the names, and again every 15 minutes for as long as it holds. It also hears which open work shares a
thread, as that can be at one piece only. Not while it is at work itself, nor while Claude's five hours are used up, if
[Plan usage](https://github.com/j10t-dev/roam-plan-usage) shares its readings. Nothing of this happens where no chat asked for it.

In the sidebar nothing of Roam's is replaced: style rules on Roam's own rows draw all of it, so they stay as they are. Only a
press on a workspace's name is taken before Roam's own link gets it (`rail-press.tsx`). What a thread is doing is told from
the tools its agent calls, and kept in the server's memory only.

## Limits

- **A Roam update can take the signs and creatures away.** They find Roam's rows by its data attributes. Should those change,
  the sidebar is Roam's own again and nothing else is lost. Run the tests after an update: `test/rail.test.ts` checks this in
  a real page.
- The main chat has no menu of its own in the sidebar: the row's ⋯ is the workspace's. Nor are its things listed there while
  all things are shown; its own header lists them.
- A screen reader still says that the row opens in Coordinator.
- After a restart, and until its first tool call, a thread at work shows sparks in the list, which says "Working". One that starts
  again shows what it did last until then.
- Two workspaces can look alike: body and colour come from their ids.
- Workspaces inside another keep Roam's icon, and chats in them have no "!", as they aren't in the list either.
- Roam doesn't say whether a job is stuck. The list goes by the thread's last step: a call of a tool, its own or a helper's. One
  command that runs for hours counts as stuck, too. After a restart of the server no step is known until the next one.
- Nor does Roam say when a job began. The list goes by what the open page saw, else by the thread's last message.
- Roam's Inbox shows every question alike, also those that wait here under **In use** or **Coming up**.
- A question from a thread with several pieces of work, whose agent doesn't say which, stands under the thread's name.
- Nobody is told when you add or move work. An agent sees it when it next looks.
- An agent may still ask in its answer's text. The thread then stands under Finished.
- A chat that runs a command which waits, such as a test in a queue, counts as at work. Work that is asked about, failed, put off
  or waits for something is never named as having nobody on it.
- Lists the sessions right below the workspace, not those of places inside it.
- A thread that fails after it was settled comes back to this list, but stays in Settled in the sidebar.
- `coordinator-contract/` is a copy of Coordinator's contract at `88d1c89`. Should that change its version,
  the coordinator's own chat is listed among the threads; the rest stays.
- Roam's Coding app has no place for a plugin's item in a chat's header. The number reaches the title bar through a side
  view's `commands`, which Roam means for commands. Run the tests after an update: they check it in a real page.

## For agents

Where it is added: `look` answers all work with how it stands now, `change` changes one piece or adds it, `remove` takes one
off, each as `j10t__your_move__list__<name>`. `want_at_work({ threads })` wakes the chat that
calls it while fewer others work; 0 ends it. Anywhere, `make({ workspace })` adds the list to a place. `prompt.ts` holds what agents
there are told.

## Develop

```sh
npm install --ignore-scripts
npm run format
npm run check
npm test   # needs Chrome or Chromium, and git to fetch Settled and Coordinator
git config core.hooksPath scripts/hooks   # once: a push then runs the check and the tests, and stops if one fails
```

`coordinator-contract/` is by Mario Zechner, under the MIT licence beside it. The rest is MIT too.
