#!/bin/bash
# Beendet Testserver. Bewusst als eigenes Skript: "pkill -f <muster>" direkt
# im Bash-Aufruf trifft auch die eigene Shell (das Muster steht ja in deren
# Befehlszeile) und bricht den Aufruf ab.
for d in /proc/[0-9]*; do
  c=$(tr '\0' ' ' < "$d/cmdline" 2>/dev/null)
  case "$c" in *mock-supabase*|*next-server*|*"/.bin/next"*|*"next/dist/bin/next"*) kill "${d#/proc/}" 2>/dev/null;; esac
done
