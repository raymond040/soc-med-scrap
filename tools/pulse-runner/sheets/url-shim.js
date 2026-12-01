// Apps Script has no URL class. Minimal WHATWG-style URL for what the engine uses:
// protocol, username, password, hostname, port, pathname, search, hash, origin, href, searchParams.get/has.
(function(g){
 if(typeof g.URL==='function')return;
 var DEF={'http:':'80','https:':'443'};
 function qs(search){var m={};String(search||'').replace(/^\?/,'').split('&').forEach(function(p){if(!p)return;var i=p.indexOf('='),k=i<0?p:p.slice(0,i),v=i<0?'':p.slice(i+1);
  try{k=decodeURIComponent(k.replace(/\+/g,' '));v=decodeURIComponent(v.replace(/\+/g,' '));}catch(e){}if(!(k in m))m[k]=v;});return {get:function(k){return k in m?m[k]:null;},has:function(k){return k in m;}};}
 function URLPoly(raw,base){
  raw=String(raw).trim();
  var re=/^([a-z][a-z0-9+.\-]*:)(?:\/\/(?:([^:@\/?#]*)(?::([^@\/?#]*))?@)?([^:\/?#]*)(?::(\d*))?)?([^?#]*)(\?[^#]*)?(#.*)?$/i,m=re.exec(raw);
  if(!m){
   if(base===undefined)throw new TypeError('Invalid URL');
   var b=new URLPoly(base),rel=raw;
   if(rel.indexOf('//')===0)return new URLPoly(b.protocol+rel);
   if(rel.charAt(0)==='/')return new URLPoly(b.origin+rel);
   if(rel.charAt(0)==='?')return new URLPoly(b.origin+b.pathname+rel);
   if(rel.charAt(0)==='#')return new URLPoly(b.origin+b.pathname+b.search+rel);
   var dir=b.pathname.replace(/[^\/]*$/,'');return new URLPoly(b.origin+dir+rel);
  }
  this.protocol=m[1].toLowerCase();this.username=m[2]||'';this.password=m[3]||'';this.hostname=(m[4]||'').toLowerCase();
  this.port=m[5]&&m[5]!==DEF[this.protocol]?m[5]:'';
  this.pathname=m[6]||(this.hostname?'/':'');this.search=m[7]&&m[7]!=='?'?m[7]:'';this.hash=m[8]&&m[8]!=='#'?m[8]:'';
  this.host=this.hostname+(this.port?':'+this.port:'');
  this.origin=this.hostname?this.protocol+'//'+this.host:'null';
  this.href=this.protocol+(this.hostname?'//'+(this.username?this.username+(this.password?':'+this.password:'')+'@':'')+this.host:'')+this.pathname+this.search+this.hash;
  this.searchParams=qs(this.search);
 }
 URLPoly.prototype.toString=function(){return this.href;};
 g.URL=URLPoly;
})(typeof globalThis!=='undefined'?globalThis:this);
