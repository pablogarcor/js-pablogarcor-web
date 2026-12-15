---
title: "A Dispatcher That Hands Tasks to My Agents"
date: 2026-12-15
slug: "dispatcher-for-ai-agent-tasks"
translationKey: "dispatcher-for-ai-agent-tasks"
author: "Pablo García Ortega"
tags: ["My AI Agent System", "systemd", "Automation", "Claude Code", "Bash"]
description: "How a systemd timer hands my AI agents their tasks: every ten minutes it claims the next ready one and opens an agent session for it, within strict limits."
---

For the first days of my system, the last step was always me. I wrote the task, moved it to *Ready for AI*, and then I opened [Codeman](https://getcodeman.com/), started a session in the notebook and typed something like *"work on task N"*. Then I could leave.

It was only one sentence, but it meant I had to be there to say it. So one of the first tasks of the system, number 18, was a dispatcher. Since then, I move a task to *Ready for AI* and forget about it. If nothing else is running, at most ten minutes later an agent is working on it.

This is the fifth post of the series about my AI agent system, after [why I built it](/delegating-to-ai-agents-without-watching/), [where it lives](/isolated-vm-for-ai-coding-agents/), [the life of a task](/notebook-kanban-life-of-an-ai-agent-task/) and [the rules my agents cannot edit](/rules-ai-agents-cannot-edit/). It is the most technical one.

![Flow diagram of one run of the dispatcher: a systemd timer every ten minutes, a lock so only one run works at a time, the watchdog, a pause check, the limits of one task at a time and five a day, the pick of the first ready task, the claim that moves it to In progress, the launch of an agent session in Codeman and the note of its session id. Early exits do nothing, and a failed launch sends the task back to Review as blocked](dispatcher-run.webp)

## How It Is Built

There are four pieces, all owned by `agent-user`, the user without sudo that runs everything in the VM:

* A systemd timer, `despachador.timer` (*despachador* is dispatcher in Spanish).
* A `oneshot` service that the timer starts.
* A Bash script, `despachar-tareas`, with all the logic.
* A small Node script, `despachador-lanzar.mjs`, that talks to Codeman.

The two units are short. These are the real ones, with the descriptions translated:

```ini
# ~/.config/systemd/user/despachador.timer
[Unit]
Description=Task dispatcher every 10 minutes

[Timer]
OnCalendar=*:5/10
Persistent=false

[Install]
WantedBy=timers.target
```

```ini
# ~/.config/systemd/user/despachador.service
[Unit]
Description=Task dispatcher for the notebook
After=codeman-web.service

[Service]
Type=oneshot
Environment=PATH=%h/.local/bin:/usr/local/bin:/usr/bin:/bin
ExecStart=%h/.local/bin/despachar-tareas
```

`*:5/10` means minute 5 of every hour and then every ten minutes: :05, :15 and so on until :55.

Only one run works at a time. The script takes a lock with `flock -n`, and if another run still has it, it exits without doing anything. A launch can take a few minutes, so this matters.

## What One Run Does

Every run follows the same order:

1. **The watchdog.** First it checks the tasks it launched before. More on it below.
2. **Pause and limits.** If there is a pause file, or if the limits are reached, it stops here.
3. **Pick a task.** The first one in *Ready for AI* whose dependencies are done.
4. **Claim it.** It moves the task to *In progress* before launching anything.
5. **Launch it** in Codeman and note the session id.

Most runs stop at step 2 or 3, because there is nothing to do. That is fine.

This is the part of the script that picks, claims and launches. The variable names are in Spanish, like everything in my notebook, and I translated the comments:

```bash
# 3. Next task: the first one in "Para IA" with no pending dependencies
tarea=$(backlog task list --json -s "Para IA" --ready --max-count 1 | jq -c '.tasks[0] // empty')
[ -n "$tarea" ] || exit 0
id=$(jq -r '.id' <<<"$tarea")
modo=$(jq -r '[.labels[] | select(startswith("agente:")) | sub("^agente:"; "")][0] // "claude"' <<<"$tarea")

# 4. Claim it and launch it
backlog task edit "$id" -s "En curso" >/dev/null
texto="Trabaja la tarea $id siguiendo AGENTS.md. ..."   # the full text is below
if salida=$(node "$HOME/.local/bin/despachador-lanzar.mjs" "$CASE" "$modo" "auto-$id" "$texto" 2>"$ESTADO/ultimo-error"); then
  sid=$(head -n1 <<<"$salida")
  echo "$sid" > "$ACTIVAS/$id"
  log "$id lanzada con $modo en la sesión $sid"
else
  sid=$(head -n1 <<<"$salida")
  error=$(tr '\n' ' ' < "$ESTADO/ultimo-error")
  bloquear "$id" "no se pudo lanzar con $modo${sid:+ (sesión $sid)}: $error"
  exit 1
fi
```

The [Backlog.md](https://github.com/MrLesk/Backlog.md) CLI does the hard part: `--ready` only returns tasks whose dependencies are done. The claim comes before the launch on purpose. Once the task is in *In progress*, no later run will pick it again, even if the launch is slow. And if the launch fails, `bloquear` sends the task back to *Review* with the label *blocked* (`bloqueada`) and the reason in its result, so I see it.

## What the Agent Receives

The agent does not get a long prompt. It gets the same fixed sentence every time, with the task id:

```text
Trabaja la tarea TASK-N siguiendo AGENTS.md. Te la ha asignado el despachador automático y ya está en "En curso": no esperes a Pablo y, si algo no está claro, sigue la sección "Si algo no está claro" de AGENTS.md. No hagas commits en el cuaderno.
```

In English: *"Work on task TASK-N following AGENTS.md. The automatic dispatcher assigned it to you and it is already in In progress: do not wait for Pablo and, if something is not clear, follow the section 'If something is not clear' of AGENTS.md. Do not commit in the notebook."*

That is enough because everything else is written somewhere. The task has the why, the limits and the acceptance criteria. `AGENTS.md` has how to work, what not to touch and how to return the task. The rules even have a section for these sessions: work only on that one task, and leave it in *Review* when you finish or get stuck. I do not need to repeat any of that in the prompt, and if I change a rule, the next session already reads the new one.

## Which Agent

The task decides. If it has a label `agente:codex` or `agente:antigravity`, that agent opens it. Without a label, it is Claude Code.

For Claude Code and Codex, the Node script starts the [MCP](https://modelcontextprotocol.io/) server that Codeman ships, and calls two of its tools. `start_session` opens a session called `auto-TASK-N` in the notebook case and waits up to two minutes until the CLI is ready. `send_prompt` sends the sentence and does not wait for an answer.

Antigravity needed another way. Codeman only starts it without confirmations if that is asked when the session is created, and its MCP tool does not ask for it. So for Antigravity the script creates the session through Codeman's REST API with that option, and then sends the sentence through the MCP. And Antigravity does not say when it is ready, so the script simply waits 20 seconds before writing. It is not elegant, but it works.

The whole launch has a limit of five minutes. If it passes, the launch counts as failed.

## The Limits

The dispatcher launches **one task at a time** and at most five a day.

One at a time sounds slow. It is on purpose. Few tasks at a time are easier to review: my weekly routine says to move between one and three tasks to *Ready for AI*, not ten. And with only one slot, a task that stays in *In progress* blocks everything behind it. That is why my rules insist that an agent never leaves a task there, finished or not.

This is the kanban with one task in *In progress* (`En curso`) that the dispatcher launched, with *Ready for AI* (`Para IA`) already empty:

![The Backlog.md kanban in Spanish, in dark mode: Para IA with no tasks, En curso with one task about the My 2024 goals post not being indexed by Google, launched by the dispatcher, Revisión empty and Hecho with 62 finished tasks](kanban-in-progress.webp)

The daily limit counts the lines with *launched* (`lanzada`) in the log of today. Failed launches do not count, and the counter starts again at midnight.

## The Watchdog and Its Blind Spot

Each launched task leaves a small file in `activas/` with the id of its Codeman session. At the start of every run, the watchdog looks at each one:

![Diagram of the three cases of the watchdog for each launched task: if the task is no longer In progress, it frees the slot; if it is still In progress but its Codeman session is gone, it sends the task to Review with the label blocked; if it is still In progress and the session exists, it does nothing, which is its blind spot, because a working agent and a stuck one look the same](dispatcher-watchdog.webp)

And here is the honest part. For the watchdog, a task is stuck only if **its session has disappeared**: Codeman restarted, or I closed it. An agent waiting for a permission, or one that ran out of usage, still has its session open. The watchdog sees nothing wrong, the task keeps the only slot, and nothing else is launched until I look at it.

There are other gaps I know about:

* The dispatcher never closes sessions. The `auto-TASK-N` sessions stay in Codeman until I close them.
* The log file, `registro.log`, is never rotated. It is small, but it grows forever.
* With `Persistent=false`, if the VM is off at :25, that run is lost. The next run does the same work anyway, so in practice it is only a delay.
* It does not take a snapshot of the VM before launching, although the original task asked for it. That story goes in the last post.

The log is one line per event. These three lines have the real format and made-up ids:

```text
2026-11-20 09:15:03 TASK-41 lanzada con claude en la sesión 7f3e9c12-4b8a-4d6e-9a51-2c0b8e6d1f47
2026-11-20 09:45:03 TASK-41 ha salido de En curso
2026-11-20 10:25:04 TASK-42 BLOQUEADA: la sesión de Codeman 0c5d7e21-9f4b-4a3c-8e16-b2d4f6a8c0e9 se cerró con la tarea aún en En curso. Revisa lo hecho antes de volver a lanzarla.
```

## How I Tested It

I tested it with the same small task for each agent: *"write the current date and time in the result and move the task to Review. Do not touch any file."*

The three of them did it, and each one in its own way. Claude wrote the date and also showed the exact `date` command it used, so I could check it. Codex went one step further and set the time zone explicitly in the command, instead of trusting the default of the VM. Antigravity also checked with `git status` that it had not touched any file. Its test is my second attempt with it: the first test task for Antigravity is archived.

After that, I left it running. Between the 29th of October and the 9th of November the timer ran 1,588 times, and none of those runs failed. Most of them, of course, had nothing to do.

## How to Stop It

Three ways, from softer to harder:

```sh
# no new launches; the watchdog keeps running
touch ~/.local/state/despachador/pausa

# nothing runs until the next boot
systemctl --user stop despachador.timer

# off, also after a reboot
systemctl --user disable --now despachador.timer
```

To resume, remove the file, `start` the timer or `enable --now` it again. None of them stops the sessions that are already open. Those keep working until they finish or I close them.

## Conclusion

The dispatcher is the smallest piece of the system: two units, a Bash script and a bit of Node. But it is the one that changed how I use it. Before, delegating a task still meant opening a session. Now it means moving a card.

It is not perfect, and its blind spot is real. For me it was worth it.
