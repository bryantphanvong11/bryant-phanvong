#!/bin/bash
# Rebuilds assets/gt3.bin and js/car-blocks.js from the scripts here. Takes about two minutes.
# Needs: pip install bpy numpy scipy embreex fonttools brotli   and   npm install meshoptimizer
set -e; cd "$(dirname "$0")"
python collect.py; python bake.py; node simp.mjs .0005; python pack.py; node enc.mjs
cp gt3.bin.gz ../../assets/gt3.bin; cp blocks.js ../../js/car-blocks.js
