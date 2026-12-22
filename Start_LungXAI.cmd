@echo off
setlocal
cd /d "%~dp0"
title LungXAI Studio 2
if not exist ".venv\Scripts\python.exe" if exist "D:\Kaggle\LungXAI_Studio\LungXAI\.venv\Scripts\python.exe" (
  echo Reusing the existing LungXAI Python environment
  "D:\Kaggle\LungXAI_Studio\LungXAI\.venv\Scripts\python.exe" launch.py --serve
  goto finished
)
if exist ".venv\Scripts\python.exe" (
  ".venv\Scripts\python.exe" launch.py
  goto finished
)
for %%V in (3.12 3.13 3.11) do (
  py -%%V -c "import sys; assert sys.maxsize > 2**32" >nul 2>&1
  if not errorlevel 1 (
    py -%%V launch.py
    goto finished
  )
)
python -c "import sys; assert (3,11) <= sys.version_info[:2] <= (3,13)" >nul 2>&1
if errorlevel 1 (
  echo Please install Python 3.12 64-bit from python.org and enable Add Python to PATH.
  pause
  exit /b 1
)
python launch.py
:finished
if errorlevel 1 pause
endlocal
