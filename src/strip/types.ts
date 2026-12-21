import {eventTitle,currentTitle} from '../event'
import type {Stamp} from './artwork'
export const looks=['Original','Colour ASCII','Noël','Warm Christmas film','Frost','Cocoa','Candy Cane','Vintage flash','Black and white','Cyanotype','Disposable camera','1980s Christmas'] as const
export type Look = typeof looks[number]
export const papers=['ASCII Christmas','Candy Cane','Snowfall','Gingerbread','Forest','Cranberry','Christmas Terminal','North Pole','Wrapped With Love'] as const
export type Paper = typeof papers[number]
export const fonts = {Script:'"Caveat",cursive',Serif:'"Cormorant Garamond",serif',Mono:'"IBM Plex Mono",monospace'}
export type Font = keyof typeof fonts
export type Item = {
  id:string; x:number; y:number; size:number; rotation:number; type:Stamp|'Text'
  text:string; color:string; font:Font
}
export type Design = {
  paper:Paper; look:Look; grain:number; exposure:number; contrast:number; warmth:number; saturation:number; texture:number
  title:string; date:string; font:Font; color:string; titlePosition:number; items:Item[]
}
export function defaultDesign(title:string=eventTitle,date='December 2026'): Design {
  return {paper:'ASCII Christmas', look:'Original', grain:0, exposure:0, contrast:0, warmth:0, saturation:0, texture:45,
    title:currentTitle(title),date,color:'',font:'Mono',titlePosition:0,items:[]}
}

export function restoreDesign(saved:Partial<Design>|null,title:string,date:string):Design{
  const base=defaultDesign(title,date)
  // Legacy partial designs used the candy-striped paper and script by default.
  if(saved&&saved.paper!=='ASCII Christmas'){base.paper='Candy Cane';base.font='Script'}
  return {...base,...saved,title:currentTitle(saved?.title??title),items:saved?.items??[]}
}
