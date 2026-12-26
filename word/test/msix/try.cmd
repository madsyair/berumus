@echo off
cd /d %~dp0
powershell -NoProfile -ExecutionPolicy Bypass -File try.ps1 > result.txt 2>&1
echo done > done.txt
