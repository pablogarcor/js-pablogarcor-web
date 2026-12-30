---
title: "A CyberGhost Country Switcher on OpenWrt"
date: 2026-12-30
slug: "openwrt-cyberghost-country-switcher"
translationKey: "openwrt-cyberghost-country-switcher"
author: "Pablo García Ortega"
tags: ["OpenWrt", "CyberGhost", "OpenVPN", "Networking", "Security"]
description: "How I change the CyberGhost country of my VPN Wi-Fi from a tiny page on the OpenWrt router, without opening LuCI or SSH to that network."
---

A few months ago I built [a dedicated CyberGhost Wi-Fi on OpenWrt](/openwrt-cyberghost-vpn-wifi/). Everything connected to that SSID leaves through the VPN, and if the tunnel dies, it has no Internet.

It works, but it always left through the same country. The country was written in the OpenVPN profile, and changing it meant going back to my normal network, opening an SSH session and editing a file. For something that I want to do from the phone, no thanks.

What I wanted was to change it by hand **while connected to that same Wi-Fi**. And there was the problem: the firewall of that network blocks access to the router, and I did not want to open the router configuration only to have a country selector.

So I left only one door open: a very small page, served by the router itself, that can do one thing.

![Page served by the OpenWrt router with the title País de la VPN, the status Conectado: Emiratos Árabes Unidos, a link to check the IP, a search box and a list of country buttons from Albania to Bahamas](vpn-country-page-spanish.webp)

My page is in Spanish. It says "VPN country", "Connected: United Arab Emirates", then a link to check my IP and a search box. I tap a country, wait between 5 and 15 seconds, and the whole Wi-Fi is there.

> This is a continuation, not a complete guide. It needs the setup from the first post: the `vpnwifi` zone, `tun0`, PBR and the profile in `/etc/openvpn/cyberghost.conf`. Since then my Xiaomi AX3600 has moved from OpenWrt `24.10.7` to `25.12.5`, with the same `pbr` `1.2.2-r20`.

## The Country Is Two Letters

This is the line of the profile that decides the country:

```text
remote 12345-1-tr.cg-dialup.net 443
```

`12345-1` is an example of a server group, so keep the one in your own profile. The `tr` is Turkey. For Germany, it is `de`.

