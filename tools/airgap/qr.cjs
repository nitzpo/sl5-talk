// QR for the thanks slide. Usage: node tools/airgap/qr.cjs deck/public/js/vendor/qrcode.js <url> > qr.svg (paste into deck/airgap/project/slides/thanks.html)
const fs=require('fs'); const src=fs.readFileSync(process.argv[2],'utf8');
const qrcode=new Function(src+';return qrcode;')();
const q=qrcode(0,'M'); q.addData(process.argv[3]); q.make();
const n=q.getModuleCount(); let d='';
for(let r=0;r<n;r++){let c=0;while(c<n){if(q.isDark(r,c)){let s=c;while(c<n&&q.isDark(r,c))c++;d+=`M${s+4} ${r+4}h${c-s}v1h-${c-s}z`;}else c++;}}
const N=n+8; console.log(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${N} ${N}" width="${N}" height="${N}" shape-rendering="crispEdges" aria-label="QR code: LinkedIn profile"><rect width="${N}" height="${N}" fill="#f2f0ea"/><path fill="#0c0d10" d="${d}"/></svg>`);
