# Pronunciation assess function

`POST /api/assess?text=<word>` with a 16 kHz mono 16-bit WAV body (at most 200 KB). The function
asks Azure AI Speech to score the recording against the word and returns:

```json
{ "recognized": "cat", "accuracy": 71,
  "words": [{ "word": "cat", "accuracy": 71,
              "phonemes": [{ "ipa": "k", "accuracy": 35 }, { "ipa": "æ", "accuracy": 90 }, { "ipa": "t", "accuracy": 88 }] }] }
```

The Azure key lives only in this function's app settings, never in the app. Keep the Speech
resource on the **Free F0** tier: it stops at 5 audio hours a month instead of billing, and the
app falls back to the 👍 button when Azure says the quota is used up.

## Put it online (once, from your computer)

You need the [Azure CLI](https://learn.microsoft.com/cli/azure/install-azure-cli) and
[Azure Functions Core Tools v4](https://learn.microsoft.com/azure/azure-functions/functions-run-local).
Pick a storage name (3-24 lowercase letters/digits, unique across Azure) and an app name
(unique across Azure), and use them in place of `<storage>` and `<app>` below.

```bash
az login
az group create -n phonics -l eastus            # skip if the "phonics" group already exists
az storage account create -n <storage> -g phonics -l eastus --sku Standard_LRS
az functionapp create -n <app> -g phonics --storage-account <storage> \
  --consumption-plan-location eastus --runtime node --runtime-version 20 --functions-version 4
az functionapp config appsettings set -n <app> -g phonics --settings \
  AZURE_SPEECH_KEY=<your Speech KEY 1> AZURE_SPEECH_REGION=eastus ALLOWED_ORIGINS=<your web app origin, or leave empty>
cd server && npm install && npm run build && func azure functionapp publish <app>
```

Then tell the app where it is: in the repository root create `.env.local` with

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
