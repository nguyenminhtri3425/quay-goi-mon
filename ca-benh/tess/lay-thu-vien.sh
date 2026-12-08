#!/usr/bin/env bash
# Tải các file tesseract.js (đọc chữ trên máy) để đặt cạnh index.html khi publish artifact.
# Không commit các file tải về (xem .gitignore). Giấy phép: THIRD-PARTY-NOTICES.md
set -euo pipefail
cd "$(dirname "$0")"
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
(cd "$tmp" && npm init -y >/dev/null && npm i --ignore-scripts --no-audit --no-fund tesseract.js@7.0.0 tesseract.js-core@7.0.0 @tesseract.js-data/eng@1.0.0 >/dev/null)
m="$tmp/node_modules"; mkdir -p core lang licenses
cp "$m/tesseract.js/dist/tesseract.min.js" "$m/tesseract.js/dist/worker.min.js" .
cp "$m"/tesseract.js-core/tesseract-core-{lstm,simd-lstm,relaxedsimd-lstm}.wasm.js core/
# Khung artifact không phát file .gz: gói dữ liệu ngôn ngữ thành file .js (base64); app nạp vào bộ nhớ đệm của tesseract.js
python3 -c "import base64,sys;d=open(sys.argv[1],'rb').read();open('lang/eng.traineddata.js','w').write('self.TESS_ENG_B64=\"'+base64.b64encode(d).decode()+'\";')" "$m/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz"
cp "$m/tesseract.js/LICENSE.md" licenses/tesseract.js-LICENSE.txt
cp "$m/tesseract.js-core/LICENSE" licenses/tesseract.js-core-LICENSE.txt
cp "$m/tesseract.js/dist/worker.min.js.LICENSE.txt" licenses/worker-bundled-notices.txt
echo "Xong: $(du -sh . | cut -f1)"
