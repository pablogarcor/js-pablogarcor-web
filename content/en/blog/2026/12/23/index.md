---
title: "What Went Wrong Building My AI Agent System"
date: 2026-12-23
slug: "what-went-wrong-building-ai-agent-system"
translationKey: "what-went-wrong-building-ai-agent-system"
author: "Pablo García Ortega"
tags: ["My AI Agent System", "AI Agents", "Lessons Learned", "Self-Hosting"]
description: "What went wrong in the first two weeks of my AI agent system: a snapshot that never existed, a secret in git, rules that clashed, and what I changed."
---

On the 9th of November, almost two weeks after I started my agent system, I spent the day closing tasks. Three of them were about the system itself, and in all three the interesting part was not what I asked for. It was what was wrong and nobody had seen.

This is the last post of the series, after [why I built it](/delegating-to-ai-agents-without-watching/), [where the agents live](/isolated-vm-for-ai-coding-agents/), [the life of a task](/notebook-kanban-life-of-an-ai-agent-task/), [the rules they cannot edit](/rules-ai-agents-cannot-edit/) and [the dispatcher](/dispatcher-for-ai-agent-tasks/). Several of them promised "that story is for the last post". So here they are, with what happened, why, and what I changed.

![Timeline of the first two weeks of my AI agent system, from the 27th of October to the 9th of November. Below the line, what I built: the notebook, the kanban and the blog project on the 27th, the system project and the inbox on the 28th, the first dispatcher tests with the three agents on the 29th, a header for every document and the preview links fix on the 6th of November and, on the 9th, the immutable rules, the dispatcher guide and new credentials. Above it, the mistakes of this post: a secret pushed to git, two rules that clashed and scripts that the agents cannot run on the 27th, stale Codeman hooks on the 28th, a criterion that only a pull request preview can check on the 6th and, on the 9th, the snapshot that never existed, the autocommit loop found in a test and the secret found and renewed](agent-system-timeline.webp)

## The Snapshot That Never Existed

When I created the task for the [dispatcher](/dispatcher-for-ai-agent-tasks/), I wrote that it should take a snapshot of the VM before launching anything. Later, my process document and my monthly routine said that it did. I never checked.

On the 9th, an agent wrote the guide of the dispatcher from its code: I copied the scripts into the notebook, without secrets, and asked for the file and the line behind every fact. The section about the snapshot was short. No script calls Proxmox. No `qm`, no `pvesh`, nothing. And it could not: from inside the VM, without sudo and with Proxmox behind the firewall, there is no way to snapshot the VM itself. That is exactly the isolation I wanted.

Nobody lied on purpose. My documents repeated the task, not the code. They already had a small header with a `fuente` (source) field, and the source of that paragraph was the task that asked for the feature.

Making it real would mean giving the VM a token for the Proxmox API, against the whole idea of isolating it. So, for now, the only snapshots are the ones I take by hand. **A document that says how something works has to come from the thing itself**, and say which line.

## A Secret in Git

