
  # Cozy Developer Portfolio

  This is a code bundle for Cozy Developer Portfolio. The original project is available at https://www.figma.com/design/91DBzvMRv7X83qxa2LyfG8/Cozy-Developer-Portfolio.

  ## Running the code

  Run `npm i` to install the dependencies.

  Run `npm run dev` to start the development server.
  
  ## BonziBUDDY (XP desktop)

  Bonzi is an easter egg: right-click the empty XP desktop and pick New > BonziBUDDY. He surfboards in, gives his speech, then wanders around; clicking him cycles through his animations. A page reload sends him away. Drag him to move him; right-click for Speak / Mute / Goodbye. The speaker icon in the taskbar tray mutes him (remembered per browser).

  To change what he says, edit `src/components/bonzi/speech.txt`, then run `npm run bonzi:voice` to re-record it in his original voice (needs internet; ffmpeg optional for a smaller MP3). Put an animation name in brackets, e.g. `[GlobeTrick]` or `[Wave]`, to make him pause and perform it mid-speech.

## Desktop icons (XP desktop)

Icons can be selected like in Windows XP: click, Ctrl+click, Shift+click, Ctrl+A, or drag a blue selection box over empty space (this also works inside the My Projects window). Drag icons to move them; they snap to the desktop grid and the layout is remembered per browser (localStorage key `xp-desktop-icons-v1`). Right-click the desktop and choose Arrange Icons By > Type to restore the default layout, or Name to sort alphabetically.
