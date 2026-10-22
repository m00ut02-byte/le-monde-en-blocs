#!/usr/bin/env bash
# Script d'installation de l'environnement cloud Claude Code (sessions claude.ai/code) pour « Le Monde en Blocs ».
# À coller dans le champ « Setup script » de l'environnement cloud. Il est mis en cache après le premier lancement.
# La clé ElevenLabs n'est PAS ici : elle est ajoutée comme « secret réseau » de l'environnement (hôte api.elevenlabs.io).
set -euo pipefail

# ffmpeg (montage, mixage) + bibliothèques dont Chrome Headless de Remotion a besoin sous Linux
sudo apt-get update -qq
sudo apt-get install -y -qq ffmpeg python3-pip \
  libnss3 libdbus-1-3 libatk1.0-0 libgbm-dev libasound2t64 libxrandr2 libxkbcommon-dev \
  libxfixes3 libxcomposite1 libxdamage1 libatk-bridge2.0-0 libpango-1.0-0 libcairo2 libcups2 \
  fonts-noto-color-emoji || sudo apt-get install -y -qq libasound2

# Node : la version de l'image suffit (Remotion 4 demande Node ≥ 18)
node --version

# Python : sons, mixages, découpe des voix, outils de contrôle
pip3 install --quiet --break-system-packages numpy scipy pillow requests || pip3 install --quiet numpy scipy pillow requests

# Dépendances du projet + navigateur de rendu de Remotion
if [ -f package-lock.json ]; then npm ci --no-audit --no-fund; else npm install --no-audit --no-fund; fi
npx remotion browser ensure
