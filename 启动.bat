@echo off
REM 星露谷物语存档编辑器 —— Windows 启动脚本
REM 纯静态、零依赖，用浏览器打开 index.html 即可（支持 file:// 直接运行）
set DIR=%~dp0
start "" "%DIR%index.html"
