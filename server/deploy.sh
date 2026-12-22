#!/usr/bin/env bash
# Puts the assess function online with the Azure CLI alone (no Functions Core Tools needed).
# Run from anywhere after `az login`:   bash server/deploy.sh
# Safe to run again: it reuses what already exists and uploads the latest code.
#
# Optional overrides: RG (resource group, default phonics), LOC (default eastus), APP, STORAGE,
# SPEECH (your Speech resource's name, found automatically if you have one), ALLOWED_ORIGINS.
set -euo pipefail
cd "$(dirname "$0")"

RG=${RG:-phonics}
LOC=${LOC:-eastus}

sub=$(az account show --query id -o tsv)
suffix=$(printf '%s' "$sub" | { shasum 2>/dev/null || sha1sum; } | cut -c1-8)
APP=${APP:-phonics-assess-$suffix}
STORAGE=${STORAGE:-phonicsassess$suffix}

SPEECH=${SPEECH:-$(az cognitiveservices account list --query "[?kind=='SpeechServices'] | [0].name" -o tsv)}
if [ -z "$SPEECH" ]; then
  echo "No Azure Speech resource found in this subscription. Set SPEECH=<name> and run again." >&2
  exit 1
fi
speech_rg=$(az cognitiveservices account list --query "[?name=='$SPEECH'] | [0].resourceGroup" -o tsv)
speech_region=$(az cognitiveservices account show -n "$SPEECH" -g "$speech_rg" --query location -o tsv)
echo "Speech resource: $SPEECH ($speech_region)"
echo "Function app:    $APP"

echo "1/5 Resource group and storage..."
az group create -n "$RG" -l "$LOC" -o none
az storage account show -n "$STORAGE" -g "$RG" -o none 2>/dev/null ||
  az storage account create -n "$STORAGE" -g "$RG" -l "$LOC" --sku Standard_LRS -o none

echo "2/5 Function app..."
az functionapp show -n "$APP" -g "$RG" -o none 2>/dev/null ||
  az functionapp create -n "$APP" -g "$RG" --storage-account "$STORAGE" \
    --consumption-plan-location "$LOC" --runtime node --runtime-version 22 --functions-version 4 -o none

echo "3/5 Settings (the Speech key goes straight from Azure into the app; it is not shown)..."
settings=("AZURE_SPEECH_REGION=$speech_region")
settings+=("AZURE_SPEECH_KEY=$(az cognitiveservices account keys list -n "$SPEECH" -g "$speech_rg" --query key1 -o tsv)")
if [ -n "${ALLOWED_ORIGINS:-}" ]; then settings+=("ALLOWED_ORIGINS=$ALLOWED_ORIGINS"); fi
az functionapp config appsettings set -n "$APP" -g "$RG" --settings "${settings[@]}" -o none
unset settings

echo "4/5 Building..."
npm install --no-audit --no-fund --loglevel=error
npm run build --silent
rm -rf .deploy deploy.zip
mkdir .deploy
cp -R host.json package.json dist .deploy/
(cd .deploy && npm install --omit=dev --no-audit --no-fund --loglevel=error && zip -qr ../deploy.zip .)

echo "5/5 Uploading..."
az functionapp deployment source config-zip -g "$RG" -n "$APP" --src deploy.zip -o none
rm -rf .deploy deploy.zip

url="https://$APP.azurewebsites.net/api/assess"
echo
echo "Done. Put this line in .env.local at the repository root, then rebuild the app:"
echo "VITE_ASSESS_URL=$url"
