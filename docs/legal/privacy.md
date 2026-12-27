# Privacy: the VirtuHome licence server

This explains what the VirtuHome licence server receives when VirtuHome Pro asks it about extensions,
and what we keep. The free VirtuHome itself sends nothing anywhere for extensions; VirtuHome Pro
sends something only when you open **Extras**, enter a licence key or start a trial.

**Who is responsible:** Virtumaps Ltd (no. 16221923, England and Wales), info@virtumaps.com. This
notice is also on [virtumaps.com](https://virtumaps.com/virtuhome/privacy/).

## What it receives

| When | What VirtuHome Pro sends | Why |
|---|---|---|
| You open **Extras** | Nothing but the request | To list the extensions there are |
| You activate a key, and about once a day after | The licence key, and an **anonymous installation code** | To check the key and send the extensions it unlocks |
| You start a trial, and about once a day during it | The extension's id (such as `security`), and the anonymous installation code | To give one trial per extension and Home Assistant |
| You remove a licence | The key and the installation code | To free the key for another home |

The **anonymous installation code** is made from your Home Assistant's own random id with a one-way
hash. It can't be turned back into that id, and it doesn't contain your home's name, address,
location, devices or anything from your plan. (VirtuHome before 0.9 also sent your Home Assistant's
name when activating a key; the server ignores it and doesn't store it.)

Like any website, the server also sees the **IP address** a request comes from.

## What we keep, and for how long

| What | Where | How long |
|---|---|---|
| A trial: which extension, the installation code, start and end date, and whether that home bought it later | Cloudflare Workers KV | 400 days after the trial ends (so the same home can't start it again), then deleted automatically |
| A one-way hash of the IP address that started a trial, with a count | Cloudflare Workers KV | 2 hours (stops scripted mass trials), then deleted automatically |
| For a key that may be used in a set number of homes (such as a giveaway key): the installation codes using it, under a hash of the key | Cloudflare Workers KV | Until the licence is removed in that home (or we free it), so the key can move to another home |
| Monthly totals: trials started and trials later bought, per extension | Cloudflare Workers KV | Kept; they contain no codes, keys or addresses |
| Activations of a paid key (the installation code's first 8 characters as its label) | Polar | Until you remove the licence, or as Polar keeps purchase records |

We don't keep request logs of our own, and the server sets no cookies and uses no analytics.

## The user guide's website and the online demo

[The guide](https://virtumaps.github.io/virtuhome/) and the demo beside it may count visits with
Cloudflare Web Analytics, to show us which pages help and where readers come from. It sets no cookies,
keeps nothing in your browser and doesn't record what you search for. VirtuHome in your own Home
Assistant has no counter of any kind.

## Who else handles it

- **Cloudflare** runs the server (Workers and Workers KV) for us, as our processor. It sees the IP
  address and the requests as they pass through. Cloudflare's privacy policy applies to its own
  logs.
- **Polar** (polar.sh) sells the extensions as merchant of record. When you buy, Polar collects your
  name, email, billing country and payment details under its own privacy policy; we see your email,
  country and what you bought, to support you and handle refunds. When a key is activated or renewed,
  the server asks Polar whether it's valid.

## Legal basis (UK GDPR)

- Checking keys, sending the extensions and running trials: **to perform the contract** with you (or
  to take the steps you asked for before one, for a trial).
- The IP hash for rate limiting, and the monthly totals: our **legitimate interest** in stopping
  abuse and knowing whether trials lead to sales. Neither identifies you.

## Your rights

You can ask what we hold about you, and to correct or delete it, at info@virtumaps.com. Because we
hold no names against installation codes, tell us your licence key. A trial can't be linked to you
at all (diagnostics leave the installation code out on purpose), so for trials we usually hold
nothing we could find. Removing a licence in VirtuHome deletes its activation. You can complain to
the Information Commissioner's Office (ico.org.uk).

Data is processed in the UK, the EU and the US (Cloudflare and Polar operate globally) under the UK's
adequacy rules and standard contractual clauses.

See also the [licence terms](terms.md).
