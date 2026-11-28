#!/usr/bin/env bash
# Download the open CGM datasets into data/external/<name>/ (gitignored). ~1.4 GB in total.
# Licences: HUPA-UCM, AZT1D, Shanghai = CC BY 4.0; BIG IDEAs = ODC-By; CGMacros = CC BY-NC-SA 4.0.
set -euo pipefail
cd "$(dirname "$0")/.."
E=data/external
mkdir -p $E/hupa_ucm $E/shanghai $E/big_ideas $E/azt1d $E/cgmacros

hupa() {  # 25 preprocessed per-patient CSVs (CGM + insulin + carbs + Fitbit HR/steps)
  curl -sL "https://data.mendeley.com/public-api/datasets/3hbcscwz44" \
    | python3 -I -c 'import json,re,sys; [print(f["filename"], f["content_details"]["download_url"]) for f in json.load(sys.stdin)["files"] if re.fullmatch(r"HUPA\d{4}P\.csv", f["filename"])]' \
    | while read -r name url; do curl -sL "$url" -o "$E/hupa_ucm/$name"; done
}
shanghai() { curl -sL "https://ndownloader.figshare.com/files/42966622" -o $E/shanghai/diabetes_datasets.zip && (cd $E/shanghai && unzip -oq diabetes_datasets.zip); }
big_ideas() {
  for i in $(seq -w 1 16); do
    for f in Dexcom Food_Log HR; do curl -sfL "https://physionet.org/files/big-ideas-glycemic-wearable/1.1.2/0$i/${f}_0$i.csv" -o "$E/big_ideas/${f}_0$i.csv" || true; done
  done
  curl -sL "https://physionet.org/files/big-ideas-glycemic-wearable/1.1.2/Demographics.csv" -o $E/big_ideas/Demographics.csv
}
azt1d() { curl -sL "https://data.mendeley.com/public-files/datasets/gk9m674wcx/files/b02a20be-27c4-4dd0-8bb5-9171c66262fb/file_downloaded" -o $E/azt1d/azt1d.zip && (cd $E/azt1d && unzip -oq azt1d.zip); }
cgmacros() { curl -sL "https://physionet.org/files/cgmacros/1.0.0/CGMacros_dateshifted365.zip?download" -o $E/cgmacros/cgmacros.zip && (cd $E/cgmacros && unzip -oq cgmacros.zip); }

hupa & shanghai & big_ideas & azt1d & cgmacros &
wait
du -sh $E/*
