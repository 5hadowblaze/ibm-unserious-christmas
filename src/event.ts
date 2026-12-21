// All screens and newly rendered prints use the same event name.
export const eventTitle='IBM Unserious Christmas'
export const eventFile=eventTitle.replaceAll(' ','-')

// Existing sessions can contain either typographic or straight apostrophes.
// Keep custom captions and an intentionally blank title as entered.
export function currentTitle(value:string=eventTitle){
  return /^Christmas at Alex['’]s$/i.test(value) ? eventTitle : value
}
