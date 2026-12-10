import {createLexiconClassicum} from './lexicon-classicum.mjs';

export const lexicon = createLexiconClassicum();
addEventListener('pagehide',event=>{if(!event.persisted)lexicon.close();});
