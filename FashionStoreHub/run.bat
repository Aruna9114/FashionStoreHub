@echo off
rem Windows:   run.bat setup   (first time only: creates the database)
rem            run.bat         (starts the website)
cd /d "%~dp0"
if not exist out mkdir out
javac -encoding UTF-8 -cp "lib/*" -d out src\com\fashionhub\*.java
if errorlevel 1 exit /b 1
if "%1"=="setup" (
  java -cp "out;lib/*" com.fashionhub.Main --setup
) else (
  java -cp "out;lib/*" com.fashionhub.Main
)