The rest of the first setup does not know anything about countries. The firewall, PBR and the kill switch depend on `tun0`, and `tun0` is still called `tun0` when the server is in another place. CyberGhost also says in [its Raspberry Pi guide](https://support.cyberghostvpn.com/hc/en-us/articles/213270689-How-to-set-up-OpenVPN-on-Raspberry-Pi-Raspbian-RaspBMC-) that the certificate files are the same for every country.

So, in theory, the job was changing two letters and restarting OpenVPN.

## First, Test the Credentials with Another Country

What I did not find written anywhere was whether the generated username and password are also valid for every country. If they were not, I needed a different design, so I tested this before writing any code.

From the normal LAN, over SSH, I made a copy of the profile and changed Turkey to Germany:

```sh
cp /etc/openvpn/cyberghost.conf /root/cyberghost.conf.ok
sed -i -E 's/^(remote [0-9]+-[0-9]+-)[a-z]{2}(\.cg-dialup\.net)/\1de\2/' /etc/openvpn/cyberghost.conf
grep '^remote ' /etc/openvpn/cyberghost.conf
service openvpn restart
sleep 15
logread -e openvpn | tail -30
```

The log must have a new `Initialization Sequence Completed`. If it says `AUTH_FAILED`, probably your credentials only work for one country, and the rest of this post is not for you.

In my case it connected. Then I restarted PBR:

```sh
service pbr restart
```

And I opened `https://ipinfo.io/country` from the CyberGhost Wi-Fi. It answered `DE`. Same credentials, another country.

To go back to the previous one:

```sh
cp /root/cyberghost.conf.ok /etc/openvpn/cyberghost.conf
service openvpn restart
sleep 15
service pbr restart
```

## What I Did Not Choose

My first idea was a script with some buttons in LuCI, using `luci-app-commands`. The script was a good idea. The buttons were not, because I would need LuCI access from the VPN Wi-Fi, and that was exactly what I did not want.

I also considered these:

* **One profile per country.** It works even if every country needs its own credentials, but there are more files to maintain. They also have to live outside `/etc/openvpn/`, because OpenWrt may start all the `.conf` files it finds there.
* **Several OpenVPN instances in LuCI.** Nothing to program, but if two of them start at the same time they can fight over `tun0`.
* **One SSID per country.** Several countries at once, and you change country by changing Wi-Fi. But it repeats the network, the firewall, DHCP and PBR for each one, uses more CPU and may use several connections of the account.
* **Editing the line by hand.** Good for the test above. Not for every day.

I kept the script and replaced LuCI with my own page.

## What the VPN Wi-Fi Can Reach Now

The page runs in a second instance of `uhttpd`, the same web server that LuCI uses, but with its own folder and its own port, `8080`. A firewall rule opens only that port to the `vpnwifi` zone.

![Diagram showing that a client of the CyberGhost Wi-Fi can reach the country page on port 8080 of the OpenWrt router and the Internet through tun0, while LuCI, SSH and the normal lan1 uplink are blocked by the firewall](vpn-wifi-client-reach-diagram.webp)

The kill switch is the same as before. The new rule lets a client talk **to** the router, not go **through** the router to `lan1`.

## The Files

There are five files, all in a folder called `openwrt-vpn-pais`. The names are in Spanish: `pais` is country, `estado` is status and `fallo` is failure.

I have translated the comments and the visible texts for this post, and nothing else. Do not rename files, variables or values like `conectado`, because the parts depend on each other. My router runs the Spanish version. The translated one has only been tested in a simulation.

### `vpn-pais`: The Script That Changes the Country

This is the part that does the work. Without arguments it shows the status, and with a country code it changes to that country:

```sh
#!/bin/sh
# Usage: vpn-pais          show the status
#        vpn-pais de       change country (it must be in /etc/vpn-paises)
export PATH=/usr/sbin:/usr/bin:/sbin:/bin
CONF=/etc/openvpn/cyberghost.conf
LISTA=/etc/vpn-paises
LOCK=/tmp/vpn-pais.lock
ERR=/tmp/vpn-pais.error

actual() { sed -n -E 's/^remote [0-9]+-[0-9]+-([a-z]{2})\.cg-dialup\.net.*/\1/p' "$CONF" | head -n 1; }
con_ip() { ip -4 addr show tun0 2>/dev/null | grep -q 'inet '; }
poner() { sed -i -E "s/^(remote [0-9]+-[0-9]+-)[a-z]{2}(\.cg-dialup\.net)/\1$1\2/" "$CONF"; }

conectar() {
	service openvpn stop
	# Wait for the old tunnel to disappear, so it is not mistaken for the new one
	n=0
	while ip link show tun0 >/dev/null 2>&1 && [ $n -lt 10 ]; do sleep 1; n=$((n+1)); done
	ip link show tun0 >/dev/null 2>&1 && return 1
	poner "$1"
	[ "$(actual)" = "$1" ] || return 1
	service openvpn start
	n=0
	until con_ip; do
		n=$((n+1)); [ $n -gt 40 ] && return 1
		sleep 1
	done
	sleep 2
	service pbr restart
}

if [ $# -eq 0 ]; then
	if [ -d "$LOCK" ]; then e=conectando; elif con_ip; then e=conectado; else e=desconectado; fi
	echo "$e $(actual) $(cat "$ERR" 2>/dev/null)"
	exit 0
fi

nuevo=$1
case "$nuevo" in [a-z][a-z]) ;; *) echo "Invalid country" >&2; exit 1 ;; esac
grep -q "^$nuevo " "$LISTA" || { echo "Country not allowed" >&2; exit 1; }
viejo=$(actual)
[ -n "$viejo" ] || { echo "I do not recognize the remote line in $CONF" >&2; exit 1; }

mkdir "$LOCK" 2>/dev/null || { echo "A change is already in progress" >&2; exit 2; }
trap 'rmdir "$LOCK"' EXIT
trap 'exit 1' INT TERM HUP
rm -f "$ERR"

if conectar "$nuevo"; then
	logger -t vpn-pais "Connected to $nuevo"
	echo "Connected: $nuevo"
	exit 0
fi
logger -t vpn-pais "Failed with $nuevo; going back to $viejo"
echo "$nuevo" > "$ERR"
echo "Failed with $nuevo; going back to $viejo" >&2
conectar "$viejo" || echo "$viejo does not connect either: check logread -e openvpn" >&2
exit 1
```

It stops OpenVPN and waits until the old `tun0` disappears, because otherwise it could see the old tunnel and think that the new one is ready. Then it changes the two letters, starts OpenVPN and waits up to about 40 seconds for an IPv4 address.

If it does not connect, it goes back to the previous country and leaves a note for the page:

![Flow diagram of a country change: the page sends the code, the CGI checks it, vpn-pais stops OpenVPN, changes the remote line and starts it again, and then either restarts PBR and shows the new country or goes back to the old one with a warning](vpn-country-switch-flow-diagram.webp)

I have tested the way back only in a simulated router, with fake `service` and `ip` commands, not by breaking the real one.

### `pais.cgi`: The Only Thing the Page Can Call

A `GET` returns the status and the list of countries. A `POST` starts a change:

```sh
#!/bin/sh
export PATH=/usr/sbin:/usr/bin:/sbin:/bin
responder() { printf 'Status: %s\r\nContent-Type: application/json\r\nCache-Control: no-store\r\n\r\n%s\n' "$1" "$2"; exit 0; }

# Only accept access by IP (stops a foreign domain from pointing at the router)
case "$HTTP_HOST" in ''|*[!0-9.:]*) responder '403 Forbidden' '{"error":"host"}' ;; esac

case "$REQUEST_METHOD" in
GET)
	set -- $(vpn-pais)
	lista=$(awk '{c=$1; $1=""; sub(/^ /,""); printf "%s[\"%s\",\"%s\"]", s, c, $0; s=","}' /etc/vpn-paises)
	responder '200 OK' "{\"estado\":\"$1\",\"pais\":\"$2\",\"fallo\":\"$3\",\"paises\":[$lista]}"
	;;
POST)
	# application/json stops another website from starting a change without CORS permission
	[ "$CONTENT_TYPE" = application/json ] || responder '415 Unsupported Media Type' '{"error":"tipo"}'
	[ "$CONTENT_LENGTH" = 4 ] || responder '400 Bad Request' '{"error":"pais"}'
	p=$(head -c 4 | tr -cd 'a-z')
	case "$p" in [a-z][a-z]) ;; *) responder '400 Bad Request' '{"error":"pais"}' ;; esac
	grep -q "^$p " /etc/vpn-paises || responder '400 Bad Request' '{"error":"pais"}'
	[ -d /tmp/vpn-pais.lock ] && responder '409 Conflict' '{"error":"ocupado"}'
	vpn-pais "$p" </dev/null >/dev/null 2>&1 &
	sleep 1
	responder '202 Accepted' '{"ok":true}'
	;;
*) responder '405 Method Not Allowed' '{"error":"metodo"}' ;;
esac
```

The change runs in the background and the page keeps asking for the status. It keeps working while the VPN is down because the browser is talking directly to the router, not through the tunnel.

### `index.html`: The Page

One file, no libraries. The search box ignores accents, because the Spanish names have them:

```html
<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>VPN country</title>
<style>
:root{color-scheme:light dark}
body{font:17px system-ui,sans-serif;max-width:26rem;margin:0 auto;padding:1.5rem 1rem}
h1{font-size:1.4rem}
#estado{min-height:3rem}
input{box-sizing:border-box;width:100%;padding:.8rem;font:inherit}
button{display:block;width:100%;padding:.9rem;margin:.5rem 0;font:inherit;text-align:left;border:1px solid #8888;border-radius:.6rem;cursor:pointer}
button[aria-pressed=true]{border:2px solid #1a8f4c;font-weight:600}
button[hidden]{display:none}
button:disabled{opacity:.5;cursor:default}
</style></head><body>
<h1>VPN country</h1>
<p id="estado" role="status">Loading…</p>
<p><a href="https://ipinfo.io/json" target="_blank" rel="noopener noreferrer">Check my IP and country</a></p>
<input id="buscar" type="search" placeholder="Search country" aria-label="Search country" autocomplete="off">
<div id="lista"></div>
<script>
const $ = id => document.getElementById(id), URL_CGI = '/cgi-bin/pais';
let temporizador, anterior = '';
const plano = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function filtrar() {
  const q = plano($('buscar').value.trim());
  document.querySelectorAll('#lista button').forEach(b => b.hidden = !plano(b.textContent).includes(q));
}
$('buscar').oninput = filtrar;
async function ver() {
  clearTimeout(temporizador);
  let espera = 10000;
  try {
    const r = await fetch(URL_CGI, {cache: 'no-store'});
    if (!r.ok) throw 0;
    const d = await r.json();
    const nombre = c => (d.paises.find(p => p[0] === c) || [c, c])[1];
    const ocupado = d.estado === 'conectando';
    let t = ocupado ? 'Connecting…'
      : d.estado === 'conectado' ? 'Connected: ' + nombre(d.pais)
      : 'No VPN connection (' + nombre(d.pais) + ')';
    if (d.fallo) t += '. Could not connect to ' + nombre(d.fallo) + '.';
    $('estado').textContent = t;
    const firma = JSON.stringify(d);
    if (firma !== anterior) $('lista').replaceChildren(...d.paises.map(([c, n]) => {
      const b = document.createElement('button');
      b.textContent = n;
      b.disabled = ocupado;
      b.setAttribute('aria-pressed', d.estado === 'conectado' && c === d.pais);
      b.onclick = () => cambiar(c);
      return b;
    }));
    anterior = firma;
    filtrar();
    if (ocupado) espera = 2000;
  } catch { $('estado').textContent = 'I cannot reach the router. Retrying…'; espera = 3000; }
  temporizador = setTimeout(ver, espera);
}
async function cambiar(c) {
  clearTimeout(temporizador);
  anterior = '';
  document.querySelectorAll('button').forEach(b => b.disabled = true);
  $('estado').textContent = 'Connecting…';
  try { await fetch(URL_CGI, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(c)}); } catch {}
  ver();
}
ver();
</script></body></html>
```

### `vpn-paises`: The Allowed Countries

One country per line, first the code and then the name that the page shows:

```text
al Albania
dz Algeria
ad Andorra
ar Argentina
...
```

I started with 9 countries, and then I wanted all of them. [The complete list](vpn-paises.txt) has 100. Save it as `vpn-paises`, without the extension.

I got it by checking which country codes resolve by DNS for my server group. That means that the name of the server exists, **not that I have connected to all 100**.

### `instalar.sh`: The Installer

It copies everything to its place, creates the `uhttpd` instance and adds the firewall rule:

```sh
#!/bin/sh
# Run on the router, from the copied folder
set -e
cd "$(dirname "$0")"
grep -qE '^remote [0-9]+-[0-9]+-[a-z]{2}\.cg-dialup\.net' /etc/openvpn/cyberghost.conf || { echo "Remote line not recognized"; exit 1; }
[ "$(uci -q get firewall.vpnwifi.input)" = REJECT ] || { echo "Warning: the vpnwifi zone does not have input=REJECT; LuCI would be reachable from that Wi-Fi. Nothing installed."; exit 1; }
mkdir -p /www-vpn/cgi-bin
[ -f /etc/vpn-paises ] || cp vpn-paises /etc/vpn-paises
cp vpn-pais /usr/bin/vpn-pais
cp pais.cgi /www-vpn/cgi-bin/pais
cp index.html /www-vpn/index.html
chmod 755 /usr/bin/vpn-pais /www-vpn /www-vpn/cgi-bin /www-vpn/cgi-bin/pais
chmod 644 /etc/vpn-paises /www-vpn/index.html
# Keep the files when upgrading OpenWrt
for f in /etc/vpn-paises /usr/bin/vpn-pais /www-vpn/; do
	grep -qxF "$f" /etc/sysupgrade.conf 2>/dev/null || echo "$f" >> /etc/sysupgrade.conf
done
uci -q delete uhttpd.vpnpais || true
uci set uhttpd.vpnpais=uhttpd
uci add_list uhttpd.vpnpais.listen_http='0.0.0.0:8080'
uci set uhttpd.vpnpais.home='/www-vpn'
uci set uhttpd.vpnpais.cgi_prefix='/cgi-bin'
uci commit uhttpd
service uhttpd restart
uci set firewall.vpnwifi_pais=rule
uci set firewall.vpnwifi_pais.name='Allow-Pais-VPNWiFi'
uci set firewall.vpnwifi_pais.src='vpnwifi'
uci set firewall.vpnwifi_pais.proto='tcp'
uci set firewall.vpnwifi_pais.dest_port='8080'
uci set firewall.vpnwifi_pais.family='ipv4'
uci set firewall.vpnwifi_pais.target='ACCEPT'
uci commit firewall
service firewall restart
echo "Done. Status: $(vpn-pais)"
```

Before touching anything it checks that `vpnwifi` has `input='REJECT'`. If your zone is still open from the first DHCP tests, LuCI is already reachable from that Wi-Fi, and a page to avoid opening LuCI makes no sense.

## Install It

From the computer, on the normal LAN. The `-O` is for the same `scp` problem as in the first post:

```sh
scp -O -r openwrt-vpn-pais root@10.10.10.1:/tmp/
```

On the router, first a copy of the two configurations that are going to change, and then the installer:

```sh
cp /etc/config/uhttpd /root/uhttpd.ok
cp /etc/config/firewall /root/firewall.antes-pais
sh /tmp/openwrt-vpn-pais/instalar.sh
```

It should finish with `Done. Status: conectado` and the code of the current country. After that, the script can be used from the shell too:

```sh
vpn-pais        # status
vpn-pais tr     # change to Turkey
```

And from the CyberGhost Wi-Fi, the page is at:

```text
http://192.168.50.1:8080
```

Write the `http://` and the port. If the browser changes it to `https`, it will not load. On a phone, check also that it is not using mobile data because it thinks that the Wi-Fi is not good enough.

If the page does not load, I would look at this:

```sh
vpn-pais
netstat -ltn | grep 8080
uci show uhttpd.vpnpais
uci show firewall.vpnwifi_pais
```

## Check That the Rest Is Still Closed

A page that works is only half of the test. From the CyberGhost Wi-Fi I also checked that:

* `http://192.168.50.1`, which is LuCI, does not respond.
* SSH does not respond either:

```text
ssh: connect to host 192.168.50.1 port 22: Connection refused
```

And from the subnet of my first router, `http://10.1.1.2:8080` does not open. This one matters because `0.0.0.0:8080` means that `uhttpd` listens on all the interfaces, and it is the firewall that decides who arrives.

Then I rebooted. OpenVPN connected, PBR was using `lan1` as its uplink, the default route was still `default via 10.1.1.1 dev br-lan1` and everything kept working.

Two things I have not tested: the port from the `tun0` side, where I trust the `input='REJECT'` of the `vpn` zone, and the traffic during the seconds of the change. By design a client should have no Internet in that moment, because the kill switch does not depend on the country, but I have not measured it.

## Is It Safe to Have This There?

The CGI runs as root, so what it accepts matters a lot. These are its limits:

* **It only accepts two lowercase letters that are in the list.** The text of the request is never used to build a command before that check.
* **Another website cannot press the button.** The `POST` needs `Content-Type: application/json`. For that, a browser has to ask for permission first if the request comes from another site, and the CGI never gives it.
* **It only answers to an IP address.** If somebody points a domain to the router's address, a trick called DNS rebinding, the `Host` is not numeric and the CGI rejects it.
* **Only one change at a time.** Two quick taps do not step on each other.

What it does not have is a PIN. Anybody on that Wi-Fi can change the country, and it changes for everybody. The page also opens from my normal LAN, at `http://10.10.10.1:8080`. That is fine for a Wi-Fi that only you use. With guests, I would add a PIN.

It is also plain HTTP, for use inside the house. **Do not open port `8080` to the Internet.**

## Things to Know About the Countries

* Some locations can be virtual. The server may be physically in another country, and not all the geolocation websites will agree about where you are.
* The list is fixed. If CyberGhost adds or removes a country, I have to edit `/etc/vpn-paises`. No restart is needed.
* If you run the installer again, it keeps the list that is already on the router.

## If You Want to Remove It

I have not run these commands myself. They delete what the installer created:

```sh
uci -q delete uhttpd.vpnpais; uci commit uhttpd; service uhttpd restart
uci -q delete firewall.vpnwifi_pais; uci commit firewall; service firewall restart
rm -rf /www-vpn /usr/bin/vpn-pais /etc/vpn-paises
```

The installer also adds `/www-vpn/`, `/usr/bin/vpn-pais` and `/etc/vpn-paises` to `/etc/sysupgrade.conf`. Remove those three lines too.

## Conclusion

In the end, changing country was two letters in a file. Almost all the work was in letting a phone change those two letters without giving it the rest of the router.

I could have opened LuCI to that Wi-Fi and finished much earlier. But then the isolated network would not be so isolated, and that was the reason to build it.

Now I tap a country, wait a few seconds, and that's it.
