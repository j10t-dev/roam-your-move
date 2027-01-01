# Your move

One list beside the chat that says what needs you in a workspace, and what its threads are doing. You answer there, and a
number at the top of every chat says how much waits.

![A chat with "2 need you" at the top and the list beside it: a question with steps and a picture, a thread that failed, and how the others stand](docs/desktop.png)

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

- **Yours:** each open question you may answer, each thread whose run failed, and each thread at one job for 90 minutes or
  more. The one that waited longest comes first, and one question is open under the rows.
- **Theirs:** the threads at work, with the line Coordinator keeps for each.
- **Finished:** every other thread. It stays until you press **Settle**, or until it works or asks again. Opening it changes
  nothing.

Every thread that isn't settled is in one of these. The number counts what is yours. If the questions can't be read, it says
so instead of showing nothing.

**Open in chat**, on a question and at the end of its row, leads to the chat that asked, at the question itself, and Back
returns to the list. The other rows lead to their chats.

Each thread has a small character: who it is by shape and colour, how it stands by its pose. A thread that begins to ask
waves, one at work breathes, the others are still. Nothing moves if your system asks for less motion.

## How it works

It keeps nothing but one private mark, for a failed thread you settled. Questions are read from Roam's Inbox, so both always show the same; how a thread stands from Roam's own
row of it; whether it is settled from Settled's marks. Agents where it is added are told to ask with Roam's question tool
instead of in their answers.

## Limits

- Roam doesn't say whether a job is stuck or only long, nor when it began. The list goes by what the open page saw, else by
  the thread's last message. A thread you answered hours after it asked can look long once the page is loaded again.
- The line of a thread at work can be from before its present job.
- An agent may still ask in its answer's text. The thread then stands under Finished.
- Lists the sessions right below the workspace, not those of places inside it.
- A thread that fails after it was settled comes back to this list, but stays in Settled in the sidebar.
- **Settle** doesn't mark a thread resolved in Coordinator.
- `coordinator-contract/` is a copy of Coordinator's contract at `88d1c89`. Should that change its version, the lines go and
  the coordinator's own chat is listed among the threads; the rest stays.
- Roam's Coding app has no place for a plugin's item in a chat's header. The number reaches the title bar through a side
  view's `commands`, which Roam means for commands. Run the tests after an update: they check it in a real page.

## For agents

`j10t__your_move__list__make({ workspace })` adds it to a place. `prompt.ts` holds what agents there are told.

## Develop

```sh
npm install --ignore-scripts
npm run format
npm run check
npm test   # needs Chrome or Chromium, and git to fetch Settled and Coordinator
```

`coordinator-contract/` is by Mario Zechner, under the MIT licence beside it. The rest is MIT too.
