#!/bin/bash
# Checks the offline pieces Jarvis uses on a Mac. It does not download a voice or a model.

if [[ "$(uname -s)" != "Darwin" ]]; then
  echo "Run this on your Mac. This machine is $(uname -s)."
  exit 0
fi

echo "British voices installed:"
if say -v '?' | grep -q 'en_GB'; then
  say -v '?' | grep 'en_GB'
else
  echo "None yet."
fi

if say -v '?' | grep -q 'Daniel (Premium)'; then
  echo "Daniel Premium is installed. Jarvis will use it, offline."
elif say -v '?' | grep -q 'Daniel'; then
  echo "Daniel is installed. For a fuller voice, download Daniel (Premium):"
  echo "System Settings → Accessibility → Spoken Content → System voice → English (UK)."
else
  echo "Download a British voice:"
  echo "System Settings → Accessibility → Spoken Content → System voice → English (UK) → Daniel (Premium)."
fi

echo
if command -v ollama >/dev/null 2>&1; then
  echo "Ollama is installed. Models:"
  ollama list || true
  echo "If that list is empty, run: ollama pull llama3.2"
else
  echo "Ollama is not installed. Install it from https://ollama.com"
  echo "Then run: ollama pull llama3.2"
fi

echo
echo "The film voice is an actor's performance, so Jarvis uses the British voice on this Mac instead."
echo "Typing works offline. Speech from the Mac voice works offline. The browser microphone may still need a network."
echo "Next: npm run dev"
