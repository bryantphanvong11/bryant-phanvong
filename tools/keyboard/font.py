# Blender needs a plain font file for the letters, so make one from the site's own font
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
f = instancer.instantiateVariableFont(TTFont("../../assets/rubik.woff2"), {"wght": 700})
f.flavor = None
f.save("rubik.ttf")
