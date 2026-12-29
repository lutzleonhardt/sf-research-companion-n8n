# Stay Forever Research Companion on n8n

Three n8n workflows watch the podcast
[Stay Forever](https://www.stayforever.de/) and push the open questions raised
in each new episode to my phone.

<img src="docs/screenshots/cropped/pushover-findings.png" width="320" alt="Four Pushover notifications, each with a number of findings, an episode title and one question">

*Four pushes after the first scheduled run, each with the number of questions
found, the episode, and the first question with its timestamp.*

## What it is for

Stay Forever is a German show about retro games, a kind of software
archaeology. Its hosts often raise open questions about old games, and I like
digging into those myself, to contribute something. That can mean reverse
engineering. One example:
[RollerCoaster Tycoon and the Mysterious 20.12.1998](https://dev.to/lutz_leonhardt/rollercoaster-tycoon-and-the-mysterious-20121998-3bj6),
which I wrote off the back of an episode about RollerCoaster Tycoon.

I cannot listen to every episode right away. So this is a fast filter that
puts the questions on my desk.

## Where it comes from

I built this once before, with Cursor, also to try the new Cursor Projects.
[Cursor Projects: a plan rewritten 111 times and read once](https://dev.to/lutz_leonhardt/cursor-projects-a-plan-rewritten-111-times-and-read-once-4j77)
is the writeup of that run. That version runs on my Raspberry Pi and sends its
events to ioBroker, my home automation system. A bit of a misuse, but it
worked, because Pushover was already connected there.

So I rebuilt the workflow in n8n, without the connection to an external
Whisper. In the first version, Whisper processed the audio of the episodes
that have no transcript. Here, such an episode is marked as skipped.

## How it works

Three workflows and two data tables.

`SF Radar` runs every hour. It fetches the RSS feed, turns the XML into JSON
and pulls out the five newest episodes. Every episode it has not seen yet gets
a row with the status `queued` in the data table `sf_episodes`, and its own
execution of `SF Analyze Episode`.

![The canvas of SF Radar: ten nodes in one row, from the schedule to the start of the analysis](docs/screenshots/cropped/sf-radar.png)

`SF Analyze Episode` checks whether the episode has a transcript. If it does,
the workflow downloads it and hands it to an LLM, which extracts the open
questions as structured output. A Code node then checks every quote against
the transcript and drops a question whose quote is not in it. What is left
goes into the data table `sf_findings`, and a push notification goes out.

![The canvas of SF Analyze Episode: two entries, the branch for an episode without transcript, the LLM chain with its model and output parser, the data tables and Pushover](docs/screenshots/cropped/sf-analyze-episode.png)

`SF Error Handler` is the error workflow of the other two. When an execution
fails, I get a push as well.

The first scheduled run picked up the five newest episodes and found 65 open
questions. Four of the five episodes had at least one, so four pushes went
out. The quote check dropped nothing in that run: all 65 quotes were in their
transcripts. To see it reject something, I had edited the model's output by
hand before and added a copy of one question with one word of its quote
replaced. That one was dropped.

![The data table sf_findings with 65 rows: episode, question and the number of the finding](docs/screenshots/cropped/data-table-sf-findings.png)

## How it was built

First I planned the work together with Claude Code and set up this repository.
It holds every piece of code that goes into a node: the code for the Code
nodes, the prompts and the output schema. All of it reaches n8n by copy and
paste, so nothing keeps the two in step on its own.

That is what the export check is for. After a change I download the workflow
as JSON and run `npm test`, to be sure that nothing is out of date. The test
fails when a node holds another text than its source file, when a Code node
reads a node that the workflow does not contain, or when the export still
carries pinned data.

I put the workflows together in the n8n editor myself. No API and no MCP
server reached the instance: I wanted to understand n8n in its basic form. The
nodes of the first three tasks I created by hand. The later ones I pasted onto
the canvas as JSON that Claude Code had prepared from the settings we worked
out, and drew the connections by hand. Either way I developed the workflows
step by step: add a node, execute it, look at what comes out. A kind of
debugging.

Claude Code did the repository side with me: the code, the tests and the
export check. At the end I wired everything together. Three workflows.

Everything went into the task logs. They give an overview of what was built
where, and what the evidence is:

1. [Prepare the transcript of one episode](docs/work/n8n-port/task-log/task-1-prepare-transcript.md):
   the repository setup, the Code node `Prepare Transcript` and the export
   check.
2. [Extract findings with the LLM](docs/work/n8n-port/task-log/task-2-extract-findings.md):
   the model call, with its prompt and its output schema as files.
3. [Verify the evidence of extracted findings](docs/work/n8n-port/task-log/task-3-verify-evidence.md):
   the Code node that drops a finding whose quote is not in the transcript.
4. [Persist the analysis result](docs/work/n8n-port/task-log/task-4-persist-result.md):
   the two data tables.
5. [Send Pushover notifications](docs/work/n8n-port/task-log/task-5-pushover-notifications.md):
   the push for findings and the error workflow.
6. [Read the newest episodes from the feed](docs/work/n8n-port/task-log/task-6-read-feed.md):
   the workflow `SF Radar`.
7. [Hand unseen episodes to the analysis](docs/work/n8n-port/task-log/task-7-hand-over-episodes.md):
   the queue, one execution per episode, and the first scheduled run.

The [spec](docs/specs/sf-research-companion-n8n.md) and the
[plan](docs/work/n8n-port/plan.md) came first.
[docs/improvements.md](docs/improvements.md) lists what is still open.

## What I learned about n8n

A few things that stuck, each with where it comes from:

- **A Code node gets only the data of the nodes its code names.** n8n's code
  runner reads the `$('…')` calls from the code text and requests the data of
  exactly those nodes. A module that takes `$` under another parameter name
  would pass every test in the repository and get no data in n8n. So `$`
  keeps its name, each node name stands as a literal in the call, and the
  export check reads the same calls. This comes from the source of n8n's task
  runner; the run showed that the literal calls get their data.
- **A one-line field turns pasted line breaks into spaces.** Pasted into the
  field Message, the system prompt arrived as one line. Pasted in the dialog
  "Edit Message", it kept its line breaks. Seen on the first paste.
- **RSS Read hands on only the first of several elements with the same
  name.** Every episode with a transcript has two `podcast:transcript`
  elements, one for JSON and one for VTT. With RSS Read, which of them an
  episode gets would depend on their order in the feed. So three nodes read
  the feed instead: HTTP Request, XML and Split Out. Read in the node's
  source and simulated on the real feed, not tried in n8n.
- **Five analyses start at once.** `Start Analysis` runs once per episode and
  does not wait, and the five executions of the first run all started in the
  same second. According to n8n's documentation, the limit on concurrent
  executions does not apply to sub-workflow executions.
- **The Pushover node defaults to Lowest Priority,** which Pushover delivers
  without a notification. Both Pushover nodes are set to Normal Priority.

## What is in the repository

- `workflows/`: one JSON export per workflow.
- `nodes/`, `prompts/`, `schemas/`: the code for the Code nodes, the prompts
  for the LLM chain and its output schema.
- `test/`: the tests and the export check. `npm install`, then `npm test`
  runs them; Node.js 22.18 or newer.
- [docs/n8n-setup.md](docs/n8n-setup.md): the settings of the nodes, and how
  to import the workflows into another n8n instance. The workflows ran on a
  trial instance of n8n Cloud.
- `docs/screenshots/`: the screenshots as taken, and the cropped ones that
  this page shows.
