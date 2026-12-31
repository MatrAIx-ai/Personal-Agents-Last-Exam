// Road geometry is measured along the polyline, never by vertex count.
(function(root) {
  function decode(encoded) {
    let i=0, lat=0, lon=0;
    const output=[];
    function value() {
      let result=0, shift=0, b;
      do {
        if (i>=encoded.length || shift>30) throw Error('Invalid road geometry');
        b=encoded.charCodeAt(i++)-63;
        result|=(b&31)<<shift;
        shift+=5;
      } while (b>=32);
      return result&1 ? ~(result>>1) : result>>1;
    }
    while (i<encoded.length) {
      lat+=value(); lon+=value();
      output.push([lon/1e6,lat/1e6]);
    }
    return output;
  }
  function lengths(path) {
    const sums=[0];
    for (let i=1;i<path.length;i++) {
      const [x,y]=path[i], [u,v]=path[i-1];
      sums.push(sums[i-1]+111195*Math.hypot((x-u)*Math.cos((y+v)*Math.PI/360),y-v));
    }
    return sums;
  }
  function locate(path, fraction, sums=lengths(path)) {
    const target=Math.min(1,Math.max(0,fraction))*sums.at(-1);
    let i=1;
    while (i<path.length-1 && sums[i]<target) i++;
    const a=path[i-1], b=path[i] || a;
    const part=(target-sums[i-1])/(sums[i]-sums[i-1] || 1);
    return {point:a.map((x,j)=>x+(b[j]-x)*part),next:i};
  }
  const lib={decode,lengths,locate};
  if (typeof module!=='undefined' && module.exports) module.exports=lib;
  else root.LyftTrace=lib;
})(globalThis);
