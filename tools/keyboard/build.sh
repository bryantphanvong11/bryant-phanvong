#!/bin/bash
# Rebuilds assets/keyboard.bin and js/key-blocks.js. Shares its tools with ../gt3, see the README there.
set -e
cd "$(dirname "$0")/../gt3"
export PYTHONPATH=../keyboard MODEL=keys
[ -f rubik.ttf ] || python ../keyboard/font.py
python collect.py
python bake.py
node simp.mjs .00015
python pack.py
node enc.mjs
cp gt3.bin.gz ../../assets/keyboard.bin
cp blocks.js ../../js/key-blocks.js
