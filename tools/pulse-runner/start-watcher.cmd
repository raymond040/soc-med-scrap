@echo off
rem PULSE watcher: imports every capture the extension saves into Downloads\pulse-captures.
rem To start automatically at login: Win+R -> shell:startup -> put a shortcut to this file there.
cd /d "%~dp0\..\.."
node tools\pulse-runner\watch.mjs
pause
