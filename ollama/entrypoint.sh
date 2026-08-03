#!/bin/bash

# Lancer le serveur Ollama en arrière-plan
ollama serve &

# Attendre que Ollama soit prêt (check du port 11434)
echo "⏳ Attente du service Ollama..."
# On utilise /dev/tcp au lieu de curl pour éviter l'installation de paquets
until (echo > /dev/tcp/localhost/11434) >/dev/null 2>&1; do
  sleep 2
done

echo "📥 Téléchargement du modèle llama3.2:1b..."
ollama pull llama3.2:1b

echo "✅ Modèle prêt !"
# Maintenir le conteneur en vie
wait