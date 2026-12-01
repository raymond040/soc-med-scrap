// node:crypto stand-in for Apps Script (sha256 hex via Utilities.computeDigest).
export function createHash(){let data='';return {update(s){data+=String(s);return this;},digest(){
 const b=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,data,Utilities.Charset.UTF_8);
 return b.map(x=>((x+256)%256).toString(16).padStart(2,'0')).join('');}};}
