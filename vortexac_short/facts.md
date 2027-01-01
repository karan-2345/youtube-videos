# facts.md

Sources (checked 2027-01-01). The network of the cloud session allows only package hosts, so the pages themselves could not be opened: every source
was read through search summaries of it, not in full text.
  [A]  EXAIR (maker of vortex tubes), 3200 series table, exair.com/vt.html and lit3001: at 100 psig, model 3240 (medium) 40 SCFM, 2,800 Btu/h = 821 W;
       model 3299 (large) 150 SCFM, 10,200 Btu/h = 2,989 W. Advantages listed: no moving parts, no electricity or chemicals, small, maintenance free,
       instant cold air. Cold share 80 %: 54 F below the inlet (vortextube_short, source [A])
  [B]  CAGI data sheets of industrial compressors at 100 to 125 psig: Atlas Copco G 200 17.4 to 18.0, BOGE C 25 19.27, G 110 19.5, GA 75 20.6 kW per 100 cfm
  [C]  Sharp AY-XP12CU / AE-X12CU submittal sheet (wall split): 12,000 Btu/h, rated input 960 W, EER2 12.5, indoor airflow 438 / 385 / 318 / 254 / 145 CFM.
       Others agree: Perfect Aire 950 W, Mitsubishi MSZ-GL12NA 920 W, Bosch 890 W
  [D]  University of Oxford (Cartlidge, Chowdhury, Povey), divergent Ranque-Hilsch tube, 2022: best coefficient of performance 0.097;
       their counter-flow tube at 3, 5 and 7 bar: best 0.137
  [E]  Compressed Air Challenge / US DOE fact sheet on inappropriate uses of compressed air: cool cabinets with air conditioning or fans instead of
       vortex tubes; personnel cooling counts as an inappropriate use; compressed air is among the most expensive utilities of a plant
  [F]  ENERGY STAR and energy.gov: refrigerant pulls heat from indoors and releases it outside; a heat pump moves heat rather than making it and can
       deliver two to four times the electrical energy it uses
  [G]  aircondlounge.com: a wall split blows at about 10 to 15 C (50 to 59 F) in cooling
  [H]  EXAIR Cabinet Cooler and Cold Gun pages; AIChE CEP 2017; Machine Design "Vortex tube keeps cabinets cool"; vendors call the tubes less efficient than
       air conditioners but useful for spot cooling where compressed air is available
  [I]  rule of thumb: 4 to 5 cfm per horsepower at 100 psi, less for compressors of 10 hp and below

| | Claim | Source / check |
|---|---|---|
| PASS | this tiny tube can produce freezing air without a single moving part | [A] 54 F below 21 C = -9 C at a cold share of 80 % and 100 psi; 'no moving parts' is the maker's own first point |
| PASS | its hose leads back to a compressor, where the moving parts and the electricity are | [A][B] the tube runs on compressed air at about 7 bar (100 psi). A 40 cfm tube needs a compressor of about 10 hp ([I] 4 cfm per hp); the film shows a two-stage piston compressor of that size |
| PASS | cold isn't the same as cooling: the freezing jet is so thin that the room hardly notices it | [A][C] 821 W of cooling against 3517 W. In a room that the air conditioner just holds at 24 C on a 32 C day, the same share of the cooling gives 30.1 C. WORKED OUT, not measured, and in the tube's favour (its hot end is led outside) |
| PASS | an air conditioner's breeze is milder | [G] 10 to 15 C; 13 C (55 F) on screen |
| PASS | there's ten times more of it | [A][C] 318 to 438 cfm against 32 cfm of cold air from a 40 cfm tube at a cold share of 80 %: 9.9 to 13.7 times |
| PASS | an air conditioner doesn't make cold, it only moves heat | [F]. It still needs electricity for that, which the film shows going into its compressor |
| PASS | a cold liquid soaks up heat until it boils, a small compressor pushes the vapour outside, where it gives the heat away and turns liquid again | [F]: evaporator, compressor, condenser, expansion valve. SIMPLIFIED: the expansion valve is only labelled on screen; a real unit also sends round a little oil and superheats the vapour |
| PASS | it moves three times more energy than it uses | [C] 3517 W moved for 960 W: 3.66 at the rated point, less on very hot days; [F] two to four times |
| PASS | for the same cooling, the tube would need as much electricity as thirty air conditioners | [A][B][C] 176 cfm of compressed air, 30.7 to 36.4 kW, against 0.96 kW: 32 to 38 times. Check from another side: [D] 3.66 / 0.097 to 0.137 = 27 to 38 times. 'Thirty' is a round figure for an order of size; the maker's best rating is used for the tube |
| PASS | factories already have compressed air in their pipes | [E][H] compressed air is a standard utility of a plant. It is not free: the running cost stays, which is why [E] advises against wide use |
| PASS | it can chill a cutting tool, or a cabinet of hot electronics, right where it's needed | [H] Cold Gun for milling, drilling and grinding; Cabinet Coolers for control cabinets, up to 5,600 Btu/h |
| PASS | with nothing to wear out | [A] no moving parts, maintenance free. SIMPLIFIED: dirt and water in the air can still harm a tube, so a filter sits before it |
| PASS | it isn't a bad air conditioner, it's a good answer to a different problem | [H] spot cooling; an opinion that follows from the points above |
