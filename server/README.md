# Pronunciation assess function

`POST /api/assess?text=<word>` with a 16 kHz mono 16-bit WAV body (at most 320 KB). The function
asks Azure AI Speech to score the recording against the word and returns:

```json
{ "recognized": "cat", "accuracy": 71,
  "words": [{ "word": "cat", "accuracy": 71,
              "phonemes": [{ "ipa": "k", "accuracy": 35 }, { "ipa": "æ", "accuracy": 90 }, { "ipa": "t", "accuracy": 88 }] }] }
```

Add `&mode=spell` when the child spells the word out loud with letter names: Azure then scores each
letter as its own word (`C A T`) and marks each with `errorType` (`None`, `Omission` for a skipped
letter, `Insertion` for an extra one, `Mispronunciation`).
Told the answer, Azure tends to hear it (`c a t` for C-O-T), so spell mode then listens a second
time with no reference text and adds what it heard as `heard` (e.g. `"c o t"`). The two requests run
one after the other (the free tier allows one at a time); if the second fails, `heard` is left out.

The Azure key lives only in this function's app settings, never in the app. Keep the Speech
resource on the **Free F0** tier: it stops at 5 audio hours a month instead of billing, and the
app falls back to the 👍 button when Azure says the quota is used up.

## Put it online (from your computer)

You need only the [Azure CLI](https://learn.microsoft.com/cli/azure/install-azure-cli) and Node.
Functions Core Tools are not needed. From the repository root:

```bash
az login
bash server/deploy.sh
```

The script finds your Speech resource and creates a resource group `phonics`, a storage account
and a function app (Node 22, consumption plan) named from your subscription id. It copies the
Speech key straight into the app's settings without printing it, then builds and uploads the code.
Run it again after changing the function (for example after pulling a new version): it reuses what exists. It prints the line for `.env.local`.

Then tell the app where it is: in the repository root create `.env.local` with the line it printed:

```
VITE_ASSESS_URL=https://<app>.azurewebsites.net/api/assess
```

and rebuild (`npm run build`, then `npx cap sync android` and rebuild the APK).

The Android app's origin (`https://localhost`) is always allowed. `ALLOWED_ORIGINS` is a
comma-separated list for the web version, for example `https://phonics.example.com`.

## Run it locally

```bash
cp local.settings.example.json local.settings.json   # fill in the key
npm install && npm run build && npm start
```

Unit tests run from the repository root: `npx vitest run server`.
