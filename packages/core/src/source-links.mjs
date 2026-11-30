// Canonical post URLs identify records; they are not verified navigation links.
import {platformForId,PLATFORMS} from './platforms.mjs';
export function sourceLinks(record){
 const p=platformForId(record.id)??PLATFORMS.xhs;
 const {search,query,direct}=p.links(record);
 return {search,query,direct};
}
export function searchLabel(record){return (platformForId(record.id)??PLATFORMS.xhs).links(record).search_label;}
