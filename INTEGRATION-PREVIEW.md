# Dragon Defense Preview 13 C01

Runtime `5.5.0-integration.11` (RC174), build `preview13-c01-rc174-bsv21.1.69`.
The archive's `PACKAGE-MANIFEST.json` records the exact source commit and the
SHA-256 of each runtime file.

## Play on Windows

1. Extract the entire ZIP into a new folder.
2. Install Python 3 if it is missing.
3. Double-click **PLAY-INTEGRATION-PREVIEW.cmd**. **PLAY-PARK13-PREVIEW.cmd**
   also launches C01 and explicitly selects the Park-to-13th expansion.
4. Keep the launcher window open. It serves the game on a private loopback
   address and opens your default browser. Copy the printed URL if needed.

**Defend Philadelphia** starts the campaign. Move with WASD or the arrow keys.
Press **Shift** or tap **Burst** for a short dash and steer against it to brake.
Hold **E**, left mouse, or touch **Fire** until **Gale Ready — Release**,
then release to deflect a threat along your aim. Tap **Space**, left mouse,
or touch **Fire** for a fireball. Use **F**, right mouse, or **Gas** for gas.

**Director Sandbox** has two ways to try the new features. Use **Flight Practice**
for a harmless target, then **Sandbox Tools** to return to meteor tools.
Choose one of 12 buildings, inspect it, and drop successive meteors to
see room exposure and persistent rubble. **Repair block** restores the sandbox
buildings. **Exit sandbox** starts a fresh defense session.

The start menu switches **Destruction kit** on or off and lets you opt into
**Cinematic atmosphere**. Changes reload the start menu. The opt-in grade
affects street gameplay. The building inspector uses its existing camera and
lighting. Main C01 URL parameters are `?c01=1`, `&t01=0`, and
`&visualWorld=1`. The latter two are optional.

For a full rollback, use the separate I06 source at
`aff3bfa692ee924ad913caf1437954b28db63ed0`, or reopen your prior I04 package
from its own extracted folder. The menu switches in C01 compare its
destruction and atmosphere options. Paulo's C01 flight controller stays
active. The interiors and collapse are schematic, and combat balance is
provisional pending play.
