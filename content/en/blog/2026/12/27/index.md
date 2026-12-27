---
title: "Fixing a Stuck Key on a ThinkPad T14 Gen 5"
date: 2026-12-27
slug: "fix-stuck-key-thinkpad-t14-gen-5"
translationKey: "fix-stuck-key-thinkpad-t14-gen-5"
author: "Pablo García Ortega"
tags: ["Lenovo", "ThinkPad", "Laptop Repair", "Keyboard", "DIY"]
description: "How I fixed the I key of my second-hand ThinkPad T14 Gen 5, which did not go all the way down, with a plastic pick and compressed air."
---

I bought a second-hand Lenovo ThinkPad T14. Everything looked fine until I tried to type a password and saw that the letter I was not working well.

A password is a very good keyboard test. It does not forgive a single letter.

Yes, I know. After [the dead TV board](/fix-lg-oled65cx5lb-main-board/) I wrote here that you should not buy anything second hand at all. I did not listen to myself.

The key did not go all the way down, and some presses were lost. Just by looking at it, you could not tell. It was exactly like the others:

![Keyboard of my ThinkPad T14 Gen 5 with the faulty I key marked in yellow, looking the same as the keys around it](thinkpad-t14-keyboard-i-key.webp)

In the end I fixed it without opening the laptop and without buying any part. My laptop is the Gen 5 with Intel, type 21MM.

## Before Touching Anything

There are two things to check before going near a key with a tool.

The first one is the battery. If the laptop wobbles on a flat table, the bottom cover is bulging or the touchpad is raised, the battery may be swollen. In that case turn it off, do not charge it and **do not press or poke anything**. The key is not your problem anymore.

The second one is the warranty. You can check it on the [Lenovo website](https://pcsupport.lenovo.com/us/en/products/laptops-and-netbooks/thinkpad-t-series-laptops/thinkpad-t14-gen-5-type-21ml-21mm/warranty) with the serial number from the label on the bottom. According to Lenovo, the warranty [goes with the machine, not with the owner](https://support.lenovo.com/ag/en/solutions/ht117676), so a second-hand laptop can still have it. If yours does, asking for the repair is the sensible option, because a pin that you break yourself may not be covered.

> Turn the laptop off completely, not just suspended, and unplug the charger. The plastic pins under the key are small and fragile, so if something needs force, stop.

## The Tools

I needed very little:

- A thin plastic pick
- Compressed air
- A flashlight (the one on the phone is enough)
- Dry cotton swabs

My repair kit also has a plastic lever with a hook at the end. It looks more professional, but it is better to leave it in the box. It is thicker, and the hook can force the mechanism under the key. The same goes for anything made of metal.

![Two blue plastic tools side by side: a thin pick, which is the right one for this repair, and a thicker lever with a hook, which is not](plastic-pick-and-hooked-pry-tool.webp)

## The Easy Fix That Did Not Work

First I tried the lazy option: short bursts of compressed air around the edges of the key, pressing it several times.

It was not enough. The key had to come off.

## Taking the Key Off

The order matters here. The key comes off from the top:

1. Put the pick 2 or 3 mm under one of the **top corners**, without reaching the center.
2. Lever gently until it clicks.
3. Do the same on the other top corner.
4. Tilt the key towards you and take it out.

Do not start from the bottom, because the lower clips are not made to be pulled out. [This iFixit guide](https://www.ifixit.com/Guide/Lenovo+Thinkpad+Keyboard+Cleaning/140548) explains it too, although it is for ThinkPad keyboards in general and not for the Gen 5.

![Diagram of the I key showing the order of the corners: to take it off, lift the two top corners and tilt it out; to put it back, press the top corners first and then the bottom ones](remove-and-refit-key-order-diagram.webp)

This is for normal keys. The big ones (space, Enter, Shift, Backspace) can have a metal bar and come off in a different way, and I did not touch them.

Under the key there are two things. The white plastic is the scissor, which keeps the key level while it goes up and down. The circle in the center is the rubber dome, which registers the press and pushes the key back up.

![The gap left by the I key, with the white plastic scissor and the rubber dome in the center labelled](thinkpad-key-removed-scissor-rubber-dome.webp)

## Finding the Problem

With the key out, I checked three things:

1. **The scissor.** I pressed it next to each of the two lower pins. The right side went down. The left side did not.
2. **The rubber dome.** I turned the laptop on and pressed the dome with a dry cotton swab. It worked well, so the keyboard itself was fine. Then I turned the laptop off again.
3. **The pins.** Both were in one piece. If one is broken, you need a new scissor or a new keyboard.

So there it was. The left side of the scissor stayed partly raised:

![The scissor of the I key seen from an angle, with an arrow pointing to the left side, which did not go down](thinkpad-scissor-left-side-stuck.webp)

And with one side up, the key cannot go all the way down:

![Diagram comparing a normal key, where both sides go down and press the rubber dome, with my I key, where the left side stays up and some presses are lost](stuck-scissor-key-diagram.webp)

## The Broken Pin That Was Not Broken

For a moment I thought it was worse. In my first photo of the gap, the left pin seemed to be missing:

![Close-up of the scissor with a red circle on the lower left corner, where the pin seems to be missing, and a green circle on the right corner, where the pin is visible](thinkpad-scissor-misleading-photo.webp#narrow)

It was only the photo. I took another one from directly above, with better light, and both pins were there.

So before ordering a new keyboard, take a second photo.

## Freeing the Scissor

This is the part that fixed it:

![The scissor seen from above, with a red arrow showing where to insert the pick under the lower edge, both pins circled in yellow and a warning not to touch the upper side](thinkpad-scissor-where-to-insert-pick.webp)

1. Put the pick 1 or 2 mm under the **lower edge** of the scissor, where the red arrow is, without touching the rubber dome.
2. Lift that edge as if it were a lid. The upper side is hooked to the metal pieces, so it does not move. That is normal, **do not lift it**.
3. Light up the space underneath and blow air, holding the scissor with a finger so it does not fly away.
4. Lower it and press next to each pin. Both sides should go down the same.

And... the left side went all the way down again.

I cannot say exactly what the cause was, because I never saw any dirt. Most likely there was something tiny under the scissor, or it was not seated well.

If yours is still stuck after this, stop there. Do not take the scissor apart or try to straighten the metal hooks. At that point it is the warranty or a new keyboard.

## Putting the Key Back

First check that the clips of the key are clean and in one piece. Then, with the scissor down, place the key on top, centered and with the curved edge towards you.

Press the top corners until they click, and then the bottom ones until they click too. If it does not go in with little force, lift it and align it again.

To know if it is really fixed:

- It is at the same height as the keys around it and does not wobble.
- It goes all the way down from the center and from the four corners.
- It types one letter per press, around 20 times in a row.

Mine worked again.

## If It Fails Again

With warranty, I would ask Lenovo for a new keyboard. If the laptop was sold in another country, first confirm that the coverage is valid in yours and which keyboard layout they would send.

Without warranty, the whole keyboard can be replaced. Lenovo explains it in its [guide for the T14 Gen 5](https://download.lenovo.com/manual/thinkpad_t14g5_t16g3_p14sg5/ug/html_en/en/Remove_the_keyboard_(task).html), and it starts by loosening the screws that hold it.

## Conclusion

One key failing on a laptop you just bought looks like a bad purchase. In my case it was a small piece of plastic with one side up, and the repair was a pick, some air and a bit of patience.

And now, when a password is wrong, it is my fault again.
