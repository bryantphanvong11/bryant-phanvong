from mech import *
# every part: name, pieces, where it goes when the car comes apart (forward, up, outward), and "spin" or "steer" for what moves on the road
STAGES=["Aero","Bumpers, hood and lid","Doors, fenders and roof","Glass and lights","Wheels and tires","Brakes","Cabin","Suspension","Intake and exhaust","Engine","Gearbox and driveline","Cooling, fuel and chassis"]
G=[]
def stage(s,rows):
    for r in rows: G.append((s,r[0],r[1].split(),r[2],r[3] if len(r)>3 else ""))
stage(0,[
 ("Rear wing","wingmain",(-.95,.80,0)),("DRS flap","wingflap",(-1.35,1.02,0)),("Wing end plate","endplate",(-1.05,.88,.50)),("Swan-neck wing mount","neck neckstay neckbolts drs",(-.78,.50,.10)),
 ("Front splitter","splitter",(1.02,-.16,0)),("Front wheel-arch blade","blade",(.80,.05,.55)),("Side blade","sideblade",(.15,-.02,1.0)),("Side skirt","skirt skirtblade skirtfin",(0,-.18,.70)),("Underbody diffuser","diffuser",(-.92,-.20,0)),
 ("Inner diffuser fins","dfin0 dfin1",(-1.16,-.12,.03)),("Outer diffuser fins","dfin2 dfin3",(-1.16,-.12,.15)),("Roof fin","rooffin",(-.1,1.36,.10))])
stage(1,[
 ("Hood","hood",(.62,.86,0)),("Hood outlet lip and blade","ventlip ventblade",(.70,1.04,.12)),("Hood outlet","ventmesh ventwall vanes",(.60,.42,.10)),("Crest","crest",(1.02,1.02,0)),
 ("Front bumper","nose",(.92,.0,0)),("Air intake surround","mouth",(1.22,-.03,0)),("Radiator grille","grille grilleframe",(1.52,-.05,0)),("Front plate","frontplate platebracket",(1.55,.22,0)),
 ("Engine cover","lid lidtop",(-.62,.92,0)),("Engine cover mesh","lidmesh lidslats",(-.62,.70,0)),("Ducktail","ducktail",(-1.02,.66,0)),
 ("Rear bumper","tail",(-.95,.08,0)),("Lower rear bumper","lower recess towrear",(-1.22,-.02,0)),("Wheel-arch flare","flare",(-.62,-.02,.55)),("Bumper cavity","diffback",(-.70,-.10,0)),("Rear plate","plate platebluepatch platetext",(-1.62,.02,0)),])
stage(2,[
 ("Front fender","fender archF",(.38,.30,.78)),("Fender vents","louvrewell fin1 fin2",(.30,.52,.62)),("Fuel flap","fuelflap",(.18,.62,-1.10)),
 ("Door","door handlecup",(.05,.05,1.02)),("Door handle","handle",(.05,.08,1.32)),("GT3 RS door stripe, left","gt3L",(0,-.10,1.42)),("GT3 RS door stripe, right","gt3R",(0,-.10,-1.42)),
 ("Mirror housing","mirror mirrorfoot",(.25,.40,1.15)),("Mirror glass","mirrorglass",(.02,.40,1.22)),
 ("Roof panel","roof headliner",(-.05,1.12,0)),("Front wheel-arch liner","linerF",(.30,.02,.52)),("Rear wheel-arch liner","linerR",(-.30,.02,.52)),("Rear quarter panel","quarter archR underseal",(-.42,.36,.80)),("Air intake duct","duct",(-.34,.40,1.10)),])
stage(3,[
 ("Windshield","screen frit",(.50,1.06,0)),("Cowl panel","cowl",(.56,.66,0)),("Left wiper","wiperL",(.78,.90,.10)),("Right wiper","wiperR",(.78,.90,-.10)),("Rear window","backlight frit2",(-.44,1.06,0)),
 ("Door window","window trim",(.05,.60,.82)),("Quarter window","window2",(-.18,.62,.82)),("B-pillar trim","pillar",(-.06,.58,1.00)),
 ("Headlight lens","lens",(1.10,.52,.34)),("Headlight housing","lampbowl lampwall lampring",(.72,.34,.22)),("Headlight projectors","projector bulb ledhousing ledbars",(.92,.44,.28)),("Daytime running light","drl drlbox",(1.20,.02,.20)),
 ("Light strip","taillight tailcells",(-1.32,.34,0)),("Tail light housing","tailbox",(-1.10,.30,0)),("Porsche lettering","script",(-1.50,.36,0)),("GT3 RS badge","badge",(-1.50,.26,0)),("Rear reflector","reflector",(-1.35,.02,.22))])
