// Canonical note URLs identify records; they are not verified navigation links.
export function sourceLinks(record){
 const origin=/rednote/i.test(record.source??'')?'https://www.rednote.com':'https://www.xiaohongshu.com';
 const text=String(record.text??'').trim();
 const titleOnly=/title_only/.test(record.capture_scope??'');
 const query=(titleOnly&&text?text:String(record.query??'').trim()||text.split('\n')[0]||'Shopee').slice(0,300);
 const search=origin+'/search_result?keyword='+encodeURIComponent(query);
 const id=String(record.id??'').match(/^xhs:([a-f0-9]{24})$/i)?.[1];
 return {search,query,direct:id?origin+'/explore/'+id:null};
}
