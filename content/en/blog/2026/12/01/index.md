---
title: "From My Phone to an Agent: The Life of a Task"
date: 2026-12-01
slug: "notebook-kanban-life-of-an-ai-agent-task"
translationKey: "notebook-kanban-life-of-an-ai-agent-task"
author: "Pablo García Ortega"
tags: ["My AI Agent System", "SilverBullet", "Backlog.md", "Markdown", "Productivity"]
description: "How I go from an idea written on my phone to a task an AI agent can finish alone: one Markdown notebook, a kanban, five states and a written answer."
---

A lot of my tasks start as one line written on the phone, while I am waiting for something. *Check the Spanish sitemap*, the tag of the project, and that is it. Some days later that line is a task, an agent has worked on it, and I am reading its result on the laptop.

Between those two moments there is no chat and no open session. There is a notebook, a kanban and a few rules about who moves what.

This is the third post of the series about my AI agent system, after [why I built it](/delegating-to-ai-agents-without-watching/) and [where it lives](/isolated-vm-for-ai-coding-agents/).

![Diagram of the life of a task in five states: Backlog, which agents never touch; Ready for AI, set only by me; In progress, set by the dispatcher every 10 minutes; Review, where the agent always returns it, with the labels question and blocked; and Done, set only by me. An arrow goes from Review back to Ready for AI when I answer in the task](agent-task-lifecycle.webp)

## One Repository, Two Views

The notebook is one git repository of Markdown files: my notes, the documentation of each project and the tasks, all together.

