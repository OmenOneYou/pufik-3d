@echo off
start "" http://localhost:8734/
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1"
