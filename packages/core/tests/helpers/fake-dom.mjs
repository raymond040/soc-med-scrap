// Minimal synthetic DOM for extractor tests. Supports: tag, #id, .class, [attr], [attr="v"], [attr*="v"],
// compound selectors, descendant combinator (space) and comma lists. Not a browser; live markup is not verified.
import vm from 'node:vm';
export class El{
 constructor(tag,attrs={},children=[],text=''){this.tag=tag;this.attrs=attrs;this.children=[];this.text=text;this.parentElement=null;this.hidden=false;for(const c of children)this.append(c);}
 append(c){c.parentElement=this;this.children.push(c);return this;}
 getAttribute(k){return this.attrs[k]??null;}
 getClientRects(){let e=this;while(e){if(e.hidden)return [];e=e.parentElement;}return [{}];}
 get innerText(){if(!this.getClientRects().length)return '';return [this.text,...this.children.map(c=>c.innerText)].filter(Boolean).join('\n');}
 *walk(){for(const c of this.children){yield c;yield* c.walk();}}
 matches(sel){return sel.split(',').some(s=>matchComplex(this,s.trim()));}
 querySelectorAll(sel){return [...this.walk()].filter(e=>e.matches(sel));}
 querySelector(sel){return this.querySelectorAll(sel)[0]??null;}
 closest(sel){let e=this;while(e){if(e.matches(sel))return e;e=e.parentElement;}return null;}
}
function matchCompound(el,s){
 if(s==='*')return true;
 const m=s.match(/^([a-z][\w-]*)?((?:#[\w-]+|\.[\w-]+|\[[^\]]+\])*)$/i);if(!m)throw Error('unsupported selector: '+s);
 if(m[1]&&el.tag!==m[1])return false;
 for(const [part] of m[2].matchAll(/#[\w-]+|\.[\w-]+|\[[^\]]+\]/g)){
  if(part[0]==='#'){if(el.attrs.id!==part.slice(1))return false;}
  else if(part[0]==='.'){if(!String(el.attrs.class??'').split(/\s+/).includes(part.slice(1)))return false;}
  else{const a=part.match(/^\[([\w-]+)(?:([*]?=)"([^"]*)")?\]$/);if(!a)throw Error('unsupported attr selector '+part);const v=el.attrs[a[1]];if(v==null)return false;if(a[2]==='='&&v!==a[3])return false;if(a[2]==='*='&&!v.includes(a[3]))return false;}
 }
 return true;
}
function matchComplex(el,s){
 const parts=s.split(/\s+/);if(!matchCompound(el,parts.at(-1)))return false;
 let i=parts.length-2,e=el.parentElement;
 while(i>=0&&e){if(matchCompound(e,parts[i]))i--;e=e.parentElement;}
 return i<0;
}
export const h=(tag,attrs,...kids)=>new El(tag,attrs??{},kids.filter(k=>k&&typeof k!=='string'),kids.filter(k=>typeof k==='string').join(''));
export const runExpression=(expression,doc)=>JSON.parse(JSON.stringify(vm.runInNewContext(expression,{document:doc,Date})));
