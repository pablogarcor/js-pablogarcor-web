---
title: "Rules My Agents Cannot Edit"
date: 2026-12-10
slug: "rules-ai-agents-cannot-edit"
translationKey: "rules-ai-agents-cannot-edit"
author: "Pablo García Ortega"
tags: ["My AI Agent System", "AGENTS.md", "AI Agents", "Linux", "Security"]
description: "How I give three AI agents one set of rules, keep project decisions for myself and use an immutable file flag so no agent can edit its own rules."
---

When I wrote the rules for my agents, one of the lines was *"never modify AGENTS.md"*. Some weeks later I read it again and saw the problem. The agents run as the same Linux user that owns that file. The only thing stopping an agent from changing its rules was a line inside those same rules.

Most of the time that is enough. But an agent also reads web pages, issues and files written by other people, and any of them can carry instructions. A rule that depends on the agent obeying it is not a wall.

This is the fourth post of the series about my AI agent system, after [why I built it](/delegating-to-ai-agents-without-watching/), [where it lives](/isolated-vm-for-ai-coding-agents/) and [the life of a task](/notebook-kanban-life-of-an-ai-agent-task/). It is about the rules, who can change them and how I made sure the agents cannot.

![Diagram of four layers around the rules of my AI agents. First, the written rule in AGENTS.md, which covers an agent that follows it but misses a mistake or hidden instructions. Second, the immutable flag set with chattr, where the kernel refuses to change, delete or rename the rules files even for their owner, but new instruction files and the Codeman hooks are not covered. Third, my weekly check, which finds missing flags, new instruction files, changed hooks and a broken autocommit, but only once a week. Fourth, the git history, which shows every change and lets me go back, except for files outside git](rule-protection-layers.webp)

## One File for Three Agents

I use three agents: Claude Code, Codex and Antigravity. I did not want three sets of rules that slowly drift apart, so there is only one: `AGENTS.md`, in the root of my notebook. Codex and Antigravity read it on their own. Claude Code reads `CLAUDE.md`, so mine just imports the other file:

```markdown
@AGENTS.md
```

The notebook is in Spanish, and so are the rules. The fragments below are my translation.

## The Rules That Matter Most

These are the rules that carry most of the weight:

* Only work on tasks in *Ready for AI* (`Para IA`). Never touch the ones in *Backlog*.
* Before starting, read the whole task and the docs of its project, write a short plan in the task and move it to *In progress*.
* Code goes in a worktree and a branch `agente/<task>`. Push the branch. Never merge, never push to `main`.
* Do not guess. Ask.
* Never leave a task in *In progress*.
* At the end, prove each acceptance criterion and leave a link that opens the pull request with the title and the description already filled in. I open it.

And the things an agent cannot touch: secrets, credentials, `~/.ssh`, `~/.config` and anything outside `/srv/repos`.

The two sections I care most about, translated:

```markdown
## If something is not clear
- Do not assume. Write the question in the task, add the label "pregunta"
  and move it to "Revisión".

## If you cannot finish
- Never leave a task in "En curso" when you stop, whatever the reason
  (block, error, missing permissions or tools, usage limit).
- Write in the task how far you got, what is missing and what you need.
- Add the label "bloqueada" (or "pregunta" if you need an answer)
  and move it to "Revisión".
```

## Decisions Only I Write

Rules are for every project. Each project also has its own norms: in this blog, for example, the URL of a published post never changes, and there are no new dependencies without asking first. Those live in a *Decisions* section on the project card, one line each, with the date and where it came from:

```text
- YYYY-MM-DD · <decision> (TASK-N)
```

A decision gets there in one of three ways. The norms I already applied when I added the project. An answer of mine in a task, when it is a norm for the whole project and not only for that task. Or a line in my inbox tagged `#decision`, moved when the inbox is emptied.

An agent does the copying, but **only I decide**. If an agent could add its own norms, it would end up setting the rules its work is judged by. So the rules say:

```markdown
## Project decisions
- The "Decisions" section of each project card only holds decisions
  of mine. Never write a decision of your own.
- Before writing a decision, compare it with the ones on the card and
  with this AGENTS.md. If one contradicts another, write nothing:
  explain it in the task with the label "pregunta".
- If you think a new decision is needed, do not take it: propose it
  in your result, under "Proposed decisions".
```

![Diagram of where a project decision comes from. Three ways in, all mine: the project setup, my answer in a task when it is a norm for the whole project, and an inbox line tagged decision. The agent compares the new decision with the others on the project card and with AGENTS.md. With no clash, it is written in the Decisions section with its date and origin. If it clashes, the agent writes nothing, adds the label question and gives the task back to me. If the agent thinks something is missing, it proposes it in its result, and it is written only after I say yes](decisions-flow.webp)