for t,w,x in (("F","Front",1),("R","Rear",-1)):
    stage(4,[(f"{w} wheel, forged","rim"+t+' '+"valve"+t,(x*.36,-.02,1.50),"spin"),(f"{w} tire, {'275' if x>0 else '335'} wide","tyre"+t,(x*.36,-.02,1.14),"spin"),(f"{w} center lock","lock"+t+' '+"cap"+t,(x*.36,-.02,1.78),"spin"),])
    stage(5,[(f"{w} brake disc",f"disc{t} holes{t}",(x*.34,0,.84),"spin"),(f"{w} disc hat","hat"+t,(x*.34,0,1.02),"spin"),(f"{w} caliper, {'six' if x>0 else 'four'}-piston","caliper"+t+' '+"pistons"+t+' '+"hose"+t,(x*.62,.10,.84),"steer"),(f"{w} brake pads","padout"+t+" "+"padin"+t,(x*.48,.05,1.00),"steer"),])
for t,w,x in (("L","Left",.10),("R","Right",-.10)):
    stage(6,[(f"{w} carbon seat shell","shell"+t+' '+"rails"+t,(.0,.62,x)),(f"{w} seat cushion","base"+t+' '+"back"+t+' '+"bolsters"+t,(.26,.66,x)),(f"{w} head pad","head"+t,(.16,.86,x)),(f"{w} six-point harness","harness"+t,(.44,.78,x))])
stage(6,[
 ("Dashboard","dash",(.40,.62,0)),("Dash trim","dashtrim airvent",(.16,.60,0)),("Instrument hood","binnacle",(.36,.88,0)),("Instrument dials","dials",(.10,.86,0)),("Center screen","screenmid",(.06,.74,0)),("Glove box","glovebox",(.10,.46,-.10)),
 ("Steering wheel","wheelrim spokes",(-.12,.98,0)),("Airbag","airbag",(-.24,.98,0)),("Shift paddles","paddles",(.04,.98,0)),("Steering column","column",(.18,.92,0)),
 ("Center console","console",(.12,.36,0)),("PDK shifter and controls","switches shifter",(.18,.56,0)),("Armrest","armrest",(.0,.54,0)),("Gas pedal and footrest","gaspedal footrest",(.42,.32,0)),("Brake pedal","brakepedal",(.42,.32,.06)),("Floor mats","mats",(.14,.20,0)),("Fire extinguisher","extinguisher",(.24,.26,-.0)),
 ("Roll cage hoop","cagehoop",(-.22,.90,0)),("Roll cage stay","cagestay",(-.42,.94,.10)),("Roll cage cross and harness bar","cagecross cagebar",(-.34,.80,0)),("Rear shelf","shelf",(-.30,.52,0)),("Rear bulkhead","bulkhead",(-.24,.36,0)),("Rear-view mirror","rvm",(.25,.98,0)),("Door card","doorcard",(.05,.10,.66))])
for t,w,x in (("F","Front",1),("R","Rear",-1)):
    stage(7,[(f"{w} coil spring","spring"+t,(x*.22,.56,.34)),(f"{w} damper","damper"+t+' '+"perch"+t+' '+"reservoir"+t,(x*.22,.24,.34)),(f"{w} damper rod","rod"+t+' '+"topmount"+t,(x*.22,.78,.34)),
     (f"{w} lower control arms","lowA"+t+' '+"lowB"+t,(x*.24+.10,-.22,.34)),(f"{w} upper control arms","upA"+t+' '+"upB"+t,(x*.24+.12,.02,.40)),
     (f"{w} {'steering tie rod' if x>0 else 'toe link'}","tie"+t+' '+"link"+t,(x*.10,-.08,.46)),(f"{w} hub carrier","upright"+t+' '+"hub"+t,(x*.30,-.05,.62),"steer"),(f"{w} anti-roll bar","antiroll"+t,(x*.32,-.36,0)),])
CY=("Front","Middle","Rear")
stage(8,[("Air box","airbox",(-.62,.62,0)),("Air filter and lid","airlid airfilter",(-.62,.98,0)),("Intake pipes","intakepipe crossover",(-.44,.90,0)),("Intake plenum","plenum",(-.24,.78,.12))]
 +[(f"{CY[k]} throttle and trumpet",f"throttle{k} horn{k}",(-.24-.07*k,.54,.30)) for k in range(3)]+[(f"{CY[k]} intake runner and injector",f"port{k} inj{k}",(-.24-.07*k,.44,.38)) for k in range(3)]
 +[(f"{CY[k]} exhaust header",f"pipe{k}",(-.16-.12*k,-.30,.24+.10*k)) for k in range(3)]+[("Exhaust collector","collector",(-.60,-.26,.34)),("Catalytic converter","cat",(-.66,-.20,.52)),("Muffler","muffler straps",(-.88,-.06,0)),("Muffler inlet pipe","mufflerpipe",(-.78,.08,.30)),("Left tailpipe","tipL",(-1.36,-.02,.05)),("Right tailpipe","tipR",(-1.36,-.02,-.05)),("Exhaust surround","exhaustframe",(-1.18,-.02,0))])
