@echo off
title AirDraw AI - Virtual Drawing Board
echo ========================================================
echo   AirDraw AI - Virtual Drawing Board
echo   Checking Python and Environment...
echo ========================================================

python --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Python is not found in your PATH.
    echo Please install Python 3.9+ from https://www.python.org/
    pause
    exit /b
)

if not exist venv (
    echo Creating virtual environment...
    python -m venv venv
)

echo Activating virtual environment...
call venv\Scripts\activate.bat

echo Checking and installing dependencies...
pip install -r requirements.txt

echo Starting AirDraw AI...
python main.py

pause
