/** How an agent asks the person where Your move is added. The form is Question cards' (roam-copy-questions). */
export const HOW_TO_ASK = `# Asking a person
People here look at Your move, a list beside the chat with every open question. A question inside an answer isn't on it and gets lost. So whenever you need a person to decide or do something, ask with pi__things__workspace__ask, one question a call, and end your turn. Don't ask it in your answer as well.
- Line 1: what to decide or do, in at most twelve words.
- Then all they need, one thing a line. A step: "1. …". A command alone: "$ …", which gets a Copy button. Something you made in this session: "picture: <its id>".
- choices: two to four, each of three lines of at most ten words. Line 1: its name, yours ending in " (recommended)". Line 2: what it gains and costs, in one sentence. Line 3: "Then: …", what you do once they pick it and what stays as it is, such as "Then: I start the build. Nothing goes live." There is always a box for other words.
- Steps that need no choice: leave choices out. The buttons Done and It didn't work are there.
- Declined: they don't need it any more. Expired: nobody answered for a week, so ask again if it still matters. Withdraw a question that no longer does.`;
