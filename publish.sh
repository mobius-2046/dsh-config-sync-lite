#!/bin/sh
# 发布到 npm（账号开了 2FA 时需要一个 6 位一次性码）。
# 用法：
#   ./publish.sh            # 环境里有 OTP 时用（npm 会自己问）
#   ./publish.sh 123456     # 直接把码传进去
set -eu
cd "$(dirname "$0")"
OTP=${1:-}
who=$(npm whoami --registry=https://registry.npmjs.org/ 2>/dev/null || true)
[ -n "$who" ] || { echo "先登录：npm login --registry=https://registry.npmjs.org/" >&2; exit 1; }
echo "npm 用户：$who"
name=$(node -p "require('./package.json').name")
version=$(node -p "require('./package.json').version")
echo "发布 ${name}@${version}（registry: npmjs.org）"
echo "--- 包内容 ---"
npm pack --dry-run 2>&1 | grep -E "total files|package size|Tarball Contents" -A20 | head -22
echo "--- 发布 ---"
set +e
if [ -n "$OTP" ]; then
  npm publish --otp="$OTP"
else
  npm publish
fi
rc=$?
set -e
if [ "$rc" -ne 0 ]; then
  echo ""
  echo "发布失败（exit ${rc}）。如果是 403 且提示 two-factor：动态码已过期，或需要带 Bypass 2FA 的 token。" >&2
  exit "$rc"
fi
echo "--- 核对 ---"
npm view "$name" version --registry=https://registry.npmjs.org/
