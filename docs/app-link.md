# Linking ElderMaps and WastelandMaps

Decided with the owner (2026-12-20). Both apps are native-only for this; the website does not show the link.

## What the person sees
- If the other game is installed on the device, a button: "Link to Earthriel?" (nav shield) in WastelandMaps, "Link to the Wasteland?" (vault cogwheel and nav) in ElderMaps. Only "installed" is detected (not "signed in": apps cannot see each other's sessions).
- It opens a sign-in popup in the OTHER game's look. They enter the other game's email and four digits.
- The two servers check each other (server to server). If it checks out, THIS app creates its account with the same email and the same four digits (no verification email: the other game already verified the address), and sends a welcome email.
- After that each game's number can be changed freely.

## Sharing discoveries (both ways, kept in step by the servers)
- Places both games know about carry over. Both games use the same metro ids, and places carry Wikidata ids (`w:Q...` in ElderMaps; `Q...` in a WastelandMaps metro's places), so matching is by Wikidata id first, then by real name + coordinates within the same metro.
- A place that arrives through the link counts as DISCOVERED (so cleared loot is paid) but carries NO XP: `discoveries.linked = true, points = 0`. The first time it is glimpsed/snapshotted AND cleared in the receiving game, its discovery XP is paid (`claim_linked_xp`).
- ElderMaps city shields / town marks: a WastelandMaps discovery counts for a shield only if it lies well inside that city: within the metro radius minus 0.8 km (the same rule `report-discovery` uses for a shield on foot). A shield found in ElderMaps does NOT count as anything in WastelandMaps.
- New discoveries keep flowing: when a game records a discovery, its server pushes it to the other server (if linked); a game also pulls what it missed when it is reopened.

## Built so far
- ElderMaps database (applied to production, additive): `discoveries.linked`, `partner_links`, `link_found()`, `claim_linked_xp()`; `clear` pays the held-back XP.
- Not yet: the server-to-server functions (verify, link, receive, pull), the WastelandMaps side, the app buttons and popups, the welcome email, the app updates.
