#!/bin/bash
set -eu
cd -- "$(dirname -- "$0")"
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
if ! command -v node >/dev/null || ! node -e 'process.exit(Number(process.versions.node.split(".")[0]) < 18 ? 1 : 0)'; then
  printf '%s\n' '请在房主电脑安装 Node.js 18 或更新版本，再打开这个启动文件。'
  read -r -p '按回车退出。' _
  exit 1
fi
exec node ./lan-server.mjs "${1:-4310}"
