# NBA predictions dashboard (`/nba/`)

A password-protected page showing the NBA model's predictions (from the `nba_model` repo on the home
server): today's games, recent results, the season's scorecard and team ratings. Not linked from the
rest of the site, and `noindex`.

## How it works

The predictions must not go to GitHub, and this repo is public. So the page here is an empty shell:

- `nba/index.html`: the page. It POSTs the password to the script's `/exec` URL (`ENDPOINT` near
  the top of the script) and draws what comes back.
- `nba/apps-script/Code.gs`: a Google Apps Script web app that holds the latest data. The home server
  uploads fresh data after every model run (every 30 minutes, 10 AM–10 PM Eastern), authenticated
  with `UPLOAD_KEY`. The script returns the data only with the right `PASSWORD`; after 30 wrong
  guesses in 10 minutes it stops accepting any password for 10 minutes.

## One-time setup (about 10 minutes, on a computer)

1. Go to https://script.google.com, signed in as your Gmail account. Click **New project** and
   rename it "NBA dashboard".
2. Replace everything in `Code.gs` with the contents of `nba/apps-script/Code.gs`. Save (Ctrl+S).
3. Click the gear (**Project Settings**). Under **Script properties**, add:
   - `PASSWORD`: the password for the page.
   - `UPLOAD_KEY`: the upload key Claude gave you (it is also in `~/.config/nba_model/dashboard.json`
     on the server).
4. Back in the editor (`< >` icon), pick **authorize** in the function dropdown and click **Run**.
   Approve the permissions (Google warns the app isn't verified: **Advanced**, then **Go to NBA
   dashboard**). The log should say the password and upload key are set.
5. **Deploy → New deployment**, gear next to "Select type", **Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone** (the password protects it)
   - Click **Deploy** and copy the **Web app URL** (ends in `/exec`).
6. Give the URL to Claude, or yourself: put it in `ENDPOINT` in `nba/index.html` (commit and push), and
   in `"url"` in `~/.config/nba_model/dashboard.json` on the server.

Preview without the backend: https://dancmdstat.com/nba/?demo (password `demo`; made-up data).

## Changing things later

- **New password**: change the `PASSWORD` script property. Takes effect immediately.
- **Script changes**: **Deploy → Manage deployments → ✏️ Edit → Version: New version → Deploy**
  keeps the same URL.
- **What the page shows** comes from `src/dashboard.py` in `nba_model`; the page draws whatever fields
  it sends.
