#!/bin/zsh
# Dubbelklicka på filen i Finder för att starta sajten på den här datorn.
# Inget publiceras. Stäng av med Ctrl + C eller genom att stänga fönstret.

cd "${0:A:h}" || exit 1
PORT="${PORT:-4321}"
PATH="$PATH:$HOME/.local/node/bin:/opt/homebrew/bin:/usr/local/bin"

stopp() {
  echo
  echo "$1"
  read -k 1 "?Tryck på valfri tangent för att stänga."
  exit 1
}

# Är sajten redan igång räcker det att öppna den.
if curl -s -m 5 "http://localhost:$PORT/" | grep -q "<title>Anslagshjulet"; then
  echo "Sajten är redan igång. Öppnar den i webbläsaren."
  open "http://localhost:$PORT/"
  exit 0
fi

command -v npm >/dev/null || stopp "Hittar inte Node.js, som sajten behöver. Installera det från https://nodejs.org och försök igen."

if [[ ! -d node_modules ]]; then
  echo "Första starten: installerar det som behövs. Det kan ta någon minut."
  npm install || stopp "Installationen misslyckades. Texten ovanför visar varför."
fi

echo "Startar Anslagshjulet. Webbläsaren öppnas av sig själv."
echo "Låt fönstret vara öppet så länge du använder sajten."
echo
npm run dev -- --port "$PORT" --open || stopp "Sajten stoppades av ett fel. Texten ovanför visar varför."
