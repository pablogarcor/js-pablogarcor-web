---
title: "WordPress on OVH Not Loading With www"
date: 2026-12-14
slug: "wordpress-ovh-not-loading-with-www"
translationKey: "wordpress-ovh-not-loading-with-www"
author: "Pablo García Ortega"
tags: ["WordPress", "OVH", "GoDaddy", "DNS", "Web Hosting"]
description: "How I fixed a WordPress site on OVH shared hosting that loaded without www but not with it, with the domain and its DNS at GoDaddy."
---

Recently I had to fix a [WordPress](https://wordpress.org/) site with a very simple problem: `tudominio.es` loaded fine, but `www.tudominio.es` did not load at all.

The site was on a shared hosting plan at [OVHcloud](https://www.ovhcloud.com/) (the Starter plan), but the domain was registered at [GoDaddy](https://www.godaddy.com/), and GoDaddy also managed its DNS. That detail is the root of almost everything in this post.

`tudominio.es` is not the real domain. It is the placeholder that also appears in the screenshots, together with `xxxxxxx.clusterXXX.hosting.ovh.net` for the hosting ID, `IPv4 del hosting` and `IPv6 del hosting` for the IPs, `[token ovhcontrol]` for a verification code and `[cuenta]` for the account name. Some screenshots are in Spanish and others in English, because the OVH panel language changed halfway through. So I give the menu names in English, with the Spanish name in brackets the first time.

## What Was Really Happening

Before touching anything, I checked from the terminal what `www` was doing:

```sh
dig +short A www.tudominio.es      # → CNAME to tudominio.es → IP of the OVH hosting
curl -sI http://www.tudominio.es   # → HTTP/1.1 404 Not Found (OVH server)
curl -sI https://www.tudominio.es  # → TLS error (certificate not valid for www)
```

`dig` asks the DNS where a name points, and `curl -sI` asks the server for the headers of the page without downloading it. With those three lines the picture was quite clear:

1. **The DNS was fine.** GoDaddy already had a record `CNAME www → tudominio.es`, so requests to `www` were reaching the OVH server.
2. **The OVH hosting did not know about `www`.** A shared hosting serves many websites from the same IP, and it decides which one to show by the name the browser asks for. `www.tudominio.es` was not in the list of domains of the hosting, so OVH answered with a 404.
3. **The SSL certificate did not include `www`.** That is why `https://www...` gave a security error.

So the DNS is not enough. **In OVH, each name (`tudominio.es` and `www.tudominio.es`) has to be attached to the hosting and have its own SSL certificate.** And here is the second problem: almost every guide on the internet tells you to do that in the "Multisite" menu (*Multisitio*), which does not exist anymore with that name. In the new panel it is called **My websites** (*Mis sitios*).

## Step 1: Opening the Hosting Plan

In the OVH control panel: **Web Cloud** → **Hosting plans** (*Alojamientos*) in the sidebar → the hosting. In the list it shows its technical name (`xxxxxxx.clusterXXX.hosting.ovh.net`) and its custom service name, which is usually the domain.

![OVH control panel in Spanish showing the Hosting plans list under Web Cloud, with one Starter hosting whose custom service name is the domain](ovh-hosting-plans-list.webp)

Clicking the service name opens the hosting page with its tabs. The one that matters here is **My websites**, the old Multisite. In my screenshot the tab was even labelled **My sites**, so do not expect the exact same name every time.

![OVH hosting page in English with its tabs General information, My sites and SSL certificates, and the hosting IPv4 and IPv6 hidden](ovh-hosting-general-information.webp)

## Step 2: Checking Which Domains the Hosting Has

In the **My websites** (*Mis sitios*) tab the domains are grouped under a "site". Here it was `Website-www`, whose root folder is `www`. To see its domains you have to expand the row with the arrow.

There were 2 domains: `tudominio.es` and the technical OVH domain. `www.tudominio.es` was missing.

![OVH My websites tab with the site Website-www expanded, showing only two associated domains, the main domain and the technical OVH domain, and no www](ovh-my-websites-without-www.webp)

This one is easy to miss. The "Associated domains" column says "2 domains", and at first sight it looks like `www` is already there. It is not. You only see it when you expand the row.

## Step 3: Adding www to the Same Site

In the three dots menu **⋮** of the site row (`Website-www`) there is an option to add a domain (*añadir dominio*). I added it from there on purpose: that way `www` gets **the same root folder** (`www`) where WordPress is installed. This is important. If `www` pointed to a different folder, it would show another website or an empty one.

The values were:

- **Domain name:** `www.tudominio.es`
- **Root folder:** `www` (already fixed when you add it from the site itself)
- If it asks, mark it as an **external domain** (not managed in OVH).

Because the domain is not at OVH, the wizard then shows the DNS records that you have to create at the domain provider, GoDaddy in this case:

| Type | Name | Value |
| --- | --- | --- |
| TXT | `ovhcontrol.www` | `[token ovhcontrol]` (generated by OVH) |
| A | `www` | IPv4 of the hosting |
| AAAA | `www` | IPv6 of the hosting |

![OVH wizard to add www.tudominio.es to the site Website-www with root folder www, followed by the TXT, A and AAAA records it asks to create at the DNS provider](ovh-add-www-domain-dns-records.webp)

## Step 4: The GoDaddy Records, and the A Record That Could Not Be Created

At GoDaddy, in the domain's **DNS** section, I used the *Añadir más registros* button (add more records).

First the **TXT** record, with name `ovhcontrol.www` and the value from OVH. This one is really needed. There was already an `ovhcontrol` record for the main domain, from when it was added to the hosting in the first place.

Then I tried to add the **A** record for `www`, and GoDaddy gave a conflict error.

The reason is a DNS rule: **a name that has a CNAME cannot have any other record**. `www` already had `CNAME → tudominio.es`, so GoDaddy would not let me add an A record next to it.

And the solution was to do nothing. The A and AAAA records are not needed. The CNAME already makes `www` resolve to the same IPs as the main domain, and those are exactly the IPs that OVH asks for. I checked it with `dig`. The last line asks GoDaddy's name server directly for the new TXT:

```sh
dig +short A    www.tudominio.es   # → tudominio.es. / IPv4 of the hosting ✅
dig +short AAAA www.tudominio.es   # → tudominio.es. / IPv6 of the hosting ✅
dig +short TXT  ovhcontrol.www.tudominio.es @ns61.domaincontrol.com   # → token ✅
```

The other option would be to delete the CNAME and create the A and AAAA records by hand. It works the same, but if the IPs of the hosting ever change, you have to update them in two places. With the CNAME, only in one.

![GoDaddy DNS zone in Spanish with the CNAME from www to the main domain, the A and AAAA records only for the main domain, and the two ovhcontrol TXT records for the main domain and for www](godaddy-dns-zone-cname-www.webp)

This is the point where I think most people get stuck: OVH asks for an A record, and the DNS provider does not let you create it.

## Step 5: Confirming in OVH and Waiting

Back in the OVH wizard, I clicked **Continue**. In **My websites** the site now had 3 domains, including `www.tudominio.es`, all with the `www` root folder.

![OVH My websites tab with the site Website-www expanded, now showing three associated domains including www.tudominio.es, all with the root folder www](ovh-my-websites-with-www.webp)

But `www` still gave a 404. OVH applies the change with a task, and in the **Ongoing tasks** (*Tareas en curso*) tab there was a `hostedssl/multisite/create` task **In progress**. Until it finishes, nothing changes. In my case it took a few minutes. The refresh button **↻** of the tab shows when it is done.

![OVH Ongoing tasks tab with the task hostedssl/multisite/create in progress](ovh-ongoing-tasks-multisite-create.webp)

When the task finished:

```sh
curl -sI http://www.tudominio.es   # → 301 Moved Permanently → http://tudominio.es/
```

`www` worked. WordPress redirected it to the main domain without `www`.

## Step 6: The SSL Certificate for www

In the **SSL certificates** (*Certificados SSL*) tab, OVH had already created a [Let's Encrypt](https://letsencrypt.org/) certificate just for `www.tudominio.es`, and it was **Active**. That makes sense, because the task before was a `hostedssl/...` one. I did not have to press "Regenerate".

![OVH SSL certificates tab with two active Let's Encrypt certificates, one for www.tudominio.es and one for tudominio.es, and the additional domain (SAN) column empty](ovh-ssl-certificates-www.webp)

This is another difference with the old guides. They talk about one single certificate with several domains and about "regenerating the SSL". In the new panel each domain has **its own certificate** (the SAN column is empty), and here I did not need to regenerate anything.

## What Did Not Work the First Time

### The Certificate Was Active, but Not Really

Right after it was created, the `www` certificate appeared as *Active* in the panel, but the server was still sending the generic OVH certificate. OVH takes a while, from minutes to a few hours, to deploy the certificate on its servers. Meanwhile:

- Typing `www.tudominio.es` without the protocol, **the website loaded**. The browser tries https, sees that it fails, goes in through http, and WordPress redirects to the main domain, which does have a valid certificate.
- Typing `https://www.tudominio.es` by hand, the browser showed a **security warning**, until OVH finished deploying the certificate.

If it is still the same the next day, I would open a ticket with OVH saying that the certificate is shown as active but the server is sending the one of `clusterXXX.hosting.ovh.net`.

### curl and the Browser Did Not Agree

My tests from the terminal and from the browser gave different results. `curl` does not make the automatic jumps to https that Chrome and other browsers make. With `curl` the chain ended in `http://tudominio.es/`, while in Chrome it ended in `https://tudominio.es/`. Neither was wrong. They just do different things, so it is worth checking in both before drawing conclusions.

### The Menus Keep Changing Names

Multisite (*Multisitio*) is now My websites (*Mis sitios*), Ongoing tasks is *Tareas en curso* and SSL certificates is *Certificados SSL*. If you follow an older guide and you cannot find a menu, it is probably there with another name.

## One Last Thing in WordPress

After fixing `www`, I would also go to **Settings → General** (*Ajustes → Generales*) in WordPress and set the **WordPress Address (URL)** and the **Site Address (URL)** with `https://`. In this case they were still with `http://`. That way the redirection from `www` goes directly to the secure version in any browser, and not only in the ones that try https on their own.

## Conclusion

If your WordPress on OVH does not load with `www`, it is almost never the DNS. Most probably `www.tudominio.es` is not added in **My websites** (the old Multisite) of the hosting. Add it to the same folder as the main domain, create the `ovhcontrol` TXT at your DNS provider, do not fight with the A record if you already have a CNAME, and wait for OVH to create the certificate.

And then wait a bit more.
