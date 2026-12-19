#!/usr/bin/env bash
# Deploy site/ lên ai.hocde.vn (OpenLiteSpeed docRoot)
set -euo pipefail
cd "$(dirname "$0")"
rsync -az --delete --exclude '.well-known' --rsync-path="sudo rsync" site/ zenix-server:/usr/local/lsws/ai.hocde.vn/html/
echo "Deployed → https://ai.hocde.vn/"