stage(9,[("Crankcase half","casehalf",(-.25,.16,.20)),("Crankshaft","crank",(-.25,.16,0)),("Oil sump","sump",(-.25,-.22,0)),("Oil filter","oilfilter",(-.34,-.30,-.12))]
 +[(f"{CY[k]} connecting rod",f"rod{k}",(-.17-.08*k,.16,.44)) for k in range(3)]+[(f"{CY[k]} piston",f"piston{k}",(-.17-.08*k,.16,.64)) for k in range(3)]+[(f"{CY[k]} cylinder",f"barrel{k}",(-.17-.08*k,.16,.88)) for k in range(3)]
 +[("Cylinder head","head",(-.25,.16,1.14)),("Valves and springs","valves",(-.25,.16,1.30)),("Intake camshaft","camin",(-.25,.24,1.46)),("Exhaust camshaft","camout",(-.25,.08,1.46)),("Valve cover","covers",(-.25,.16,1.62))]
 +[("Crank pulley","crankpulley tensioner",(-.62,.10,0)),("Ignition coils","coil0 coil1 coil2",(-.25,.16,1.82)),("Drive belt","belt",(-.78,.16,0)),("Alternator","alternator",(-.60,.34,.10)),("A/C compressor","compressor",(-.60,.34,-.10))])
stage(10,[("PDK gearbox case","gearcase",(.02,-.24,0)),("Gearbox end cover","gearnose",(.42,-.12,0)),("Clutch housing","bellhousing",(-.16,-.24,0)),("Dual clutch","clutch",(-.10,.26,0)),("Flywheel","flywheel",(-.22,.26,0))]
 +[(f"{n} gear",f"gear{k+1}",(.34-.085*k,.52,0)) for k,n in enumerate(("First","Second","Third","Fourth","Fifth","Sixth","Seventh"))]+[("Main shaft","mainshaft",(.10,.34,0)),("Layshaft gears","layshaft",(.10,.20,0)),("Shift control unit","shiftactuator",(.02,.66,0)),("Gearbox oil pan","gearpan",(.02,-.44,0)),("Limited-slip differential","diff diffcover",(-.10,-.02,0)),("Drive shaft","axle bootin bootout",(-.10,-.10,.30)),])
stage(11,[("Center radiator","radiator",(.52,.06,0)),("Radiator fan","fan fanring",(.30,.10,.02)),("Left coolant hose","coolL",(.32,.22,.10)),("Right coolant hose","coolR",(.32,.16,-.10)),
 ("Fuel tank","tank tankstrap",(.14,.26,0)),("Fuel pump","fuelpump",(.14,.52,0)),("Fuel filler pipe","filler",(.12,.40,-.18)),("Battery","battery cable",(.36,.44,0)),("Washer tank","washer",(.40,.40,-.10)),
 ("Brake booster","booster",(.10,.42,.10)),("Brake master cylinder","master",(.26,.48,.12)),("ABS unit","absunit",(.24,.26,-.24)),("Steering rack","rack racmotor",(.22,-.02,0)),
 ("Front chassis rail","railF",(.10,-.20,.06)),("Rear chassis rail","railR",(-.14,-.20,.06)),("Front crash beam","beamF",(.36,-.18,0)),("Rear crash beam","beamR",(-.42,-.18,0)),("Front strut tower","towerF",(.10,.16,.16)),("Rear strut tower","towerR",(-.10,.16,.16)),("Strut brace","strutbrace",(.10,.34,0)),
 ("Floor and tunnel","floor tunnel",(0,-.46,0)),("Side sill","sill",(0,-.30,.20)),("Firewall","firewall",(.04,.02,0))])
ALL={**P,**H}; used=[k for g in G for k in g[2]]; both=[k for k in ALL if k in W]; dup=sorted({k for k in used if used.count(k)>1}); lost=[k for k in used if k not in ALL and k not in W]
assert not dup and not both and not lost,(dup,both,lost)
print("unplaced:",[k for k in list(ALL)+list(W) if k not in used])
def pieces():
    # yields (stage, name, offset, side, mesh, flag)
    out=[]
    for s,n,ks,o,fl in G:
        L=[k for k in ks if k in ALL]; C=[k for k in ks if k in W]
        if C or (L and o[2]==0): out.append((s,n,o,1,join([W[k] for k in C]+[ALL[k] for k in L]+[flip(ALL[k]) for k in L]),fl))
        else: m=join([ALL[k] for k in L]); out.append((s,n,o,1,m,fl)); out.append((s,n,o,-1,flip(m),fl))
    return out
