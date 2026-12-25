# The GT3 RS

The car on the page is modelled entirely by these scripts, using Blender's Python module.

- `body.py` the body surface, `panels.py` cuts it into panels, glass and vents
- `wheels.py`, `parts.py`, `cabin.py`, `mech.py` everything else
- `groups.py` names each part and says which teardown step it belongs to and where it moves
- `bake.py` works out the soft shading, `simp.mjs` / `pack.py` / `enc.mjs` shrink it for the web
- `build.sh` runs all of it
