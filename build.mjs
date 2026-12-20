import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
const read = path => readFileSync(path,'utf8')
const result = await build({entryPoints:['game.ts'],bundle:true,minify:true,write:false})
writeFileSync('TRIBE.html',read('shell.html')+'<script>/*\n'+read('node_modules/three/LICENSE')+'*/\n'+result.outputFiles[0].text+'</script>')
