#!/usr/bin/env bash
# T12 · 密钥泄露检查（pre-commit 与 CI 共用）
# 规则与 .gitleaks.toml 一致：sk-[A-Za-z0-9]{20,}
# 同时尝试 gitleaks CLI（若安装），否则用 grep 兜底，确保本机零依赖也能拦截。
set -u

cd "$(git rev-parse --show-toplevel 2>/dev/null || pwd)" || exit 1

# 待检文件：优先检查暂存区（pre-commit），否则全仓（CI）
if [ "${1:-}" = "--staged" ]; then
  FILES=$(git diff --cached --name-only --diff-filter=ACM | grep -vE '(^|/)(node_modules|dist|target|coverage)/|package-lock\.json$' || true)
else
  # 全仓模式用 find 覆盖未跟踪文件（CI 需扫描全部，不能只看 git ls-files）
  FILES=$(find . -type f \
    -not -path '*/node_modules/*' -not -path '*/dist/*' -not -path '*/dist-t*check/*' \
    -not -path '*/target/*' -not -path '*/coverage/*' -not -path '*/.git/*' \
    -not -name 'package-lock.json' | sed 's|^\./||' || true)
fi

FOUND=0
for f in $FILES; do
  [ -f "$f" ] || continue
  if grep -nE 'sk-[A-Za-z0-9]{20,}' "$f" >/dev/null 2>&1; then
    echo "❌ 疑似 API Key 泄露: $f"
    grep -nE 'sk-[A-Za-z0-9]{20,}' "$f" | head -3
    FOUND=1
  fi
done

if command -v gitleaks >/dev/null 2>&1; then
  if ! gitleaks detect --config .gitleaks.toml --no-git --redact 0 >/dev/null 2>&1; then
    echo "❌ gitleaks 检测到疑似密钥"
    FOUND=1
  fi
fi

if [ "$FOUND" -ne 0 ]; then
  echo "提交被拦截：请移除密钥后重试"
  exit 1
fi
echo "✅ 密钥检查通过（sk-[A-Za-z0-9]{20,}）"
exit 0