My notebook has an [autocommit](/notebook-kanban-life-of-an-ai-agent-task/): every ten minutes, `git add -A`, commit and push to a private GitHub repository. The notes app, [SilverBullet](https://silverbullet.md/), keeps a small file in the root of the notebook with the key it uses to sign login sessions and a hash of its login settings. Nothing in `.gitignore` covered it. On the first evening, the autocommit pushed it.

I did not find it. An agent saw it on the 9th while it was working on the immutable rules, and wrote it in its result as a finding outside its task. Anyone with that key could make a valid session and enter my notes without a password.

The fix was another task. First take it out of git and ignore it, and only then renew, because if you renew first the autocommit uploads the new key ten minutes later. Then the renewal went wrong twice. Changing the password and restarting the service did not regenerate the file, so I had to delete it and start the service again. And the two passwords I had generated with `openssl` were printed in the terminal and pasted into a Codeman session, and the user of the agents can read its transcript. I renewed it again, with a password created in my password manager that never touched the terminal.

I left the history as it was. Rewriting it means a force push and removing the protection of `main`, and everything in it was already renewed. Now my weekly routine lists any file in git whose name looks like a credential, without showing its content.

**An autocommit uploads everything that you do not ignore explicitly.**

## Protecting the Rules Broke the Autocommit (In Theory)

In the [rules post](/rules-ai-agents-cannot-edit/) I made `AGENTS.md` and friends immutable with `chattr +i`. Before applying it, the agent that wrote the guide tested what happens if a protected rule changes on GitHub. It did it in a test repository, with a folder without write permission instead of the real flag, so its error said `Permission denied`. With the real flag, the guide expects this:

```text
error: unable to unlink old 'AGENTS.md': Operation not permitted
error: could not detach HEAD
```

The bad part is what happens before the error:

![Diagram of the loop that breaks the autocommit when a protected rule is edited on GitHub: the rule changes on GitHub, git pull --rebase fails with unable to unlink because of the immutable flag, other notes are already reverted on disk to the GitHub version, ten minutes later git add -A commits that state and the pull fails again, every ten minutes and without pushing anything. The way out is to edit the rules only by SSH in the VM](autocommit-immutable-loop.webp)

In the test, a note edited in the VM went back to its old version, and a note written during the failure disappeared from the disk. It only stayed in one of the commits.

It never happened for real. The decision is simple: the rules are edited only by SSH in the VM, never in SilverBullet and never on GitHub. The weekly check also looks for a failed autocommit. The recovery has seven steps, and I hope I never need them.

## My Own Rules Disagreed

This one is told in the [rules post](/rules-ai-agents-cannot-edit/): I answered an agent *"install Hugo in `~/.local/bin`"*, and my own rules said not to touch anything outside `/srv/repos`. In the next Hugo task, the agent saw the clash and stopped to ask. Now an agent compares a decision with the others and with `AGENTS.md` before writing it.

When that happens, the task comes back to *Review* with the label *question*. This is how it looks on my board. I recreated the card for this post:

![Part of the Backlog.md kanban, in Spanish and in dark mode: the Review column (Revisión) with one card about the blog building with the Hugo version that the repository asks for, with the labels proyecto:blog and pregunta, which means question, and none of its two acceptance criteria checked. On the right, the Done column (Hecho) with 64 tasks](kanban-review-question.webp)

In that same task, the agent also fixed a script from another task. A good change, and I accepted it, but my answer ended like this (translated):

```markdown
## Respuesta de Pablo (2026-10-27)
5. I accept here the change of -it in build-web.sh. Write it in TASK-14 as done
   inside TASK-11 and move it to Review.
In the future, do not mix in a task changes that belong to another: write them down.
```

## Agents Cannot Check What They Cannot Run

There is no Docker in the [VM](/isolated-vm-for-ai-coding-agents/), on purpose. But the blog scripts use Docker. So when an agent fixed the build script, and later when another one moved the build to the official Hugo image, they could only build with the Hugo binary of the same version and write that the image was not tested. Checking it was left for me.

The same with the previews. Each pull request gets a preview of the blog in Azure, but only when the pull request exists, and I open them. When an agent fixed the links so the preview does not send you to production, it could not click them. It wrote that in the result instead of checking the criterion.

That is the behaviour I want. But the criterion was badly written: **each acceptance criterion should say who can check it**. Now some of mine end with *"or explain in the result why it cannot be checked"*.

## Smaller Ones

* **The watchdog does not see a stuck agent.** It was in the [dispatcher post](/dispatcher-for-ai-agent-tasks/): an agent waiting for a permission keeps the only slot. What I have is the rule that a task never stays in *In progress* and my eyes on the home page.
* **Codeman hooks got old.** Codeman only writes them when a case has no settings file, so after an update the old cases kept the old hooks. A small script now regenerates them after every update.
* **A symlinked case disappeared.** It worked the first time, and then Codeman stopped listing it. A bind mount fixed it.
* **Quotes from the phone.** Paste a query from the phone and its quotes become typographic. SilverBullet answers with `Parse error`.
* **Two Hugo versions.** My notes about the blog said one Hugo version and the repository already used another. Now my blog tasks say: if they disagree, the repository wins.

## Conclusion

What is still open:

* **One user for everything.** The agents and SilverBullet share it, so technically an agent can read what my rules forbid. It is still an open risk.
* **Quality checks on pull requests.** I archived that task. If I build it one day, I will decide again if the agents can use `gh`.
* **Real backups.** Today there are snapshots I take by hand and no backup job, and the disks of the VM are on a single NVMe.

Most of the mistakes in this post were mine, not the agents'. The AI makes mistakes like we do, and that is why the system is built so I review and decide.

And that's it.
