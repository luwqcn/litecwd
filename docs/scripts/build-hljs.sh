#!/usr/bin/env bash
# 重建 docs/assets/highlight.min.js —— 只注册文档实际用到的语言。
#
# 上游完整包 121 KB（gzip 41 KB），而全站代码块只出现 json/bash/http/html/
# javascript/sql/css 七种，裁掉其余语言后约 50 KB（gzip 18 KB）。
#
# 用法：bash docs/scripts/build-hljs.sh
# 依赖：curl、tar、esbuild（优先用 docs/widget/node_modules 里那份）。
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
WORK="${TMPDIR:-/tmp}/litecwd-hljs"
HLJS_VERSION="11.9.0"
OUT="$ROOT/docs/assets/highlight.min.js"

mkdir -p "$WORK"
cd "$WORK"

if [ ! -f "pkg/lib/core.js" ]; then
  echo "下载 highlight.js $HLJS_VERSION …"
  curl -fsSL -o hljs.tgz \
    "https://registry.npmjs.org/highlight.js/-/highlight.js-$HLJS_VERSION.tgz"
  mkdir -p pkg
  # 沙箱不允许 utime，忽略权限噪音，文件本身会正常解出来
  tar xzf hljs.tgz -C pkg --strip-components=1 2>/dev/null || true
fi

cat > entry.js <<'EOF'
import hljs from './pkg/lib/core.js';
import json from './pkg/lib/languages/json.js';
import bash from './pkg/lib/languages/bash.js';
import http from './pkg/lib/languages/http.js';
import xml from './pkg/lib/languages/xml.js';
import javascript from './pkg/lib/languages/javascript.js';
import sql from './pkg/lib/languages/sql.js';
import css from './pkg/lib/languages/css.js';

hljs.registerLanguage('json', json);
hljs.registerLanguage('bash', bash);
hljs.registerLanguage('http', http);
hljs.registerLanguage('xml', xml); // html 是它的别名
hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('sql', sql);
hljs.registerLanguage('css', css);

window.hljs = hljs;
EOF

ESBUILD="$ROOT/docs/widget/node_modules/.bin/esbuild"
if [ ! -x "$ESBUILD" ]; then
  ESBUILD="npx --yes esbuild@0.21.5"
fi

# shellcheck disable=SC2086
$ESBUILD entry.js \
  --bundle --minify --format=iife --target=es2018 --legal-comments=none \
  --banner:js='/*! highlight.js v11.9.0 (BSD-3-Clause) | (c) 2006-2023 Josh Goebel and contributors | custom build: json,bash,http,xml,javascript,sql,css */' \
  --outfile=out.js

mkdir -p "$(dirname "$OUT")"
cp out.js "$OUT"

echo "写入 $OUT"
ls -l "$OUT"
echo -n "gzip 后："
gzip -c "$OUT" | wc -c
