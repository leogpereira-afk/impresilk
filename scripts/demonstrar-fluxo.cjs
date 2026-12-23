'use strict';
// Pacote local de demonstração. Nunca parte da casca, do dist ou da base da oficina.
const {buildSync}=require('esbuild');
const fs=require('node:fs'), path=require('node:path');
const raiz=path.resolve(__dirname,'..');
const ler=x=>fs.readFileSync(path.join(raiz,x),'utf8');
const demo=buildSync({entryPoints:[path.join(raiz,'tests/apoio/exemplo.mjs')],platform:'browser',bundle:true,format:'iife',write:false}).outputFiles[0].text;
const arquivos={};
const dir=process.argv[2],saida=process.argv[3];
if(!dir||!saida)throw Error('Use node scripts/demonstrar-fluxo.cjs DIRETORIO-JPG DESTINO.html');
for(const k of ['placa-impressao','base-router','falcao1','falcao2','imp-exclusiva','inst-ref','brindes']){
 arquivos[k]=fs.readFileSync(path.join(dir,k+'.jpg')).toString('base64');
}
const script=x=>'<script>\n'+x.replace(/<\/script/gi,'<\\/script')+'\n</script>';
fs.writeFileSync(saida,'<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>Impresilk • Oficina de demonstração</title><style>body{margin:0}'+ler('fluxo-pcp.css')+'</style></head><body><noscript>Abra no navegador e ative JavaScript para testar.</noscript>'+
 script('window.ARTS='+JSON.stringify(arquivos))+script(demo)+['fluxo-pranchas.js','fluxo-visitas.js','fluxo-pcp.js'].map(k=>script(ler(k))).join('')+'</body></html>');
