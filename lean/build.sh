#!/bin/sh
# Regenerate the module list and the checker's registry from the files in Suffragium/, then build.
# Each system file Foo.lean must define `Suffragium.Foo.check : Input → String`; its key is `foo`.
set -e
cd "$(dirname "$0")"
export PATH="$HOME/.elan/bin:$PATH"
command -v bun >/dev/null && bun counterexamples.ts # refresh Suffragium/Counterexamples.lean from the property tests
mods=$(ls Suffragium/*.lean | sed 's|Suffragium/||; s|\.lean||' | grep -v '^Basic$')
{ echo "import Suffragium.Basic"; for m in $mods; do echo "import Suffragium.$m"; done; } > Suffragium.lean
{
  echo "import Suffragium"
  echo "open Suffragium"
  echo "def systems : List (String × (Input → String)) := ["
  for m in $mods; do grep -q "^def check" "Suffragium/$m.lean" && echo "  (\"$(echo "$m" | awk '{print tolower(substr($0,1,1)) substr($0,2)}')\", $m.check),"; done
  echo "  (\"\", fun _ => \"\")]"
  cat <<'LEAN'
/-- Reads one election per line as `system|n|seats|seed|extra|ballots` and prints one result per line. -/
partial def main : IO Unit := do
  let stdin ← IO.getStdin
  let stdout ← IO.getStdout
  let rec loop : IO Unit := do
    let line ← stdin.getLine
    if line.isEmpty then return
    let answer := match ((line.splitOn "\n").headD "").splitOn "|" with
      | name :: rest => match systems.lookup name, Input.parse rest with
        | some f, some i => f i
        | none, _ => s!"error: no system {name}"
        | _, none => "error: bad input"
      | [] => "error: empty"
    stdout.putStrLn answer
    loop
  loop
LEAN
} > Main.lean
lake build 2>&1 | grep -v "^✔\|^Build completed\|^info:" || true
test -x .lake/build/bin/check && echo "built lean/.lake/build/bin/check"
