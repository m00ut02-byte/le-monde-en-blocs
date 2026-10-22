@echo off
rem Voix off locales Kyutai TTS (environnement Python : C:\Users\Shadow\kyutai-tts\.venv)
rem Aide : tools\voix_kyutai\voix.bat --help     Voix : tools\voix_kyutai\voix.bat --liste
set NO_TORCH_COMPILE=1
set HF_HUB_DISABLE_SYMLINKS_WARNING=1
set PYTHONIOENCODING=utf-8
"C:\Users\Shadow\kyutai-tts\.venv\Scripts\python.exe" "%~dp0kyutai_voix.py" %*
