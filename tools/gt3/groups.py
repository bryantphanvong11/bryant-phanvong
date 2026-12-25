from mech import *
# stage, name, pieces, where it goes when the car comes apart (forward, up, outward)
STAGES=["Aero","Body panels","Glass and lights","Wheels and brakes","Cabin","Suspension","Engine and gearbox","Cooling, fuel and chassis"]
G=[
 (0,"Rear wing",["wingmain"],(-.95,.95,0)),(0,"DRS flap",["wingflap"],(-1.25,1.15,0)),(0,"Wing end plate",["endplate"],(-1.0,1.0,.45)),(0,"Swan-neck wing mount",["neck","drs"],(-.80,.62,0)),
 (0,"Front splitter",["splitter"],(1.05,-.22,0)),(0,"Front wheel-arch blade",["blade"],(.85,.05,.55)),(0,"Side blade",["sideblade"],(.15,-.02,1.0)),(0,"Side skirt",["skirt","skirtblade","skirtfin"],(0,-.18,.72)),(0,"Diffuser",["diffuser","strakes"],(-1.0,-.22,0)),(0,"Roof fin",["rooffin"],(-.1,1.42,0)),
 (1,"Hood with twin air outlets",["hood","ramp","vanes","nostrilwell","crest"],(.55,.85,0)),(1,"Front fender",["fender","fin1","fin2","louvrewell","archF"],(.38,.30,.78)),(1,"Front bumper",["nose","mouth","grille","grilleframe","drl","drlbox","tow"],(.92,.0,0)),
 (1,"Door",["door","handle","handlecup","doorcard"],(.05,.05,1.02)),(1,"Door mirror",["mirror","mirrorfoot","mirrorglass"],(.25,.35,1.15)),(1,"Carbon roof",["roof"],(-.05,1.18,0)),(1,"Rear quarter panel",["quarter","duct","ductrim","archR","underseal","headliner"],(-.42,.36,.80)),
 (1,"Engine cover",["lid","lidmesh","lidslats"],(-.70,.80,0)),(1,"Ducktail",["ducktail"],(-1.05,.62,0)),(1,"Rear bumper",["tail","diffback","outletback","recess","plate","badge","platetext"],(-.98,.02,0)),
 (2,"Windshield",["screen","frit","cowl","wipers"],(.45,1.02,0)),(2,"Full-width light bar",["taillight","tailbox","script"],(-1.12,.30,0)),(2,"Rear window",["backlight","frit2"],(-.42,1.02,0)),(2,"Side windows",["window","trim","pillar"],(.0,.62,.80)),(2,"Matrix LED headlight",["lens","lampbowl","lampwall","lampring","projector","bulb","ledbars","ledhousing"],(.98,.48,.30)),
 (3,"Front wheel, center-lock",["rimF","lockF"],(.36,-.02,1.62)),(3,"Front tire, 275 wide",["tyreF"],(.36,-.02,1.28)),(3,"Rear wheel, center-lock",["rimR","lockR"],(-.36,-.02,1.62)),(3,"Rear tire, 335 wide",["tyreR"],(-.36,-.02,1.28)),
 (3,"Front brake disc",["discF","holesF","hatF"],(.36,0,.86)),(3,"Rear brake disc",["discR","holesR","hatR"],(-.36,0,.86)),(3,"Six-piston caliper",["caliperF"],(.30,.40,.80)),(3,"Four-piston caliper",["caliperR"],(-.32,.40,.80)),
 (4,"Carbon bucket seat",["seatL"],(.05,.62,.0)),(4,"Carbon bucket seat",["seatR"],(.05,.62,.0)),(4,"Dashboard",["dash","dials"],(.34,.62,0)),(4,"Steering wheel",["steering"],(.18,.86,.0)),(4,"Center console",["console"],(.12,.36,0)),(4,"Roll cage",["cage"],(-.18,.84,0)),(4,"Rear bulkhead",["shelf"],(-.12,.30,0)),(4,"Rear-view mirror",["rvm"],(.25,.98,0)),
 (5,"Front coil spring",["springF"],(.22,.52,.32)),(5,"Front damper",["damperF"],(.22,.24,.32)),(5,"Rear coil spring",["springR"],(-.22,.52,.32)),(5,"Rear damper",["damperR"],(-.22,.24,.32)),(5,"Front double wishbones",["armsF"],(.22,-.20,.36)),(5,"Rear control arms",["armsR"],(-.22,-.20,.36)),(5,"Front hub carrier",["uprightF"],(.30,-.05,.58)),(5,"Rear hub carrier",["uprightR"],(-.30,-.05,.58)),(5,"Front anti-roll bar",["antirollF"],(.30,-.36,0)),(5,"Rear anti-roll bar",["antirollR"],(-.25,-.42,0)),
 (6,"Intake plenum",["plenum"],(-.32,.98,0)),(6,"Six individual throttles",["intake6"],(-.28,.70,.12)),(6,"Cylinder bank",["barrels"],(-.25,.18,.34)),(6,"Valve covers",["covers"],(-.25,.18,.62)),(6,"4.0-liter flat-six block",["case"],(-.25,.18,0)),(6,"Belt drive",["pulleys"],(-.62,.18,0)),(6,"Exhaust headers",["headers"],(-.30,-.34,.18)),(6,"Muffler",["muffler"],(-.80,-.18,0)),(6,"Center tailpipes",["tips"],(-1.35,-.05,0)),(6,"Seven-speed PDK gearbox",["gearbox"],(.12,-.12,0)),(6,"Drive shaft",["shaft"],(-.08,-.18,.22)),
 (7,"Center radiator",["radiator"],(.52,.06,0)),(7,"Fuel tank",["tank"],(.20,.34,0)),(7,"Battery",["battery"],(.36,.50,0)),(7,"Brake servo and steering rack",["frunk"],(.30,.16,0)),(7,"Chassis rails",["rails"],(0,-.30,0)),(7,"Floor",["floor"],(0,-.48,0)),(7,"Wheel-arch liner",["linerF"],(.18,.05,.10)),(7,"Wheel-arch liner",["linerR"],(-.18,.05,.10)),
]
ALL={**P,**H}; used=[k for g in G for k in g[2]]; miss=[k for k in list(ALL)+list(W) if k not in used and k!='tailcells']; dup=[k for k in used if used.count(k)>1]
assert not dup,dup
print("unplaced:",miss)
def pieces():
    # yields (stage, name, offset, side, mesh) with web axes: z to the car's right
    out=[]
    for s,n,ks,o in G:
        L=[k for k in ks if k in ALL]; C=[k for k in ks if k in W]
        if C or (L and o[2]==0): out.append((s,n,o,0,join([W[k] for k in C]+[ALL[k] for k in L]+[flip(ALL[k]) for k in L])))
        else: m=join([ALL[k] for k in L]); out.append((s,n,o,1,m)); out.append((s,n,o,-1,flip(m)))
    return out
