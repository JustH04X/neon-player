@echo off
cd /d "%~dp0"
call npm install
py -m castlabs_evs.vmp sign-pkg node_modules\electron\dist
call npm start
pause
