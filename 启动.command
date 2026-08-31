#!/bin/bash
# 星露谷物语存档编辑器 —— macOS 启动脚本
# 启动本地静态服务器（localhost 属于安全上下文，File System Access API 加载游戏贴图必须用 localhost/https，不能用 file://）
DIR="$(cd "$(dirname "$0")" && pwd)"
PORT=8080
PY="$(command -v python3 || command -v /opt/homebrew/bin/python3 || echo python3)"

# 端口未被占用才启动服务器，避免重复实例
if ! (exec 3<>/dev/tcp/localhost/$PORT) 2>/dev/null; then
  cd "$DIR"
  nohup "$PY" -m http.server "$PORT" >/tmp/sdv_editor_server.log 2>&1 &
  disown
  # 等待服务器就绪（最多约 6 秒）
  for i in $(seq 1 20); do
    if (exec 3<>/dev/tcp/localhost/$PORT) 2>/dev/null; then break; fi
    sleep 0.3
  done
fi

open -a "Google Chrome" "http://localhost:$PORT/" 2>/dev/null || open "http://localhost:$PORT/"
