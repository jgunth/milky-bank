# Milky Bank 🍼

A simple iPhone app for tracking breast milk: pumped (+), baby fed (−), donated (−), and tossed (−). The big number at the top is how much is in the freezer right now.

**Live app:** https://jgunth.github.io/milky-bank/

## Why I built it

My wife needed one place to log pumping sessions and see how much milk was stored. The off-the-shelf apps were cluttered or kept her data locked inside their own accounts. So I built her one, with two goals: it had to be quick to use one-handed at 3am, and her data could never quietly disappear.

## What it does

- Logs pumping, feedings, donations, and spilled or expired milk, with a running balance
- Installs to the iPhone home screen like a regular app, with no App Store needed
- Works offline. Entries wait in a queue and sync when signal comes back, and retries can never double-count an entry.
- **Recount:** after counting the bags in the freezer, enter the real total and the app logs a correction instead of rewriting history
- Every action can be undone, and deleting an entry only flags the row, so the record is never lost

## How it's built

- **Front end:** a single HTML/CSS/JavaScript page set up as a Progressive Web App (PWA), with a service worker for offline use
- **Data:** a Google Sheet she owns, written to through a Google Apps Script web app. The phone keeps only a working copy, so deleting the app or losing the phone loses nothing.
- **Security:** a secret key stored only on the phone and checked by the script. The key is never in this repo.
- **Hosting:** GitHub Pages
- **Built with:** Claude (Anthropic) as my AI pair-builder. I set the requirements and made the design calls, including where the data lives, how it fails safely, and how it stays private. I deployed it and tested it with the person who uses it every day.

---

## Setup (about 15 minutes)

### 1. Google Sheet + backend
1. Create a new Google Sheet named **Milk Bank**.
2. Open **Extensions → Apps Script**. Delete the starter code and paste in all of `Code.gs`.
3. Near the top, change `SECRET` from `CHANGE_ME` to your own long phrase, e.g. `oak-river-bottle-7731-snow`. Write it down; you'll type it into the phone once.
4. Pick `setup` in the function dropdown, click **Run**, and approve the permissions. Google will show an "unverified app" warning. That's expected because you wrote the app yourself: choose Advanced → Go to project.
5. Click **Deploy → New deployment → gear icon → Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**. This is required so the phone can reach it without a Google sign-in. The secret key is what keeps other people out.
6. Click **Deploy** and copy the **Web app URL** (it ends in `/exec`).

> ⚠️ **Gotcha:** if you edit `Code.gs` later, go to **Deploy → Manage deployments → pencil icon → Version: New version → Deploy**. If you skip that, the URL keeps running the old code.

### 2. Host on GitHub Pages
1. Fork this repo, or create your own and upload `index.html`, `manifest.json`, `sw.js`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`. The `Code.gs` in this repo is a template with a placeholder secret. Never commit a copy with your real secret.
2. Go to **Settings → Pages → Deploy from branch → main / root**.
3. The site will be at `https://<your-username>.github.io/milk-bank/`.

The repo can be public. The secret key is never in the repo; it lives only on the phone.

### 3. Install on her iPhone
1. Open the Pages URL in **Safari**.
2. Tap **Share → Add to Home Screen**.
3. Open the app **from the home screen icon**. Don't set it up inside Safari, because iOS keeps home-screen apps' storage separate from Safari's.
4. Paste the web app URL and secret key, then enter the current freezer total.

To add your own phone, repeat step 3. When it connects, it finds the existing bank and skips the starting-amount step.

---

## Using it
- **Pumped / Baby fed / Donated**: tap, choose an amount (quick chips or +/−), and save. The time defaults to now; change it to log something from earlier.
- **Spilled or expired milk?** subtracts milk that was lost.
- **Tap any entry** to see its details or delete it.
- **Settings → Recount**: after counting the bags in the freezer, enter the real total. The app logs a correction instead of rewriting history.
- **Summary tab** in the Sheet shows the same balance and lifetime totals.

## Updating the app
After you change `index.html`, bump `VERSION` in `sw.js` (e.g. `milkbank-v1.0.1`) so phones pick up the new version.
