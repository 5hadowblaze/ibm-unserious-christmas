import {createRoot} from 'react-dom/client'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import '@fontsource/caveat/latin-400.css'
import '@fontsource/cormorant-garamond/latin-400.css'
import Tree from './tree'

createRoot(document.getElementById('root')!).render(
  <>
    <Tree active guests={[]} morph={0}/>
    <div style={{position:'fixed', bottom:12, left:16, font:'14px monospace', color:'#ffe19a'}}>
      Tree preview · See README for multiplayer setup
    </div>
  </>
)
