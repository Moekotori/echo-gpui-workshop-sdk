// This process receives only elapsed seconds, never the track title or path.
export function activate({hooks}) {
    hooks.provide('timestamp',1,{from:'community.markers'},({seconds})=>{
        if (!Number.isSafeInteger(seconds) || seconds<0) return {op:'return',value:null};
        const two=n=>String(n).padStart(2,'0');
        const label=two(Math.floor(seconds/60))+':'+two(seconds%60);
        return {op:'replace',value:label};
    });
}
