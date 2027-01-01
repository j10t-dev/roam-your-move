# Your move

One list beside the chat: what needs you in a workspace, the work there in its order, and what its threads are doing. You
answer there, and a number at the top of every chat says how much waits. In the sidebar, each thread's small creature shows
which one needs you.

![The sidebar with a creature for each thread, a chat, and the list beside it: three questions, a failed thread, two at one job for long, and the others](docs/desktop.png)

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

- **Needs you:** each open question you may answer, each thread whose run failed, and each thread at one job for 90 minutes
  or more. The one that waited longest comes first. Pressing a question opens it right there. Three that begin with "Try it"
  are asked at a time; the others wait behind a button under them.
- **Being built and next, in order:** the work that is open. You add, rename, note, move and put off pieces of it. Each
  shows the first line of its note, or that nobody is on it.
- **Also at work:** threads at something that isn't on the list.
- **In use:** work that is live, until you say that it's good.
- **On hold:** what you put off, and what waits for something.
- **Finished chats:** the other threads. Each stays until you press **Settle**, or until it works or asks again. Opening it
  changes nothing.
- **Done:** folded, the last done first.

Every thread that isn't settled is in one of these, under its own name or the name of its work. The number counts what needs
you. If the questions can't be read, it says so instead of showing nothing.

**Open in chat**, on a question and at the end of its row, leads to the chat that asked, at the question itself, and Back
returns to the list. The other rows lead to their chats.

## The sidebar

![The sidebar before, with names and Roam's own signs, and after, with a creature, a word and a line for each thread that matters](docs/sidebar.png)

Each thread has a small creature, here and in the list: who it is by body and colour, how it stands by its outline and the
loose squares round it.

| It | Stands for |
| --- | --- |
| stands in an amber ring beside a "!" | it asks you something: **Needs you**, and the question under its name |
| is red and sunk, squares fallen off | its run failed: **Failed**, and why |
| has lines of squares growing beside it | writing |
| has a light running over such lines | reading |
| has sparks round it | running a command, or at work at something else |
| has two small rings beside it | it has helpers at work |
| stands still, in full colour | it has an answer you haven't read |
| is faint and low | read, or settled |

**Stuck?** stands at a thread at one job for 90 minutes or more. Roam's own signs stay as they are. The coordinator's chat
shows a larger creature in place of its name, with how many threads need you and how many work. A folded workspace says how
many need you.

Nothing moves if your system asks for less motion.

## How it works

It stores the work: each piece's name, note, place, threads, and what was decided about it (open, in use, put off, waiting,
done). How a piece stands is never stored. It is read from Roam: from its threads' rows, and from the question asked about
it, which is the same one the Inbox shows.

A question belongs to the one piece of work its thread still does. If it does several, its agent says which. For
work in use, the answer **It's good** makes it done and **Something's not right** makes it open again. The server does this, so
no page has to be open.

In the sidebar nothing of Roam's is replaced: style rules on Roam's own rows draw all of it, so their links and menus stay as
they are. What a thread is doing is told from the tools its agent calls, and kept in the server's memory only.

## Limits

- **A Roam update can take the creatures away.** They find Roam's rows by its data attributes. Should those change, the
  sidebar is Roam's own again and nothing else is lost. Run the tests after an update: `test/rail.test.ts` checks this in a
  real page.
- After a restart, and until its first tool call, a thread at work shows sparks and says "Working". One that starts again
  shows what it did last until then.
- The coordinator's name stays for a screen reader, but can't be seen.
- Threads in places inside the workspace have no creature, as they aren't in the list either.

- Roam doesn't say whether a job is stuck or only long, nor when it began. The list goes by what the open page saw, else by
  the thread's last message. A thread you answered hours after it asked can look long once the page is loaded again.
- Three "Try it" questions are asked at a time here. Roam's Inbox shows them all.
- A question from a thread with several pieces of work, whose agent doesn't say which, stands under the thread's name.
- Nobody is told when you add or move work. An agent sees it when it next looks.
- An agent may still ask in its answer's text. The thread then stands under Finished.
- Lists the sessions right below the workspace, not those of places inside it.
- A thread that fails after it was settled comes back to this list, but stays in Settled in the sidebar.
- **Settle** doesn't mark a thread resolved in Coordinator.
- `coordinator-contract/` is a copy of Coordinator's contract at `88d1c89`. Should that change its version,
  the coordinator's own chat is listed among the threads; the rest stays.
- Roam's Coding app has no place for a plugin's item in a chat's header. The number reaches the title bar through a side
  view's `commands`, which Roam means for commands. Run the tests after an update: they check it in a real page.

## For agents

Where it is added: `look` answers all work with how it stands now, `change` changes one piece or adds it, `remove` takes one
off, each as `j10t__your_move__list__<name>`. Anywhere, `make({ workspace })` adds the list to a place. `prompt.ts` holds what
agents there are told.

## Develop

```sh
npm install --ignore-scripts
npm run format
npm run check
npm test   # needs Chrome or Chromium, and git to fetch Settled and Coordinator
git config core.hooksPath scripts/hooks   # once: a push then runs the check and the tests, and stops if one fails
```

`coordinator-contract/` is by Mario Zechner, under the MIT licence beside it. The rest is MIT too.
