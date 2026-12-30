// Local line drawings. The paths and colours are fixed, never read from menu records.
const paths={
 pin:'M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13ZM15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 pencil:'M4 16 17 3l4 4L8 20l-5 1zM15 5l4 4M12 21h9',
 bin:'M3 6h18M5 6l1 15h12l1-15M9 6V3h6v3M10 10v7m4-7v7',
 truck:'M2 17V5h12v12H8m6-9h5l3 5v4h-2m-6 0h2M8 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0m12 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 phone:'M5 3h4l2 5-3 2q2 4 6 6l2-3 5 2v4q-1 4-8 1A19 19 0 0 1 4 11Q1 4 5 3Z',
 mail:'M2 5h20v15H2zM2 5l10 8L22 5',
 Vegetarian:'M5 17Q1 7 19 4q1 17-12 14M4 21l11-11',
 Vegan:'M12 21v-7Q3 14 3 6q9 0 9 8M12 16q0-11 9-12 0 9-9 10',
 'Gluten Free':'M12 21V6m0 0-2-3 2-2 2 2-2 3m0 5L7 7v3l5 4m0-3 5-4v3l-5 4m0 3-5-4m5 4 5-4M4 20 20 4',
 'Dairy Free':'M9 4h6v5l3 4v7H6v-7l3-4zM8 4h8M4 20 20 4',
 'Served Hot':'M3 14h18l-4 6H7zM7 11c4-3-3-5 0-8m5 8c4-3-3-5 0-8m5 8c4-3-3-5 0-8'
};
export function icon(name){
 const ns='http://www.w3.org/2000/svg';
 const svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
 for(const [key,value] of Object.entries({viewBox:'0 0 24 24',width:18,height:18,fill:'none',stroke:'currentColor',
  'stroke-width':1.6,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':true}))
  svg.setAttribute(key,value);
 path.setAttribute('d',paths[name]);
 svg.append(path);
 return svg;
}