For notes I use [SilverBullet](https://silverbullet.md/), a web app that edits Markdown pages and works fine in the phone browser. For tasks I use [Backlog.md](https://github.com/MrLesk/Backlog.md), which keeps every task as a Markdown file with frontmatter and comes with a web kanban. The agents use Backlog.md too: Claude Code and Codex through its [MCP](https://modelcontextprotocol.io/) server, and Antigravity through the `backlog` CLI, which does the same.

Since everything is Markdown, SilverBullet indexes the frontmatter of the task files, and a note can ask "which tasks are in Review?" and get a live list.

The notebook is in Spanish, so the screenshots are in Spanish too. The five states are *Backlog* (`Pendiente`), *Ready for AI* (`Para IA`), *In progress* (`En curso`), *Review* (`Revisión`) and *Done* (`Hecho`).

## The Autocommit

I do not commit by hand, and the agents are told not to commit in the notebook either. A systemd user timer runs this script every 10 minutes:

```sh
#!/usr/bin/env bash
set -euo pipefail
cd /srv/repos/notebook
exec 9>/tmp/notebook.lock
flock -n 9 || exit 0
git add -A
git diff --cached --quiet && exit 0
git commit -qm "notas: $(date +%F_%H%M)"
git pull --rebase -q
git push -q
```

`flock` makes sure two runs never overlap. GitHub is the backup of the notebook: if the VM dies, I lose 10 minutes at most.

`git add -A` means everything that is not ignored goes to GitHub. Obvious when you read it. Less obvious the day I found a file there that should not be, but that story is for the last post.

## A Project Is a Folder

The structure is boring on purpose:

```text
notebook/
├── AGENTS.md              # the rules for every agent
├── inbox.md               # one line per idea
├── backlog/
│   └── tasks/             # one Markdown file per task
└── proyectos/
    └── blog/
        ├── README.md      # the project card
        ├── docs/          # what agents and I write about it
        └── adjuntos/      # screenshots, exports, attachments
```

The `README.md` of each project is its card: what it is, its goals, its decisions, its documentation and its tasks, as a SilverBullet query. Every task has the label `proyecto:<folder>`, so the agent knows which card and docs to read first.

## Five States, and Who Moves Each One

1. **Backlog.** A task is born here, from the kanban or from the inbox. Agents never touch it.
2. **Ready for AI.** I move it here when it has a description, limits and acceptance criteria. Only me.
3. **In progress.** The dispatcher takes it, moves it here and opens an agent session for it. That is the topic of a later post.
4. **Review.** The agent always brings it back here. Finished, or with the label *question* (`pregunta`) if it needs an answer, or *blocked* (`bloqueada`) if it could not finish.
5. **Done.** Only me, after I check the result.

The most important rule is in the middle: **a task never stays in In progress.** If the agent stops for any reason, an error or the usage limit, it writes how far it got and gives the task back. The next task waits until then, so one silent agent blocks everything. I prefer that to a pile of half-done tasks.

## How I Write a Task

The title says the result, not the action. *"The blog's sitemap only lists URLs that exist"* is better than *"fix the sitemap"*, because it tells the agent when it is done.

The description has the why, what I already decided, the limits and the acceptance criteria. This is an invented one, but it looks like the real ones:

```markdown
---
id: TASK-99
title: The Spanish sitemap lists every Spanish post
status: Pendiente
labels:
  - proyecto:blog
---

## Description

Some Spanish posts may be missing from /es/sitemap.xml. Check it and fix it if needed.
Do not change the URL of any published post. No new dependencies.

## Acceptance Criteria
- [ ] #1 Every post under content/es/ is in /es/sitemap.xml of the build
- [ ] #2 No URL of a published post changes
- [ ] #3 The Hugo build ends without WARN or ERROR
```

The agent writes a short plan in the task, works, and leaves a result that proves each criterion: not "done", but which command it ran and what came out. It is what I learned [studying physics with ChatGPT](/passing-math-heavy-physics-subject-with-chatgpt/): clear instructions, real limits, and ask it to show where things come from.

A real one from this blog, the 404 page, waiting in *Review*:

![Detail view of a task in the Backlog.md kanban, in Spanish: the task about a custom 404 page for the blog, with its description, modified files, documentation, three acceptance criteria checked and a five step plan, and on the right its status, type, label and priority](kanban-task-detail.webp)

And its result:

![Result of the same task in the kanban, in Spanish: what the agent changed in the blog templates, how it tested it with the Hugo build and a local server, one line of proof for each acceptance criterion, and a note saying it still has to be confirmed in the preview of the pull request](kanban-task-result.webp)

The last line is my favourite part. The agent says it tested against a local server that imitates the hosting, not the real one, and that I still have to check the preview. What is proven and what is not.

## Answering an Agent

When a task comes back with *question*, I answer in the task itself. I add a section at the end of the description, with the date and the answers numbered like the questions:

```markdown
## Respuesta de Pablo (2026-10-27)
1. Hugo: download the official binary. No Docker.
2. Base branch: origin/main. The pull request goes against main.
3. Do not touch scripts/build-web.sh. Create a task in Backlog for it.
```

Then I remove the label and move the task back to *Ready for AI*, and the agent continues from what is already written. That one is translated from one of the first tasks that asked me something, the `AGENTS.md` of this blog's repository. If an answer is a norm for the whole project, I say so, and the agent copies it to the decisions of the project card.

It is not always clean. Once I left in my answer a note from the example I was copying: *"or without www, whatever is true"*. The agent checked the real host and told me the note looked like a leftover. It was.

## The Inbox From My Phone

The inbox is a page with one line per idea and the tag of the project:

```text
- [ ] check that the Spanish sitemap has every Spanish post #blog
- decided: technical posts say the version of the tools #decision #blog
```

![The inbox page of SilverBullet in a narrow phone view, in Spanish, with one idea for a blog post tagged #blog, and below it the pages that link to the inbox](inbox-on-phone.webp#narrow)

Once a week I empty it with `/vaciar-inbox` in a Claude session, in two phases. First, the agent proposes a numbered table: each line is a task, a note, a decision, something to delete or a doubt, with where it goes. It writes nothing yet. Then I answer something like *"apply all except 4"*, and only then it creates the tasks in *Backlog*, adds the notes and decisions to their cards and removes the applied lines. The instructions are a file in the notebook, so Codex and Antigravity can follow them too.

While the agent applies the changes, I do not write in the inbox from SilverBullet. If both edit the page at the same time, one version is lost.

## Documents That Say If They Are Still True

Every document in `docs/` starts with the same small header:

```yaml
---
tipo: guía
revisado: "2026-11-06"
fuente: where the content comes from
estado: vigente
---
```

`tipo` is the kind of document (reference, guide, audit, data or historic), `revisado` the last time someone checked it is still true, `fuente` where it comes from, and `estado` if I can trust it: current, outdated, draft or frozen. When an agent reviews a document, it updates the header, and if a part is not true anymore it marks it outdated and says which part.

The home page of SilverBullet uses all of this. It shows what is my turn (questions first, then reviews, then the inbox), what is with the agents and, for each project, its goal and its tasks by state:

![Home page of my notebook in SilverBullet, in Spanish: what is my turn, with no questions, one task to review about the 404 page and the inbox with one idea; an empty list of tasks with the agents; and the projects blog, cv and sistema, each with its goal and the number of tasks in each state](notebook-home-dashboard.webp)

When I took the screenshot no task was with the agents, so the query just says `nil`. Not pretty, but true. Below there is also a map of the documentation by type and state, left out of the screenshot. That is how my monthly review finds the documents with more than 30 days without a check.

## Conclusion

None of this is special software: Markdown files, a few queries and a timer. What makes it work is that every task carries what the agent needs, and every answer stays written in the same place.

Even this series started like that. Its index was a task: an agent read my notes and proposed six posts, I answered its questions, and each post became a task.

This one too.