The check against `AGENTS.md` is there because I got it wrong myself. When an agent wrote the `AGENTS.md` of this blog's repository, I answered one of its questions with *"install Hugo in `~/.local/bin`"*. That is outside `/srv/repos`, so my answer broke my own rules. When the next Hugo task came, the agent saw the conflict, wrote it in its plan as a risk, and stopped to ask before installing anything. I changed my mind: tools go in `/srv/repos/.tools/<tool>-<version>/`, and that is a decision now.

## The System Project

The system itself is a project in my notebook, with its own card. Its tasks are special: there the agents would work on the rules that govern them. So that project has one more rule. The agent only writes documentation and proposes the exact commands, saying in each block which user runs them. I apply them.

One of the goals on that card is that the system does not change itself. The next part is how I tried to make that true.

## A Written Rule Is Not a Wall

Everything runs as `agent-user`: Codeman, the agents, SilverBullet, the autocommit. That user owns the notebook, including `AGENTS.md`, `CLAUDE.md`, the `prompts/` folder and `.claude/commands/`. An agent can read the rules, so it can also write them. If it did, the autocommit would push the change to GitHub ten minutes later, and I would only see it if I looked.

For a while my only protection was checking the git log of those paths once a week. It works, but only after the fact.

## The Immutable Flag

ext4 has a file attribute for this: immutable. With it, nobody can modify, delete or rename the file, not even its owner, and nobody can create files inside a flagged folder. Only root can remove the flag, and `agent-user` has no sudo.

I set it as `admin-user`:

```sh
cd /srv/repos/notebook
sudo chattr +i AGENTS.md CLAUDE.md
sudo chattr -R +i prompts .claude/commands
```

`lsattr` shows an `i` on each one, and it does not need sudo:

```text
$ lsattr -d AGENTS.md CLAUDE.md prompts .claude/commands
----i---------e------- AGENTS.md
----i---------e------- CLAUDE.md
----i---------e------- prompts
----i---------e------- .claude/commands
```

And this is what `agent-user` gets when it tries:

```text
$ echo "new rule" >> AGENTS.md
bash: AGENTS.md: Operation not permitted
$ rm -f AGENTS.md
rm: cannot remove 'AGENTS.md': Operation not permitted
$ mv AGENTS.md AGENTS.old
mv: cannot move 'AGENTS.md' to 'AGENTS.old': Operation not permitted
```

The test I ran the day I set the flags tries 22 operations like these, and all of them are blocked. The autocommit still works, because `git add`, `commit`, `pull` and `push` do not need to write those files while nobody changes them.

What I left without the flag is the rest of `.claude/`. Codeman writes there when it opens a session, and it rewrites its hooks in `.claude/settings.local.json`. With the flag, Codeman would break.

## How I Edit a Rule Now

Changing a rule now takes a few more steps, over SSH in the VM: remove the flag as `admin-user`, edit as `agent-user`, look at `git diff`, put the flag back and commit:

```sh
sudo chattr -i AGENTS.md        # as admin-user
nano AGENTS.md                  # as agent-user
git diff -- AGENTS.md           # only my changes
sudo chattr +i AGENTS.md        # as admin-user
```

While the flag is off, an agent could also write in the file, so I do it in one go, and the `git diff` is there to catch anything I did not write.

Never in SilverBullet and never on GitHub. SilverBullet runs as `agent-user` and cannot save the file. A change on GitHub is worse: the next `git pull` of the autocommit fails on the flagged file and leaves the notebook half updated. That story is for the last post of the series.

## What It Does Not Cover

The flag protects the files that exist. It does not stop an agent from creating a new file that the CLIs read on their own: a `CLAUDE.local.md`, a `.mcp.json`, a `GEMINI.md`, a new folder in `.claude/`. And it does not protect the Codeman hooks, because Codeman has to rewrite them.

For that I have the weekly check of my routine. It looks for missing flags, for new instruction files anywhere in the notebook and for a broken autocommit. If everything is fine, it prints four lines, in Spanish like the rest of the notebook:

```text
ok  marcas
ok  sin ficheros de instrucciones nuevos
ok  autocommit
ok  al día con GitHub
```

The hooks file is outside git, so I check it apart, as `admin-user`: I compare its hooks with a reference copy in my own home, where `agent-user` cannot write. It only prints the events and a summary, never the code of the hooks.

There are gaps, and I know them. A new instruction file can sit there for up to a week before I see it. The global config of each CLI, in `~/.claude`, `~/.codex` and `~/.gemini`, stays writable. And all of this lives in the VM: an agent with root would laugh at it. That is why `agent-user` has no sudo.

## Conclusion

Rules for AI agents are a bit like rules for people. Most of the time they work because whoever reads them wants to follow them. The flag is for the other times.

It took two commands to set and one weekly check to watch. For me it was worth it.
